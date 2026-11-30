const express = require('express');
const { generateWriteNfcShortcut } = require('../services/iosShortcuts');

const router = express.Router();

// GET /api/ios-shortcuts/link-nfc-tag.shortcut
// Public — the shortcut file contains no secrets.
// Returns a .shortcut plist that the Shortcuts app will import when tapped on iOS.
// The callback URL in the shortcut is derived from the request origin / FRONTEND_URL
// so a self-hosted install generates a file pointing at its own host.
router.get('/link-nfc-tag.shortcut', (req, res) => {
  const host =
    req.headers.origin ||
    process.env.FRONTEND_URL ||
    `${req.protocol}://${req.get('host')}`;

  const plist = generateWriteNfcShortcut(host.replace(/\/$/, ''));

  res.set('Content-Type', 'application/x-shortcut');
  res.set('Content-Disposition', 'attachment; filename="Cellarion-Link-NFC-Tag.shortcut"');
  res.send(plist);
});

module.exports = router;
