import { useEffect, useRef, useState } from 'react';
import { supportsWebNfc } from '../utils/platformDetect';

const DEBOUNCE_MS = 1500;

/**
 * Continuous NFC tag reader using the Web NFC API (NDEFReader.scan).
 * Calls onTag(bottleId) whenever a new tag is tapped, debouncing repeated
 * reads of the same tag within DEBOUNCE_MS milliseconds.
 *
 * URL format written by NfcBottleLinkModal: https://…/nfc/bottle/<bottleId>
 * The last path segment is extracted as the bottle ID.
 *
 * Usage:
 *   const { supported, scanning, error } = useNfcScanner({ active, onTag });
 *
 * Returns:
 *   supported — true when NDEFReader is available (Android Chrome; false on iOS/desktop)
 *   scanning  — true once NDEFReader.scan() has been called successfully
 *   error     — string message if permission denied or NFC unavailable, null otherwise
 */
export function useNfcScanner({ active, onTag }) {
  const supported = supportsWebNfc();
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const lastTagRef = useRef(null);   // { id: string, at: number }
  const readerRef = useRef(null);
  const onTagRef = useRef(onTag);
  useEffect(() => { onTagRef.current = onTag; }, [onTag]);

  useEffect(() => {
    if (!active || !supported) return;

    let aborted = false;
    const reader = new window.NDEFReader();
    readerRef.current = reader;

    (async () => {
      try {
        await reader.scan();
        if (!aborted) setScanning(true);
      } catch (err) {
        if (!aborted) {
          if (err.name === 'NotAllowedError') {
            setError('nfc.bottle.scanPermissionDenied');
          } else {
            setError('nfc.bottle.scanNotSupported');
          }
        }
        return;
      }

      reader.onreading = (event) => {
        if (aborted) return;
        for (const record of event.message.records) {
          if (record.recordType !== 'url') continue;
          const decoder = new TextDecoder();
          const url = decoder.decode(record.data);
          const match = url.match(/\/nfc\/bottle\/([^/?#]+)/);
          if (!match) continue;
          const bottleId = match[1];
          const now = Date.now();
          if (lastTagRef.current?.id === bottleId && now - lastTagRef.current.at < DEBOUNCE_MS) continue;
          lastTagRef.current = { id: bottleId, at: now };
          onTagRef.current(bottleId);
          break;
        }
      };
    })();

    return () => {
      aborted = true;
      setScanning(false);
      setError(null);
      readerRef.current = null;
    };
  }, [active, supported]);

  return { supported, scanning, error };
}
