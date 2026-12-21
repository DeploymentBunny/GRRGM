import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const baseline = await read('../data/schedules/common-m8.json');
const m2017 = await read('../data/schedules/2017-m8.json');
const m2018 = await read('../data/schedules/2018-m8.json');
const twin = await read('../data/schedules/2017-twincam-dyna.json');
const bike = (extra = {}) => ({ year: 2017, engineFamily: 'Twin Cam', family: 'Dyna', scheduleVariant: 'OTHER', cooling: 'Oil/air cooled', ...extra });
const ids = (profile, mileage) => tasksForInterval(twin, mileage, profile).map(task => task.id);

assert.equal(selectSchedule(bike(), baseline, m2017, m2018, null, null, null, twin), twin);
assert.equal(selectSchedule(bike({ year: 2016 }), baseline, m2017, m2018, null, null, null, twin), baseline);
assert.equal(selectSchedule({ year: 2017, family: 'Touring' }, baseline, m2017, m2018, null, null, null, twin), m2017);
assert.equal(scheduleReady(bike()), true);
assert.equal(scheduleReady(bike({ scheduleVariant: 'FXDLS' })), true);
assert.ok(ids(bike(), 1000).includes('calibration'));
assert.ok(ids(bike({ scheduleVariant: 'FXDLS' }), 1000).includes('calibration'));
assert.equal(scheduleReady(bike({ scheduleVariant: '' })), false);
assert.equal(scheduleReady(bike({ family: 'Softail' })), false);
for (const year of [1998, 1999, 2016, 2018, 2025]) assert.equal(scheduleReady(bike({ year })), false);
assert.equal(scheduleReady({ year: 2016, family: 'Touring' }), false);
assert.ok(ids(bike(), 1000).includes('throttle'));
assert.ok(!ids(bike({ scheduleVariant: 'FXDLS' }), 1000).includes('throttle'));
assert.ok(ids(bike(), 10000).includes('rear-brake-moisture'));
assert.ok(!ids(bike(), 5000).includes('rear-brake-moisture'));
assert.ok(ids(bike(), 30000).includes('rear-fork-bearings'));
assert.ok(ids(bike(), 60000).includes('rear-fork-bearings'));
assert.ok(!ids(bike(), 55000).includes('rear-fork-bearings'));
assert.ok(ids(bike({ spokedWheels: true }), 65000).includes('spokes'));
assert.ok(!ids(bike({ spokedWheels: false }), 65000).includes('spokes'));
assert.ok(!tasksForInterval(baseline, 1000, bike({ year: 1999 })).length);

console.log('Twin Cam schedule routing and interval tests passed.');
