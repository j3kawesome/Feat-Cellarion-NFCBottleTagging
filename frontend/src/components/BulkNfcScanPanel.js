import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { resolveNfcBottle } from '../api/bottles';
import { useNfcScanner } from '../hooks/useNfcScanner';
import { isIOSBrowser, supportsWebNfc } from '../utils/platformDetect';
import { readBulkSession, removeBulkId } from '../utils/nfcBulkSession';

/**
 * Shared NFC scanning UI used by:
 *  - The "Scan NFC" bulk action modal (merges into the existing bulk selection)
 *  - The dedicated /cellars/:id/nfc-scan page
 *  - The inventory audit page
 *
 * On Android (Web NFC): continuous NDEFReader.scan() loop via useNfcScanner.
 * On iOS: tap-each-tag flow via native Background Tag Reading + localStorage relay.
 *   Each tap sends the user to NfcBottleRedirect, which appends the bottleId to the
 *   session and navigates back. This panel reads the session on visibility changes.
 *
 * Props:
 *   active         — whether to run the scanner (true while panel is open/visible)
 *   onBottleAdded  — called with the resolved bottle object when a tag is scanned
 *   onRemove       — called with bottleId when the user removes a row
 *   scannedBottles — array of resolved bottle objects to display
 */
export default function BulkNfcScanPanel({ active, onBottleAdded, onRemove, scannedBottles = [] }) {
  const { t } = useTranslation();
  const { apiFetch } = useAuth();
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState(null);
  const ios = isIOSBrowser();

  // ── Android / Web NFC path ───────────────────────────────────────────────
  const handleTag = useCallback(async (bottleId) => {
    if (scannedBottles.some(b => b.bottleId === bottleId)) return;
    setResolving(true);
    setResolveError(null);
    try {
      const res = await resolveNfcBottle(apiFetch, bottleId);
      const data = await res.json();
      if (!res.ok) { setResolveError(data.error || t('nfc.bottle.bottleNotFound')); return; }
      onBottleAdded(data);
    } catch {
      setResolveError(t('nfc.networkError'));
    } finally {
      setResolving(false);
    }
  }, [apiFetch, onBottleAdded, scannedBottles, t]);

  const { supported, scanning, error: scannerError } = useNfcScanner({
    active: active && !ios,
    onTag: handleTag,
  });

  // ── iOS path: hydrate from localStorage when user returns from a tap ─────
  useEffect(() => {
    if (!ios || !active) return;

    const hydrate = () => {
      const session = readBulkSession();
      if (!session) return;
      // Resolve any new ids not yet in the displayed list
      const known = new Set(scannedBottles.map(b => b.bottleId));
      const fresh = session.ids.filter(id => !known.has(id));
      fresh.forEach(bottleId => {
        resolveNfcBottle(apiFetch, bottleId).then(async res => {
          const data = await res.json();
          if (res.ok) onBottleAdded(data);
        }).catch(() => {});
      });
    };

    hydrate();
    document.addEventListener('visibilitychange', hydrate);
    window.addEventListener('storage', hydrate);
    return () => {
      document.removeEventListener('visibilitychange', hydrate);
      window.removeEventListener('storage', hydrate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ios, active, apiFetch]);

  const handleRemove = (bottleId) => {
    if (ios) removeBulkId(bottleId);
    onRemove(bottleId);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  const renderStatus = () => {
    if (ios) {
      return (
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
          {t('nfc.bottle.iosBulkInstructions')}
        </p>
      );
    }
    if (!supportsWebNfc()) {
      return (
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
          {t('nfc.bottle.scanNotSupported')}
        </p>
      );
    }
    if (scannerError) return <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem' }}>{t(scannerError)}</p>;
    if (scanning)     return <p style={{ color: 'var(--color-success)', fontSize: '0.85rem' }}>{t('nfc.bottle.scanActive')}</p>;
    return <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{t('nfc.bottle.scanReady')}</p>;
  };

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        {renderStatus()}
        {resolveError && <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem' }}>{resolveError}</p>}
        {resolving && <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>{t('nfc.bottle.scanActive')}…</p>}
      </div>

      <div>
        <p style={{ fontSize: '0.8rem', fontWeight: 600, margin: '0 0 0.5rem', color: 'var(--color-text-muted)' }}>
          {t('nfc.bottle.scannedBottles')} ({scannedBottles.length})
        </p>
        {scannedBottles.length === 0 ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {t('nfc.bottle.noBottlesScanned')}
          </p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {scannedBottles.map(b => (
              <li
                key={b.bottleId}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.5rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem' }}
              >
                <span>
                  {b.wineName || '—'}
                  {b.vintage ? ` · ${b.vintage}` : ''}
                  {b.producer ? <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.25rem' }}>{b.producer}</span> : null}
                </span>
                <button
                  className="btn-icon"
                  onClick={() => handleRemove(b.bottleId)}
                  aria-label={t('nfc.bottle.removeFromList')}
                  style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--color-danger)' }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
