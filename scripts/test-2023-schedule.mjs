import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2023, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule2023, miles, profile).map(task => task.id);
const timeIds = profile => schedule2023.timeOrDistance.filter(task => taskApplies(task, profile)).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule2018, schedule2023), schedule2023);
assert.equal(selectSchedule({ year: 2024 }, baseline, schedule2017, schedule2018, schedule2023), baseline);
for (const family of ['Softail', 'Touring', 'Police Touring', 'Trike']) {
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

const police = bike('Police Touring', { cooling: 'Twin-Cooled / liquid-cooled heads', spokedWheels: true });
assert.ok(ids(police, 35000).includes('police-windshield'));
assert.ok(!ids(police, 30000).includes('police-windshield'));
assert.ok(!ids(police, 5000).includes('engine-coolant-check'));
assert.ok(!ids(police, 5000).includes('spokes'));
assert.ok(timeIds(police).includes('rear-isolators-tire-change'));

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
