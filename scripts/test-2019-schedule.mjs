import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval, annualTasksForProfile, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule = await read('../data/schedules/2019-touring.json');
const specs = await read('../data/specifications-2019.json');
const codes = ['FLHR','FLHRC','FLHRXS','FLHT','FLHTCU','FLHTK','FLHTKL','FLHX','FLHXS','FLTRU','FLTRX','FLTRXS'];
const choose = profile => selectSchedule(profile, baseline, schedule2017, schedule2018, null, null, null, null, null, null, schedule);
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const fields = (model, task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;
const commonTasks = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-fluid-level', 'clutch-lines',
  'clutch-moisture', 'engine-oil', 'coolant-inspection', 'cooler', 'lines', 'brake-moisture',
  'brakes', 'jiffy', 'controls', 'belt', 'exhaust', 'fuel-door', 'road-test'
];

for (const code of codes) {
  const model = { ...catalog.models.find(item => item.year === 2019 && item.code === code), spokedWheels: true };
  assert.ok(model, `Missing 2019 ${code}`);
  assert.equal(model.scheduleVariant, code);
  assert.equal(model.engine, 'Not sure');
  assert.equal(model.cooling, 'Not sure');
  assert.ok(scheduleReady(model));
  assert.equal(choose(model), schedule);
  for (const miles of schedule.intervalsMiles) {
    const expected = [...commonTasks];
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
    assert.ok(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'));
    assert.ok(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'));
    assert.ok(!checklistTasksForInterval(schedule, miles, { ...model, cooling: 'Oil/air cooled' }).some(task => task.id === 'coolant'));
  }
  assert.ok(!ids({ ...model, cooling: 'Oil/air cooled' }, 1000).includes('coolant-inspection'));
  assert.ok(ids({ ...model, cooling: 'Twin-Cooled / liquid-cooled heads' }, 1000).includes('coolant-inspection'));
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
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    assert.equal(fields(model, task, 'Service fill quantity').length, 1);
    assert.match(fields(model, task, 'Drain plug torque')[0].condition, /new O-ring/i);
  }
  assert.equal(fields(model, 'brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  for (const field of ['Front tire pressure', 'Rear tire pressure']) {
    assert.equal(fields(model, 'tires', field).length, 1);
  }
  const frontTire = code === 'FLHRC' ? 'Dunlop D402F MT90B16 72H WW' :
    ['FLHT', 'FLHTCU', 'FLHTK', 'FLHTKL', 'FLTRU', 'FLHR'].includes(code) ?
      'Dunlop D408F 130/80B17 65H BW' : 'Dunlop D408F 130/60B19 61H BW';
  const rearTire = code === 'FLHRC' ? 'Dunlop D407 180/65B16 81H WW' :
    ['FLTRXS', 'FLHXS', 'FLHRXS'].includes(code) ?
      'Dunlop D407 180/55B18 80H BW' : 'Dunlop D407T 180/65B16 81H BW';
  assert.equal(fields(model, 'tires', 'Specified front tire')[0].value, frontTire);
  assert.equal(fields(model, 'tires', 'Specified rear tire')[0].value, rearTire);
  assert.equal(fields(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.match(fields(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(fields(model, 'controls', 'Lubricant')[0].value, 'HARLEY LUBE');
  assert.equal(specificationsForTask(specs, model, 'forks'), null);
}
const bike = { ...catalog.models.find(model => model.year === 2019 && model.code === 'FLHX'), spokedWheels: true };
for (const miles of [1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000,55000,65000,75000]) {
  const tasks = ids(bike, miles);
  assert.ok(tasks.includes('engine-oil'));
  assert.equal(tasks.includes('air-cleaner'), miles !== 1000);
  assert.equal(tasks.includes('primary-lube'), miles === 1000 || miles % 10000 === 0);
  assert.equal(tasks.includes('transmission-lube'), miles === 1000 || miles % 20000 === 0);
  assert.equal(tasks.includes('steering'), miles % 25000 === 0);
  assert.equal(tasks.includes('spokes'), [1000,5000,20000,35000,50000,65000].includes(miles));
}
assert.ok(!ids({ ...bike, spokedWheels: false }, 5000).includes('spokes'));
assert.ok(annualTasksForProfile(schedule, bike).some(task => task.id === 'engine-oil'));
assert.equal(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').months, 24);
assert.match(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').condition, /3%/);
assert.deepEqual([schedule.timeOrDistance.find(task => task.id === 'spark-plugs').months, schedule.timeOrDistance.find(task => task.id === 'spark-plugs').miles], [24, 30000]);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'fuel-filter').miles, 100000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'coolant').miles, 30000);
assert.equal(scheduleReady({ ...bike, family: 'Softail' }), false);
assert.equal(scheduleReady({ ...bike, scheduleVariant: 'FLHXSE' }), false);
assert.equal(choose({ ...bike, scheduleVariant: 'FLHXSE' }), baseline);
assert.equal(specificationsForTask(specs, { ...bike, year: 2018 }, 'engine-oil'), null);
console.log('2019 Touring schedule and specification tests passed.');
