/**
 * Tests for GET /api/ios-shortcuts/link-nfc-tag.shortcut
 */

const express = require('express');
const http = require('http');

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
    if (!plist) return;
    return getShortcut(buildApp()).then(({ body }) => {
      expect(() => plist.parse(body)).not.toThrow();
    });
  });

  test('workflow contains exactly the two expected actions in order', () => {
    if (!plist) return;
    return getShortcut(buildApp()).then(({ body }) => {
      const workflow = plist.parse(body);
      const identifiers = (workflow.WFWorkflowActions || []).map(a => a.WFWorkflowActionIdentifier);
      expect(identifiers).toEqual(EXPECTED_ACTIONS);
    });
  });

  test('writenfc action references ExtensionInput', () => {
    if (!plist) return;
    return getShortcut(buildApp()).then(({ body }) => {
      const workflow = plist.parse(body);
      const writeAction = workflow.WFWorkflowActions.find(
        a => a.WFWorkflowActionIdentifier === 'is.workflow.actions.writenfc'
      );
      expect(writeAction).toBeDefined();
      const payload = writeAction.WFWorkflowActionParameters?.WFNFCPayload;
      expect(payload?.Value?.Type).toBe('ExtensionInput');
    });
  });

  test('openurl action URL contains ?linked=1', () => {
    if (!plist) return;
    return getShortcut(buildApp()).then(({ body }) => {
      const workflow = plist.parse(body);
      const openAction = workflow.WFWorkflowActions.find(
        a => a.WFWorkflowActionIdentifier === 'is.workflow.actions.openurl'
      );
      expect(openAction).toBeDefined();
      const urlStr = openAction.WFWorkflowActionParameters?.WFURLActionURL?.Value?.string || '';
      expect(urlStr).toContain('?linked=1');
    });
  });
});
