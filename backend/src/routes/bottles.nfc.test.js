/**
 * IDOR tests for GET /api/bottles/nfc/:id
 *
 * WHY THIS TEST EXISTS:
 * The NFC resolve endpoint returns { bottleId, cellarId, wineName, ... } for a
 * bottle ID written to an NFC sticker. Without the ownership gate, any
 * authenticated user could resolve an arbitrary bottle ID to its cellar linkage.
 * The fix requires the requester to hold a role in the bottle's cellar and
 * answers 404 — identical to a nonexistent bottle — otherwise, so this endpoint
 * is not an existence oracle. This suite pins that contract: member
 * (owner/editor/viewer) → 200, non-member → the same 404 body as a missing
 * bottle.
 *
 * Models are mocked so no MongoDB is needed.
 */

process.env.JWT_SECRET = 'test-secret';

jest.mock('../services/search', () => ({ indexWine: jest.fn(), getIsAvailable: jest.fn(() => false) }));
jest.mock('../services/audit', () => ({ logAudit: jest.fn() }));
jest.mock('../services/embeddingJob', () => ({ embedSinglePair: jest.fn().mockResolvedValue(undefined), reembedActiveVintages: jest.fn() }));
jest.mock('../services/enrichmentJob', () => ({ enrichWineById: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/restockChecker', () => ({ checkRestockAlerts: jest.fn(), checkOnConsume: jest.fn(), checkRestockGap: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/imageProcessor', () => ({ unlinkImageFiles: jest.fn() }));
jest.mock('../services/priceWarnings', () => ({ gatherPriceWarnings: jest.fn().mockResolvedValue([]) }));
jest.mock('../services/communityPrice', () => ({ getCurrentRelease: jest.fn().mockResolvedValue(null) }));
jest.mock('../services/wineVisibility', () => ({ findVisibleWine: jest.fn() }));
jest.mock('../services/rackOps', () => ({ moveBottleToCellar: jest.fn(), MOVE_MIN_ROLE: 'editor', findMoveDestination: jest.fn() }));
jest.mock('../services/bottleOps', () => ({
  addBottle: jest.fn(),
  validateBottleCommitFields: jest.fn(() => ({})),
  updateBottleFields: jest.fn(),
  consumeBottle: jest.fn(),
  restoreBottle: jest.fn(),
  removeBottleCascade: jest.fn(),
  openBottle: jest.fn(),
  pourFromBottle: jest.fn(),
  closeBottle: jest.fn(),
  markArrived: jest.fn(),
  changeBottleWine: jest.fn(),
  UPDATABLE_FIELDS: [],
}));
jest.mock('../services/wineCommit', () => ({ resolveOrMintWine: jest.fn() }));
jest.mock('../services/nonWineOps', () => ({ applyOtherCategoryAfterAdd: jest.fn().mockResolvedValue(null) }));
jest.mock('../services/dataVersion', () => ({ getDataVersion: jest.fn(() => 1) }));
jest.mock('../services/bottleTrash', () => ({ TRASH_DAYS: 30, trashBottle: jest.fn() }));
jest.mock('../services/bottleListQuery', () => ({ queryUserBottles: jest.fn() }));
jest.mock('../services/bottleImageUrls', () => ({ attachBottleImageUrls: jest.fn(async (b) => b) }));
jest.mock('../services/sweetnessCategory', () => ({ attachSweetnessCategoriesIfReadable: jest.fn(async (b) => b) }));
jest.mock('../services/insightsService', () => ({ buildCaseJourneys: jest.fn() }));
jest.mock('../services/personalData', () => ({ createEntry: jest.fn(), ENTRIES_PER_TARGET: 50 }));
jest.mock('../utils/exchangeRates', () => ({ getSnapshotForDate: jest.fn().mockResolvedValue(null) }));
jest.mock('../utils/vintageProfile', () => ({ ensurePendingVintageProfile: jest.fn() }));
jest.mock('../models/Cellar', () => ({ findById: jest.fn(), findOne: jest.fn() }));
jest.mock('../models/WineDefinition', () => ({ findById: jest.fn() }));
jest.mock('../models/Rack', () => ({ findOne: jest.fn(), updateMany: jest.fn(), exists: jest.fn() }));
jest.mock('../models/CellarLayout', () => ({ findOne: jest.fn() }));
jest.mock('../models/Country', () => ({}));
jest.mock('../models/Region', () => ({}));
jest.mock('../models/Grape', () => ({}));
jest.mock('../models/WineVintageProfile', () => ({ find: jest.fn() }));
jest.mock('../models/PriceTrackingRequest', () => ({}));
jest.mock('../models/PriceTrackingSkip', () => ({}));
jest.mock('../models/BottleImage', () => ({ find: jest.fn(), findOne: jest.fn(), findById: jest.fn() }));
jest.mock('../models/WineRequest', () => ({}));
jest.mock('../models/User', () => ({ exists: jest.fn().mockResolvedValue(true) }));
jest.mock('../models/Bottle', () => ({ findById: jest.fn(), find: jest.fn() }));

const express = require('express');
const http = require('http');
const jwt = require('jsonwebtoken');
const Bottle = require('../models/Bottle');
const Cellar = require('../models/Cellar');

const OWNER_ID   = '64b000000000000000000001';
const MEMBER_ID  = '64b000000000000000000002';
const STRANGER_ID = '64b000000000000000000003';
const BOTTLE_ID  = '64b0000000000000000000aa';
const CELLAR_ID  = '64b0000000000000000000bb';
const WINE_NAME  = 'Château Margaux';

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/bottles', require('./bottles'));
  return app;
}

function makeReq(app, method, url, headers = {}) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      const req = http.request({ port, path: url, method, headers }, (res) => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          server.close();
          const body = Buffer.concat(chunks).toString();
          resolve({ status: res.statusCode, body: body ? JSON.parse(body) : null });
        });
      });
      req.on('error', () => { server.close(); resolve({ status: 0 }); });
      req.end();
    });
  });
}

