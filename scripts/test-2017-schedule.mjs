import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, annualTasksForProfile, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const catalog = await read('../data/catalog.json');
const bike = (family, extra = {}) => ({ year: 2017, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const checklistIds = (profile, miles) => checklistTasksForInterval(schedule, miles, profile).map(task => task.id);
const timeIds = profile => schedule.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

const touringCodes = ['FLHXS', 'FLHR', 'FLHRXS', 'FLHRC', 'FLHTCU', 'FLHTK', 'FLHTKL', 'FLHX', 'FLTRX', 'FLTRXS', 'FLTRU'];
const baselineTasks = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-fluid-level', 'brake-moisture',
  'clutch-moisture', 'clutch-lines', 'controls', 'engine-oil', 'cooler', 'lines', 'brakes',
  'jiffy', 'belt', 'exhaust', 'fuel-door', 'road-test'
];
for (const code of touringCodes) {
  const model = { ...catalog.models.find(item => item.year === 2017 && item.code === code), spokedWheels: true };
  assert.equal(model.code, code);
  const coolantPossible = ['FLHRC', 'FLHTK', 'FLHTKL', 'FLTRU'].includes(code);
  for (const miles of schedule.intervalsMiles) {
    const expected = [...baselineTasks];
    if (coolantPossible) expected.push('coolant-inspection');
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
    assert.equal(checklistIds(model, miles).includes('coolant'), coolantPossible);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
    assert.ok(checklistIds(model, miles).includes('fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule, 200000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(!checklistIds(model, 45000).includes('forks'));
  assert.equal(checklistIds(model, 50000).filter(id => id === 'forks').length, 1);
  assert.ok(!checklistIds(model, 55000).includes('forks'));
  assert.ok(checklistIds(model, 5000).includes('rear-isolators'));
  assert.ok(!ids({ ...model, spokedWheels: false }, 5000).includes('spokes'));
}
for (const model of catalog.models.filter(item => item.year === 2017 && ['Trike', 'CVO Touring'].includes(item.family))) {
  for (const miles of [45000, 50000, 55000, 200000]) {
    const tasks = checklistIds(model, miles);
    if (miles === 200000) assert.equal(tasks.includes('fuel-filter'), model.code === 'FLHTKSE');
    if ([45000, 50000, 55000].includes(miles)) assert.ok(tasks.includes('forks'));
  }
  const cvoLimited = catalog.models.find(model => model.year === 2017 && model.code === 'FLHTKSE');
  for (const miles of [30000, 60000, 90000]) {
    assert.ok(distanceTasksForInterval(schedule, miles, cvoLimited).some(task => task.id === 'coolant'));
    assert.ok(checklistIds(cvoLimited, miles).includes('coolant'));
  }
  assert.ok(checklistIds(cvoLimited, 200000).includes('fuel-filter'));
}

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
assert.ok(ids(bike('Touring'), 5000).includes('spokes'));
assert.ok(!ids(bike('Touring', { spokedWheels: false }), 5000).includes('spokes'));
assert.ok(ids(touring, 50000).includes('forks'));
assert.ok(!ids(touring, 5000).includes('forks'));
assert.equal(new Set(checklistIds(touring, 1000)).size, checklistIds(touring, 1000).length);
assert.ok(checklistIds(touring, 1000).includes('battery'));
assert.ok(checklistIds(touring, 1000).includes('brake-fluid'));
for (const miles of [1000, 25000, 30000, 35000, 40000]) assert.ok(checklistIds(touring, miles).includes('spark-plugs'), `spark plugs in checklist at ${miles}`);
for (const miles of [1000, 5000, 10000]) assert.ok(checklistIds(touring, miles).includes('axles'), `annual axle check in checklist at ${miles}`);
for (const miles of [95000, 100000, 105000]) assert.ok(checklistIds(touring, miles).includes('fuel-filter'), `fuel filter in checklist at ${miles}`);
assert.ok(!checklistIds(touring, 110000).includes('fuel-filter'));
assert.equal(checklistIds(touring, 50000).filter(id => id === 'forks').length, 1);
const noNextChecklistIds = new Set(checklistTasksForInterval(schedule, null, touring).map(task => task.id));
for (const id of ['battery', 'brake-fluid', 'spark-plugs']) assert.ok(noNextChecklistIds.has(id), `${id} must remain checkable without a verified next interval`);
for (const id of ['fuel-filter', 'forks', 'coolant']) assert.ok(!noNextChecklistIds.has(id), `${id} must not appear without a verified mileage interval`);

const trike = bike('Trike');
for (const model of [
  bike('Touring'),
  bike('CVO Touring', { scheduleVariant: 'FLHXSE' }),
  trike
]) assert.ok(ids(model, 1000).includes('calibration'), `ECM calibration check applies to ${model.family}`);
assert.ok(ids(trike, 1000).includes('oil-pan'));
assert.ok(!ids(trike, 10000).includes('oil-pan'));
assert.ok(ids(trike, 50000).includes('damper-rebuild'));
assert.ok(!ids(trike, 5000).includes('brake-moisture'));
assert.ok(timeIds(trike).includes('trike-brake-fluid'));
assert.ok(!timeIds(trike).includes('brake-fluid'));
assert.ok(timeIds(touring).includes('brake-fluid'));

for (const miles of [1000, 5000, 10000, 20000, 25000, 30000, 40000, 50000, 60000]) {
  const tasks = ids(touring, miles);
  assert.ok(tasks.includes('engine-oil'), `engine oil at ${miles}`);
  assert.ok(tasks.includes('brakes'), `brakes at ${miles}`);
  assert.ok(tasks.includes('recalls') && tasks.includes('calibration'), `maintenance visit checks at ${miles}`);
}
for (const miles of [1000, 20000, 40000]) assert.ok(ids(touring, miles).includes('transmission-lube'));
for (const miles of [5000, 10000, 25000, 30000, 50000]) assert.ok(!ids(touring, miles).includes('transmission-lube'));
for (const miles of [1000, 10000, 20000, 30000, 40000, 50000]) assert.ok(ids(touring, miles).includes('primary-lube'));
for (const miles of [5000, 15000, 25000, 35000, 45000]) assert.ok(!ids(touring, miles).includes('primary-lube'));
assert.ok(ids(touring, 25000).includes('steering'));
assert.ok(!ids(bike('Trike'), 1000).includes('recalls'));
const annual = annualTasksForProfile(schedule, touring).map(task => task.id);
for (const id of ['tires', 'engine-oil', 'hand-fasteners', 'axles', 'lines', 'brake-moisture', 'clutch-moisture']) assert.ok(annual.includes(id), `${id} must be visible as annual`);
assert.ok(!annualTasksForProfile(schedule, trike).some(task => task.id === 'clutch-moisture'));
assert.deepEqual(
  schedule.timeOrDistance.filter(task => ['spark-plugs', 'brake-fluid', 'coolant', 'fuel-filter'].includes(task.id))
    .map(({ id, months, miles, whicheverFirst, condition }) => ({ id, months, miles, whicheverFirst, condition })),
  [
    { id: 'brake-fluid', months: 24, miles: undefined, whicheverFirst: undefined, condition: 'Earlier if moisture content is 3% or greater' },
    { id: 'spark-plugs', months: 24, miles: 30000, whicheverFirst: true, condition: undefined },
    { id: 'fuel-filter', months: undefined, miles: 100000, whicheverFirst: undefined, condition: undefined },
    { id: 'coolant', months: undefined, miles: 30000, whicheverFirst: undefined, condition: undefined }
  ]
);
console.log('2017 schedule selection and model-specific tests passed.');
