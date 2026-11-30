import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DialogBox from './DialogBox';
import { supportsWebNfc, isIOSBrowser } from '../utils/platformDetect';

/**
 * Link a bottle to an NFC tag. On a device that supports Web NFC, the bottle's
 * URL is written to the tag; elsewhere the dialog shows the URL for manual
 * writing and lets the user mark it as linked.
 *
 * Props:
 *   bottle   — bottle object with _id and optional rfidTag
 *   onSave   — called with (rfidTag: string): bottle._id to link, '' to unlink
 *   onCancel — close the modal without saving
 */
export default function NfcBottleLinkModal({ bottle, onSave, onCancel }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState('idle'); // idle | writing | success | error
  const [errorMsg, setErrorMsg] = useState('');
  const webNfc = supportsWebNfc();
  const iosDevice = isIOSBrowser();

  const nfcUrl = `${window.location.origin}/nfc/bottle/${bottle?._id}`;
  // shortcuts:// URL that runs the installed Shortcut with the bottle URL as input.
  const shortcutLaunchUrl = `shortcuts://run-shortcut?name=${encodeURIComponent('Cellarion Link NFC Tag')}&input=text&text=${encodeURIComponent(nfcUrl)}`;

  const handleWrite = async () => {
    if (!webNfc) return;
    setStatus('writing');
    setErrorMsg('');
    try {
      const reader = new window.NDEFReader();
      await reader.write({ records: [{ recordType: 'url', data: nfcUrl }] });
      setStatus('success');
      onSave(bottle._id);
    } catch (err) {
      setStatus('error');
      setErrorMsg(err.message || t('nfc.writeFailed'));
    }
  };

  const handleUnlink = () => onSave('');

  return (
    <div className="slot-modal-overlay" onClick={onCancel}>
      <DialogBox
        className="slot-modal"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 400 }}
        onClose={onCancel}
        label={t('nfc.bottle.linkTitle')}
      >
        <div className="slot-popup-header">
          <span className="slot-popup-title">{t('nfc.bottle.linkTitle')}</span>
          <button className="slot-popup-close" onClick={onCancel} aria-label="Close">&times;</button>
        </div>
        <div style={{ padding: '1rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', margin: '0 0 1rem' }}>
            {t('nfc.bottle.linkDescription')}
          </p>

          {bottle?.rfidTag && (
            <div style={{ padding: '0.5rem 0.75rem', background: 'rgba(var(--color-primary-rgb), 0.08)', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', fontSize: '0.85rem' }}>
              {t('nfc.bottle.currentlyLinked')}
            </div>
          )}

          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', wordBreak: 'break-all', marginBottom: '1rem', padding: '0.5rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-sm)' }}>
            <strong>URL:</strong> {nfcUrl}
          </div>

          {webNfc ? (
            /* ── Android Chrome / Web NFC ──────────────────────────── */
            <>
              <button
                className="btn btn-primary"
                onClick={handleWrite}
                disabled={status === 'writing'}
                style={{ width: '100%', marginBottom: '0.5rem' }}
              >
                {status === 'writing' ? t('nfc.writing') : t('nfc.writeToTag')}
              </button>
              {status === 'success' && (
                <p style={{ color: 'var(--color-success)', fontSize: '0.85rem', margin: '0.5rem 0 0' }}>
                  {t('nfc.writeSuccess')}
                </p>
              )}
              {status === 'error' && (
                <p style={{ color: 'var(--color-danger)', fontSize: '0.85rem', margin: '0.5rem 0 0' }}>
                  {errorMsg}
                </p>
              )}
            </>
          ) : iosDevice ? (
            /* ── iOS: use the Shortcuts app ───────────────────────── */
            <div style={{ fontSize: '0.85rem' }}>
              <p style={{ margin: '0 0 0.75rem' }}>{t('nfc.bottle.iosWriteTagInstructions')}</p>
              <a
                href={shortcutLaunchUrl}
                className="btn btn-primary"
                style={{ display: 'block', textAlign: 'center', marginBottom: '0.75rem' }}
              >
                {t('nfc.bottle.iosLinkViaShortcut')}
              </a>
              <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                {t('nfc.bottle.iosNoShortcut')}{' '}
                <Link to="/settings/ios-shortcuts" onClick={onCancel} style={{ color: 'var(--color-primary)' }}>
                  {t('nfc.bottle.iosInstall')}
                </Link>
              </p>
            </div>
          ) : (
            /* ── Desktop / other browser: manual fallback ─────────── */
            <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>{t('nfc.notSupported')}</p>
              <p style={{ margin: 0 }}>{t('nfc.bottle.manualInstructions')}</p>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
            {bottle?.rfidTag && (
              <button className="btn btn-danger btn-small" onClick={handleUnlink}>
                {t('nfc.unlink')}
              </button>
            )}
            {!webNfc && !iosDevice && !bottle?.rfidTag && (
              <button className="btn btn-primary btn-small" onClick={() => onSave(bottle._id)}>
                {t('nfc.markAsLinked')}
              </button>
            )}
          </div>
        </div>
      </DialogBox>
    </div>
  );
}
