import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { resolveNfcBottle, updateBottle } from '../api/bottles';
import { readBulkSession, appendBulkId } from '../utils/nfcBulkSession';

/**
 * /nfc/bottle/:bottleId
 *
 * Handles three cases depending on query params and localStorage state:
 *
 *   ?linked=1  — iOS Shortcut callback after writing a tag. Saves rfidTag on
 *                the bottle then navigates to the bottle detail with a notice.
 *
 *   (active bulk session)  — iOS tap during a bulk scan. Appends bottleId to
 *                the session and returns to the scan page.
 *
 *   (default)  — Normal tag tap. Resolves the bottle and navigates to its
 *                detail page.
 */
function NfcBottleRedirect() {
  const { t } = useTranslation();
  const { bottleId } = useParams();
  const [searchParams] = useSearchParams();
  const { apiFetch } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  const isLinkedCallback = searchParams.get('linked') === '1';

  useEffect(() => {
    // ── Case 1: iOS Shortcut write-callback ─────────────────────────────
    if (isLinkedCallback) {
      let cancelled = false;
      (async () => {
        try {
          // Save the rfidTag (bottleId is used as the tag value, same as Android)
          const saveRes = await updateBottle(apiFetch, bottleId, { rfidTag: bottleId });
          if (!saveRes.ok) {
            const data = await saveRes.json().catch(() => ({}));
            if (!cancelled) setError(data.error || t('nfc.networkError'));
            return;
          }
          // Resolve cellarId for the redirect
          const resolveRes = await resolveNfcBottle(apiFetch, bottleId);
          const resolved = await resolveRes.json().catch(() => ({}));
          if (!cancelled) {
            if (resolveRes.ok) {
              navigate(
                `/cellars/${resolved.cellarId}/bottles/${bottleId}`,
                { replace: true, state: { nfcTagLinked: true } }
              );
            } else {
              navigate('/cellars', { replace: true });
            }
          }
        } catch {
          if (!cancelled) setError(t('nfc.networkError'));
        }
      })();
      return () => { cancelled = true; };
    }

    // ── Case 2: active iOS bulk-scan session ─────────────────────────────
    const session = readBulkSession();
    if (session) {
      appendBulkId(bottleId);
      navigate(session.returnPath, { replace: true });
      return;
    }

    // ── Case 3: normal single-bottle tag tap ─────────────────────────────
    let cancelled = false;
    (async () => {
      try {
        const res = await resolveNfcBottle(apiFetch, bottleId);
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(data.error || t('nfc.bottle.bottleNotFound'));
          return;
        }
        if (!cancelled) {
          navigate(`/cellars/${data.cellarId}/bottles/${data.bottleId}`, { replace: true });
        }
      } catch {
        if (!cancelled) setError(t('nfc.networkError'));
      }
    })();
    return () => { cancelled = true; };
  }, [bottleId, isLinkedCallback, apiFetch, navigate, t]);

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
      <p>{isLinkedCallback ? t('nfc.bottle.iosSaving') : t('nfc.bottle.redirecting')}</p>
    </div>
  );
}

export default NfcBottleRedirect;
