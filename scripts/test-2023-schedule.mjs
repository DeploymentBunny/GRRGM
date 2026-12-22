import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer } from '../js/schedules.js';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const specs2023 = await read('../data/specifications-2023.json');
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2023, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule2023, miles, profile).map(task => task.id);
const timeIds = profile => schedule2023.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

const touringCodes = ['FLHXST','FLHTK','FLTRXST','FLTRX','FLHFB','FLHXSANV','FLHXS','FLTRXSANV','FLTRXS','FLHTKANV','FLHRXS','FLHX','FLTRK'];
const unlistedTires = ['FLHXSANV','FLTRXSANV','FLHTKANV'];
const unknownCooling = ['FLHFB','FLHXSANV','FLTRXSANV','FLHTKANV'];
const baselineActions = [
  'recalls', 'calibration', 'electrical', 'tires', 'front-brake-level', 'rear-brake-level',
  'front-brake-moisture', 'rear-brake-moisture', 'oil-brake-lines', 'fuel-lines', 'brakes',
  'engine-oil', 'exhaust', 'belt-inspection', 'belt-adjustment', 'controls',
  'clutch-cable-lubrication', 'clutch-cable-adjustment', 'side-stand', 'radiators-or-oil-cooler',
  'fuel-door', 'road-test'
];
const fields = (model, task, field) => specificationsForTask(specs2023, model, task).fields.find(item => item.label === field).entries;
for (const code of touringCodes) {
  const found = catalog.models.find(item => item.year === 2023 && item.code === code);
  const model = found && { ...found, spokedWheels: true };
  assert.ok(model, `Missing 2023 ${code}`);
  assert.equal(selectSchedule(model, baseline, schedule2017, schedule2018, schedule2023), schedule2023);
  for (const miles of schedule2023.intervalsMiles) {
    const expected = [...baselineActions];
    if (miles > 1000) expected.push('air-cleaner');
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if (['FLHTK', 'FLTRK', ...unknownCooling].includes(code)) expected.push('engine-coolant-check');
    if (['FLHTK', 'FLTRK', ...unknownCooling].includes(code) && miles === 45000) expected.push('coolant-replacement');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('primary-lubricant', 'touring-fasteners');
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission-lubricant');
    if ([25000, 50000].includes(miles)) expected.push('steering-bearings');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('touring-windshield');
    if (miles === 50000) expected.push('front-forks');
    assert.deepEqual(ids(model, miles).sort(), expected.sort(), `${code} at ${miles} mi`);
  }
  const checklist = checklistTasksForInterval(schedule2023, 5000, model);
  assert.ok(checklist.some(task => task.id === 'rear-isolators-tire-change' && task.condition === 'At each rear tire change'));
  assert.ok(schedule2023.tasks.find(task => task.id === 'side-stand').severeUseModelCodes.includes(code));
  for (const [miles, expected] of [[50000, true], [55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(ids(model, miles).includes('spokes'), expected, `${code} spoke check at ${miles}`);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule2023, miles, model).some(task => task.id === 'fuel-filter'), `${code} fuel filter at ${miles}`);
    assert.ok(checklistTasksForInterval(schedule2023, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule2023, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule2023, 200000, model).some(task => task.id === 'fuel-filter'));
  for (const [task, value] of [['engine-oil', '4.5 L (4.75 US qt), including filter'], ['primary-lubricant', 'Approximately 0.9 L (30 US fl oz)'], ['transmission-lubricant', 'Initially 0.83 L (28 US fl oz)']]) {
    assert.equal(fields(model, task, 'Service fill quantity')[0].value, value);
    const [torque] = fields(model, task, 'Drain plug torque');
    assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)');
    assert.match(torque.condition, /new O-ring/i);
    assert.equal(torque.sourceId, 'hd-2023-touring-owner');
  }
  assert.equal(fields(model, 'transmission-lubricant', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  for (const [field, value] of [['Front tire pressure', '248 kPa (36 psi)'], ['Rear tire pressure', '276 kPa (40 psi)']]) {
    const entries = fields(model, 'tires', field);
    assert.equal(entries.length, unlistedTires.includes(code) ? 0 : 1, `${code}: ${field}`);
    if (entries.length) assert.equal(entries[0].value, value);
  }
  for (const field of ['Front brake pad wear limit', 'Rear brake pad wear limit']) {
    assert.equal(fields(model, 'brakes', field)[0].value, '0.4 mm (0.016 in) friction material minimum');
  }
  assert.equal(fields(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fields(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.equal(fields(model, 'engine-oil', 'Recommended engine oil').length, 4);
  assert.match(fields(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(fields(model, 'tires', 'Specified front tire').length, unlistedTires.includes(code) ? 0 : 1);
  assert.equal(fields(model, 'tires', 'Specified rear tire').length, unlistedTires.includes(code) ? 0 : 1);
  assert.equal(fields(model, 'engine-oil', 'Engine oil capacity').length, [...unknownCooling, 'FLHXST', 'FLTRXST'].includes(code) ? 0 : 1);
  assert.equal(fields(model, 'engine-coolant-check', 'Coolant capacity').length, ['FLHTK', 'FLTRK'].includes(code) ? 1 : 0);
  assert.equal(specificationsForTask(specs2023, model, 'front-forks'), null);
}
const otherModel = catalog.models.find(item => item.year === 2023 && item.family === 'Softail');
assert.equal(fields(otherModel, 'engine-oil', 'Drain plug torque').length, 0);
assert.equal(fields(otherModel, 'tires', 'Front tire pressure').length, 0);
assert.equal(fields(otherModel, 'spark-plugs', 'Spark plug torque').length, 0);
assert.ok(!checklistTasksForInterval(schedule2023, 5000, otherModel).some(task => task.id === 'recalls'));
assert.ok(!distanceTasksForInterval(schedule2023, 200000, otherModel).some(task => task.id === 'fuel-filter'));
assert.equal(specificationsForTask(specs2023, { ...otherModel, year: 2024 }, 'engine-oil'), null);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule2018, schedule2023), schedule2023);
assert.equal(selectSchedule({ year: 2024 }, baseline, schedule2017, schedule2018, schedule2023), baseline);
for (const family of ['Softail', 'Touring', 'Trike']) {
  assert.equal(scheduleReady(bike(family)), true);
}
assert.equal(scheduleReady(bike('CVO Touring')), false);
assert.equal(scheduleReady(bike('CVO Trike')), false);
assert.equal(scheduleReady(bike('Pan America')), false);

const trike = bike('Trike', { cooling: 'Twin-Cooled / liquid-cooled heads' });
assert.ok(ids(trike, 1000).includes('oil-pan-fastener'));
assert.ok(!ids(trike, 5000).includes('oil-pan-fastener'));
assert.ok(ids(trike, 20000).includes('rear-isolators'));
assert.ok(!ids(trike, 10000).includes('rear-isolators'));
assert.ok(ids(trike, 45000).includes('coolant-replacement'));

const softail = bike('Softail', { spokedWheels: true });
assert.ok(ids(softail, 1000).includes('spokes'));
assert.ok(ids(softail, 1000).includes('steering-bearings-adjustment'));
assert.ok(!ids(softail, 1000).includes('steering-bearings-softail-lubrication'));
assert.ok(ids(softail, 30000).includes('steering-bearings-softail-lubrication'));


const touring = bike('Touring', { cooling: 'Twin-Cooled / liquid-cooled heads' });
assert.ok(ids(touring, 45000).includes('coolant-replacement'));
assert.ok(!ids(touring, 30000).includes('coolant-replacement'));
assert.ok(ids(touring, 30000).includes('touring-windshield'));

const cvoLimited = bike('CVO Touring', {
  scheduleVariant: 'FLTRKSEANV',
  cooling: 'Twin-Cooled / liquid-cooled heads'
});
const cvoStreet = bike('CVO Touring', { scheduleVariant: 'FLHXSE' });
const cvoRoad = bike('CVO Touring', { scheduleVariant: 'FLTRXSE', spokedWheels: true });
assert.equal(scheduleReady(cvoLimited), true);
assert.equal(scheduleReady(cvoStreet), true);
assert.equal(scheduleReady(cvoRoad), true);
assert.ok(ids(cvoLimited, 30000).includes('cvo-coolant-replacement'));
assert.ok(!ids(cvoLimited, 45000).includes('cvo-coolant-replacement'));
assert.ok(ids(cvoLimited, 5000).includes('cvo-fuel-door'));
assert.ok(!ids(cvoStreet, 5000).includes('cvo-fuel-door'));
assert.ok(ids(cvoStreet, 5000).includes('cvo-engine-breather'));
assert.ok(!ids(cvoStreet, 1000).includes('cvo-engine-breather'));
assert.ok(ids(cvoRoad, 5000).includes('cvo-road-glide-spokes'));
assert.ok(timeIds(cvoRoad).includes('rear-isolators-tire-change'));
assert.ok(timeIds(touring).includes('brake-fluid'));
assert.ok(timeIds(touring).includes('fuel-filter'));
console.log('2023 schedule selection and model-specific tests passed.');
