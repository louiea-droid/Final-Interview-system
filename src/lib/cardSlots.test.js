// Run with: node src/lib/cardSlots.test.js
import assert from 'node:assert/strict';

import { arrangedSlots, assignSlots, entranceStyle, normalizeSlotLook, slotLook } from './cardSlots.js';

const slot = (id, x, extra = {}) => ({ id, x, y: 50, width: 10, ...extra });
const row = [slot('a', 20), slot('b', 40), slot('c', 60), slot('d', 80)];
const ann = { id: 1, name: 'Ann', department: 'Sales' };
const ben = { id: 2, name: 'Ben', department: 'Admin' };
const cy = { id: 3, name: 'Cy', department: 'Ops' };
const names = (slots) => slots.map((s) => (s.more ? `+${s.more}` : s.person?.name ?? null));

// slot n shows person n; a hidden slot is skipped, not filled
assert.deepEqual(names(assignSlots(row, [ann, ben])), ['Ann', 'Ben', null, null]);
assert.deepEqual(names(assignSlots([slot('a', 20, { visible: false }), slot('b', 40)], [ann])), ['Ann']);

// order by department (stable)
assert.deepEqual(names(assignSlots(row, [ann, ben, cy], { order: 'department' })), ['Ben', 'Cy', 'Ann', null]);

// a pin holds its person; the rest fill around it; a pin for someone not listed is an ordinary slot
const pinned = [slot('a', 20), slot('b', 40, { pin: 1 }), slot('c', 60, { pin: 99 })];
assert.deepEqual(names(assignSlots(pinned, [ann, ben, cy])), ['Ben', 'Ann', 'Cy']);

// +N more: the last unpinned slot stands for itself and everyone left over
assert.deepEqual(names(assignSlots(row.slice(0, 2), [ann, ben, cy], { showMore: true })), ['Ann', '+2']);
assert.deepEqual(names(assignSlots(row.slice(0, 2), [ann, ben, cy])), ['Ann', 'Ben'], 'off: extras just don\'t show');
assert.deepEqual(names(assignSlots(row.slice(0, 3), [ann, ben, cy], { showMore: true })), ['Ann', 'Ben', 'Cy'], 'nobody left over');

// recentre: 2 of 4 filled slide to the middle of the set (50), empties stay
const centred = assignSlots(row, [ann, ben], { recentre: true });
assert.deepEqual(centred.map((s) => s.card.x), [40, 60, 60, 80]);
assert.deepEqual(assignSlots(row, [ann, ben]).map((s) => s.card.x), [20, 40, 60, 80], 'off by default');
assert.equal(assignSlots(row, [], { recentre: true })[0].card.x, 20, 'nobody: nothing moves');

// row: one row around the slots' middle, the first slot's width, no rotation
const scattered = [slot('a', 10, { y: 30, rotation: 20 }), slot('b', 70, { y: 70 }), slot('c', 50, { locked: true })];
const lined = arrangedSlots(scattered, 'row');
assert.deepEqual(lined.slice(0, 2).map((s) => [s.x, s.y, s.rotation]), [[34.25, 50, 0], [45.75, 50, 0]]);
assert.equal(lined[2], scattered[2], 'locked slots stay put');

// a row too wide for the board shrinks to fit
const wide = arrangedSlots([1, 2, 3, 4, 5].map((i) => slot(`s${i}`, i * 10, { width: 30 })), 'row');
assert.ok(wide.every((s) => s.x - s.width / 2 >= 1.9 && s.x + s.width / 2 <= 98.1));

// grid: 5 slots -> 3 + 2, the short row centred under the full one, all centred on the board
const grid = arrangedSlots([1, 2, 3, 4, 5].map((i) => slot(`s${i}`, i * 10)), 'grid');
assert.deepEqual(grid.map((s) => s.x), [38.5, 50, 61.5, 44.25, 55.75]);
assert.ok(grid[0].y < 50 && grid[3].y > 50 && grid[0].y === grid[2].y);

// centre: the same layout moved so its middle is 50
assert.deepEqual(arrangedSlots([slot('a', 10), slot('b', 30)], 'centre').map((s) => s.x), [40, 60]);

// a slot's own look keeps only valid overrides, clamped
assert.equal(normalizeSlotLook(undefined), null);
assert.equal(normalizeSlotLook({ frameColor: 'red' }), null);
assert.deepEqual(normalizeSlotLook({ nameSize: 999, frameColor: '#FFaa00', junk: 1 }), { nameSize: 60, frameColor: '#FFaa00' });
assert.equal(slotLook({ nameSize: 30 }, { look: { nameSize: 40 } }).nameSize, 40);
assert.equal(slotLook({ nameSize: 30 }, {}).cardWidth, 100);

// entrances are staggered one after another
assert.deepEqual(entranceStyle('none', 2), {});
assert.deepEqual(entranceStyle('bogus', 2), {});
assert.match(entranceStyle('pop', 2).animation, /^card-enter-pop .* 0\.4s both$/);

console.log('cardSlots: all checks passed');