const tokenFor = (id) =>
  jwt.sign({ id, roles: ['user'] }, 'test-secret', { algorithm: 'HS256', expiresIn: '1h' });

function mockBottleFound(override = {}) {
  const doc = {
    _id: BOTTLE_ID,
    cellar: CELLAR_ID,
    vintage: '2018',
    status: 'active',
    wineDefinition: { name: WINE_NAME, producer: 'Margaux' },
    ...override,
  };
  Bottle.findById.mockReturnValue({
    select: jest.fn().mockReturnValue({
      populate: jest.fn().mockResolvedValue(doc),
    }),
  });
}

function mockBottleMissing() {
  Bottle.findById.mockReturnValue({
    select: jest.fn().mockReturnValue({
      populate: jest.fn().mockResolvedValue(null),
    }),
  });
}

function mockCellar(doc) {
  Cellar.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(doc),
  });
}

beforeEach(() => jest.clearAllMocks());

describe('GET /api/bottles/nfc/:id ownership gate', () => {
  test('cellar owner resolves their own bottle → 200 with bottleId/cellarId', async () => {
    mockBottleFound();
    mockCellar({ _id: CELLAR_ID, user: OWNER_ID, members: [], deletedAt: null });

    const { status, body } = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(OWNER_ID)}`,
    });

    expect(status).toBe(200);
    expect(body.bottleId).toBe(BOTTLE_ID);
    expect(body.cellarId).toBe(CELLAR_ID);
    expect(body.wineName).toBe(WINE_NAME);
    expect(body.vintage).toBe('2018');
  });

  test('cellar member (viewer) resolves the bottle → 200', async () => {
    mockBottleFound();
    mockCellar({
      _id: CELLAR_ID,
      user: OWNER_ID,
      members: [{ user: MEMBER_ID, role: 'viewer' }],
      deletedAt: null,
    });

    const { status, body } = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(MEMBER_ID)}`,
    });

    expect(status).toBe(200);
    expect(body.cellarId).toBe(CELLAR_ID);
  });

  test('authenticated NON-member gets 404 — not the cellar linkage', async () => {
    mockBottleFound();
    mockCellar({ _id: CELLAR_ID, user: OWNER_ID, members: [], deletedAt: null });

    const { status, body } = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(STRANGER_ID)}`,
    });

    expect(status).toBe(404);
    expect(body).toEqual({ error: 'Bottle not found' });
    expect(body.cellarId).toBeUndefined();
  });

  test('non-member 404 is byte-identical to the missing-bottle 404 (no existence oracle)', async () => {
    mockBottleFound();
    mockCellar({ _id: CELLAR_ID, user: OWNER_ID, members: [], deletedAt: null });
    const denied = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(STRANGER_ID)}`,
    });

    mockBottleMissing();
    const missing = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(STRANGER_ID)}`,
    });

    expect(denied.status).toBe(missing.status);
    expect(denied.body).toEqual(missing.body);
  });

  test('bottle in a soft-deleted cellar → 404 even for the owner', async () => {
    mockBottleFound();
    mockCellar({ _id: CELLAR_ID, user: OWNER_ID, members: [], deletedAt: new Date() });

    const { status } = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`, {
      authorization: `Bearer ${tokenFor(OWNER_ID)}`,
    });

    expect(status).toBe(404);
  });

  test('invalid ObjectId → 400', async () => {
    const { status, body } = await makeReq(buildApp(), 'GET', '/api/bottles/nfc/not-an-id', {
      authorization: `Bearer ${tokenFor(OWNER_ID)}`,
    });

    expect(status).toBe(400);
    expect(body).toEqual({ error: 'Invalid ID' });
  });

  test('unauthenticated request → 401', async () => {
    const { status } = await makeReq(buildApp(), 'GET', `/api/bottles/nfc/${BOTTLE_ID}`);
    expect(status).toBe(401);
  });
});
