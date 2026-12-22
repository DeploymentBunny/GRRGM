import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule = await read('../data/schedules/2021-touring.json');
const specs = await read('../data/specifications-2021.json');
const codes = ['FLH','FLHR','FLHXS','FLHT','FLTRXS','FLHX','FLHRXS','FLHTK','FLTRK','FLTRX'];
const models = catalog.models.filter(item => item.year === 2021);
const choose = profile => selectSchedule(profile, baseline, schedule2017, schedule2018, null, null, null, null, null, null, null, schedule);
const tasksAt = (model, miles) => tasksForInterval(schedule, miles, model).map(task => task.id);
const fields = (model, task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;
const baselineActions = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-fluid-level', 'brake-moisture',
  'clutch-cable-lubrication', 'clutch-cable-adjustment', 'controls', 'engine-oil',
  'coolant-inspection', 'cooler', 'lines', 'brakes', 'jiffy', 'belt', 'exhaust', 'fuel-door', 'road-test'
];
const frontTires = {
  FLH: 'Dunlop D402F MT90B16 72H WW', FLHT: 'Dunlop D408F 130/80B17 65H BW',
  FLHTK: 'Dunlop D408F 130/70B18 63H BW', FLTRK: 'Dunlop D408F 130/70B18 63H BW',
  FLHR: 'Dunlop D408F 130/70B18 63H BW'
};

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
  for (const miles of schedule.intervalsMiles) {
    const expected = [...baselineActions];
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('hand-fasteners', 'axles', 'primary-lube');
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission-lube');
    if ([25000, 50000].includes(miles)) expected.push('steering');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('windshield');
    if (miles > 1000) expected.push('air-cleaner');
    if (miles === 45000) expected.push('coolant-replacement');
    if (miles === 50000) expected.push('forks');
    assert.deepEqual(tasksAt(model, miles).sort(), expected.sort(), `${code} at ${miles} mi`);
  }
  const checklist = checklistTasksForInterval(schedule, 5000, model);
  assert.ok(checklist.some(task => task.id === 'rear-isolators' && task.condition === 'At each rear tire change'));
  assert.ok(checklist.some(task => task.id === 'coolant-inspection' && task.label.includes('if equipped')));
  assert.ok(!tasksAt({ ...model, cooling: 'Oil/air cooled' }, 45000).includes('coolant-replacement'));
  for (const [miles, expected] of [[50000, true], [55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(tasksAt(model, miles).includes('spokes'), expected, `${code} spokes at ${miles}`);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
    assert.ok(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule, 200000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(tasksAt(model, 95000).includes('coolant-replacement'));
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
    assert.equal(tireEntries.length, 1, `${code}: ${field}`);
    if (tireEntries.length) assert.equal(tireEntries[0].value, field === 'Front tire pressure' ? '248 kPa (36 psi)' : '276 kPa (40 psi)');
  }
  assert.equal(fields(model, 'tires', 'Specified front tire')[0].value, frontTires[code] || 'Dunlop D408F 130/60B19 61H BW');
  assert.equal(fields(model, 'tires', 'Specified rear tire')[0].value, code === 'FLH' ? 'Dunlop D407T 180/65B16 81H WW' : code === 'FLHT' ? 'Dunlop D407T 180/65B16 81H BW' : 'Dunlop D407T 180/55B18 80H BW');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.equal(fields(model, 'engine-oil', 'Recommended engine oil').length, 4);
  assert.match(fields(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(fields(model, 'clutch-cable-lubrication', 'Lubricant')[0].value, 'HARLEY LUBE');
  assert.equal(specificationsForTask(specs, model, 'forks'), null);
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
assert.ok(!schedule.timeOrDistance.some(task => task.id === 'coolant' || task.id === 'forks'));
assert.ok(!schedule.tasks.some(task => task.id === 'clutch-moisture' || task.id === 'clutch-lines'));
assert.doesNotMatch(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').label, /clutch/i);
assert.ok(schedule.tasks.find(task => task.id === 'exhaust').annual);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'fuel-filter').miles, 100000);
assert.equal(scheduleReady({ year: 2021, family: 'Touring', scheduleVariant: 'UNKNOWN' }), false);
assert.equal(choose({ ...model, scheduleVariant: 'UNKNOWN' }), baseline);
console.log('2021 Touring schedule and specification tests passed.');
