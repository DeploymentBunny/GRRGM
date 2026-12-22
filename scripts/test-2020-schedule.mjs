import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const schedule = await read('../data/schedules/2020-m8.json');
const specs = await read('../data/specifications-2020.json');
const codes = ['FLHR', 'FLHRXS', 'FLHT', 'FLHTK', 'FLHX', 'FLHXS', 'FLTRX', 'FLTRXS', 'FLTRK'];
const baseline = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-fluid-level', 'brake-moisture',
  'clutch-moisture', 'clutch-lines', 'controls', 'engine-oil', 'cooler', 'lines', 'brakes',
  'jiffy', 'belt', 'exhaust', 'fuel-door', 'road-test'
];
const frontTires = {
  FLHT: 'Dunlop D408F 130/80B17 65H BW',
  FLHTK: 'Dunlop D408F 130/70B18 63H BW',
  FLTRK: 'Dunlop D408F 130/70B18 63H BW',
  FLHR: 'Dunlop D408F 130/70B18 63H BW'
};
const fields = (model, task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;

for (const code of codes) {
  const model = { ...catalog.models.find(item => item.year === 2020 && item.code === code), spokedWheels: true };
  assert.equal(model.code, code);
  const liquid = ['FLHTK', 'FLTRK'].includes(code);
  for (const miles of schedule.intervalsMiles) {
    const expected = [...baseline];
    if (liquid) expected.push('coolant-inspection');
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('hand-fasteners', 'axles', 'primary-lube');
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission-lube');
    if ([25000, 50000].includes(miles)) expected.push('steering');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('windshield');
    if (miles > 1000) expected.push('air-cleaner');
    if (miles === 50000) expected.push('forks');
    assert.deepEqual(tasksForInterval(schedule, miles, model).map(task => task.id).sort(), expected.sort(), `${code} at ${miles} mi`);
  }
  for (const [miles, expected] of [[50000, true], [55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(tasksForInterval(schedule, miles, model).some(task => task.id === 'spokes'), expected, `${code} spokes at ${miles}`);
  }
  assert.ok(!tasksForInterval(schedule, 5000, { ...model, spokedWheels: false }).some(task => task.id === 'spokes'));
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
    assert.ok(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule, 200000, model).some(task => task.id === 'fuel-filter'));
  for (const miles of [30000, 60000, 90000]) {
    assert.equal(distanceTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'), liquid, `${code} coolant at ${miles}`);
    assert.equal(checklistTasksForInterval(schedule, miles, model).some(task => task.id === 'coolant'), liquid);
  }
  assert.ok(!checklistTasksForInterval(schedule, 45000, model).some(task => task.id === 'forks'));
  assert.equal(checklistTasksForInterval(schedule, 50000, model).filter(task => task.id === 'forks').length, 1);
  assert.ok(!checklistTasksForInterval(schedule, 55000, model).some(task => task.id === 'forks'));
  assert.ok(checklistTasksForInterval(schedule, 5000, model).some(task => task.id === 'rear-isolators'));
  assert.equal(fields(model, 'tires', 'Specified front tire')[0].value, frontTires[code] || 'Dunlop D408F 130/60B19 61H BW');
  assert.equal(fields(model, 'tires', 'Specified rear tire')[0].value, code === 'FLHT' ? 'Dunlop D407T 180/65B16 81H BW' : 'Dunlop D407T 180/55B18 80H BW');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.equal(fields(model, 'engine-oil', 'Recommended engine oil').length, 4);
  assert.match(fields(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.match(fields(model, 'primary-lube', 'Service fill quantity')[0].reference, /p\. 171, Table 41/);
  assert.match(fields(model, 'transmission-lube', 'Service fill quantity')[0].reference, /Table 40/);
  assert.equal(fields(model, 'controls', 'Lubricant')[0].value, 'HARLEY LUBE');
}

for (const model of catalog.models.filter(item => item.year === 2020 && item.family === 'Softail')) {
  for (const miles of [1000, 30000, 45000, 50000, 55000, 100000, 200000]) {
    const tasks = checklistTasksForInterval(schedule, miles, model);
    assert.ok(!tasks.some(task => ['recalls', 'coolant', 'coolant-inspection'].includes(task.id)));
    if (miles === 200000) assert.ok(!tasks.some(task => task.id === 'fuel-filter'));
    if ([45000, 50000, 55000].includes(miles)) assert.ok(tasks.some(task => task.id === 'forks'));
  }
  for (const task of ['spark-plugs', 'controls', 'tires']) {
    assert.ok(specificationsForTask(specs, model, task).fields.every(field => field.entries.length === 0));
  }
}
assert.equal(schedule.timeOrDistance.find(task => task.id === 'coolant').miles, 30000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').months, 24);
assert.match(schedule.timeOrDistance.find(task => task.id === 'brake-fluid').condition, /3%/);
console.log('2020 Touring schedule and specification tests passed.');
