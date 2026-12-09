import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2017, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const timeIds = profile => schedule.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule, schedule2018), schedule);
assert.equal(selectSchedule({ year: 2020, family: 'Touring' }, baseline, schedule, schedule2018), baseline);
assert.equal(selectSchedule(null, baseline, schedule, schedule2018), baseline);
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.deepEqual(ids(bike('CVO Touring'), 5000), []);
assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: 'FLHTKSE' })), true);
assert.equal(scheduleReady(bike('Softail')), false);

const ultra = bike('CVO Touring', { scheduleVariant: 'FLHTKSE' });
const street = bike('CVO Touring', { scheduleVariant: 'FLHXSE' });
assert.ok(ids(ultra, 5000).includes('cvo-fuel-door'));
assert.ok(!ids(street, 5000).includes('cvo-fuel-door'));
assert.ok(!ids(street, 5000).includes('spokes'));

const touring = bike('Touring', { spokedWheels: true });
for (const miles of [1000, 5000, 20000, 35000, 50000, 65000, 80000]) assert.ok(ids(touring, miles).includes('spokes'), `spokes at ${miles}`);
for (const miles of [10000, 55000, 60000, 70000]) assert.ok(!ids(touring, miles).includes('spokes'), `no spokes at ${miles}`);
assert.ok(!ids(bike('Touring'), 5000).includes('spokes'));
assert.ok(ids(touring, 50000).includes('forks'));
assert.ok(!ids(touring, 5000).includes('forks'));

const trike = bike('Trike');
assert.ok(ids(trike, 1000).includes('oil-pan'));
assert.ok(!ids(trike, 10000).includes('oil-pan'));
assert.ok(ids(trike, 50000).includes('damper-rebuild'));
assert.ok(!ids(trike, 5000).includes('brake-moisture'));
assert.ok(timeIds(trike).includes('trike-brake-fluid'));
assert.ok(!timeIds(trike).includes('brake-fluid'));
assert.ok(timeIds(touring).includes('brake-fluid'));
assert.ok(!timeIds(bike('Police Touring')).includes('coolant'));
console.log('2017 schedule selection and model-specific tests passed.');
