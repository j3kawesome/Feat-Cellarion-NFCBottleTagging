import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { updateBottle, resolveNfcBottle } from '../api/bottles';

/**
 * /nfc/written/:bottleId
 *
 * Landing page opened by the iOS "Cellarion Link NFC Tag" Shortcut after it
 * successfully writes the NFC tag. Saves rfidTag to the backend and redirects
 * to the bottle detail page. This is the confirmation step in the write flow:
 *
 *   iOS Shortcut writes tag → opens /nfc/written/<bottleId> in Safari
 *   → this page calls PUT /api/bottles/:id { rfidTag: bottleId }
 *   → on success: navigate to the bottle detail with a "Tag linked" notice
 *   → on 409: show friendly collision message
 */
function NfcWriteConfirm() {
  const { t } = useTranslation();
  const { bottleId } = useParams();
  const { apiFetch } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Save the rfidTag
        const saveRes = await updateBottle(apiFetch, bottleId, { rfidTag: bottleId });
        if (!saveRes.ok) {
          const data = await saveRes.json().catch(() => ({}));
          if (!cancelled) setError(data.error || t('nfc.networkError'));
          setBusy(false);
          return;
        }

        // Resolve cellarId so we can navigate to the bottle detail
        const resolveRes = await resolveNfcBottle(apiFetch, bottleId);
        const resolved = await resolveRes.json().catch(() => ({}));
        if (!cancelled) {
          if (resolveRes.ok) {
            navigate(
              `/cellars/${resolved.cellarId}/bottles/${bottleId}`,
              { replace: true, state: { nfcTagLinked: true } }
            );
          } else {
            // rfidTag was saved; just go to cellars if we can't resolve
            navigate('/cellars', { replace: true });
          }
        }
      } catch {
        if (!cancelled) { setError(t('nfc.networkError')); setBusy(false); }
      }
    })();
    return () => { cancelled = true; };
  }, [bottleId, apiFetch, navigate, t]);

  if (error) {
    const isConflict = error.includes('already linked');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1rem', padding: '1.5rem', textAlign: 'center' }}>
        <p className="alert alert-error">{error}</p>
        {isConflict && (
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
            {t('nfc.bottle.iosConflictHint')}
          </p>
        )}
        <button className="btn btn-primary" onClick={() => navigate('/cellars', { replace: true })}>
          {t('nfc.goToCellars')}
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
      <p>{busy ? t('nfc.bottle.iosSaving') : t('nfc.writeSuccess')}</p>
    </div>
  );
}

export default NfcWriteConfirm;
