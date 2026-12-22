import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, annualTasksForProfile } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const schedule2024 = await read('../data/schedules/2024-m8.json');
const schedule2025 = await read('../data/schedules/2025-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const catalog = await read('../data/catalog.json');
const specs = await read('../data/specifications-2025.json');
const bike = (family, extra = {}) => ({ year: 2025, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule2025, miles, profile).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), schedule2025);
assert.equal(selectSchedule({ ...bike('Touring'), year: 2024 }, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), schedule2024);
assert.equal(selectSchedule({ ...bike('Touring'), year: 2026 }, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), baseline);

for (const family of ['Trike', 'Touring']) {
  assert.equal(scheduleReady(bike(family)), true);
}
assert.equal(scheduleReady(bike('Softail')), false);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FL' })), true);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FX' })), true);
assert.equal(scheduleReady(bike('CVO Touring')), false);
for (const variant of ['FLHXSE', 'FLTRXSE', 'FLTRXSTSE']) {
  assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: variant })), true);
}
assert.equal(scheduleReady(bike('CVO Trike')), false);
assert.equal(scheduleReady(bike('Pan America')), false);
assert.equal(scheduleReady(bike('Sportster')), false);

const liquidTrike = bike('Trike', { cooling: 'Twin-Cooled / liquid-cooled heads' });
const liquidTouring = bike('Touring', { cooling: 'Twin-Cooled / liquid-cooled heads' });
assert.ok(ids(liquidTrike, 45000).includes('coolant-replacement'));
assert.ok(ids(liquidTouring, 45000).includes('coolant-replacement'));
assert.ok(!ids(liquidTrike, 40000).includes('coolant-replacement'));
assert.ok(!ids(liquidTouring, 50000).includes('coolant-replacement'));
assert.ok(!ids(bike('Touring'), 45000).includes('coolant-replacement'));
assert.ok(!ids(bike('Softail', { scheduleVariant: 'FL', cooling: 'Twin-Cooled / liquid-cooled heads' }), 45000).includes('coolant-replacement'));
assert.ok(!ids(bike('CVO Touring', { scheduleVariant: 'FLHXSE', cooling: 'Twin-Cooled / liquid-cooled heads' }), 45000).includes('coolant-replacement'));
assert.ok(schedule2025.timeOrDistance.some(task => task.id === 'brake-fluid' && taskApplies(task, liquidTrike)));

for (const code of ['FLHX', 'FLHXU', 'FLTRX']) {
  const model = catalog.models.find(item => item.year === 2025 && item.code === code);
  const checklist = checklistTasksForInterval(schedule2025, 5000, model);
  assert.ok(checklist.some(task => task.id === 'recalls'));
  assert.ok(checklist.some(task => task.id === 'rear-isolators' && task.condition === 'At each rear tire change'));
  const annualIds = annualTasksForProfile(schedule2025, model).map(task => task.id);
  assert.ok(annualIds.includes('front-tire-pressure') && annualIds.includes('rear-tire-pressure'));
  const fields = (task, field) => specificationsForTask(specs, model, task).fields.find(item => item.label === field).entries;
  for (const [task, field, value] of [
    ['engine-oil', 'Service oil-change quantity', '4.75 qt (4.5 L)'],
    ['primary-lubricant', 'Service fill quantity', 'Approximately 30 fl oz (0.9 L)'],
    ['transmission-lubricant', 'Service fill quantity', 'Initially 28 fl oz (0.83 L)'],
    ['spark-plugs', 'Spark plug gap', '0.031–0.035 in (0.80–0.90 mm)'],
    ['spark-plugs', 'Spark plug torque', '89–133 in-lb (10–15 N·m)'],
    ['brakes', 'Brake pad wear limit', '0.4 mm (0.016 in) minimum friction material thickness']
  ]) assert.equal(fields(task, field)[0].value, value, `${code}: ${field}`);
  assert.match(fields('engine-oil', 'Service oil-change quantity')[0].condition, /Initially add 4\.0 qt/);
  assert.match(fields('primary-lubricant', 'Service fill quantity')[0].condition, /Wet fill/);
  assert.ok(fields('engine-oil', 'Recommended engine oil').some(entry => entry.value.includes('H-D 360 SAE 20W50')));
  assert.ok(fields('engine-oil', 'Cold-weather service')[0].condition.includes('less than 15 mi'));
  assert.equal(fields('spark-plugs', 'Spark plug type').length, 0, 'The manual does not identify a plug type.');
  assert.ok(fields('front-tire-pressure', 'Specified front tire')[0].value.includes('130/60B19'));
  assert.ok(fields('rear-tire-pressure', 'Specified rear tire')[0].value.includes('180/55B18'));
}
const otherModels = catalog.models.filter(item => item.year === 2025 && !['FLHX', 'FLHXU', 'FLTRX'].includes(item.code));
for (const model of otherModels) {
  assert.ok(!checklistTasksForInterval(schedule2025, 5000, model).some(task => ['recalls', 'rear-isolators'].includes(task.id)), model.code);
  assert.ok(!annualTasksForProfile(schedule2025, model).some(task => task.id === 'front-tire-pressure'), model.code);
  for (const task of ['engine-oil', 'spark-plugs', 'brakes']) {
    assert.ok(specificationsForTask(specs, model, task).fields.every(field => field.entries.length === 0), `${model.code}: ${task} must not inherit another model's specifications`);
  }
}
const roadKing = otherModels.find(item => item.code === 'FLHRXS');
assert.equal(specificationsForTask(specs, { ...roadKing, year: 2024 }, 'engine-oil'), null);
assert.equal(taskApplies(schedule2025.timeOrDistance.find(task => task.id === 'rear-isolators'), null), false);

assert.equal(schedule2025.coverage.years.join(','), '2025');
assert.equal(schedule2025.sourcePages.Trike, '5-25');
assert.equal(schedule2025.sourcePages.Softail.FL, '29-49');
assert.equal(schedule2025.sourcePages['CVO Touring'].FLTRXSTSE, '221-241');
assert.equal(schedule2025.sourcePages.Touring, '125-145, 173-193 and 269-289');
console.log('2025 schedule selection and model-specific tests passed.');
