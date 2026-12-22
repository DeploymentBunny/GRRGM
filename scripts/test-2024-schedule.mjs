import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, annualTasksForProfile, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const schedule2024 = await read('../data/schedules/2024-m8.json');
const specs2024 = await read('../data/specifications-2024.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2024, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule2024, miles, profile).map(task => task.id);
const timeIds = profile => schedule2024.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule2018, schedule2023, schedule2024), schedule2024);
assert.equal(scheduleReady(bike('Trike')), true);
assert.equal(scheduleReady(bike('Touring')), true);
assert.equal(scheduleReady(bike('Softail')), false);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FL' })), true);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FX' })), true);
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: 'FLTRXSTSE' })), true);
assert.equal(scheduleReady(bike('CVO Trike')), false);
assert.equal(scheduleReady(bike('Pan America')), false);
assert.ok(schedule2024.sourceIds.includes('hd-2024-touring-owner'));
assert.ok(schedule2024.sourceIds.includes('hd-2024-street-road-owner'));

const reviewedCodes = ['FLHX', 'FLTRX', 'FLHTK', 'FLTRK', 'FLHRXS'];
const baselineActions = [
  'recalls', 'calibration', 'electrical', 'front-tire-pressure', 'rear-tire-pressure',
  'front-brake-level', 'rear-brake-level', 'front-brake-moisture', 'rear-brake-moisture',
  'oil-brake-lines', 'fuel-lines', 'brakes', 'engine-oil', 'exhaust', 'belt-inspection',
  'belt-adjustment', 'controls', 'clutch-cable-lubrication', 'clutch-cable-adjustment',
  'side-stand', 'radiators-or-oil-cooler', 'fuel-door', 'road-test'
];
for (const code of reviewedCodes) {
  const model = { ...catalog.models.find(item => item.year === 2024 && item.code === code), spokedWheels: true };
  const source = ['FLHX', 'FLTRX'].includes(code) ? 'hd-2024-street-road-owner' : 'hd-2024-touring-owner';
  for (const miles of schedule2024.intervalsMiles) {
    const expected = [...baselineActions];
    if (miles > 1000) expected.push('air-cleaner');
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if (code !== 'FLHRXS') expected.push('engine-coolant-check');
    if (code !== 'FLHRXS' && miles === 45000) expected.push('coolant-replacement');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) {
      expected.push('primary-lubricant', 'touring-front-brake-fastener', 'touring-front-axle-fastener',
        'touring-rear-axle-fastener', 'touring-hand-control-fastener', 'touring-clutch-fastener');
    }
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission-lubricant');
    if ([25000, 50000].includes(miles)) expected.push('steering-bearings');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('touring-windshield');
    if (miles === 50000) expected.push('front-forks');
    assert.deepEqual(ids(model, miles).sort(), expected.sort(), `${code} at ${miles} mi`);
  }
  const checklist = checklistTasksForInterval(schedule2024, 5000, model);
  assert.ok(checklist.some(task => task.id === 'rear-isolators' && task.condition === 'At each rear tire change'));
  const annualIds = annualTasksForProfile(schedule2024, model).map(task => task.id);
  assert.ok(annualIds.includes('front-tire-pressure') && annualIds.includes('rear-tire-pressure'));
  assert.ok(schedule2024.tasks.find(task => task.id === 'air-cleaner').severeUseModelCodes.includes(code));
  for (const [miles, expected] of [[50000, true], [55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(ids(model, miles).includes('spokes'), expected, `${code} spoke check at ${miles}`);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule2024, miles, model).some(task => task.id === 'fuel-filter'), `${code} fuel filter at ${miles}`);
    assert.ok(checklistTasksForInterval(schedule2024, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule2024, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule2024, 200000, model).some(task => task.id === 'fuel-filter'));
  const fields = (task, field) => specificationsForTask(specs2024, model, task).fields.find(item => item.label === field).entries;
  for (const [task, field, value] of [
    ['engine-oil', 'Service oil-change quantity', '4.75 qt (4.5 L)'],
    ['primary-lubricant', 'Service fill quantity', 'Approximately 30 fl oz (0.9 L)'],
    ['transmission-lubricant', 'Service fill quantity', 'Initially 28 fl oz (0.83 L)'],
    ['spark-plugs', 'Spark plug gap', '0.031–0.035 in (0.80–0.90 mm)'],
    ['spark-plugs', 'Spark plug torque', '84–108 in-lb (9.5–12.2 N·m)'],
    ['brakes', 'Brake pad wear limit', '0.4 mm (0.016 in) minimum friction material thickness']
  ]) {
    assert.equal(fields(task, field)[0].value, value, `${code}: ${field}`);
    assert.equal(fields(task, field)[0].sourceId, source, `${code}: ${field} source`);
  }
  assert.match(fields('engine-oil', 'Service oil-change quantity')[0].condition, /Initially add 4\.0 qt/);
  assert.match(fields('primary-lubricant', 'Service fill quantity')[0].condition, /Wet fill/);
  assert.equal(fields('spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields('engine-oil', 'Engine oil capacity')[0].value,
    ['FLHTK', 'FLTRK'].includes(code) ? '5.0 qt (4.7 L)' : '5.2 qt (4.9 L)');
  if (code !== 'FLHRXS') {
    assert.equal(fields('engine-coolant-check', 'Coolant capacity')[0].value,
      ['FLHTK', 'FLTRK'].includes(code) ? 'Approximately 0.8 qt (0.76 L)' : 'Approximately 0.82 qt (0.78 L)');
  }
  assert.match(fields('front-tire-pressure', 'Specified front tire')[0].value,
    ['FLHTK', 'FLTRK'].includes(code) ? /130\/70B18/ : /130\/60B19/);
}
for (const model of catalog.models.filter(item => item.year === 2024 && !reviewedCodes.includes(item.code))) {
  assert.ok(!checklistTasksForInterval(schedule2024, 5000, model).some(task => ['recalls', 'rear-isolators'].includes(task.id)), model.code);
  assert.ok(!annualTasksForProfile(schedule2024, model).some(task => task.id === 'front-tire-pressure'), model.code);
  for (const task of ['engine-oil', 'primary-lubricant', 'transmission-lubricant', 'front-tire-pressure', 'rear-tire-pressure', 'spark-plugs', 'brakes', 'engine-coolant-check', 'controls']) {
    assert.ok(specificationsForTask(specs2024, model, task).fields.every(field => field.entries.length === 0), model.code);
  }
  assert.ok(!distanceTasksForInterval(schedule2024, 200000, model).some(task => task.id === 'fuel-filter'), model.code);
}

for (const code of ['FLHX', 'FLTRX']) {
  const model = catalog.models.find(entry => entry.year === 2024 && entry.code === code);
  assert.ok(model);
  assert.equal(selectSchedule(model, baseline, schedule2017, schedule2018, schedule2023, schedule2024), schedule2024);
  assert.ok(tasksForInterval(schedule2024, 1000, model).some(task => task.id === 'engine-oil'));
  for (const [taskId, label, expected] of [
    ['engine-oil', 'Drain plug torque', '19–28.5 N·m (14–21 ft-lb)'],
    ['primary-lubricant', 'Drain plug torque', '19–28.5 N·m (14–21 ft-lb)'],
    ['transmission-lubricant', 'Drain plug torque', '19–28.5 N·m (14–21 ft-lb)'],
    ['front-tire-pressure', 'Front tire pressure', '248 kPa (36 psi)'],
    ['rear-tire-pressure', 'Rear tire pressure', '276 kPa (40 psi)']
  ]) {
    const field = specificationsForTask(specs2024, model, taskId).fields.find(item => item.label === label);
    assert.equal(field.entries[0].value, expected, `${code}: ${label}`);
  }
}

const trike = bike('Trike', { cooling: 'Twin-Cooled / liquid-cooled heads' });
assert.ok(ids(trike, 1000).includes('trike-oil-pan-fastener'));
assert.ok(!ids(trike, 5000).includes('trike-oil-pan-fastener'));
assert.ok(ids(trike, 20000).includes('trike-rear-isolators'));
assert.ok(!ids(trike, 10000).includes('trike-rear-isolators'));
assert.ok(ids(trike, 10000).includes('primary-lubricant'));
assert.ok(!ids(trike, 5000).includes('primary-lubricant'));
assert.ok(ids(trike, 20000).includes('transmission-lubricant'));
assert.ok(ids(trike, 1000).includes('engine-coolant-check'));

const softailFL = bike('Softail', { scheduleVariant: 'FL', spokedWheels: true });
const softailFX = bike('Softail', { scheduleVariant: 'FX', spokedWheels: true });
assert.ok(ids(softailFL, 1000).includes('softail-steering-bearings'));
assert.ok(ids(softailFL, 1000).includes('spokes'));
assert.ok(!ids(softailFL, 1000).includes('air-cleaner'));
assert.ok(ids(softailFL, 5000).includes('air-cleaner'));
assert.ok(timeIds(softailFL).includes('softail-fl-air-cleaner-service'));
assert.ok(!timeIds(softailFX).includes('softail-fl-air-cleaner-service'));


const touring = bike('Touring', { cooling: 'Twin-Cooled / liquid-cooled heads', spokedWheels: true });
assert.ok(ids(touring, 45000).includes('engine-coolant-check'));
assert.ok(ids(touring, 30000).includes('touring-windshield'));
assert.ok(ids(touring, 5000).includes('spokes'));
assert.ok(!ids(touring, 10000).includes('spokes'));
assert.ok(ids(touring, 45000).includes('coolant-replacement'));
assert.ok(!ids(touring, 40000).includes('coolant-replacement'));
assert.ok(!ids(bike('Touring', { cooling: 'Oil/air cooled' }), 45000).includes('coolant-replacement'));

const cvoStreet = bike('CVO Touring', { scheduleVariant: 'FLHXSE' });
const cvoRoad = bike('CVO Touring', { scheduleVariant: 'FLTRXSE', spokedWheels: true });
const cvoRoadST = bike('CVO Touring', { scheduleVariant: 'FLTRXSTSE', spokedWheels: true });
assert.ok(ids(cvoStreet, 5000).includes('cvo-engine-breather'));
assert.ok(!ids(cvoStreet, 1000).includes('cvo-engine-breather'));
assert.ok(!ids(cvoStreet, 5000).includes('cvo-spokes'));
assert.ok(ids(cvoRoad, 5000).includes('cvo-spokes'));
assert.ok(ids(cvoRoadST, 5000).includes('cvo-spokes'));
assert.ok(timeIds(cvoRoad).includes('brake-fluid'));
assert.ok(timeIds(touring).includes('fuel-filter'));
assert.equal(schedule2024.sourcePages.Softail.FL, '29-49');
assert.equal(schedule2024.sourcePages['CVO Touring'].FLTRXSTSE, '197-217');
console.log('2024 schedule selection and model-specific tests passed.');
