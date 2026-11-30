import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { getRackInventory } from '../api/racks';
import { useNfcScanner } from '../hooks/useNfcScanner';
import { isIOSBrowser } from '../utils/platformDetect';
import { startBulkSession, endBulkSession, readBulkSession } from '../utils/nfcBulkSession';

/**
 * /cellars/:id/racks/:rackId/audit — NFC inventory audit for a single rack.
 *
 * Fetches the rack's expected bottles, then uses the NFC scanner to accumulate
 * scanned bottles. The UI shows three live-updating groups:
 *   Found   — expected ∩ scanned (green)
 *   Missing — expected − scanned (red)
 *   Orphan  — scanned − expected (amber, bottle not in this rack)
 *
 * The audit is read-only; per-bottle actions (move, consume) are linked to
 * the bottle detail page, which has the full action set.
 */
function NfcInventoryAudit() {
  const { t } = useTranslation();
  const { id: cellarId, rackId } = useParams();
  const { apiFetch } = useAuth();
  const navigate = useNavigate();

  const ios = isIOSBrowser();
  const [rack, setRack] = useState(null);
  const [expected, setExpected] = useState([]); // [{ bottleId, position, wineName, producer, vintage, rfidTag }]
  const [loadError, setLoadError] = useState(null);
  const [scannedIds, setScannedIds] = useState(() => new Set()); // Set<bottleId>
  const [orphans, setOrphans] = useState([]); // bottles scanned but not in expected list

  useEffect(() => {
    getRackInventory(apiFetch, rackId).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setLoadError(data.error || t('nfc.bottle.auditLoadError')); return; }
      setRack(data.rack);
      setExpected(data.expected || []);
    }).catch(() => setLoadError(t('nfc.bottle.auditLoadError')));
  }, [apiFetch, rackId, t]);

  const handleTag = useCallback((bottleId) => {
    setScannedIds(prev => {
      if (prev.has(bottleId)) return prev;
      const next = new Set(prev);
      next.add(bottleId);
      return next;
    });
    // Check if this bottle is NOT in the expected list (orphan)
    setExpected(prev => {
      const isExpected = prev.some(e => e.bottleId === bottleId);
      if (!isExpected) {
        setOrphans(o => o.some(x => x.bottleId === bottleId) ? o : [...o, { bottleId }]);
      }
      return prev;
    });
  }, []);

  const { supported, scanning, error: scannerError } = useNfcScanner({ active: !!rack && !ios, onTag: handleTag });

  // iOS: start the localStorage relay session on mount and hydrate on each return tap.
  useEffect(() => {
    if (!ios || !rack) return;
    startBulkSession({ cellarId, returnPath: `/cellars/${cellarId}/racks/${rackId}/audit` });
    const hydrate = () => {
      const session = readBulkSession();
      if (!session) return;
      session.ids.forEach(id => handleTag(id));
    };
    hydrate();
    document.addEventListener('visibilitychange', hydrate);
    window.addEventListener('storage', hydrate);
    return () => {
      endBulkSession();
      document.removeEventListener('visibilitychange', hydrate);
      window.removeEventListener('storage', hydrate);
    };
  }, [ios, rack, cellarId, rackId, handleTag]);

  const found   = expected.filter(e => scannedIds.has(e.bottleId));
  const missing = expected.filter(e => !scannedIds.has(e.bottleId));

  if (loadError) {
    return (
      <div style={{ padding: '1.25rem' }}>
        <p className="alert alert-error">{loadError}</p>
        <button className="btn btn-secondary" onClick={() => navigate(-1)}>{t('common.back')}</button>
      </div>
    );
  }

  if (!rack) {
    return <div style={{ padding: '1.25rem' }}><p>{t('common.loading')}</p></div>;
  }

  const scannerStatusText = ios
    ? t('nfc.bottle.iosBulkInstructions')
    : !supported
      ? t('nfc.bottle.scanNotSupported')
      : scannerError ? t(scannerError)
      : scanning ? t('nfc.bottle.scanActive')
      : t('nfc.bottle.scanReady');

  const scannerStatusColor = ios || (!supported || scannerError)
    ? 'var(--color-text-muted)'
    : scanning ? 'var(--color-success)'
    : 'var(--color-text-muted)';

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <button className="btn-icon" onClick={() => navigate(-1)} aria-label={t('common.back')}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.2rem' }}>{t('nfc.bottle.auditTitle')}</h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>{rack.name}</p>
        </div>
      </div>

      <div style={{ padding: '0.5rem 0.75rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-sm)', marginBottom: '1.25rem', fontSize: '0.85rem', color: scannerStatusColor }}>
        📡 {scannerStatusText}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', fontSize: '0.8rem', fontWeight: 600 }}>
        <span style={{ color: 'var(--color-success)' }}>✓ {t('nfc.bottle.auditFound')}: {found.length}</span>
        <span style={{ color: 'var(--color-danger)' }}>✗ {t('nfc.bottle.auditMissing')}: {missing.length}</span>
        {orphans.length > 0 && <span style={{ color: 'var(--color-warning, orange)' }}>⚠ {t('nfc.bottle.auditOrphan')}: {orphans.length}</span>}
      </div>

      {missing.length > 0 && (
        <section style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '0.95rem', color: 'var(--color-danger)', marginBottom: '0.5rem' }}>
            {t('nfc.bottle.auditMissing')} ({missing.length})
          </h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {missing.map(e => (
              <li key={e.bottleId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.5rem', background: 'rgba(var(--color-danger-rgb, 220,53,69), 0.07)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}>
                <span>
                  {e.wineName || '—'}
                  {e.vintage ? ` · ${e.vintage}` : ''}
                  <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.25rem', fontSize: '0.75rem' }}>slot {e.position}</span>
                </span>
                <a href={`/cellars/${cellarId}/bottles/${e.bottleId}`} style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>
                  →
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {found.length > 0 && (
        <section style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '0.95rem', color: 'var(--color-success)', marginBottom: '0.5rem' }}>
            {t('nfc.bottle.auditFound')} ({found.length})
          </h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {found.map(e => (
              <li key={e.bottleId} style={{ padding: '0.4rem 0.5rem', background: 'rgba(var(--color-success-rgb, 25,135,84), 0.07)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}>
                ✓ {e.wineName || '—'}{e.vintage ? ` · ${e.vintage}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {orphans.length > 0 && (
        <section style={{ marginBottom: '1.25rem' }}>
          <h2 style={{ fontSize: '0.95rem', color: 'var(--color-warning, orange)', marginBottom: '0.5rem' }}>
            {t('nfc.bottle.auditOrphan')} ({orphans.length})
          </h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {orphans.map(e => (
              <li key={e.bottleId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.5rem', background: 'rgba(255,165,0, 0.08)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{e.bottleId}</span>
                <a href={`/cellars/${cellarId}/bottles/${e.bottleId}`} style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>
                  →
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {expected.length === 0 && (
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>{t('nfc.bottle.noBottlesScanned')}</p>
      )}

      <div style={{ marginTop: '1.5rem' }}>
        <button className="btn btn-primary" onClick={() => navigate(-1)}>
          {t('nfc.bottle.auditFinish')}
        </button>
      </div>
    </div>
  );
}

export default NfcInventoryAudit;
