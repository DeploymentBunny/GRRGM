import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, tasksForInterval, checklistTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { MOTORCYCLE_INFORMATION_GROUPS, specificationsForGroup, specificationsForTask } from '../js/specifications.js';
import { serviceIntervals, toKm } from '../js/distance.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const schedule = await read('../data/schedules/2027-touring.json');
const cvoSchedule = await read('../data/schedules/2027-cvo.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const specs = await read('../data/specifications-2027.json');
const model = catalog.models.find(item => item.year === 2027 && item.code === 'FLTRX');
const profile = { ...model, modelCode: model.code };
const select = bike => selectSchedule(bike, baseline, null, schedule2018, ...Array(11).fill(null), schedule);
const ids = miles => tasksForInterval(schedule, miles, profile).map(task => task.id);

assert.equal(model.name, 'Road Glide');
assert.equal(model.engineFamily, 'Not sure');
assert.equal(scheduleReady(profile), true);
assert.equal(select(profile), schedule);
for (const other of [
  { ...profile, modelCode: 'FLHXSE' },
  { ...profile, family: 'CVO Touring' },
  { ...profile, year: 2028 },
  { ...profile, engineFamily: 'Milwaukee-Eight' }
]) {
  assert.equal(scheduleReady(other), false);
  assert.notEqual(select(other), schedule);
}
const specificIntervals = {
  'spokes': [1000, 5000, 20000, 35000, 50000],
  'primary-lubricant': [1000, 10000, 20000, 30000, 40000, 50000],
  'transmission-lubricant': [1000, 20000, 40000],
  'steering-bearings': [25000, 50000],
  'touring-windshield': [10000, 20000, 30000, 40000, 50000],
  'coolant-replacement': [45000],
  'front-forks': [50000]
};
for (const miles of schedule.intervalsMiles) {
  const tasks = ids(miles);
  for (const [id, intervals] of Object.entries(specificIntervals)) {
    assert.equal(tasks.includes(id), intervals.includes(miles), `${id} at ${miles}`);
  }
  for (const id of ['engine-oil', 'engine-coolant-check', 'controls', 'fuel-door', 'road-test']) {
    assert.ok(tasks.includes(id), `${id} at ${miles}`);
  }
  assert.equal(tasks.includes('air-cleaner'), miles !== 1000);
}
assert.ok(!tasksForInterval(schedule, 5000, { ...profile, spokedWheels: false }).some(task => task.id === 'spokes'));
assert.ok(tasksForInterval(schedule, 45000, { ...profile, cooling: 'Not sure' }).some(task => task.id === 'coolant-replacement'));
assert.ok(ids(55000).includes('engine-oil'));
assert.ok(!ids(55000).includes('spokes'));
assert.ok(ids(65000).includes('spokes'));
assert.equal(serviceIntervals(toKm(55000, 'mi'), schedule).next, 55000);
assert.ok(!checklistTasksForInterval(schedule, null, profile, 55000).some(task => task.id === 'front-forks'));
assert.deepEqual(schedule.timeOrDistance.find(task => task.id === 'spark-plugs').months, 24);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'spark-plugs').miles, 30000);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'spark-plugs').whicheverFirst, true);
assert.equal(schedule.timeOrDistance.find(task => task.id === 'fuel-filter').miles, 100000);
assert.ok(distanceTasksForOdometer(schedule, 200000, profile).some(task => task.id === 'fuel-filter'));
assert.ok(checklistTasksForInterval(schedule, 1000, profile).some(task => task.id === 'rear-isolators'));
for (const code of schedule.coverage.models) {
  const bike = catalog.models.find(item => item.year === 2027 && item.code === code);
  assert.ok(bike, code);
  assert.equal(scheduleReady(bike), true);
  assert.equal(select(bike), schedule);
  for (const taskId of ['engine-oil', 'primary-lubricant', 'transmission-lubricant', 'front-tire-pressure', 'rear-tire-pressure', 'spark-plugs']) {
    const details = specificationsForTask(specs, bike, taskId);
    assert.ok(details.fields.some(field => field.entries.length), `${code} ${taskId}`);
  }
  assert.equal(specificationsForTask(specs, bike, 'spark-plugs').fields.find(field => field.label === 'Spark plug type').entries.length, 0);
  for (const [taskId, field, value] of [
    ['front-tire-pressure', 'Front tire pressure', '248 kPa (36 psi)'],
    ['rear-tire-pressure', 'Rear tire pressure', '276 kPa (40 psi)'],
    ['engine-oil', 'Service oil-change quantity', '4.76 qt (4.5 L)'],
    ['primary-lubricant', 'Service fill quantity', 'Approximately 30 fl oz (0.9 L)'],
    ['transmission-lubricant', 'Service fill quantity', 'Initially 28 fl oz (0.83 L)'],
    ['spark-plugs', 'Spark plug size', '10 mm']
  ]) {
    assert.equal(specificationsForTask(specs, bike, taskId).fields.find(item => item.label === field).entries[0].value, value);
  }
  const tires = MOTORCYCLE_INFORMATION_GROUPS.find(group => group.id === 'tires');
  assert.ok(specificationsForGroup(specs, bike, tires).topics.some(topic =>
    topic.fields.some(field => field.label === 'Specified front tire' && field.entries[0]?.value.includes('130/60B19'))));
}
const dimensions = MOTORCYCLE_INFORMATION_GROUPS.find(group => group.id === 'dimensions-weight');
const weight = code => specificationsForGroup(specs, catalog.models.find(item => item.year === 2027 && item.code === code), dimensions).overview.find(item => item.label === 'Running weight').value;
assert.equal(weight('FLHRXST'), '787 lb (357 kg)');
assert.equal(weight('FLTRXL'), '919 lb (417 kg)');
assert.equal(specificationsForTask(specs, model, 'controls').fields[0].entries[0].value, 'HARLEY LUBE');
assert.equal(specificationsForTask(specs, { ...model, code: 'FLHXSE' }, 'controls'), null);
for (const code of ['FLHLTSE', 'FLHXLSE', 'FLTRXSE', 'FLTRXSTSE']) {
  const cvo = catalog.models.find(item => item.year === 2027 && item.code === code);
  assert.equal(scheduleReady(cvo), true);
  assert.notEqual(select(cvo), schedule);
  assert.equal(selectSchedule(cvo, baseline, null, schedule2018, ...Array(11).fill(null), schedule, cvoSchedule), cvoSchedule);
  const pressure = specificationsForTask(specs, cvo, 'rear-tire-pressure').fields.find(field => field.label === 'Rear tire pressure').entries;
  assert.equal(pressure.length, 1);
  assert.equal(pressure[0].value, code === 'FLHLTSE' ? '179 kPa (26 psi)' : '276 kPa (40 psi)');
  assert.equal(pressure[0].sourceId, `hd-2027-${code.toLowerCase()}-owner`);
  const brakes = specificationsForTask(specs, cvo, 'brakes').fields;
  assert.equal(brakes.find(field => field.label === 'Rear brake pad wear limit').entries[0].value,
    code === 'FLHLTSE' ? '1.0 mm (0.039 in) friction material minimum' : '0.4 mm (0.016 in) friction material minimum');
  const engine = specificationsForTask(specs, cvo, 'engine-oil').fields;
  assert.equal(engine.find(field => field.label === 'Drain plug torque').entries.length, ['FLHLTSE', 'FLTRXSTSE'].includes(code) ? 0 : 1);
  assert.equal(engine.find(field => field.label === 'Drain plug type').entries.length, ['FLHLTSE', 'FLTRXSTSE'].includes(code) ? 1 : 0);
}
for (const code of cvoSchedule.coverage.models) {
  const cvo = catalog.models.find(item => item.year === 2027 && item.code === code);
  const idsFor = miles => tasksForInterval(cvoSchedule, miles, cvo).map(task => task.id);
  const trike = code === 'FLHLTSE';
  const road = ['FLTRXSE', 'FLTRXSTSE'].includes(code);
  for (const miles of cvoSchedule.intervalsMiles) {
    const ids = idsFor(miles);
    assert.ok(ids.includes('engine-oil'));
    assert.equal(ids.includes('transmission-lubricant'), [1000, 20000, 40000].includes(miles));
    assert.equal(ids.includes('primary-lubricant'), [1000, 10000, 20000, 30000, 40000, 50000].includes(miles));
    assert.equal(ids.includes('air-cleaner'), !trike && miles !== 1000);
    assert.equal(ids.includes('trike-air-cleaner'), trike);
    assert.equal(ids.includes('spokes'), road && [1000, 5000, 20000, 35000, 50000].includes(miles));
    assert.equal(ids.includes('trike-rear-isolators'), trike && [20000, 40000].includes(miles));
    assert.equal(ids.includes('coolant-replacement'), trike && miles === 45000);
    assert.equal(ids.includes('front-forks'), code !== 'FLTRXSTSE' && miles === 50000);
    assert.equal(ids.includes('ohlins-suspension'), code === 'FLTRXSTSE' && miles === 50000);
  }
  assert.ok(idsFor(55000).includes('engine-oil'));
  assert.equal(idsFor(55000).includes('trike-oil-pan-fastener'), false);
  assert.equal(idsFor(55000).includes('spokes'), road);
  assert.ok(checklistTasksForInterval(cvoSchedule, 1000, cvo).some(task => task.id === (trike ? 'trike-differential' : 'rear-isolators')));
  assert.ok(distanceTasksForOdometer(cvoSchedule, 200000, cvo).some(task => task.id === 'fuel-filter'));
  assert.equal(scheduleReady({ ...cvo, scheduleVariant: 'OTHER' }), false);
  assert.equal(scheduleReady({ ...cvo, family: trike ? 'CVO Touring' : 'CVO Trike' }), false);
}
console.log('2027 Touring schedule and model-specific tests passed.');
