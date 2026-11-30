import { useState, useEffect, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BulkNfcScanPanel from '../components/BulkNfcScanPanel';
import { lazy as lazyLoad } from '../utils/lazyWithReload';
import { isIOSBrowser } from '../utils/platformDetect';
import { startBulkSession, endBulkSession } from '../utils/nfcBulkSession';

const MoveBottleModal = lazyLoad(() => import('../components/MoveBottleModal'));
const BulkConsumeModal = lazyLoad(() => import('../components/BulkConsumeModal'));
const BulkDeleteModal = lazyLoad(() => import('../components/BulkDeleteModal'));
const AddToPickListModal = lazyLoad(() => import('../components/AddToPickListModal'));

/**
 * /cellars/:id/nfc-scan — dedicated NFC bulk scanning page.
 *
 * Users hold their phone near bottle stickers to build a list, then apply
 * one of the standard bulk actions: Move, Consume, Delete, Add to pick list.
 * Each action reuses the existing bulk modal components.
 *
 * Entry points:
 *  - "Scan NFC" button on the cellar page (task 16)
 *  - Direct navigation
 */
function NfcBulkScan() {
  const { t } = useTranslation();
  const { id: cellarId } = useParams();
  const navigate = useNavigate();
  const [scannedBottles, setScannedBottles] = useState([]);
  const [action, setAction] = useState(null); // 'move' | 'consume' | 'delete' | 'pick' | null

  const selectedIds = scannedBottles.map(b => b.bottleId);

  // On iOS, start the localStorage relay session so each NFC tap returns here.
  useEffect(() => {
    if (!isIOSBrowser()) return;
    startBulkSession({ cellarId, returnPath: `/cellars/${cellarId}/nfc-scan` });
    return () => endBulkSession();
  }, [cellarId]);

  const handleBottleAdded = (bottle) => {
    setScannedBottles(prev => {
      if (prev.some(b => b.bottleId === bottle.bottleId)) return prev;
      return [...prev, bottle];
    });
  };

  const handleRemove = (bottleId) => {
    setScannedBottles(prev => prev.filter(b => b.bottleId !== bottleId));
  };

  const finishAction = () => {
    setAction(null);
    setScannedBottles([]);
    navigate(`/cellars/${cellarId}`, { replace: true });
  };

  const closeAction = () => setAction(null);

  return (
    <div className="add-bottle-page" style={{ maxWidth: 600, margin: '0 auto', padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <button className="btn-icon" onClick={() => navigate(-1)} aria-label={t('common.back')}>←</button>
        <h1 style={{ margin: 0, fontSize: '1.2rem' }}>{t('nfc.bottle.bulkScanTitle')}</h1>
      </div>

      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
        {t('nfc.bottle.bulkScanDescription')}
      </p>

      <BulkNfcScanPanel
        active={!action}
        onBottleAdded={handleBottleAdded}
        onRemove={handleRemove}
        scannedBottles={scannedBottles}
      />

      {scannedBottles.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setAction('move')}>
            📦 {t('bulk.moveAction')}
          </button>
          <button className="btn btn-secondary" onClick={() => setAction('consume')}>
            🍷 {t('bulk.consumeAction')}
          </button>
          <button className="btn btn-secondary" onClick={() => setAction('pick')}>
            📍 {t('bulk.pickAction')}
          </button>
          <button className="btn btn-danger btn-secondary" onClick={() => setAction('delete')}>
            🗑️ {t('bulk.deleteAction')}
          </button>
        </div>
      )}

      <Suspense fallback={null}>
        {action === 'move' && (
          <MoveBottleModal bottleIds={selectedIds} currentCellarId={cellarId} onClose={closeAction} onMoved={finishAction} />
        )}
        {action === 'consume' && (
          <BulkConsumeModal bottleIds={selectedIds} onClose={closeAction} onDone={finishAction} />
        )}
        {action === 'delete' && (
          <BulkDeleteModal bottleIds={selectedIds} cellarId={cellarId} summary={`${selectedIds.length} bottles`} rackedCount={0} onClose={closeAction} onDone={finishAction} />
        )}
        {action === 'pick' && (
          <AddToPickListModal bottleIds={selectedIds} onClose={closeAction} onDone={finishAction} />
        )}
      </Suspense>
    </div>
  );
}

export default NfcBulkScan;
