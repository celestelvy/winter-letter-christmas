import assert from 'node:assert/strict';
import test from 'node:test';
import { christmasCountdown } from '../src/ui/ChristmasCountdown.js';

test('counts down to December 25 in local time and rolls over at midnight', () => {
  assert.deepEqual(christmasCountdown(new Date(2026, 11, 5, 0, 0, 0)), { days: 20, hours: 0, minutes: 0, seconds: 0, year: 2026, isChristmas: false });
  assert.deepEqual(christmasCountdown(new Date(2026, 11, 24, 23, 59, 59)), { days: 0, hours: 0, minutes: 0, seconds: 1, year: 2026, isChristmas: false });
  assert.deepEqual(christmasCountdown(new Date(2026, 11, 25, 14)), { days: 0, hours: 0, minutes: 0, seconds: 0, year: 2026, isChristmas: true });
});

test('December 26 starts the next Christmas countdown without negative values', () => {
  const value = christmasCountdown(new Date(2026, 11, 26));
  assert.equal(value.year, 2027);
  assert.equal(value.isChristmas, false);
  assert.ok(value.days >= 363 && value.days <= 365);
  assert.ok(value.hours >= 0 && value.hours < 24);
});
