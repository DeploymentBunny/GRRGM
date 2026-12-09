import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2018, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const timeIds = profile => schedule.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule), schedule);
assert.equal(selectSchedule({ year: 2017 }, baseline, schedule2017, schedule), schedule2017);
assert.equal(selectSchedule({ year: 2019 }, baseline, schedule2017, schedule), schedule);
assert.equal(selectSchedule({ year: 2020 }, baseline, schedule2017, schedule), baseline);
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.deepEqual(ids(bike('CVO Touring'), 5000), []);
assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: 'FLTRXSE' })), true);
assert.equal(scheduleReady({ year: 2017, family: 'CVO Touring', scheduleVariant: 'FLTRXSE' }), false);
assert.equal(scheduleReady(bike('Sportster')), false);

const softail = bike('Softail', { spokedWheels: true });
const softail2019 = bike('Softail', { year: 2019, spokedWheels: true });
assert.deepEqual(ids(softail2019, 30000), ids(softail, 30000));
assert.equal(scheduleReady(bike('CVO Touring', { year: 2019 })), false);
assert.equal(scheduleReady(bike('CVO Touring', { year: 2019, scheduleVariant: 'FLTRXSE' })), true);
assert.equal(scheduleReady(bike('Sportster', { year: 2019 })), false);
assert.equal(scheduleReady(bike('Police Touring', { year: 2019 })), true);
assert.ok(ids(softail, 1000).includes('softail-steering-adjustment'));
assert.ok(!ids(softail, 25000).includes('steering'));
for (const miles of [30000, 60000, 90000]) assert.ok(ids(softail, miles).includes('softail-steering-service'));
for (const miles of [50000, 80000]) assert.ok(!ids(softail, miles).includes('softail-steering-service'));
for (const miles of [1000, 5000, 20000, 35000, 50000, 65000]) assert.ok(ids(softail, miles).includes('spokes'));
assert.ok(!ids(softail, 55000).includes('spokes'));
assert.ok(ids(softail, 10000).includes('softail-spacer'));
assert.ok(!ids(softail, 5000).includes('clutch-moisture'));
assert.ok(!timeIds(softail).includes('battery-protection'));

const ultra = bike('CVO Touring', { scheduleVariant: 'FLHTKSE' });
const street = bike('CVO Touring', { scheduleVariant: 'FLHXSE' });
const road = bike('CVO Touring', { scheduleVariant: 'FLTRXSE' });
assert.ok(ids(ultra, 5000).includes('cvo-fuel-door'));
assert.ok(ids(ultra, 5000).includes('cvo-coolant-inspection'));
assert.ok(timeIds(ultra).includes('cvo-coolant'));
for (const profile of [street, road]) {
  assert.ok(!ids(profile, 5000).includes('cvo-fuel-door'));
  assert.ok(!ids(profile, 5000).includes('cvo-coolant-inspection'));
  assert.ok(!timeIds(profile).includes('cvo-coolant'));
}

const trike = bike('Trike');
assert.ok(ids(trike, 5000).includes('brake-moisture'));
assert.ok(ids(trike, 5000).includes('clutch-moisture'));
assert.ok(ids(trike, 5000).includes('trike-trunk'));
assert.ok(ids(trike, 1000).includes('oil-pan'));
assert.ok(!ids(trike, 10000).includes('oil-pan'));
assert.ok(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').condition.includes('3%'));
assert.ok(!timeIds(bike('Police Touring')).includes('coolant'));
assert.ok(!ids(bike('Police Touring', { spokedWheels: true }), 5000).includes('spokes'));
console.log('2018 schedule selection and model-specific tests passed.');
