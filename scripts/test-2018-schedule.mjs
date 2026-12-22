import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const catalog = await read('../data/catalog.json');
const bike = (family, extra = {}) => ({ year: 2018, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const timeIds = profile => schedule.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

const touring = bike('Touring', { spokedWheels: true });
for (const miles of [1000, 5000, 10000, 20000, 25000, 30000, 50000, 75000]) {
  const tasks = ids(touring, miles);
  assert.ok(tasks.includes('engine-oil'));
  assert.ok(tasks.includes('brakes'));
  assert.equal(tasks.includes('primary-lube'), miles === 1000 || miles % 10000 === 0);
  assert.equal(tasks.includes('transmission-lube'), miles === 1000 || miles % 20000 === 0);
  assert.equal(tasks.includes('steering'), miles % 25000 === 0);
}
assert.ok(!ids(touring, 1000).includes('air-cleaner'));
assert.ok(ids(touring, 5000).includes('air-cleaner'));
assert.deepEqual([schedule.timeOrDistance.find(task => task.id === 'spark-plugs').months, schedule.timeOrDistance.find(task => task.id === 'spark-plugs').miles], [24, 30000]);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'spark-plugs').whicheverFirst, true);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'coolant').miles, 30000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'fuel-filter').miles, 100000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').months, 24);
assert.ok(schedule.tasks.find(task => task.id === 'engine-oil').annual);

const touringCodes = ['FLHR', 'FLHRC', 'FLHRXS', 'FLHTCU', 'FLHTK', 'FLHTKL', 'FLHX', 'FLHXS', 'FLTRX', 'FLTRXS', 'FLTRU', 'FLHTK ANV', 'FLHX ANV', 'FLHXS ANX'];
const baselineTasks = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-fluid-level', 'brake-moisture',
  'clutch-moisture', 'clutch-lines', 'controls', 'engine-oil', 'cooler', 'lines', 'brakes',
  'jiffy', 'belt', 'exhaust', 'fuel-door', 'road-test'
];
const coolantModels = ['FLHRC', 'FLHTK', 'FLHTKL', 'FLTRU', 'FLHTK ANV', 'FLHX ANV', 'FLHXS ANX'];
for (const code of touringCodes) {
  const model = { ...catalog.models.find(item => item.year === 2018 && item.code === code), spokedWheels: true };
  assert.equal(model.code, code);
  const coolantPossible = coolantModels.includes(code);
  for (const miles of schedule.intervalsMiles) {
    const expected = [...baselineTasks];
    if (coolantPossible) expected.push('coolant-inspection', 'coolant-level');
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('hand-fasteners', 'axles', 'primary-lube');
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission-lube');
    if ([25000, 50000].includes(miles)) expected.push('steering');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('windshield');
    if (miles > 1000) expected.push('air-cleaner');
    if (miles === 50000) expected.push('forks');
    assert.deepEqual(ids(model, miles).sort(), expected.sort(), `${code} at ${miles} mi`);
  }
  for (const miles of [30000, 60000, 90000]) {
    assert.equal(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'), coolantPossible);
    assert.equal(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'), coolantPossible);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
    assert.ok(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule, 200000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(!checklistTasksForInterval(schedule, 45000, model).some(task => task.id === 'forks'));
  assert.equal(checklistTasksForInterval(schedule, 50000, model).filter(task => task.id === 'forks').length, 1);
  assert.ok(!checklistTasksForInterval(schedule, 55000, model).some(task => task.id === 'forks'));
  assert.ok(checklistTasksForInterval(schedule, 5000, model).some(task => task.id === 'rear-isolators'));
  assert.ok(!ids({ ...model, spokedWheels: false }, 5000).includes('spokes'));
  for (const [miles, expected] of [[55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(ids(model, miles).includes('spokes'), expected);
  }
}
for (const model of catalog.models.filter(item => item.year === 2018 && ['Softail', 'Trike', 'CVO Touring'].includes(item.family))) {
  for (const miles of [45000, 50000, 55000, 200000]) {
    const tasks = checklistTasksForInterval(schedule, miles, model);
    assert.ok(!tasks.some(task => ['recalls', 'coolant-level'].includes(task.id)));
    if (miles === 200000) assert.ok(!tasks.some(task => task.id === 'fuel-filter'));
    if ([45000, 50000, 55000].includes(miles)) assert.ok(tasks.some(task => task.id === 'forks'));
  }
}

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule), schedule);
assert.equal(selectSchedule({ year: 2017 }, baseline, schedule2017, schedule), schedule2017);
assert.equal(selectSchedule({ year: 2019 }, baseline, schedule2017, schedule), baseline);
assert.equal(selectSchedule({ year: 2020 }, baseline, schedule2017, schedule), baseline);
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.deepEqual(ids(bike('CVO Touring'), 5000), []);
assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: 'FLTRXSE' })), true);
assert.equal(scheduleReady({ year: 2017, family: 'CVO Touring', scheduleVariant: 'FLTRXSE' }), false);
assert.equal(scheduleReady(bike('Sportster')), false);

const softail = bike('Softail', { spokedWheels: true });
const softail2019 = bike('Softail', { year: 2019, spokedWheels: true });
assert.deepEqual(ids(softail2019, 30000), []);
assert.equal(scheduleReady(bike('CVO Touring', { year: 2019 })), false);
assert.equal(scheduleReady(bike('CVO Touring', { year: 2019, scheduleVariant: 'FLTRXSE' })), false);
assert.equal(scheduleReady(bike('Sportster', { year: 2019 })), false);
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
console.log('2018 schedule selection and model-specific tests passed.');
