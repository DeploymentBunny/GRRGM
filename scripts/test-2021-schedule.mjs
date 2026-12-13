import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule = await read('../data/schedules/2021-touring.json');
const specs = await read('../data/specifications-2021.json');
const codes = ['FLH','FLHR','FLHTK-SHRINE','FLHXS','FLHT','FLTRXS','FLHX','FLHRXS','FLHTK','FLTRK','FLTRX'];
const models = catalog.models.filter(item => item.year === 2021);
const choose = profile => selectSchedule(profile, baseline, schedule2017, schedule2018, null, null, null, null, null, null, null, schedule);
const tasksAt = (model, miles) => tasksForInterval(schedule, miles, model).map(task => task.id);
const fields = (model, task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;

assert.deepEqual(models.map(model => model.code), codes);
assert.deepEqual(schedule.coverage.variants, codes);
assert.deepEqual(schedule.intervalsMiles, [1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000]);
for (const code of codes) {
  const model = catalog.models.find(item => item.year === 2021 && item.code === code);
  assert.ok(model, `Missing 2021 ${code}`);
  assert.equal(model.scheduleVariant, code);
  assert.deepEqual([model.family, model.engineFamily, model.engine, model.cooling, model.clutch],
    ['Touring', 'Milwaukee-Eight', 'Not sure', 'Not sure', 'Not sure']);
  assert.ok(scheduleReady(model));
  assert.equal(choose(model), schedule);
  assert.ok(tasksAt(model, 1000).includes('engine-oil'));
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    assert.equal(fields(model, task, 'Service fill quantity').length, 1, `${code}: ${task} fill`);
    const [torque] = fields(model, task, 'Drain plug torque');
    assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)');
    assert.match(torque.condition, /new O-ring/i);
    assert.equal(torque.sourceId, 'hd-2021-touring-owner');
  }
  assert.equal(fields(model, 'transmission-lube', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  assert.equal(fields(model, 'brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  for (const field of ['Front tire pressure', 'Rear tire pressure']) {
    const tireEntries = fields(model, 'tires', field);
    assert.equal(tireEntries.length, code === 'FLHTK-SHRINE' ? 0 : 1, `${code}: ${field}`);
    if (tireEntries.length) assert.equal(tireEntries[0].value, field === 'Front tire pressure' ? '248 kPa (36 psi)' : '276 kPa (40 psi)');
  }
  for (const task of ['forks', 'spark-plugs']) assert.equal(specificationsForTask(specs, model, task), null);
}

const model = catalog.models.find(item => item.year === 2021 && item.code === 'FLHX');
for (const miles of [1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000]) {
  const tasks = tasksAt(model, miles);
  assert.ok(tasks.includes('engine-oil'));
  assert.equal(tasks.includes('primary-lube'), miles === 1000 || miles % 10000 === 0);
  assert.equal(tasks.includes('transmission-lube'), miles === 1000 || miles % 20000 === 0);
  assert.equal(tasks.includes('steering'), miles % 25000 === 0);
  assert.equal(tasks.includes('forks'), miles === 50000);
}
assert.equal(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').months, 24);
assert.match(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').condition, /3%/);
assert.deepEqual(
  [schedule.timeOrDistance.find(task => task.id === 'spark-plugs').months, schedule.timeOrDistance.find(task => task.id === 'spark-plugs').miles],
  [24, 30000]
);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'coolant').miles, 30000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'fuel-filter').miles, 100000);
assert.equal(scheduleReady({ year: 2021, family: 'Touring', scheduleVariant: 'UNKNOWN' }), false);
assert.equal(choose({ ...model, scheduleVariant: 'UNKNOWN' }), baseline);
console.log('2021 Touring schedule and specification tests passed.');
