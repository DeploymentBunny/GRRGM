import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const schedule = await read('../data/schedules/2026-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (modelCode, extra = {}) => ({
  year: 2026,
  family: 'Touring',
  modelCode,
  cooling: 'Center-Cooled / liquid-cooled heads',
  spokedWheels: null,
  ...extra
});
const ids = (profile, miles) => tasksForInterval(schedule, miles, profile).map(task => task.id);

for (const code of ['FLHXL', 'FLHX', 'FLTRXL', 'FLTRX']) {
  const profile = bike(code);
  const model = catalog.models.find(item => item.year === 2026 && item.code === code);
  assert.ok(model, `Missing catalog model ${code}`);
  assert.equal(model.spokedWheels, false);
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
