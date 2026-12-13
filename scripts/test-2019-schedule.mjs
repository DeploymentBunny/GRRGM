import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval, annualTasksForProfile } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule = await read('../data/schedules/2019-touring.json');
const specs = await read('../data/specifications-2019.json');
const codes = ['FLHR','FLHRC','FLHRXS','FLHT','FLHTCU','FLHTK','FLHTKL','FLHTK SHRINE','FLHX','FLHXS','FLTRU','FLTRX','FLTRXS'];
const choose = profile => selectSchedule(profile, baseline, schedule2017, schedule2018, null, null, null, null, null, null, schedule);
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const fields = (model, task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;

for (const code of codes) {
  const model = catalog.models.find(item => item.year === 2019 && item.code === code);
  assert.ok(model, `Missing 2019 ${code}`);
  assert.equal(model.scheduleVariant, code);
  assert.equal(model.engine, 'Not sure');
  assert.equal(model.cooling, 'Not sure');
  assert.ok(scheduleReady(model));
  assert.equal(choose(model), schedule);
  assert.ok(ids(model, 1000).includes('engine-oil'));
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    assert.equal(fields(model, task, 'Service fill quantity').length, 1);
    assert.match(fields(model, task, 'Drain plug torque')[0].condition, /new O-ring/i);
  }
  assert.equal(fields(model, 'brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  for (const field of ['Front tire pressure', 'Rear tire pressure']) {
    assert.equal(fields(model, 'tires', field).length, code === 'FLHTK SHRINE' ? 0 : 1);
  }
  for (const task of ['forks', 'spark-plugs']) assert.equal(specificationsForTask(specs, model, task), null);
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
