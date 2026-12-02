// Run with: node src/lib/clockTokens.test.js
import assert from 'node:assert/strict';
import { fillClockTokens, hasClockTokens, normalizeClock, subscribeSecond, TIME_ZONES, zoneOptions } from './clockTokens.js';

// 2026-12-02 05:05 UTC = 1:05 PM Wednesday in Manila (UTC+8)
const at = new Date(Date.UTC(2026, 11, 2, 5, 5));

assert.equal(fillClockTokens('{time}', at), '1:05:00 PM'); // seconds on by default
assert.equal(fillClockTokens('{time}', at, { timeZone: 'Asia/Manila', seconds: false }), '1:05 PM');
assert.equal(fillClockTokens('{time}', at, { timeZone: 'America/New_York', seconds: false }), '12:05 AM');
assert.equal(fillClockTokens('{date}', at), 'Wednesday, Dec 2');
assert.equal(fillClockTokens('{date}', at, { timeZone: 'America/Los_Angeles' }), 'Tuesday, Dec 1');
assert.equal(fillClockTokens('Now {time} · {time}', at), 'Now 1:05:00 PM · 1:05:00 PM');
assert.equal(fillClockTokens('{date}\n{time}', at), 'Wednesday, Dec 2\n1:05:00 PM'); // bullets split after
assert.equal(fillClockTokens('{Time} {name}', at), '{Time} {name}'); // others untouched
assert.equal(fillClockTokens('', at), '');
assert.equal(fillClockTokens('{time}', at, { timeZone: 'Mars/Base' }), '1:05:00 PM'); // bad zone → Manila

assert.deepEqual(normalizeClock(undefined), { timeZone: 'Asia/Manila', seconds: true });
assert.deepEqual(normalizeClock({ timeZone: 'Mars/Base', seconds: false }), { timeZone: 'Asia/Manila', seconds: false });
assert.deepEqual(normalizeClock({ timeZone: 'Europe/London' }), { timeZone: 'Europe/London', seconds: true });

assert.equal(hasClockTokens('It is {time}'), true);
assert.equal(hasClockTokens('{date}'), true);
assert.equal(hasClockTokens('Best of Luck!'), false);
assert.equal(hasClockTokens(undefined), false);
assert.equal(hasClockTokens('{time}'), true); // the regex keeps no state between calls

assert.ok(TIME_ZONES.includes('Asia/Manila') && TIME_ZONES.includes('America/New_York'));

console.log('clockTokens: all checks passed');

// Older browsers (Safari < 15.4) have no Intl.supportedValuesOf: the module must still load.
const saved = Intl.supportedValuesOf;
delete Intl.supportedValuesOf;
const old = await import('./clockTokens.js?old-browser');
Intl.supportedValuesOf = saved;
assert.ok(old.TIME_ZONES.includes('Asia/Manila'), 'a fallback zone list');
assert.equal(old.fillClockTokens('{time}', at), '1:05:00 PM');

// A saved zone this browser doesn't list still shows in the picker.
assert.deepEqual(zoneOptions('Asia/Kolkata', ['Asia/Manila']), ['Asia/Kolkata', 'Asia/Manila']);
assert.deepEqual(zoneOptions('Asia/Manila', ['Asia/Manila']), ['Asia/Manila']);
console.log('clockTokens: fallback checks passed');

// Every clock ticks together, on the real second.
const ticks = [];
const stopA = subscribeSecond((now) => ticks.push(['a', now]));
const stopB = subscribeSecond((now) => ticks.push(['b', now]));
await new Promise((resolve) => setTimeout(resolve, 2100));
stopA();
stopB();
assert.ok(ticks.length >= 4, 'about one tick a second for each clock');
assert.equal(ticks[0][1], ticks[1][1], 'both clocks get the same tick');
for (const [, now] of ticks) assert.ok(now.getMilliseconds() < 100, `on the second (${now.getMilliseconds()} ms)`);
// the test ending at all proves the timer stops once nobody listens
console.log('clockTokens: tick checks passed');

// A listener that unsubscribes mid-tick must not leave a timer running (the test would hang).
let stopSelf;
let selfTicks = 0;
stopSelf = subscribeSecond(() => { selfTicks += 1; stopSelf(); });
await new Promise((resolve) => setTimeout(resolve, 1100));
assert.equal(selfTicks, 1);
console.log('clockTokens: self-unsubscribe checks passed');
