import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { resolveNfcBottle } from '../api/bottles';
import { readBulkSession, appendBulkId } from '../utils/nfcBulkSession';

function NfcBottleRedirect() {
  const { t } = useTranslation();
  const { bottleId } = useParams();
  const { apiFetch } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    // If there's an active iOS bulk-scan session, append this bottle to it
    // and return to the scan page instead of opening the bottle detail.
    const session = readBulkSession();
    if (session) {
      appendBulkId(bottleId);
      navigate(session.returnPath, { replace: true });
      return;
    }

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
  }, [bottleId, apiFetch, navigate, t]);

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1rem' }}>
        <p className="alert alert-error">{error}</p>
        <button className="btn btn-primary" onClick={() => navigate('/cellars', { replace: true })}>
          {t('nfc.goToCellars')}
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
      <p>{t('nfc.bottle.redirecting')}</p>
    </div>
  );
}

export default NfcBottleRedirect;
