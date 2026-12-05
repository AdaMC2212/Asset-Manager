const { stubModule } = require('./register.cjs');
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');

let calls = 0;
let failure = false;
stubModule('../app/actions.ts', {
  getMoneyManagerData: async () => {
    calls++;
    if (failure) throw new Error('Sheets unavailable');
  },
});
const { GET } = require('../app/api/cron/auto-debits/route.ts');

const request = (token) => new Request('https://example.com/api/cron/auto-debits', {
  headers: token ? { authorization: `Bearer ${token}` } : {},
});

afterEach(() => {
  delete process.env.CRON_SECRET;
  delete process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  calls = 0;
  failure = false;
});

test('cron refuses requests without the configured secret', async () => {
  process.env.GOOGLE_SERVICE_ACCOUNT_KEY = 'test-only';
  assert.equal((await GET(request())).status, 401);
  process.env.CRON_SECRET = 'correct-secret';
  assert.equal((await GET(request('wrong-secret'))).status, 401);
  assert.equal(calls, 0);
});

test('cron requires Sheets credentials before processing', async () => {
  process.env.CRON_SECRET = 'correct-secret';
  assert.equal((await GET(request('correct-secret'))).status, 503);
  assert.equal(calls, 0);
});

test('cron processes due rules and reports failures', async () => {
  process.env.CRON_SECRET = 'correct-secret';
  process.env.GOOGLE_SERVICE_ACCOUNT_KEY = 'test-only';
  assert.equal((await GET(request('correct-secret'))).status, 200);
  assert.equal(calls, 1);
  failure = true;
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal((await GET(request('correct-secret'))).status, 500);
  } finally {
    console.error = originalError;
  }
  assert.equal(calls, 2);
});
