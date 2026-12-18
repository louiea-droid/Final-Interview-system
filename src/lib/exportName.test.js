// Run with: node src/lib/exportName.test.js
import assert from 'node:assert/strict';

import { exportFileName } from './exportName.js';

// named by the local date, zero-padded
assert.equal(exportFileName(new Date(2026, 10, 10, 23, 59)), 'board-2026-11-10.png');
assert.equal(exportFileName(new Date(2027, 0, 5, 0, 1)), 'board-2027-01-05.png');

// the Welcome board's picture is told apart by a prefix
assert.equal(exportFileName(new Date(2026, 11, 7), 'welcome'), 'welcome-board-2026-12-07.png');
assert.equal(exportFileName(new Date(2026, 11, 7), 'candidates'), 'board-2026-12-07.png');

console.log('exportName: all checks passed');
assert.equal(exportFileName(new Date(2026, 10, 10), 'bulletin'), 'bulletin-board-2026-11-10.png');
