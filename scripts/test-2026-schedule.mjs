import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const schedule = await read('../data/schedules/2026-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const specifications = await read('../data/specifications-2026.json');
const bike = (modelCode, extra = {}) => ({
  year: 2026,
  family: 'Touring',
  modelCode,
  cooling: 'Center-Cooled / liquid-cooled heads',
  spokedWheels: null,
  ...extra
});
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);
const expectedOverview = {
  FLHX: ['811 lb (368 kg)', '26.4 in (671 mm)'],
  FLTRX: ['838 lb (380 kg)', '26.6 in (675 mm)'],
  FLHXL: ['893 lb (405 kg)', '27.5 in (699 mm)'],
  FLTRXL: ['919 lb (417 kg)', '27.5 in (699 mm)']
};

for (const code of ['FLHXL', 'FLHX', 'FLTRXL', 'FLTRX']) {
  const profile = bike(code);
  const model = catalog.models.find(item => item.year === 2026 && item.code === code);
  assert.ok(model, `Missing catalog model ${code}`);
  assert.equal(model.spokedWheels, false);
  for (const [index, label] of ['Running weight', 'Seat height'].entries()) {
    const matches = specifications.overview.filter(entry => entry.label === label && entry.modelCodes.includes(code));
    assert.equal(matches.length, 1);
    assert.equal(matches[0].value, expectedOverview[code][index]);
    assert.match(matches[0].condition, index === 0 ? /90% fuel/ : /180 lb/);
  }
  const fieldsFor = (taskId, label) => specificationsForTask(specifications, model, taskId).fields.find(field => field.label === label).entries;
  assert.ok(fieldsFor('engine-oil', 'Recommended engine oil').some(entry => entry.value.includes('H-D 360 SAE 20W-50') && entry.condition.includes('above 4 °C')));
  assert.match(fieldsFor('primary-lubricant', 'Service fill quantity')[0].condition, /Wet fill/);
  assert.match(fieldsFor('primary-lubricant', 'Primary chaincase dry-fill capacity')[0].condition, /dry-fill/);
  assert.equal(fieldsFor('transmission-lubricant', 'Service fill quantity')[0].value, 'Initially 28 fl oz (0.83 L)');
  for (const task of ['engine-oil', 'primary-lubricant', 'transmission-lubricant']) {
    assert.match(fieldsFor(task, 'Drain plug torque')[0].condition, /new O-ring/);
  }
  assert.equal(fieldsFor('transmission-lubricant', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  assert.equal(fieldsFor('coolant-replacement', 'Coolant capacity')[0].value, 'Approximately 0.82 qt (0.78 L)');
  assert.equal(fieldsFor('brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  assert.equal(fieldsFor('spark-plugs', 'Spark plug type').length, 0);
  assert.ok(!ids(model, 5000).includes('spokes'), `${code} has cast wheels, not spokes.`);
  assert.equal(scheduleReady(profile), true);
  assert.equal(selectSchedule(profile, baseline, null, null, null, null, null, null, null, null, null, null, schedule), schedule);
  assert.ok(ids(profile, 1000).includes('recalls'));
  assert.ok(ids(profile, 1000).includes('calibration'));
  assert.ok(ids(profile, 1000).includes('engine-oil'));
  for (const miles of [1000, 5000, 10000, 50000]) {
    const checklist = checklistTasksForInterval(schedule, miles, profile);
    assert.ok(checklist.some(task => task.id === 'controls'), `${code} must include brake and clutch control lubrication at ${miles} mi.`);
    assert.ok(checklist.some(task => task.id === 'rear-isolators' && task.condition === 'At each rear tire change'), `${code} must show the conditional rear isolator inspection.`);
    assert.equal(checklist.some(task => task.id === 'touring-windshield'), miles === 10000 || miles === 50000, `Windshield inspection must follow the manual's mileage intervals at ${miles} mi.`);
  }
  assert.ok(ids(profile, 45000).includes('coolant-replacement'));
  assert.ok(ids(profile, 50000).includes('front-forks'));
  assert.ok(distanceTasksForInterval(schedule, 30000, profile).some(task => task.id === 'spark-plugs'));
  assert.ok(schedule.timeOrDistance.some(task => task.id === 'brake-fluid' && taskApplies(task, profile)));
  assert.ok(ids(profile, 5000).includes('spokes'), 'Unknown wheel equipment should retain the conditional spoke check.');
  assert.ok(!ids(bike(code, { spokedWheels: false }), 5000).includes('spokes'));
  assert.ok(!ids(bike(code, { cooling: 'Oil/air cooled' }), 45000).includes('coolant-replacement'));
}

assert.equal(scheduleReady(bike('FLHTK')), false);
assert.notEqual(selectSchedule(
  { ...bike('FLHX'), year: 2025 }, baseline, null, schedule2018, null, null, null, null, null, null, null, null, schedule
), schedule);
assert.equal(schedule.coverage.models.join(','), 'FLHXL,FLHX,FLTRXL,FLTRX');
assert.equal(schedule.sourcePages.Touring, '263-267');
assert.equal(schedule.repeatFromMiles, 5000);
assert.equal(schedule.repeatAfterMiles, 50000);
console.log('2026 Touring schedule and model-specific tests passed.');
