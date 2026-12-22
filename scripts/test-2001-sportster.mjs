import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const [catalog, schedule, specifications, baseline] = await Promise.all([
  read('../data/catalog.json'),
  read('../data/schedules/2001-sportster-1200c.json'),
  read('../data/specifications-2001.json'),
  read('../data/schedules/common-m8.json')
]);
const model = catalog.models.find(item => item.year === 2001 && item.code === 'XL1200C');
const profile = { ...model, modelCode: model.code, id: 'primary', odometer: 0 };

assert.ok(model, 'The manual-covered 2001 XL1200C must be selectable.');
assert.equal(model.engineFamily, 'Evolution');
assert.equal(scheduleReady(profile), true);
assert.equal(selectSchedule(profile, baseline, null, null, null, null, null, null, null, null, null, null, null, schedule), schedule);
assert.equal(scheduleReady({ ...profile, modelCode: 'XL883' }), false);
assert.equal(scheduleReady({ ...profile, year: 2002 }), false);
assert.deepEqual(schedule.intervalsMiles.slice(0, 3), [1000, 2500, 5000]);
assert.equal(schedule.intervalsMiles.at(-1), 50000);

const idsAt = miles => new Set(tasksForInterval(schedule, miles, profile).map(task => task.id));
assert.ok(idsAt(1000).has('engine-oil'));
assert.ok(idsAt(1000).has('shared-primary-transmission-lubricant'));
assert.ok(!idsAt(1000).has('primary-lubricant'), 'Legacy completion must not mark the combined task complete.');
assert.ok(!idsAt(1000).has('transmission-lubricant'), 'The shared lubricant must not be presented as two separate changes.');
assert.ok(!idsAt(1000).has('engine-oil-check'));
assert.ok(idsAt(1000).has('fuel-lines'));
assert.ok(!idsAt(2500).has('fuel-strainer'));
assert.ok(idsAt(5000).has('fuel-strainer'));
assert.ok(idsAt(1000).has('control-lubrication'));
assert.ok(idsAt(2500).has('engine-oil-check'));
assert.ok(idsAt(10000).has('spark-plugs'));
assert.ok(!idsAt(15000).has('spark-plugs'));
assert.ok(idsAt(15000).has('spark-plugs-inspect'));
assert.ok(idsAt(50000).has('engine-oil'));
assert.equal(tasksForInterval(schedule, 50001, profile).length, 0);
assert.ok(idsAt(5000).has('spokes'), 'Unknown wheel fitment keeps the conditional spoke check visible.');
assert.ok(!tasksForInterval(schedule, 5000, { ...profile, spokedWheels: false }).some(task => task.id === 'spokes'));

const fieldsFor = (taskId, label) => specificationsForTask(specifications, model, taskId).fields
  .find(field => field.label === label).entries;
assert.equal(fieldsFor('tires', 'Front tire pressure').length, 1);
assert.deepEqual(fieldsFor('tires', 'Rear tire pressure').map(entry => entry.value), ['36 psi (248 kPa), cold', '40 psi (275 kPa), cold']);
for (const field of ['Front tire pressure', 'Rear tire pressure']) {
  for (const entry of fieldsFor('tires', field)) assert.match(entry.condition, /Dunlop Harley-Davidson tires only/);
}
assert.match(specificationsForTask(specifications, model, 'tires').notice, /Dunlop Harley-Davidson tires only/);
assert.equal(fieldsFor('engine-oil', 'Engine oil capacity')[0].value, '3.0 qt (2.84 L), with filter');
assert.deepEqual(fieldsFor('engine-oil', 'Recommended engine oil').map(entry => entry.value), [
  'Harley-Davidson HD 360 SAE 10W-40',
  'Harley-Davidson HD 360 SAE 20W-50',
  'Harley-Davidson HD 360 SAE 50',
  'Harley-Davidson HD 360 SAE 60'
]);
for (const task of ['shared-primary-transmission-lubricant', 'transmission-inspection']) {
  const details = specificationsForTask(specifications, model, task);
  assert.equal(fieldsFor(task, 'Shared primary and transmission service fill')[0].value, 'Approximately 32 fl oz (946 mL)');
  assert.match(details.notice, /Table 3 separately lists 9 oz[\s\S]*Verify this discrepancy/);
}
assert.match(specificationsForTask(specifications, model, 'shared-primary-transmission-lubricant').notice, /seasonally or every 5,000 miles, whichever comes first/);
assert.match(schedule.tasks.find(task => task.id === 'transmission-inspection').label, /monthly/);
assert.equal(fieldsFor('shared-primary-transmission-lubricant', 'Drain plug torque')[0].value, '14–21 ft-lb (19–28 N·m)');
assert.equal(fieldsFor('spark-plugs', 'Spark plug torque')[0].value, '11-18 ft-lb (14.9-24.4 N·m)');
assert.equal(fieldsFor('spark-plugs-inspect', 'Spark plug gap')[0].value, '0.038-0.043 in (0.97-1.09 mm)');
assert.ok(specifications.overview.some(entry => entry.label === 'Engine configuration'));
assert.ok(specifications.overview.some(entry => entry.label === 'Maximum engine torque' && entry.value === '72 ft-lb at 4,000 rpm'));
assert.equal(specificationsForTask(specifications, { ...model, code: 'XL883' }, 'spark-plugs'), null);

console.log('2001 Sportster coverage checks passed.');
