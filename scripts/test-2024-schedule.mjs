import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';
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
assert.equal(scheduleReady(bike('Police Touring')), true);
assert.equal(scheduleReady(bike('Softail')), false);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FL' })), true);
assert.equal(scheduleReady(bike('Softail', { scheduleVariant: 'FX' })), true);
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.equal(scheduleReady(bike('CVO Touring', { scheduleVariant: 'FLTRXSTSE' })), true);
assert.equal(scheduleReady(bike('CVO Trike')), false);
assert.equal(scheduleReady(bike('Pan America')), false);
assert.ok(schedule2024.sourceIds.includes('hd-2024-touring-owner'));
assert.ok(schedule2024.sourceIds.includes('hd-2024-street-road-owner'));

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

const police = bike('Police Touring', { cooling: 'Twin-Cooled / liquid-cooled heads', spokedWheels: true });
assert.ok(ids(police, 35000).includes('police-windshield'));
assert.ok(!ids(police, 30000).includes('police-windshield'));
assert.ok(!ids(police, 5000).includes('engine-coolant-check'));
assert.ok(!ids(police, 5000).includes('spokes'));
assert.ok(!ids(police, 5000).includes('fuel-door'));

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
