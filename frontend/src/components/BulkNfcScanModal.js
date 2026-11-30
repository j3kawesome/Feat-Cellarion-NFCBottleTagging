import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import BulkNfcScanPanel from './BulkNfcScanPanel';

/**
 * Modal wrapper used by BottlesList's "Scan NFC" bulk action.
 * The user scans bottles via NFC; on "Add to Selection" the caller receives
 * the array of bottleIds to merge into their existing selection, then can
 * apply any existing bulk action (Move, Consume, etc.) as normal.
 *
 * Props:
 *   onClose         — close without adding anything
 *   onAddToSelection(bottleIds: string[]) — called with scanned bottle IDs
 */
export default function BulkNfcScanModal({ onClose, onAddToSelection }) {
  const { t } = useTranslation();
  const [scannedBottles, setScannedBottles] = useState([]);

  const handleBottleAdded = (bottle) => {
    setScannedBottles(prev => {
      if (prev.some(b => b.bottleId === bottle.bottleId)) return prev;
      return [...prev, bottle];
    });
  };

  const handleRemove = (bottleId) => {
    setScannedBottles(prev => prev.filter(b => b.bottleId !== bottleId));
  };

  return (
    <Modal
      onClose={onClose}
      title={t('nfc.bottle.bulkScanTitle')}
    >
      <BulkNfcScanPanel
        active
        onBottleAdded={handleBottleAdded}
        onRemove={handleRemove}
        scannedBottles={scannedBottles}
      />
      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem', justifyContent: 'flex-end' }}>
        <button className="btn btn-secondary" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          className="btn btn-primary"
          disabled={scannedBottles.length === 0}
          onClick={() => onAddToSelection(scannedBottles.map(b => b.bottleId))}
        >
          {t('nfc.bottle.addToSelection')} ({scannedBottles.length})
        </button>
      </div>
    </Modal>
  );
}
