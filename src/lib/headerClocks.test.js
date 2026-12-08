// Run with: node src/lib/headerClocks.test.js
import assert from 'node:assert/strict';

import { DEFAULT_CLOCKS, cityOf, normalizeClocks } from './headerClocks.js';

assert.deepEqual(normalizeClocks(null), DEFAULT_CLOCKS);
assert.deepEqual(normalizeClocks([{ timeZone: 'Nowhere/Fake' }, {}]), [
  { timeZone: 'Asia/Manila', label: 'Manila' },
  { timeZone: 'America/New_York', label: 'New York' },
], 'a bad zone falls back; a missing label becomes the city');
assert.deepEqual(normalizeClocks([{ timeZone: 'Asia/Tokyo', label: '  Tokyo office ' }])[0], {
  timeZone: 'Asia/Tokyo',
  label: 'Tokyo office',
});
assert.equal(cityOf('America/Los_Angeles'), 'Los Angeles');

console.log('headerClocks: all checks passed');
