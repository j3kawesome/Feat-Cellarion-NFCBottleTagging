import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import SITE_URL from '../config/siteUrl';

/**
 * /settings/ios-shortcuts
 *
 * One-time iOS Shortcut install guide. Three steps:
 *   1. Enable "Allow Untrusted Shortcuts" in iOS Settings
 *   2. Install the Shortcut (taps /api/ios-shortcuts/link-nfc-tag.shortcut)
 *   3. Try it on a bottle
 *
 * Linked from NfcBottleLinkModal (iOS branch) and the Settings page.
 */
function IosShortcutsSetup() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shortcutUrl = `${SITE_URL || ''}/api/ios-shortcuts/link-nfc-tag.shortcut`;

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <button className="btn-icon" onClick={() => navigate(-1)} aria-label={t('common.back')}>←</button>
        <h1 style={{ margin: 0, fontSize: '1.3rem' }}>{t('nfc.bottle.iosSetupTitle')}</h1>
      </div>

      <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
        {t('nfc.bottle.iosSetupIntro')}
      </p>

      {/* Step 1 */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
          {t('nfc.bottle.iosStep1Title')}
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
          {t('nfc.bottle.iosUntrustedToggle')}
        </p>
      </div>

      {/* Step 2 */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
          {t('nfc.bottle.iosStep2Title')}
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)', marginBottom: '0.75rem' }}>
          {t('nfc.bottle.iosStep2Body')}
        </p>
        <a
          href={shortcutUrl}
          className="btn btn-primary"
          style={{ display: 'inline-block' }}
        >
          📲 {t('nfc.bottle.iosInstall')}
        </a>
      </div>

      {/* Step 3 */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
          {t('nfc.bottle.iosStep3Title')}
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
          {t('nfc.bottle.iosStep3Body')}
        </p>
      </div>

      {/* NFC reading note */}
      <div style={{ padding: '0.75rem 1rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
        📡 {t('nfc.bottle.iosNfcBackgroundOnly')}
      </div>
    </div>
  );
}

export default IosShortcutsSetup;
