import test from 'node:test';
import assert from 'node:assert/strict';
import { formatShopTime } from '../apps/alexa-simulator/public/shop-time.js';
import { formatShopTime as serviceTime } from '../packages/domain/dist/index.js';

test('shop cards and service summaries use the same Pacific instant across DST', () => {
  for (const [instant, expected] of [
    ['2026-12-14T17:00:00Z', 'Dec 14, 2026, 9:00 AM PST'],
    ['2026-07-14T16:00:00Z', 'Jul 14, 2026, 9:00 AM PDT'],
    ['2026-03-08T09:59:00Z', 'Mar 8, 2026, 1:59 AM PST'],
    ['2026-03-08T10:00:00Z', 'Mar 8, 2026, 3:00 AM PDT'],
    ['2026-11-01T08:30:00Z', 'Nov 1, 2026, 1:30 AM PDT'],
    ['2026-11-01T09:30:00Z', 'Nov 1, 2026, 1:30 AM PST']
  ]) {
    assert.equal(formatShopTime(instant), expected);
    assert.equal(serviceTime(instant), expected);
  }
  assert.equal(formatShopTime(null), '—');
});
