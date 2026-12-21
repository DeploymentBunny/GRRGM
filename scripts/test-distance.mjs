import assert from 'node:assert/strict';
import { toKm, fromKm, serviceIntervals, normalizeInterval, migrateChecklist, SERVICE_WINDOW_MILES } from '../js/distance.js';

const schedule = {
  intervalsMiles: [1000, 5000, 10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000],
  repeatAfterMiles: 50000,
  repeatFromMiles: 5000,
  repeatEveryMiles: 5000
};

assert.equal(toKm(5000, 'mi'), 8046.72);
assert.equal(fromKm(8046.72, 'mi'), 5000);
assert.equal(toKm(8046.72, 'km'), 8046.72);
assert.equal(SERVICE_WINDOW_MILES, 100);

for (const [km, previous, next] of [
  [0, null, 1000],
  [1600, null, 1000],
  [toKm(900, 'mi'), null, 1000],
  [toKm(1100, 'mi'), null, 1000],
  [toKm(1100.001, 'mi'), 1000, 5000],
  [1609.344, null, 1000],
  [toKm(4900, 'mi'), 1000, 5000],
  [toKm(5000, 'mi'), 1000, 5000],
  [toKm(5100, 'mi'), 1000, 5000],
  [toKm(5100.001, 'mi'), 5000, 10000],
  [toKm(49900, 'mi'), 45000, 50000],
  [toKm(50000, 'mi'), 45000, 50000],
  [toKm(50100, 'mi'), 45000, 50000],
  [toKm(50100.001, 'mi'), 50000, 55000],
  [toKm(100000, 'mi'), 95000, 100000]
]) {
  assert.deepEqual(serviceIntervals(km, schedule), { previous, next });
}

assert.equal(normalizeInterval(55000, schedule), 5000);
assert.equal(normalizeInterval(100000, schedule), 50000);
assert.equal(normalizeInterval(105000, schedule), 5000);
const boundedSchedule = { intervalsMiles: schedule.intervalsMiles, coverage: { throughMiles: 50000 } };
assert.deepEqual(serviceIntervals(toKm(49900, 'mi'), boundedSchedule), { previous: 45000, next: 50000 });
assert.deepEqual(serviceIntervals(toKm(50000, 'mi'), boundedSchedule), { previous: 45000, next: 50000 });
assert.deepEqual(serviceIntervals(toKm(50100, 'mi'), boundedSchedule), { previous: 45000, next: 50000 });
assert.deepEqual(serviceIntervals(toKm(50100.001, 'mi'), boundedSchedule), { previous: 50000, next: null });
assert.deepEqual(serviceIntervals(toKm(100000, 'mi'), boundedSchedule), { previous: 50000, next: null });
assert.equal(normalizeInterval(50000, boundedSchedule), 50000);
assert.deepEqual(migrateChecklist({ id: 'current', targetKm: 1600, checked: ['tires'] }),
  { id: 'current', targetMiles: 1000, checked: ['tires'] });
assert.deepEqual(migrateChecklist({ id: 'current', targetKm: 88000, checked: ['tires'] }),
  { id: 'current', targetMiles: 55000, checked: ['tires'] });
assert.deepEqual(migrateChecklist({ id: 'current', targetMiles: 5000, checked: [] }),
  { id: 'current', targetMiles: 5000, checked: [] });
console.log('Distance and service interval tests passed.');
