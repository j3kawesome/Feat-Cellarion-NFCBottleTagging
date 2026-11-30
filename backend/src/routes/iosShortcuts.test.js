/**
 * Tests for GET /api/ios-shortcuts/link-nfc-tag.shortcut
 *
 * Verifies:
 *  - Public endpoint (no auth required)
 *  - Correct Content-Type header
 *  - Valid XML plist in the body
 *  - Workflow contains the four expected action identifiers in order
 *  - Callback URL in the openurl action matches FRONTEND_URL env var
 */

const express = require('express');
const http = require('http');

// plist is used both by the service and to parse the response in assertions.
let plist;
try { plist = require('plist'); } catch { plist = null; }

const iosShortcutsRouter = require('./iosShortcuts');

function buildApp() {
  const app = express();
  app.use('/api/ios-shortcuts', iosShortcutsRouter);
  return app;
}

function getShortcut(app, path = '/api/ios-shortcuts/link-nfc-tag.shortcut', headers = {}) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      const req = http.request({ port, path, method: 'GET', headers }, (res) => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          server.close();
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf-8') });
        });
      });
      req.on('error', () => { server.close(); resolve({ status: 0 }); });
      req.end();
    });
  });
}

const EXPECTED_ACTIONS = [
  'is.workflow.actions.gettext',
  'is.workflow.actions.text.split',
  'is.workflow.actions.writenfc',
  'is.workflow.actions.openurl',
];

describe('GET /api/ios-shortcuts/link-nfc-tag.shortcut', () => {
  test('returns 200 without authentication', async () => {
    const { status } = await getShortcut(buildApp());
    expect(status).toBe(200);
  });

  test('Content-Type is application/x-shortcut', async () => {
    const { headers } = await getShortcut(buildApp());
    expect(headers['content-type']).toMatch(/application\/x-shortcut/);
  });

  test('Content-Disposition suggests correct filename', async () => {
    const { headers } = await getShortcut(buildApp());
    expect(headers['content-disposition']).toContain('Cellarion-Link-NFC-Tag.shortcut');
  });

  test('body is parseable plist XML', () => {
    if (!plist) return; // skip if plist package not installed yet
    return getShortcut(buildApp()).then(({ body }) => {
      expect(() => plist.parse(body)).not.toThrow();
    });
  });

  test('workflow contains the four expected actions in order', () => {
    if (!plist) return;
    return getShortcut(buildApp()).then(({ body }) => {
      const workflow = plist.parse(body);
      const identifiers = (workflow.WFWorkflowActions || []).map(a => a.WFWorkflowActionIdentifier);
      expect(identifiers).toEqual(EXPECTED_ACTIONS);
    });
  });

  test('callback URL in openurl action uses FRONTEND_URL env', () => {
    if (!plist) return;
    const original = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'https://test.example.com';
    return getShortcut(buildApp()).then(({ body }) => {
      process.env.FRONTEND_URL = original;
      const workflow = plist.parse(body);
      const actions = workflow.WFWorkflowActions || [];
      const openUrl = actions.find(a => a.WFWorkflowActionIdentifier === 'is.workflow.actions.openurl');
      expect(openUrl).toBeDefined();
      const urlStr = openUrl.WFWorkflowActionParameters?.WFURLActionURL?.Value?.string || '';
      expect(urlStr).toContain('https://test.example.com');
      expect(urlStr).toContain('/nfc/written/');
    });
  });

  test('callback URL uses request Origin header when present', () => {
    if (!plist) return;
    return getShortcut(buildApp(), '/api/ios-shortcuts/link-nfc-tag.shortcut', {
      origin: 'https://my-cellar.example.org',
    }).then(({ body }) => {
      const workflow = plist.parse(body);
      const actions = workflow.WFWorkflowActions || [];
      const openUrl = actions.find(a => a.WFWorkflowActionIdentifier === 'is.workflow.actions.openurl');
      const urlStr = openUrl?.WFWorkflowActionParameters?.WFURLActionURL?.Value?.string || '';
      expect(urlStr).toContain('https://my-cellar.example.org');
    });
  });
});
