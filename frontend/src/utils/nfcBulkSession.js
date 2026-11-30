/**
 * localStorage relay that lets the iOS tap-each-tag-then-return bulk-scan
 * flow accumulate a list across multiple Safari navigation cycles.
 *
 * Session lifecycle:
 *   startBulkSession  — set by NfcBulkScan / NfcInventoryAudit on mount
 *   appendBulkId      — called by NfcBottleRedirect when it sees an active session
 *   removeBulkId      — called by the scan panel's × button
 *   endBulkSession    — called on Done / unmount
 *   readBulkSession   — called by any consumer; returns null if stale / absent
 *
 * TTL: 10 minutes. A stale session is cleared on read so a stale tap
 * delivers the user to the bottle detail instead of a gone scan session.
 */

const KEY = 'cellarion_nfc_bulk';
const TTL_MS = 10 * 60 * 1000;

export function startBulkSession({ cellarId, returnPath }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      cellarId,
      ids: [],
      startedAt: Date.now(),
      returnPath,
    }));
  } catch {}
}

export function readBulkSession() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (Date.now() - session.startedAt > TTL_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function appendBulkId(bottleId) {
  try {
    const session = readBulkSession();
    if (!session) return false;
    if (!session.ids.includes(bottleId)) {
      session.ids = [...session.ids, bottleId];
      localStorage.setItem(KEY, JSON.stringify(session));
    }
    return true;
  } catch {
    return false;
  }
}

export function removeBulkId(bottleId) {
  try {
    const session = readBulkSession();
    if (!session) return;
    session.ids = session.ids.filter(id => id !== bottleId);
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {}
}

export function endBulkSession() {
  try { localStorage.removeItem(KEY); } catch {}
}
