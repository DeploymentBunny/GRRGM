import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const schedule2017 = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const schedule2024 = await read('../data/schedules/2024-m8.json');
const schedule2025 = await read('../data/schedules/2025-m8.json');
const baseline = await read('../data/schedules/common-m8.json');
const bike = (family, extra = {}) => ({ year: 2025, family, cooling: 'Oil/air cooled', ...extra });
const ids = (profile, miles) => tasksForInterval(schedule2025, miles, profile).map(task => task.id);

assert.equal(selectSchedule(bike('Touring'), baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), schedule2025);
assert.equal(selectSchedule({ ...bike('Touring'), year: 2024 }, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), schedule2024);
assert.equal(selectSchedule({ ...bike('Touring'), year: 2026 }, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025), baseline);

for (const family of ['Trike', 'Touring', 'Police Touring']) {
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
assert.ok(!ids(bike('Police Touring', { cooling: 'Twin-Cooled / liquid-cooled heads' }), 45000).includes('coolant-replacement'));
assert.ok(!ids(bike('Softail', { scheduleVariant: 'FL', cooling: 'Twin-Cooled / liquid-cooled heads' }), 45000).includes('coolant-replacement'));
assert.ok(!ids(bike('CVO Touring', { scheduleVariant: 'FLHXSE', cooling: 'Twin-Cooled / liquid-cooled heads' }), 45000).includes('coolant-replacement'));
assert.ok(schedule2025.timeOrDistance.some(task => task.id === 'brake-fluid' && taskApplies(task, liquidTrike)));

assert.equal(schedule2025.coverage.years.join(','), '2025');
assert.equal(schedule2025.sourcePages.Trike, '5-25');
assert.equal(schedule2025.sourcePages.Softail.FL, '29-49');
assert.equal(schedule2025.sourcePages['CVO Touring'].FLTRXSTSE, '221-241');
assert.equal(schedule2025.sourcePages.Touring, '125-145, 173-193 and 269-289');
console.log('2025 schedule selection and model-specific tests passed.');
