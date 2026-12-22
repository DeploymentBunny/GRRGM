import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { findModel } from '../js/models.js';
import { selectSchedule, scheduleReady, tasksForInterval, distanceTasksForInterval, checklistTasksForInterval } from '../js/schedules.js';
import { serviceIntervals } from '../js/distance.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const [catalog, schedule, specifications, baseline] = await Promise.all([
  read('../data/catalog.json'),
  read('../data/schedules/2012-flhtcuse7.json'),
  read('../data/specifications-2012.json'),
  read('../data/schedules/common-m8.json')
]);
const model = findModel(catalog, 2012, 'FLHTCUSE7');
const profile = { ...model, modelCode: model.code, id: 'primary', odometer: 0 };

assert.ok(model, 'The supplied manual model must be selectable.');
assert.equal(model.engineFamily, 'Twin Cam');
assert.equal(model.engine, '110');
assert.equal(scheduleReady(profile), true);
assert.equal(scheduleReady({ ...profile, modelCode: 'FLTRXSE2' }), false);
assert.equal(scheduleReady({ ...profile, scheduleVariant: 'FLHTKSE' }), false);
assert.equal(scheduleReady({ ...profile, year: 2013 }), false);
assert.equal(selectSchedule(profile, baseline, null, null, null, null, null, null, null, null, null, null, null, null, schedule), schedule);
assert.deepEqual(schedule.intervalsMiles, [1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000]);
assert.equal(schedule.repeatFromMiles, 5000);
assert.equal(serviceIntervals(50101 * 1.609344, schedule).next, 55000);

const idsAt = miles => new Set(tasksForInterval(schedule, miles, profile).map(task => task.id));
assert.ok(idsAt(1000).size >= 19, 'The first service must include all applicable manual table rows.');
assert.ok(idsAt(5000).size >= 17, 'The 5,000-mile service must include all applicable manual table rows.');
for (const id of ['oil-brake-lines', 'clutch-fluid-level', 'drive-belt', 'controls', 'jiffy', 'fuel-lines',
  'brake-fluid-level', 'brakes', 'electrical', 'air-suspension', 'latches', 'exhaust', 'road-test']) {
  assert.ok(idsAt(1000).has(id) && idsAt(5000).has(id), `${id} must be present at both services`);
}
assert.ok(!idsAt(1000).has('air-cleaner'));
assert.ok(idsAt(5000).has('air-cleaner'));
assert.ok(idsAt(1000).has('steering-lubrication'));
assert.ok(!idsAt(50000).has('steering-lubrication'));
assert.ok(idsAt(25000).has('steering-adjustment'));
assert.ok(idsAt(50000).has('steering-adjustment'));
assert.ok(!idsAt(5000).has('windshield'));
assert.ok(idsAt(10000).has('windshield'));
assert.ok(!idsAt(95000).has('fuel-filter'));
assert.ok(idsAt(100000).has('fuel-filter'));
assert.ok(idsAt(200000).has('fuel-filter'));
assert.ok(idsAt(1000).has('engine-oil'));
assert.ok(idsAt(1000).has('primary-lube'));
assert.ok(idsAt(1000).has('transmission-lube'));
assert.ok(idsAt(10000).has('primary-lube'));
assert.ok(!idsAt(10000).has('transmission-lube'));
assert.ok(idsAt(50000).has('front-fork-oil'));
assert.ok(tasksForInterval(schedule, 55000, profile).some(task => task.id === 'engine-oil'));
assert.ok(tasksForInterval(schedule, 60000, profile).some(task => task.id === 'primary-lube'));
assert.ok(distanceTasksForInterval(schedule, 30000, profile).some(task => task.id === 'spark-plugs'));
assert.ok(checklistTasksForInterval(schedule, 5000, profile, 5000).some(task => task.id === 'brake-fluid'));
assert.ok(checklistTasksForInterval(schedule, 5000, profile, 5000).some(task => task.id === 'battery'));
assert.ok(checklistTasksForInterval(schedule, 5000, profile, 5000).some(task => task.id === 'rear-sprocket-isolators'));

const fieldsFor = (taskId, label) => specificationsForTask(specifications, model, taskId).fields
  .find(field => field.label === label).entries;
assert.equal(fieldsFor('engine-oil', 'Engine oil capacity')[0].value, '4.00 qt (3.79 L), with filter');
assert.match(fieldsFor('engine-oil', 'Recommended engine oil')[0].value, /SYN3 Full Synthetic SAE 20W-50/);
for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
  const [torque] = fieldsFor(task, 'Drain plug torque');
  assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)');
  assert.match(torque.condition, /O-ring/);
}
assert.equal(fieldsFor('transmission-lube', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
assert.match(fieldsFor('primary-lube', 'Recommended lubricant')[0].condition, /topping up/);
assert.equal(fieldsFor('primary-lube', 'Primary chaincase capacity')[0].value, '1.40 qt (1.32 L), approximate');
assert.equal(fieldsFor('transmission-lube', 'Transmission lubricant capacity')[0].value, '1.00 qt (0.95 L), approximate');
assert.equal(fieldsFor('tires', 'Front tire pressure')[0].value, '36 psi (248 kPa), cold');
assert.equal(fieldsFor('tires', 'Rear tire pressure')[0].value, '40 psi (276 kPa), cold');
assert.match(fieldsFor('tires', 'Front tire size')[0].reference, /Table 14/);
assert.match(fieldsFor('tires', 'Rear tire size')[0].reference, /Table 14/);
assert.equal(fieldsFor('spark-plugs', 'Spark plug type')[0].value, '6R12');
assert.equal(fieldsFor('spark-plugs', 'Spark plug gap')[0].value, '0.038-0.043 in (0.97-1.09 mm)');
assert.equal(fieldsFor('spark-plugs', 'Spark plug torque')[0].value, '12-18 ft-lb (16.3-24.4 N·m)');
assert.equal(specificationsForTask(specifications, { ...model, code: 'FLTRXSE2' }, 'spark-plugs'), null);
assert.equal(specificationsForTask(specifications, { ...model, year: 2013 }, 'spark-plugs'), null);

console.log('2012 FLHTCUSE7 schedule and specification checks passed.');
