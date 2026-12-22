import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { findModel, modelsForYear, candidatesForYear, findCandidate, profileModel, isExcludedSpecialModel } from '../js/models.js';
import { selectSchedule, scheduleReady, taskApplies, taskIsAnnual, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, distanceTasksForOdometer, annualTasksForProfile } from '../js/schedules.js';
import { MOTORCYCLE_INFORMATION_GROUPS, specificationsForGroup, specificationsForTask } from '../js/specifications.js';
import { fromKm, toKm, normalizeInterval, serviceIntervals, migrateChecklist, SERVICE_WINDOW_MILES } from '../js/distance.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const candidates = await read('../data/nhtsa-models.json');
const sourceData = await read('../data/sources.json');
const procedures = await read('../data/procedures.json');
const specs = await read('../data/specifications.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule2001 = await read('../data/schedules/2001-sportster-1200c.json');
const schedule2012 = await read('../data/schedules/2012-flhtcuse7.json');
const schedule = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
const schedule2019 = await read('../data/schedules/2019-touring.json');
const schedule2020 = await read('../data/schedules/2020-m8.json');
const schedule2021 = await read('../data/schedules/2021-touring.json');
const schedule2022 = await read('../data/schedules/2022-m8.json');
const schedule2023 = await read('../data/schedules/2023-m8.json');
const schedule2024 = await read('../data/schedules/2024-m8.json');
const schedule2025 = await read('../data/schedules/2025-m8.json');
const schedule2026 = await read('../data/schedules/2026-m8.json');
const schedule2027 = await read('../data/schedules/2027-touring.json');
const schedule2027Cvo = await read('../data/schedules/2027-cvo.json');
const specs2017 = await read('../data/specifications-2017.json');
const specs2001 = await read('../data/specifications-2001.json');
const specs2012 = await read('../data/specifications-2012.json');
const specs2018 = await read('../data/specifications-2018.json');
const specs2019 = await read('../data/specifications-2019.json');
const specs2020 = await read('../data/specifications-2020.json');
const specs2021 = await read('../data/specifications-2021.json');
const specs2022 = await read('../data/specifications-2022.json');
const specs2023 = await read('../data/specifications-2023.json');
const specs2024 = await read('../data/specifications-2024.json');
const specs2025 = await read('../data/specifications-2025.json');
const specs2026 = await read('../data/specifications-2026.json');
const specs2027 = await read('../data/specifications-2027.json');
const model = findModel(catalog, 2017, 'FLHXS');
const profile = { ...model, id: 'primary', modelCode: model.code, model: `${model.name} (${model.code})`, engineFamily: 'Milwaukee-Eight', odometer: 0, distanceUnit: 'mi' };
const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.doesNotMatch(index, /id="time-tasks"/);
assert.doesNotMatch(index, /id="time-distance-list"/);
assert.match(index, /id="app-version" class="version">App v0\.1\.37</);
assert.match(index, /data-view="dashboard"[\s\S]*data-view="motorcycle"[\s\S]*data-view="schedule"/);
assert.match(index, /id="view-motorcycle"[\s\S]*id="motorcycle-info"/);
assert.doesNotMatch(index, /data-view="procedures"|id="view-procedures"/);
assert.match(index, /id="install-button" class="button button-ghost"/);
const historyForm = index.match(/<form id="history-form"[\s\S]*?<\/form>/)?.[0];
assert.ok(historyForm);
assert.match(historyForm, /<button[^>]*value="cancel"[^>]*formnovalidate[^>]*aria-label="Close"/);
assert.match(historyForm, /<button[^>]*value="cancel"[^>]*formnovalidate[^>]*>Cancel<\/button>/);
assert.match(historyForm, /id="history-title-input"[^>]*required/);
assert.equal(model.name, 'Street Glide Special');
assert.equal(profileModel(catalog, profile), model);
const roadKing = findModel(catalog, 2017, 'FLHR');
assert.equal(roadKing.name, 'Road King');
assert.equal(roadKing.engine, '107');
assert.equal(roadKing.cooling, 'Oil/air cooled');
assert.equal(roadKing.family, 'Touring');
assert.equal(scheduleReady(roadKing), true);
assert.ok(tasksForInterval(schedule, 1000, roadKing).some(task => task.id === 'engine-oil'));
assert.match(tasksForInterval(schedule, 1000, roadKing).find(task => task.id === 'fuel-door').label, /if fitted/);
const expected2017 = [
  ['FLHR', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLHRC', 'Touring', '107', 'Not sure', ''],
  ['FLHRXS', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLHTCU', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLHTK', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads', ''],
  ['FLHTKL', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads', ''],
  ['FLHX', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLHXS', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLTRX', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLTRXS', 'Touring', '107', 'Oil/air cooled', ''],
  ['FLTRU', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads', ''],
  ['FLHTCUTG', 'Trike', '107', 'Twin-Cooled / liquid-cooled heads', ''],
  ['FLRT', 'Trike', '107', 'Oil/air cooled', ''],
  ['FLHTKSE', 'CVO Touring', '114', 'Twin-Cooled / liquid-cooled heads', 'FLHTKSE'],
  ['FLHXSE', 'CVO Touring', '114', 'Twin-Cooled / liquid-cooled heads', 'FLHXSE'],];
for (const [code, family, engine, cooling, scheduleVariant] of expected2017) {
  const entry = findModel(catalog, 2017, code);
  assert.ok(entry, `Missing ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.scheduleVariant], [family, engine, cooling, scheduleVariant]);
  assert.equal(scheduleReady(entry), true, `${code} must have a schedule`);
  assert.ok(tasksForInterval(schedule, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.ok(tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLRT')).some(task => task.id === 'parking-brake'));
assert.ok(!tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLHX')).some(task => task.id === 'parking-brake'));
assert.ok(tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLHTKSE')).some(task => task.id === 'cvo-fuel-door'));
assert.ok(!tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLHXSE')).some(task => task.id === 'cvo-fuel-door'));
const expected2018 = [
  ['FLHR', 'Touring', '107', 'Oil/air cooled'],
  ['FLHRXS', 'Touring', '107', 'Oil/air cooled'],
  ['FLHTCU', 'Touring', '107', 'Oil/air cooled'],
  ['FLHTK', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads'],
  ['FLHTKL', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads'],
  ['FLHX', 'Touring', '107', 'Oil/air cooled'],
  ['FLHXS', 'Touring', '107', 'Oil/air cooled'],
  ['FLTRX', 'Touring', '107', 'Oil/air cooled'],
  ['FLTRXS', 'Touring', '107', 'Oil/air cooled'],
  ['FLTRU', 'Touring', '107', 'Twin-Cooled / liquid-cooled heads'],
  ['FLHTCUTG', 'Trike', '107', 'Twin-Cooled / liquid-cooled heads'],
  ['FLRT', 'Trike', '107', 'Oil/air cooled'],
  ['FLHC', 'Softail', '107', 'Oil/air cooled'],
  ['FLHCS', 'Softail', '114', 'Oil/air cooled'],
  ['FLFB', 'Softail', '107', 'Oil/air cooled'],
  ['FLFBS', 'Softail', '114', 'Oil/air cooled'],
  ['FLDE', 'Softail', '107', 'Oil/air cooled'],
  ['FLSL', 'Softail', '107', 'Oil/air cooled'],
  ['FXBR', 'Softail', '107', 'Oil/air cooled'],
  ['FXBRS', 'Softail', '114', 'Oil/air cooled'],
  ['FXBB', 'Softail', '107', 'Oil/air cooled'],
  ['FXFB', 'Softail', '107', 'Oil/air cooled'],
  ['FXFBS', 'Softail', '114', 'Oil/air cooled'],
  ['FXLR', 'Softail', '107', 'Oil/air cooled'],
  ['FLSB', 'Softail', '107', 'Oil/air cooled'],
  ['FLHXSE', 'CVO Touring', '117', 'Oil/air cooled'],
  ['FLTRXSE', 'CVO Touring', '117', 'Oil/air cooled']
];
for (const [code, family, engine, cooling] of expected2018) {
  const entry = findModel(catalog, 2018, code);
  assert.ok(entry, `Missing 2018 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch], [family, engine, cooling, family === 'Softail' ? 'Cable' : 'Hydraulic']);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018), schedule2018);
  assert.ok(tasksForInterval(schedule2018, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.ok(tasksForInterval(schedule2018, 1000, findModel(catalog, 2018, 'FXBR')).some(task => task.id === 'softail-clutch'));
assert.ok(!tasksForInterval(schedule2018, 1000, findModel(catalog, 2018, 'FLHR')).some(task => task.id === 'softail-clutch'));
assert.match(tasksForInterval(schedule2018, 1000, findModel(catalog, 2018, 'FLHR')).find(task => task.id === 'fuel-door').label, /if fitted/);
assert.match(tasksForInterval(schedule2018, 1000, findModel(catalog, 2018, 'FLRT')).find(task => task.id === 'trike-trunk').label, /if fitted/);
const cvo2018 = findModel(catalog, 2018, 'FLHTKSE');
assert.equal(cvo2018.engine, '117');
assert.equal(cvo2018.scheduleVariant, 'FLHTKSE');
assert.ok(tasksForInterval(schedule2018, 1000, cvo2018).some(task => task.id === 'cvo-coolant-inspection'));
for (const code of ['FLHXSE', 'FLTRXSE']) {
  const cvo = findModel(catalog, 2018, code);
  assert.equal(cvo.engineFamily, 'Milwaukee-Eight');
  assert.equal(cvo.scheduleVariant, code);
  assert.equal(scheduleReady(cvo), true);
  assert.ok(tasksForInterval(schedule2018, 1000, cvo).some(task => task.id === 'engine-oil'));
  assert.ok(!tasksForInterval(schedule2018, 1000, cvo).some(task => task.id === 'cvo-coolant-inspection'));
  assert.ok(!schedule2018.timeOrDistance.filter(task => task.id === 'cvo-coolant').some(task => taskApplies(task, cvo)));
}
for (const [code, family, engine] of [
  ['FLHCS ANV', 'Softail', '114'], ['FLFBS ANV', 'Softail', '114'], ['FLFBS ANX', 'Softail', '114'],
  ['FXBRS ANX', 'Softail', '114'], ['FLHTK ANV', 'Touring', '107'],
  ['FLHX ANV', 'Touring', '107'], ['FLHXS ANX', 'Touring', '107'], ['FLHTCUTG ANV', 'Trike', '107'],
  ['FLHTKSE ANV', 'CVO Touring', '117']
]) {
  const entry = findModel(catalog, 2018, code);
  assert.deepEqual([entry.family, entry.engine], [family, engine]);
  assert.equal(scheduleReady(entry), true);
  assert.ok(tasksForInterval(schedule2018, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.ok(tasksForInterval(schedule2018, 1000, findModel(catalog, 2018, 'FLHTKSE ANV')).some(task => task.id === 'cvo-coolant-inspection'));
assert.equal(findModel(catalog, 2017, 'FLSTC'), null);
for (const [year, code, family, engine, liquid, variant] of [
  [2023, 'FLHCS', 'Softail', '114', false, ''], [2023, 'FLFBS', 'Softail', '114', false, ''],
  [2023, 'FXST', 'Softail', '107', false, ''], [2023, 'FXBBS', 'Softail', '114', false, ''],
  [2023, 'FXFBS', 'Softail', '114', false, ''], [2023, 'FXLRS', 'Softail', '117', false, ''],
  [2023, 'FXLRST', 'Softail', '117', false, ''], [2023, 'FXBR', 'Softail', '117', false, ''],
  [2023, 'FLHRXS', 'Touring', '114', false, ''], [2023, 'FLHTK', 'Touring', '114', true, ''],
  [2023, 'FLHX', 'Touring', '107', false, ''], [2023, 'FLHXS', 'Touring', '114', false, ''],
  [2023, 'FLHXST', 'Touring', '117', false, ''], [2023, 'FLTRX', 'Touring', '107', false, ''],
  [2023, 'FLTRXS', 'Touring', '114', false, ''], [2023, 'FLTRK', 'Touring', '114', true, ''],
  [2023, 'FLTRXST', 'Touring', '117', false, ''], [2023, 'FLRT', 'Trike', '114', false, ''],
  [2023, 'FLHTCUTG', 'Trike', '114', true, ''],
  [2024, 'FLHCS', 'Softail', '114', false, 'FL'], [2024, 'FLFBS', 'Softail', '114', false, 'FL'],
  [2024, 'FXST', 'Softail', '107', false, 'FX'], [2024, 'FXBBS', 'Softail', '114', false, 'FX'],
  [2024, 'FXLRS', 'Softail', '117', false, 'FX'], [2024, 'FXLRST', 'Softail', '117', false, 'FX'],
  [2024, 'FXBR', 'Softail', '117', false, 'FX'], [2024, 'FLHRXS', 'Touring', '114', false, ''],
  [2024, 'FLHTK', 'Touring', '114', true, ''], [2024, 'FLTRK', 'Touring', '114', true, ''],
  [2024, 'FLRT', 'Trike', '114', false, ''], [2024, 'FLHTCUTG', 'Trike', '114', true, '']
]) {
  const entry = findModel(catalog, year, code);
  assert.ok(entry, `Missing ${year} ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch, entry.scheduleVariant],
    [family, engine, liquid ? 'Twin-Cooled / liquid-cooled heads' : 'Oil/air cooled', 'Cable', variant]);
  const selected = selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025);
  assert.equal(selected, year === 2023 ? schedule2023 : schedule2024);
  assert.ok(tasksForInterval(selected, 1000, entry).some(task => task.id === 'engine-oil'));
  if (family !== 'Softail') {
    assert.equal(tasksForInterval(selected, 45000, entry).some(task => task.id === 'coolant-replacement'), liquid);
  }
}
for (const code of ['FLHTK', 'FLTRK', 'FLHRXS']) {
  const entry = findModel(catalog, 2024, code);
  assert.ok(entry.sourceIds.includes('hd-2024-touring-owner'), `2024 Touring ${code} must cite its owner's manual`);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025), schedule2024);
}
for (const code of ['FLHX', 'FLTRX']) {
  const entry = findModel(catalog, 2024, code);
  assert.ok(entry, `Missing 2024 ${code}`);
  assert.deepEqual([entry.name, entry.family, entry.engine, entry.cooling, entry.clutch],
    [code === 'FLHX' ? 'Street Glide' : 'Road Glide', 'Touring', '117', 'Twin-Cooled / liquid-cooled heads', 'Not sure']);
  assert.ok(entry.sourceIds.includes('hd-2024-street-road-owner'));
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025), schedule2024);
  assert.ok(tasksForInterval(schedule2024, 1000, entry).some(task => task.id === 'engine-oil'));
  for (const [task, field] of [
    ['engine-oil', 'Drain plug torque'],
    ['primary-lubricant', 'Drain plug torque'],
    ['transmission-lubricant', 'Drain plug torque'],
    ['front-tire-pressure', 'Front tire pressure'],
    ['rear-tire-pressure', 'Rear tire pressure']
  ]) {
    const details = specificationsForTask(specs2024, entry, task);
    const value = details.fields.find(item => item.label === field).entries[0];
    assert.ok(value, `${code}: ${field}`);
    assert.equal(value.sourceId, 'hd-2024-street-road-owner');
  }
}
const touring2023Codes = [
  'FLHXST', 'FLHTK', 'FLTRXST', 'FLTRX', 'FLHFB', 'FLHXSANV',
  'FLHXS', 'FLTRXSANV', 'FLTRXS', 'FLHTKANV', 'FLHRXS', 'FLHX', 'FLTRK'
];
for (const code of touring2023Codes) {
  const entry = findModel(catalog, 2023, code);
  assert.ok(entry, `Missing 2023 Touring ${code}`);
  assert.equal(entry.family, 'Touring');
  assert.ok(entry.sourceIds.includes('hd-2023-touring-owner'));
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025), schedule2023);
  assert.ok(tasksForInterval(schedule2023, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.equal(catalog.models.filter(entry => entry.year === 2023 && entry.family === 'Touring' &&
  touring2023Codes.includes(entry.code)).length, touring2023Codes.length);
for (const code of ['FLHFB', 'FLHXSANV', 'FLTRXSANV', 'FLHTKANV']) {
  const entry = findModel(catalog, 2023, code);
  assert.deepEqual([entry.engine, entry.cooling, entry.clutch], ['Not sure', 'Not sure', 'Not sure']);
}
for (const [code, family, variant, cooling] of [
  ['FLHC', 'Softail', 'FL', 'Oil/air cooled'], ['FLFB', 'Softail', 'FL', 'Oil/air cooled'],
  ['FXBR', 'Softail', 'FX', 'Oil/air cooled'], ['FXBB', 'Softail', 'FX', 'Oil/air cooled'],
  ['FXLRS', 'Softail', 'FX', 'Oil/air cooled'], ['FXLRST', 'Softail', 'FX', 'Oil/air cooled'],
  ['FLHRXS', 'Touring', '', 'Oil/air cooled'], ['FLRT', 'Trike', '', 'Oil/air cooled'],
  ['FLTRT', 'Trike', '', 'Oil/air cooled'], ['FLHTCUTG', 'Trike', '', 'Twin-Cooled / liquid-cooled heads']
]) {
  const entry = findModel(catalog, 2025, code);
  assert.ok(entry, `Missing 2025 ${code}`);
  assert.deepEqual([entry.family, entry.scheduleVariant, entry.cooling, entry.clutch],
    [family, variant, cooling, 'Cable']);
  assert.equal(entry.engine, family === 'Softail' ? '117' : '114');
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, null, null, schedule2025), schedule2025);
  assert.ok(tasksForInterval(schedule2025, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.ok(tasksForInterval(schedule2025, 1000, findModel(catalog, 2025, 'FLHC')).some(task => task.id === 'softail-clutch'));
assert.ok(tasksForInterval(schedule2025, 1000, findModel(catalog, 2025, 'FLHTCUTG')).some(task => task.id === 'engine-coolant-check'));
assert.ok(!tasksForInterval(schedule2025, 1000, findModel(catalog, 2025, 'FLRT')).some(task => task.id === 'engine-coolant-check'));
for (const [code, name, vinModelCode, runningWeightLb] of [
  ['FLHXU', 'Street Glide Ultra', 'AK', 866],
  ['FLTRX', 'Road Glide', 'KH', 838],
  ['FLHX', 'Street Glide', 'KB', 811]
]) {
  const entry = findModel(catalog, 2025, code);
  assert.ok(entry, `Missing 2025 ${name} (${code})`);
  assert.deepEqual([entry.name, entry.family, entry.engine, entry.engineDisplacementCc, entry.transmissionSpeeds,
    entry.runningWeightLb, entry.gvwrLb, entry.vinModelCode, entry.cooling, entry.clutch],
  [name, 'Touring', '117', 1923, 6, runningWeightLb, 1360, vinModelCode, 'Center-Cooled / liquid-cooled heads', 'Not sure']);
  assert.ok(entry.sourceIds.includes('hd-2025-touring-owner'));
  assert.ok(tasksForInterval(schedule2025, 45000, entry).some(task => task.id === 'coolant-replacement'));
  const frontPressure = specificationsForTask(specs2025, entry, 'front-tire-pressure').fields[0].entries;
  const rearPressure = specificationsForTask(specs2025, entry, 'rear-tire-pressure').fields[0].entries;
  assert.equal(frontPressure.length, 1, `${code} front tire pressure`);
  assert.equal(frontPressure[0].value, '248 kPa (36 psi)');
  assert.equal(rearPressure.length, 1, `${code} rear tire pressure`);
  assert.equal(rearPressure[0].value, '276 kPa (40 psi)');
}
for (const [code, name, engine, vinModelCode, runningWeightLb, maxAddedWeightLb] of [
  ['FLHXL', 'Street Glide Limited', '117 VVT', 'AH', 893, 467],
  ['FLHX', 'Street Glide', '117', 'KB', 811, 549],
  ['FLTRXL', 'Road Glide Limited', '117 VVT', 'AL', 919, 441],
  ['FLTRX', 'Road Glide', '117', 'KH', 838, 522]
]) {
  const entry = findModel(catalog, 2026, code);
  assert.ok(entry, `Missing 2026 ${name} (${code})`);
  assert.deepEqual([entry.name, entry.family, entry.engine, entry.engineDisplacementCc, entry.transmissionSpeeds,
    entry.runningWeightLb, entry.maxAddedWeightLb, entry.gvwrLb, entry.vinModelCode],
  [name, 'Touring', engine, 1923, 6, runningWeightLb, maxAddedWeightLb, 1360, vinModelCode]);
  assert.ok(entry.sourceIds.includes('hd-2026-touring-owner'));
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025,
    null, null, null, null, null, schedule2026), schedule2026);
  assert.equal(scheduleReady(entry), true);
  assert.ok(tasksForInterval(schedule2026, 1000, entry).some(task => task.id === 'engine-oil'));
  for (const [taskId, field] of [
    ['front-tire-pressure', 'Front tire pressure'],
    ['rear-tire-pressure', 'Rear tire pressure'],
    ['engine-oil', 'Service oil-change quantity'],
    ['spark-plugs', 'Spark plug torque']
  ]) {
    const details = specificationsForTask(specs2026, entry, taskId);
    assert.ok(details.fields.find(item => item.label === field).entries.length, `${code}: ${field}`);
  }
}
assert.match(tasksForInterval(schedule2025, 1000, findModel(catalog, 2025, 'FLRT')).find(task => task.id === 'trike-trunk').label, /if fitted/);
assert.ok(candidatesForYear(candidates, 2025).length > 0);
assert.deepEqual(modelsForYear(catalog, 2027).map(model => model.code), ['FLHLTSE', 'FLHXLSE', 'FLTRXSE', 'FLTRXSTSE', 'FLTRX', 'FLHXL', 'FLHRXST', 'FLTRXL', 'FLHX', 'FLHXST', 'FLTRXST']);
assert.ok(candidatesForYear(candidates, 2027).length > 0);
assert.equal(findCandidate(candidates, 2017, 'nhtsa:8516').name, 'Street Glide Special');
assert.equal(findCandidate(candidates, 1998, 'nhtsa:8516'), null);
for (const changes of [{ modelCode: '' }, { year: 2019 }, { engineFamily: undefined }, { family: 'Dyna' }, { engine: '114' }, { cooling: 'Not sure' }, { clutch: 'Cable' }, { scheduleVariant: 'OTHER' }]) {
  assert.equal(profileModel(catalog, { ...profile, ...changes }), null);
}
const expected2020 = [
  ['FLHR', '107', 'Oil/air cooled'], ['FLHRXS', '114', 'Oil/air cooled'],
  ['FLHT', '107', 'Oil/air cooled'], ['FLHTK', '114', 'Twin-Cooled / liquid-cooled heads'],
  ['FLHX', '107', 'Oil/air cooled'], ['FLHXS', '114', 'Oil/air cooled'],
  ['FLTRX', '107', 'Oil/air cooled'], ['FLTRXS', '114', 'Oil/air cooled'],
  ['FLTRK', '114', 'Twin-Cooled / liquid-cooled heads']
];
for (const [code, engine, cooling] of expected2020) {
  const entry = findModel(catalog, 2020, code);
  assert.ok(entry, `Missing 2020 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch], ['Touring', engine, cooling, 'Hydraulic']);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020), schedule2020);
  assert.ok(tasksForInterval(schedule2020, 1000, { ...entry, spokedWheels: true }).some(task => task.id === 'spokes'));
}
const specs2020Models = [...expected2020.map(([code]) => code)];
const fields2020 = (code, task, field) => specificationsForTask(specs2020, findModel(catalog, 2020, code), task)
  .fields.find(item => item.label === field).entries;
for (const code of specs2020Models) {
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    assert.equal(fields2020(code, task, 'Service fill quantity').length, 1, `${code}: ${task} fill`);
    assert.equal(fields2020(code, task, 'Drain plug torque')[0].value, '19–28.5 N·m (14–21 ft-lb)');
  }
  assert.equal(fields2020(code, 'transmission-lube', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  assert.equal(fields2020(code, 'brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  for (const field of ['Front tire pressure', 'Rear tire pressure']) {
    assert.equal(fields2020(code, 'tires', field).length, 1, `${code}: ${field}`);
  }
  assert.equal(specificationsForTask(specs2020, findModel(catalog, 2020, code), 'forks'), null);
  assert.equal(fields2020(code, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
}
const softail2020 = [
  ['FLHC', '107'], ['FLHCS', '114'], ['FLFBS', '114'], ['FXST', '107'], ['FLDE', '107'],
  ['FLSL', '107'], ['FXBRS', '114'], ['FXBB', '107'], ['FXFBS', '114'], ['FXLR', '107'],
  ['FLSB', '107'], ['FXDRS', '114'], ['FXLRS', '114']
];
for (const [code, engine] of softail2020) {
  const entry = findModel(catalog, 2020, code);
  assert.ok(entry, `Missing 2020 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch], ['Softail', engine, 'Oil/air cooled', 'Cable']);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020), schedule2020);
  const tasks = tasksForInterval(schedule2020, 1000, entry);
  assert.ok(tasks.some(task => task.id === 'softail-clutch'));
  assert.ok(!tasks.some(task => ['clutch-moisture', 'coolant-inspection', 'fuel-door'].includes(task.id)));
}
const softail = findModel(catalog, 2020, 'FXST');
assert.ok(!tasksForInterval(schedule2020, 25000, softail).some(task => task.id === 'softail-steering-lube'));
assert.ok(tasksForInterval(schedule2020, 30000, softail).some(task => task.id === 'softail-steering-lube'));
assert.ok(tasksForInterval(schedule2020, 60000, softail).some(task => task.id === 'softail-steering-lube'));
assert.ok(!schedule2020.timeOrDistance.filter(task => taskApplies(task, softail)).some(task => task.id === 'coolant'));
assert.equal(scheduleReady({ year: 2020, family: 'Trike' }), false);
assert.equal(selectSchedule({ year: 2020, family: 'Trike' }, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020), baseline);
assert.ok(tasksForInterval(schedule2020, 50000, findModel(catalog, 2020, 'FLHTK')).some(task => task.id === 'forks'));
assert.equal(schedule2020.timeOrDistance.find(task => task.id === 'coolant').miles, 30000);
assert.equal(schedule2020.timeOrDistance.find(task => task.id === 'spark-plugs').months, 24);
for (const code of ['FLFBS', 'FLHCS']) {
  const entry = findModel(catalog, 2022, code);
  assert.ok(entry, `Missing 2022 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch, entry.scheduleVariant], ['Softail', '114', 'Oil/air cooled', 'Cable', 'FL']);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022), schedule2022);
  assert.ok(tasksForInterval(schedule2022, 1000, entry).some(task => task.id === 'clutch'));
  assert.ok(!tasksForInterval(schedule2022, 1000, entry).some(task => task.id === 'air-cleaner'));
  assert.ok(tasksForInterval(schedule2022, 5000, entry).some(task => task.id === 'air-cleaner'));
  assert.ok(tasksForInterval(schedule2022, 30000, entry).some(task => task.id === 'steering-lubrication'));
  assert.ok(tasksForInterval(schedule2022, 50000, entry).some(task => task.id === 'forks'));
  assert.deepEqual(tasksForInterval(schedule2022, 55000, entry), []);
}
for (const [code, engine] of [['FXST', '107'], ['FXBBS', '114'], ['FXFBS', '114'], ['FXLRS', '117'], ['FXLRST', '117']]) {
  const entry = findModel(catalog, 2022, code);
  assert.ok(entry, `Missing 2022 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch, entry.scheduleVariant], ['Softail', engine, 'Oil/air cooled', 'Cable', 'FX']);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022), schedule2022);
  assert.ok(tasksForInterval(schedule2022, 1000, entry).some(task => task.id === 'clutch'));
}
for (const [code, engine, cooling, variant] of [
  ['FLHR', '107', 'Oil/air cooled', 'FLHR'], ['FLHRXS', '114', 'Oil/air cooled', 'FLHR'],
  ['FLHT', '107', 'Oil/air cooled', 'FLHT'], ['FLHTK', '114', 'Twin-Cooled / liquid-cooled heads', 'FLHT'],
  ['FLHX', '107', 'Oil/air cooled', 'FLHT'], ['FLHXS', '114', 'Oil/air cooled', 'FLHT'],
  ['FLHXST', '117', 'Oil/air cooled', 'FLHT'], ['FLTRX', '107', 'Oil/air cooled', 'FLTR'],
  ['FLTRK', '114', 'Twin-Cooled / liquid-cooled heads', 'FLTR']
]) {
  const entry = findModel(catalog, 2022, code);
  assert.ok(entry, `Missing 2022 ${code}`);
  assert.deepEqual([entry.family, entry.engine, entry.cooling, entry.clutch, entry.scheduleVariant], ['Touring', engine, cooling, 'Cable', variant]);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022).id, schedule2022.id);
  const tasks = tasksForInterval(schedule2022, 45000, entry);
  assert.equal(tasks.some(task => task.id === 'touring-coolant-replacement'), cooling.startsWith('Twin-Cooled'));
  assert.ok(tasks.some(task => task.id === 'touring-clutch'));
  assert.ok(!tasks.some(task => task.id === 'clutch'));
}
const touring2022 = catalog.models.filter(entry => entry.year === 2022 && entry.family === 'Touring');
assert.equal(touring2022.length, 11);
const expected2022 = [
  'recalls', 'calibration', 'electrical', 'tires', 'brake-level', 'brake-moisture',
  'engine-oil', 'touring-cooler', 'lines', 'brakes', 'side-stand', 'touring-clutch',
  'controls', 'belt', 'exhaust', 'fuel-door', 'road-test'
];
const specifications2022 = (model, task, field) => specificationsForTask(specs2022, model, task).fields.find(item => item.label === field).entries;
for (const model of touring2022) {
  const spokedModel = { ...model, spokedWheels: true };
  for (const miles of schedule2022.intervalsMiles) {
    const expected = [...expected2022];
    if (miles > 1000) expected.push('air-cleaner');
    if ([1000, 5000, 20000, 35000, 50000].includes(miles)) expected.push('spokes');
    if (model.cooling.startsWith('Twin-Cooled') || model.cooling === 'Not sure') expected.push('touring-coolant');
    if ((model.cooling.startsWith('Twin-Cooled') || model.cooling === 'Not sure') && miles === 45000) expected.push('touring-coolant-replacement');
    if ([1000, 10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('primary', 'touring-fasteners');
    if ([1000, 20000, 40000].includes(miles)) expected.push('transmission');
    if ([25000, 50000].includes(miles)) expected.push('touring-steering');
    if ([10000, 20000, 30000, 40000, 50000].includes(miles)) expected.push('windshield');
    if (miles === 50000) expected.push('forks');
    assert.deepEqual(tasksForInterval(schedule2022, miles, spokedModel).map(task => task.id).sort(), expected.sort(), `${model.code} at ${miles} mi`);
  }
  for (const [task, value] of [
    ['engine-oil', '4.5 L (4.75 US qt)'],
    ['primary', 'Approximately 0.9 L (30 US fl oz)'],
    ['transmission', 'Initially 0.83 L (28 US fl oz)']
  ]) {
    assert.equal(specifications2022(model, task, 'Service fill quantity')[0].value, value, `${model.code}: ${task} quantity`);
    const [torque] = specifications2022(model, task, 'Drain plug torque');
    assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)', `${model.code}: ${task} drain torque`);
    assert.equal(torque.sourceId, 'hd-2022-touring-owner');
  }
  assert.equal(specifications2022(model, 'transmission', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  for (const [field, value] of [['Front tire pressure', '248 kPa (36 psi)'], ['Rear tire pressure', '276 kPa (40 psi)']]) {
    const entries = specifications2022(model, 'tires', field);
    assert.equal(entries.length, 1, `${model.code}: ${field}`);
    if (entries.length) assert.equal(entries[0].value, value);
  }
  for (const field of ['Front brake pad wear limit', 'Rear brake pad wear limit']) {
    assert.equal(specifications2022(model, 'brakes', field)[0].value, '0.4 mm (0.016 in) friction material minimum');
  }
  assert.equal(specificationsForTask(specs2022, model, 'forks'), null);
  assert.equal(specifications2022(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(specifications2022(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(specifications2022(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(specifications2022(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.equal(specifications2022(model, 'engine-oil', 'Recommended engine oil').length, 4);
  assert.match(specifications2022(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(specifications2022(model, 'tires', 'Specified front tire').length, 1);
  assert.equal(specifications2022(model, 'tires', 'Specified rear tire').length, 1);
  assert.equal(specifications2022(model, 'engine-oil', 'Engine oil capacity').length, ['FLHXST', 'FLTRXST', 'FLTRXS'].includes(model.code) ? 0 : 1);
  assert.equal(specifications2022(model, 'touring-coolant', 'Coolant capacity').length, ['FLHTK', 'FLTRK'].includes(model.code) ? 1 : 0);
  const resolved = selectSchedule(model, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022);
  assert.equal(resolved.coverage.throughMiles, undefined);
  assert.equal(schedule2022.coverage.throughMiles, 50000);
  assert.deepEqual(serviceIntervals(toKm(55000, 'mi'), resolved), { previous: 50000, next: 55000 });
  assert.ok(tasksForInterval(resolved, 55000, model).some(task => task.id === 'engine-oil'));
  for (const [miles, expected] of [[50000, true], [55000, false], [65000, true], [80000, true], [85000, false]]) {
    assert.equal(tasksForInterval(schedule2022, miles, spokedModel).some(task => task.id === 'spokes'), expected, `${model.code} spoke check at ${miles}`);
  }
  for (const miles of [95000, 100000, 105000, 195000, 200000, 205000]) {
    assert.ok(distanceTasksForInterval(schedule2022, miles, model).some(task => task.id === 'fuel-filter'), `${model.code} fuel filter at ${miles}`);
    assert.ok(checklistTasksForInterval(schedule2022, miles, model).some(task => task.id === 'fuel-filter'));
  }
  assert.ok(!distanceTasksForInterval(schedule2022, 190000, model).some(task => task.id === 'fuel-filter'));
  assert.ok(distanceTasksForOdometer(schedule2022, 200000, model).some(task => task.id === 'fuel-filter'));
  const checklist = checklistTasksForInterval(schedule2022, 5000, model);
  assert.ok(checklist.some(task => task.id === 'recalls'));
  assert.ok(checklist.some(task => task.id === 'rear-isolators' && task.condition === 'At each rear tire change'));
  if (model.cooling === 'Not sure') {
    assert.ok(checklist.some(task => task.id === 'touring-coolant' && task.label.includes('if equipped')));
    assert.ok(tasksForInterval(schedule2022, 45000, model).some(task => task.id === 'touring-coolant-replacement'));
  }
}
const softail2022 = findModel(catalog, 2022, 'FLFBS');
assert.equal(serviceIntervals(toKm(55000, 'mi'), schedule2022).next, null);
assert.ok(!checklistTasksForInterval(schedule2022, 5000, softail2022).some(task => task.id === 'recalls'));
assert.ok(!distanceTasksForInterval(schedule2022, 200000, softail2022).some(task => task.id === 'fuel-filter'));
assert.equal(specifications2022(softail2022, 'spark-plugs', 'Spark plug torque').length, 0);
for (const [code, name, variant] of [  ['FLTRXS', 'Road Glide Special', 'FLTR'],
  ['FLTRXST', 'Road Glide ST', 'FLTR']
]) {
  const entry = findModel(catalog, 2022, code);
  assert.ok(entry, `Missing 2022 ${code}`);
  assert.deepEqual([entry.name, entry.family, entry.scheduleVariant], [name, 'Touring', variant]);
  assert.deepEqual([entry.engine, entry.cooling, entry.clutch], ['Not sure', 'Not sure', 'Not sure']);
  assert.deepEqual(entry.sourceIds, ['hd-2022-touring-owner']);
  assert.equal(scheduleReady(entry), true);
  assert.equal(selectSchedule(entry, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022).id, schedule2022.id);
  assert.ok(tasksForInterval(schedule2022, 1000, entry).some(task => task.id === 'engine-oil'));
}
assert.equal(scheduleReady({ year: 2022, family: 'Softail', scheduleVariant: 'UNKNOWN' }), false);
assert.equal(selectSchedule({ year: 2022, family: 'Touring' }, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022), baseline);

const elements = new Map();
function element(selector) {
  if (!elements.has(selector)) {
    let html = '';
    const classes = new Set();
    const node = {
      value: '', textContent: '', checked: false, disabled: false, files: [], dataset: {}, listeners: {},
      classList: {
        toggle(name, force) { if (force === undefined) force = !classes.has(name); if (force) classes.add(name); else classes.delete(name); return force; },
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        contains(name) { return classes.has(name); }
      },
      addEventListener(type, handler) { this.listeners[type] = handler; },
      removeAttribute(name) { delete this[name]; },
      close() {}, showModal() {}, focus() {},
      set innerHTML(value) { html = value; if (selector === '#bike-model-preset') this.value = ''; },
      get innerHTML() { return html; }
    };
    elements.set(selector, node);
  }
  return elements.get(selector);
}
const document = { querySelector: element, querySelectorAll: () => [] };
const saved = [];
const stores = { profile: new Map(), history: new Map(), state: new Map() };
let nextId = 0;
let failChecklistRead = false;
let failChecklistWrite = false;
let confirmDelete = true;
let failDelete = false;
class TestFileReader {
  readAsDataURL(file) { this.result = `data:${file.type};base64,${file.base64}`; this.onload(); }
}
const app = (await readFile(new URL('../js/app.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '')
  .replace(/\binit\(\);\s*$/, '');
const context = { document, window: { addEventListener() {} }, crypto: { randomUUID: () => `new-id-${++nextId}` }, FileReader: TestFileReader, confirm: () => confirmDelete, console: { error() {} }, catalog, candidates, sourceData, baseline, schedule, schedule2001, schedule2018, schedule2019, schedule2020, schedule2021, schedule2022, specs, specs2001, specs2012, specs2017, specs2018, specs2019, specs2020, specs2021, specs2022, specs2023, specs2024, specs2025, specs2026, profile, findModel, modelsForYear, candidatesForYear, findCandidate, profileModel, selectSchedule, scheduleReady, taskApplies, taskIsAnnual, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, annualTasksForProfile, MOTORCYCLE_INFORMATION_GROUPS, specificationsForGroup, specificationsForTask, fromKm, toKm, normalizeInterval, serviceIntervals, migrateChecklist, SERVICE_WINDOW_MILES,
  getRecord: async (store, id) => {
    if (failChecklistRead && store === 'state' && id === 'current') throw new Error('Simulated read failure');
    return stores[store].get(id);
  },
  getAllRecords: async store => [...stores[store].values()],
  putRecord: async (...args) => {
    if (failChecklistWrite && args[0] === 'state' && args[1].id === 'current') throw new Error('Simulated write failure');
    saved.push(args); stores[args[0]].set(args[1].id, structuredClone(args[1]));
  },
  putProfileAndActivate: async profile => {
    saved.push(['profile', profile], ['state', { id: 'active-profile', profileId: profile.id }]);
    stores.profile.set(profile.id, structuredClone(profile));
    stores.state.set('active-profile', { id: 'active-profile', profileId: profile.id });
  },
  deleteMotorcycle: async id => {
    if (failDelete) throw new Error('Simulated delete failure');
    stores.profile.delete(id);
    stores.state.delete(id === 'primary' ? 'current' : `checklist:${id}`);
    for (const [key, entry] of stores.history) if ((entry.profileId || 'primary') === id) stores.history.delete(key);
    const next = stores.profile.get('primary') || stores.profile.values().next().value;
    if (next) stores.state.set('active-profile', { id: 'active-profile', profileId: next.id });
    else stores.state.delete('active-profile');
  },
  replaceAll: async data => { for (const name of Object.keys(stores)) { stores[name].clear(); for (const record of data[name]) stores[name].set(record.id, structuredClone(record)); } },
  setTimeout, clearTimeout };
runInNewContext(`${app}
state.catalog = catalog;
state.candidates = candidates;
state.baseline = baseline;
state.schedule2001 = schedule2001;
state.schedule2017 = schedule;
state.schedule2018 = schedule2018;
state.schedule2019 = schedule2019;
state.schedule2020 = schedule2020;
state.schedule2021 = schedule2021;
state.schedule2022 = schedule2022;
state.schedule = schedule;
state.profile = profile;
state.sources = { sources: [{ id: 'hd-2017-touring-owner', title: '2017 Touring owner manual', reviewed: '2026-12-13' }, { id: 'hd-2018-touring-owner', title: '2018 Touring owner manual', reviewed: '2026-12-13' }, { id: 'hd-2019-touring-owner', title: '2019 Touring owner manual', reviewed: '2026-12-13' }, { id: 'hd-2017-schedule', url: 'https://example.test/2017' }, { id: 'hd-2018-schedule', url: 'https://example.test/2018' }, { id: 'hd-2020-schedule', title: '2020 provided PDF (no public link)' }, { id: 'hd-2020-touring-owner', title: '2020 Touring owner manual', reviewed: '2026-12-13' }, { id: 'hd-2021-touring-owner', title: '2021 Touring owner manual', reviewed: '2026-12-13' }, { id: 'hd-2022-softail-fl-schedule', title: '2022 Softail FL', url: 'https://example.test/2022-fl' }, { id: 'hd-2022-softail-fx-schedule', title: '2022 Softail FX', url: 'https://example.test/2022-fx' }, { id: 'hd-2022-touring-flht-schedule', title: '2022 FLHT Touring', url: 'https://example.test/2022-flht' }, { id: 'hd-2022-touring-owner', title: '2022 Touring owner manual', reviewed: '2026-12-13' }] };
state.sources.sources.push(...sourceData.sources.filter(source => !state.sources.sources.some(existing => existing.id === source.id)));
state.sources.sources.find(item => item.id === 'hd-2017-schedule').title = '2017 official schedule';
state.sources.sources.find(item => item.id === 'hd-2017-schedule').reviewed = '2026-12-13';
state.sources.sources.find(item => item.id === 'hd-2018-schedule').title = '2018 official schedule';
state.sources.sources.find(item => item.id === 'hd-2018-schedule').reviewed = '2026-12-13';
state.sources.sources.push({ id: 'hd-current-interval-procedure', title: 'Current M8 maintenance schedule', reviewed: '2026-12-13' });
state.procedures = { procedures: [] };
state.specs = specs;
state.specs2001 = specs2001;
state.specs2012 = specs2012;
state.specs2017 = specs2017;
state.specs2018 = specs2018;
state.specs2019 = specs2019;
state.specs2020 = specs2020;
state.specs2021 = specs2021;
state.specs2022 = specs2022;
state.specs2023 = specs2023;
state.specs2024 = specs2024;
state.specs2025 = specs2025;
state.specs2026 = specs2026;
globalThis.hooks = { state, taskDetails, specificationEntryMarkup, profileReady, renderAll, renderDashboard, renderMotorcycle, renderSchedule, serviceChecklistOptions, chooseServiceChecklist, openHistoryDialog, renderBikeForm, renderGarage, updateModelPresets, applyModelPreset, bindEvents, loadLocalData, importBackup };
`, context);
const { hooks } = context;
hooks.state.profile = null;
hooks.renderMotorcycle();
assert.match(element('#motorcycle-info').innerHTML, /Add a motorcycle/);
hooks.state.profile = profile;
hooks.renderMotorcycle();
const informationCard = id => element('#motorcycle-info').innerHTML.match(new RegExp(`<section class="panel motorcycle-topic" data-information-group="${id}">[\\s\\S]*?</section>`))?.[0] || '';
const informationCardIds = () => [...element('#motorcycle-info').innerHTML.matchAll(/data-information-group="([^"]+)"/g)].map(match => match[1]);
const expectedInformationCardIds = ['engine', 'fuel', 'dimensions-weight', 'tires', 'engine-oil', 'primary', 'transmission', 'spark-plugs', 'brakes', 'coolant', 'controls'];
assert.deepEqual(informationCardIds(), expectedInformationCardIds);
assert.match(informationCard('engine'), /Milwaukee-Eight/);
assert.match(informationCard('engine'), /Model-level sources \(not field-specific\)/);
assert.match(informationCard('fuel'), /Fuel tank capacity[\s\S]*6\.0 US gal \(22\.7 L\)/);
assert.match(informationCard('fuel'), /Low fuel warning[\s\S]*Approximately 1\.0 US gal \(3\.8 L\) remaining/);
assert.match(informationCard('spark-plugs'), /Spark plug type[\s\S]*Not yet verified for this model/);
assert.match(informationCard('tires'), /Dunlop D408F 130\/60B19/);
assert.match(hooks.taskDetails({ id: 'tires' }), /Dunlop D408F 130\/60B19/);
assert.doesNotMatch(element('#motorcycle-info').innerHTML, /Limited model-specific information/);
const limitedCvo = findModel(catalog, 2017, 'FLHXSE');
hooks.state.profile = { ...limitedCvo, id: 'primary', modelCode: limitedCvo.code };
hooks.renderMotorcycle();
assert.match(element('#motorcycle-info').innerHTML, /Limited model-specific information/);
assert.match(informationCard('spark-plugs'), /89–133 in-lb \(10–15 N·m\)/);
assert.match(hooks.taskDetails({ id: 'tires' }), /Limited model-specific information/);
hooks.state.profile = profile;
hooks.renderMotorcycle();
assert.doesNotMatch(element('#motorcycle-info').innerHTML, /Maximum engine torque/);
for (const dataset of [specs2001, specs2012, specs2017, specs2018, specs2019, specs2020, specs2021, specs2022, specs2023, specs2024, specs2025, specs2026]) {
  for (const reviewed of catalog.models.filter(item => item.year === dataset.year)) {
    hooks.state.profile = { ...reviewed, id: 'primary', modelCode: reviewed.code };
    hooks.renderMotorcycle();
    for (const entry of dataset.entries.filter(item => item.modelCodes.includes(reviewed.code))) {
      const group = MOTORCYCLE_INFORMATION_GROUPS.find(item => item.topicIds.includes(entry.topicId));
      const topic = dataset.topics.find(item => item.id === entry.topicId);
      const markup = hooks.specificationEntryMarkup(entry);
      assert.ok(informationCard(group.id).includes(markup), `${dataset.year} ${reviewed.code}: ${entry.field} missing from ${group.id}`);
      for (const taskId of topic.taskIds.filter(id => !dataset.excludedTaskIds.includes(id))) {
        assert.ok(hooks.taskDetails({ id: taskId }).includes(markup), `${dataset.year} ${reviewed.code}: ${entry.field} missing from ${taskId}`);
      }
    }
    for (const entry of (dataset.overview || []).filter(item => item.modelCodes.includes(reviewed.code))) {
      const group = MOTORCYCLE_INFORMATION_GROUPS.find(item => item.overviewLabels.includes(entry.label));
      assert.ok(informationCard(group.id).includes(hooks.specificationEntryMarkup(entry)), `${dataset.year} ${reviewed.code}: ${entry.label} missing from ${group.id}`);
    }
  }
}
const trike2017 = findModel(catalog, 2017, 'FLRT');
hooks.state.profile = { ...trike2017, id: 'primary', modelCode: trike2017.code };
hooks.renderMotorcycle();
assert.match(informationCard('spark-plugs'), /Spark plug torque[\s\S]*Not yet verified for this model/);
assert.match(informationCard('tires'), /Front tire size[\s\S]*Not yet verified for this model/);
assert.match(informationCard('fuel'), /Not available in this overview yet/);
assert.match(hooks.taskDetails({ id: 'spark-plugs' }), /Spark plug torque:<\/span> <span>Not yet verified for this model/);
assert.match(hooks.taskDetails({ id: 'tires' }), /Front tire size:<\/span> <span>Not yet verified for this model/);
assert.doesNotMatch(informationCard('spark-plugs'), /84–108 in-lb/);
assert.equal(hooks.taskDetails({ id: 'calibration' }), '');
const street2026 = findModel(catalog, 2026, 'FLHX');
hooks.state.profile = { ...street2026, id: 'primary', modelCode: street2026.code };
hooks.renderMotorcycle();
assert.match(informationCard('dimensions-weight'), /Running weight[\s\S]*811 lb/);
assert.match(informationCard('dimensions-weight'), /Overall length/);
assert.match(informationCard('engine-oil'), /Recommended engine oil[\s\S]*H-D 360 SAE 20W-50/);
assert.match(hooks.taskDetails({ id: 'primary-lubricant' }), /30 fl oz \(0\.9 L\)[\s\S]*Wet fill/);
assert.match(hooks.taskDetails({ id: 'engine-coolant-check' }), /0\.82 qt \(0\.78 L\)/);
assert.match(hooks.taskDetails({ id: 'spark-plugs' }), /Spark plug type:<\/span> <span>Not yet verified/);
hooks.state.profile = { ...profile, year: 2016, modelCode: '', model: 'Unlisted' };
hooks.renderMotorcycle();
assert.deepEqual(informationCardIds(), expectedInformationCardIds);
assert.match(informationCard('engine'), /Not available in this overview yet/);
hooks.state.profile = { ...profile, engine: 'unverified' };
hooks.renderMotorcycle();
assert.match(informationCard('engine'), /Not available in this overview yet/);
assert.equal(hooks.taskDetails({ id: 'engine-oil' }), '');
Object.assign(hooks.state.sources.sources.find(item => item.id === 'hd-2001-sportster-owner'), { title: '2001 XLH Models Owner manual', reviewed: '2026-12-21' });
Object.assign(hooks.state.sources.sources.find(item => item.id === 'hd-2023-touring-owner'), { title: '2023 Touring owner manual', reviewed: '2026-12-13' });
const roadKing2022 = findModel(catalog, 2022, 'FLHR');
hooks.state.profile = { ...roadKing2022, id: 'primary', modelCode: roadKing2022.code };
const recallDetails = hooks.taskDetails({ id: 'recalls' });
assert.match(recallDetails, /href="https:\/\/www\.harley-davidson\.com\/us\/en\/tools\/service-recalls\.html"/);
assert.match(recallDetails, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
assert.doesNotMatch(recallDetails, /Model-specific service information/);
const street2017 = findModel(catalog, 2017, 'FLHXS');
hooks.state.profile = { ...street2017, id: 'primary', modelCode: street2017.code };
const calibrationTask = schedule.tasks.find(task => task.id === 'calibration');
assert.match(calibrationTask.label, /latest engine control module \(ECM\) calibration/);
assert.match(calibrationTask.action, /ECM calibration is engine-management software/);
assert.equal(hooks.taskDetails(calibrationTask), '');
hooks.state.profile = { ...roadKing2022, id: 'primary', modelCode: roadKing2022.code };
assert.match(hooks.taskDetails({ id: 'engine-oil' }), /19–28\.5 N·m/);
assert.match(hooks.taskDetails({ id: 'engine-oil' }), /2022 Touring owner manual/);
assert.match(hooks.taskDetails({ id: 'tires' }), /248 kPa \(36 psi\)/);
const street2023 = findModel(catalog, 2023, 'FLHX');
hooks.state.profile = { ...street2023, id: 'primary', modelCode: street2023.code };
assert.match(hooks.taskDetails({ id: 'engine-oil' }), /19–28\.5 N·m/);
assert.match(hooks.taskDetails({ id: 'engine-oil' }), /2023 Touring owner manual/);
assert.match(hooks.taskDetails({ id: 'tires' }), /248 kPa \(36 psi\)/);
hooks.state.profile = { ...roadKing2022, id: 'primary', modelCode: roadKing2022.code };
hooks.state.schedule = schedule2022;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /General maintenance references · Milwaukee-Eight/);
assert.match(element('#current-checklist').innerHTML, /Current M8 schedule baseline/);
assert.match(element('#current-checklist').innerHTML, /Selected 2017 and 2018 Touring oil plug torques/);
hooks.state.profile = profile;
hooks.state.schedule = schedule;
hooks.state.procedures = procedures;
assert.equal(hooks.profileReady(), true);
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(element('#next-service-miles').textContent, '1,000 mi (≈ 1,609 km)');
assert.equal(element('#current-interval-title').textContent, '1,000 mi (≈ 1,609 km) service');
assert.match(element('#interval-chips').innerHTML, /1,000 mi \(≈ 1,609 km\).*Not recorded · Current checklist/);
assert.match(element('#current-checklist').innerHTML, /Check battery, terminal torque and clean connections/);
assert.match(element('#current-checklist').innerHTML, /12 months/);
assert.match(element('#current-checklist').innerHTML, /type="checkbox"/);
assert.match(element('#current-checklist').innerHTML, /Procedure steps: Engine oil and filter/);
assert.match(element('#current-checklist').innerHTML, /2017 Touring owner manual.*PDF pages 267–271 \(printed pages 253–257\).*Japan/);
assert.match(element('#current-checklist').innerHTML, /Drain the oil without contaminating the tires, wheels, or brakes/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Procedure steps: (?:latest engine control module|recall)/i);
assert.match(element('#current-checklist').innerHTML, /Check front and rear axle nut torque/);
assert.equal((element('#current-checklist').innerHTML.match(/Check front and rear axle nut torque/g) || []).length, 1);
assert.match(element('#current-checklist').innerHTML, /Replace spark plugs/);
assert.match(element('#current-checklist').innerHTML, /24 months.*30,000 mi \(≈ 48,280 km\)/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Replace fuel filter/);
const previewLabels = () => [...element('#schedule-list').innerHTML.matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]);
const checklistLabels = () => [...element('#current-checklist').innerHTML.matchAll(/<label for="check-[^"]+"><strong>(.*?)<\/strong><\/label>/g)].map(match => match[1]);
const escapeLabel = value => value.replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const expectedLabels = miles => checklistTasksForInterval(schedule, miles, { ...profile, spokedWheels: true }).map(task => escapeLabel(task.label));
assert.deepEqual(previewLabels(), expectedLabels(1000));
assert.deepEqual(previewLabels(), checklistLabels());
const originalChecklist = JSON.stringify(hooks.state.checklist);
hooks.renderSchedule(5000);
assert.deepEqual(previewLabels(), expectedLabels(5000));
assert.match(element('#schedule-interval-title').textContent, /5,000 mi/);
assert.match(element('#schedule-list').innerHTML, /Inspect air cleaner/);
assert.doesNotMatch(element('#schedule-list').innerHTML, /<input|<button|<a[ >]|<details|Procedure steps/);
assert.equal(JSON.stringify(hooks.state.checklist), originalChecklist, 'Preview must not change the active checklist.');
assert.doesNotMatch(element('#interval-chips').innerHTML, /Procedure steps|Air filter/);
hooks.renderSchedule(1000);
hooks.state.profile = { ...profile, odometer: toKm(1500, 'mi') };
hooks.renderDashboard();
assert.equal((element('#current-checklist').innerHTML.match(/Check front and rear axle nut torque/g) || []).length, 1);
hooks.state.checklist.checked = ['axles'];
hooks.state.profile = { ...profile, odometer: toKm(5001, 'mi') };
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /data-task-id="axles" checked/);
hooks.state.profile = profile;
hooks.renderDashboard();
hooks.state.profile = { ...profile, odometer: toKm(24000, 'mi') };
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Replace spark plugs/);
assert.match(element('#current-checklist').innerHTML, /30,000 mi \(≈ 48,280 km\)/);
hooks.state.checklist.checked = ['spark-plugs'];
hooks.state.profile = { ...profile, odometer: toKm(25001, 'mi') };
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /data-task-id="spark-plugs" checked/);
hooks.state.profile = profile;
hooks.renderDashboard();
assert.match(element('#interval-chips').innerHTML, /5,000 mi \(≈ 8,047 km\)/);
assert.match(element('#current-checklist').innerHTML, /engine oil/i);
assert.match(element('#current-checklist').innerHTML, /Front tire pressure/);
assert.match(element('#current-checklist').innerHTML, /spokes/i, 'old factory defaults must not hide unconfirmed wheel checks');
assert.doesNotMatch(element('#interval-chips').innerHTML, /engine oil|Check front and rear axle nut torque/i);
assert.match(element('#interval-chips').innerHTML, /Not recorded/);
hooks.state.history = [
  { profileId: 'primary', serviceScheduleKey: '2017-m8:2017:FLHXS:Touring:', serviceIntervalMiles: 1000 },
  { profileId: 'other', serviceScheduleKey: '2017-m8:2017:FLHXS:Touring:', serviceIntervalMiles: 5000 },
  { profileId: 'primary', serviceScheduleKey: 'other-model', serviceIntervalMiles: 10000 },
  { profileId: 'primary', title: '15,000 mi service' }
];
hooks.renderSchedule();
assert.match(element('#interval-chips').innerHTML, /1,000 mi \(≈ 1,609 km\)<\/strong><span class="pill">Completed/);
assert.match(element('#interval-chips').innerHTML, /5,000 mi \(≈ 8,047 km\)<\/strong><span class="pill">Not recorded/);
assert.match(element('#interval-chips').innerHTML, /10,000 mi \(≈ 16,093 km\)<\/strong><span class="pill">Not recorded/);
assert.match(element('#interval-chips').innerHTML, /15,000 mi \(≈ 24,140 km\)<\/strong><span class="pill">Not recorded/);
hooks.state.history = [];
hooks.state.profile = { ...profile, id: 'other' };
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(hooks.state.previewInterval, hooks.state.checklist.targetMiles, 'Switching motorcycles must reset the preview selection.');
hooks.state.profile = profile;
hooks.renderDashboard();
hooks.renderSchedule(5000);
hooks.state.profile = { ...profile, wheelsConfirmed: true, spokedWheels: false };
hooks.renderDashboard();
hooks.renderSchedule(1000);
assert.deepEqual(previewLabels(), checklistLabels());
assert.doesNotMatch(element('#schedule-list').innerHTML, /spokes/i);
hooks.state.profile = profile;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /19–28\.5 N·m/);
assert.match(element('#current-checklist').innerHTML, /Every 24 months.*30,000 mi \(≈ 48,280 km\).*whichever comes first/i);
hooks.state.profile = { ...profile, odometer: toKm(95000, 'mi') };
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi \(≈ 160,934 km\)/i);
hooks.state.profile = { ...profile, odometer: toKm(200000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(200000);
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.doesNotMatch(element('#schedule-list').innerHTML, /<input|<button|<a[ >]|<details/);
const liquid2017 = findModel(catalog, 2017, 'FLHTK');
hooks.state.profile = { ...liquid2017, id: 'primary', modelCode: liquid2017.code, odometer: toKm(60000, 'mi'), distanceUnit: 'mi' };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(60000);
assert.match(element('#current-checklist').innerHTML, /Replace coolant if equipped/);
assert.deepEqual(previewLabels(), checklistLabels());
const model2018 = findModel(catalog, 2018, 'FLHXS');
hooks.state.profile = { ...model2018, id: 'primary', modelCode: model2018.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule = schedule2018;
hooks.renderDashboard();
hooks.renderSchedule(5000);
assert.match(element('#current-checklist').innerHTML, /2018 Touring owner manual/);
assert.match(element('#current-checklist').innerHTML, /2018 Touring owner manual.*PDF pages 269–273 \(printed pages 257–261\).*Japan/);
assert.match(element('#current-checklist').innerHTML, /180\/55B18/);
assert.match(element('#current-checklist').innerHTML, /19–28\.5 N·m/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
hooks.state.profile.odometer = toKm(200000, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(200000);
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.doesNotMatch(element('#schedule-list').innerHTML, /<input|<button|<a[ >]|<details/);
const liquid2018 = findModel(catalog, 2018, 'FLHTK');
hooks.state.profile = { ...liquid2018, id: 'primary', modelCode: liquid2018.code, odometer: toKm(60000, 'mi'), distanceUnit: 'mi' };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(60000);
assert.match(element('#current-checklist').innerHTML, /Check engine coolant level if equipped/);
assert.match(element('#current-checklist').innerHTML, /Replace coolant if equipped/);
assert.deepEqual(previewLabels(), checklistLabels());
const model2019 = findModel(catalog, 2019, 'FLHXS');
hooks.state.profile = { ...model2019, id: 'primary', modelCode: model2019.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule = schedule2019;
assert.equal(hooks.profileReady(), true);
hooks.renderDashboard();
hooks.renderSchedule(5000);
assert.match(element('#current-checklist').innerHTML, /2019 Touring owner manual.*Japan/);
assert.match(element('#current-checklist').innerHTML, /2019 Touring owner manual/);
assert.match(element('#current-checklist').innerHTML, /19–28\.5 N·m/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
hooks.state.profile.odometer = toKm(30000, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(30000);
assert.match(element('#current-checklist').innerHTML, /Replace coolant if equipped/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.doesNotMatch(element('#schedule-list').innerHTML, /<input|<button|<a[ >]|<details/);
hooks.state.profile.odometer = toKm(200000, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(200000);
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
assert.deepEqual(previewLabels(), checklistLabels());
hooks.state.profile = profile;
hooks.state.schedule = schedule;
hooks.renderDashboard();
hooks.renderSchedule(5000);
assert.doesNotMatch(element('#interval-chips').innerHTML, /front and rear axle nut torque/i);
hooks.state.profile = null;
assert.doesNotThrow(() => hooks.renderSchedule(), 'rendering schedules with an empty garage must not require motorcycle settings');
hooks.state.profile = profile;
hooks.renderDashboard();
hooks.renderSchedule();
hooks.state.profile = { ...profile, distanceUnit: 'km', odometer: 1609 };
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '1,000 mi (≈ 1,609 km)');
hooks.state.profile = { ...profile, distanceUnit: 'km', odometer: 1609.344 };
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '1,000 mi (≈ 1,609 km)');
assert.equal(element('#previous-service').textContent, 'Previous interval: none');
assert.match(element('#distance-left').textContent, /Service window: 900–1,100 mi \(≈ 1,448–1,770 km\)/);
hooks.state.profile = { ...profile, odometer: toKm(4900, 'mi') };
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '5,000 mi (≈ 8,047 km)');
assert.match(element('#distance-left').textContent, /Current mileage is within the window/);
assert.match(element('#distance-left').textContent, /4,900–5,100 mi \(≈ 7,886–8,208 km\)/);
hooks.state.profile = { ...profile, odometer: toKm(5100, 'mi') };
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '5,000 mi (≈ 8,047 km)');
hooks.state.profile = { ...profile, odometer: toKm(5100.001, 'mi') };
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '5,000 mi (≈ 8,047 km)');
assert.match(element('#current-checklist').innerHTML, /Use 10,000 mi \(≈ 16,093 km\) early/);
hooks.state.history = [];
hooks.state.profile = { ...profile, odometer: toKm(5200, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
assert.equal(hooks.state.checklist.targetMiles, 5000);
assert.match(element('#current-checklist').innerHTML, /The 5,000 mi \(≈ 8,047 km\) service window has passed/);
assert.match(element('#current-checklist').innerHTML, /Use 10,000 mi \(≈ 16,093 km\) early/);
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /service window has passed/, 'The default checklist is not a confirmed choice');
failChecklistWrite = true;
await assert.rejects(hooks.chooseServiceChecklist(10000), /Simulated write failure/);
failChecklistWrite = false;
assert.equal(hooks.state.checklist.targetMiles, 5000);
assert.match(element('#current-checklist').innerHTML, /service window has passed/);
await hooks.chooseServiceChecklist(10000);
assert.deepEqual(Array.from(hooks.serviceChecklistOptions().choices), [5000, 10000]);
assert.equal(hooks.serviceChecklistOptions().target, 10000);
assert.equal(hooks.state.checklist.targetMiles, 10000);
assert.equal(hooks.state.checklist.serviceChoiceMiles, 10000);
assert.equal(stores.state.get('current').serviceChoiceMiles, 10000);
assert.equal(stores.state.get('current').serviceChoiceForMissedMiles, 5000);
assert.doesNotMatch(element('#current-checklist').innerHTML, /service window has passed/);
hooks.state.checklist = structuredClone(stores.state.get('current'));
hooks.renderDashboard();
assert.equal(hooks.state.checklist.targetMiles, 10000);
assert.doesNotMatch(element('#current-checklist').innerHTML, /service window has passed/, 'The choice must survive reloading');
hooks.state.profile.odometer = toKm(10200, 'mi');
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /The 10,000 mi \(≈ 16,093 km\) service window has passed/, 'A later missed interval needs its own choice');
hooks.state.profile.odometer = toKm(5200, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
await hooks.chooseServiceChecklist(5000);
assert.equal(hooks.state.checklist.targetMiles, 5000);
assert.equal(hooks.state.checklist.serviceChoiceMiles, 5000);
assert.doesNotMatch(element('#current-checklist').innerHTML, /service window has passed/);
hooks.state.checklist = structuredClone(stores.state.get('current'));
hooks.renderDashboard();
assert.equal(hooks.state.checklist.targetMiles, 5000);
assert.doesNotMatch(element('#current-checklist').innerHTML, /service window has passed/, 'The missed-interval choice must survive reloading');
hooks.state.profile = profile;
hooks.state.checklist = null;
hooks.state.history = [];
hooks.renderSchedule(1000);
hooks.state.profile = { ...profile, wheelsConfirmed: true, spokedWheels: false };
hooks.renderDashboard();
assert.doesNotMatch(element('#current-checklist').innerHTML, /spokes/i);

for (const invalid of [
  null, { ...profile, modelCode: '' }, { ...profile, year: 2019 }, { ...profile, engine: '114' },
  { year: 2025, family: 'Touring', engineFamily: 'Milwaukee-Eight', odometer: 0 },
  { year: 1999, family: 'Dyna', engineFamily: 'Twin Cam', odometer: 0 }
]) {
  hooks.state.profile = invalid;
  assert.equal(hooks.profileReady(), false);
  hooks.renderDashboard();
  hooks.renderSchedule();
  if (invalid) {
    assert.equal(element('#next-service-miles').textContent, 'Unavailable');
    assert.match(element('#current-checklist').innerHTML, /not available yet/);
    assert.doesNotMatch(element('#equipment-display').textContent, /107|114|clutch/i);
    assert.equal(element('#reset-checklist').disabled, true);
  }
  assert.match(element('#interval-chips').innerHTML, /Select a listed motorcycle/);
}

hooks.state.profile = profile;
hooks.bindEvents();
hooks.state.checklist = { id: 'current', targetMiles: 1000, checked: [] };
element('#interval-chips').listeners.click({ target: { closest: () => ({ dataset: { previewMiles: '5000' } }) } });
assert.equal(hooks.state.previewInterval, 5000);
assert.equal(hooks.state.checklist.targetMiles, 1000);
assert.deepEqual(previewLabels(), expectedLabels(5000));
document.querySelectorAll = selector => selector === '#current-checklist input:checked'
  ? [{ dataset: { taskId: 'engine-oil' } }, { dataset: { taskId: 'battery' } }]
  : [];
await element('#current-checklist').listeners.change();
assert.deepEqual(Array.from(hooks.state.checklist.checked), ['engine-oil', 'battery']);
document.querySelectorAll = () => [];
hooks.state.profile = { id: 'primary', year: 2017, model: 'Road King', modelCandidateId: 'nhtsa:8508', modelCode: '', odometer: 0, distanceUnit: 'mi' };
assert.equal(hooks.profileReady(), false);
element('#bike-year').value = '2017';
hooks.renderBikeForm();
assert.equal(element('#bike-model-preset').value, 'FLHR');
assert.equal(hooks.profileReady(), false, 'opening the form must not silently activate a candidate');
hooks.state.profile = profile;
for (const year of catalog.years) {
  element('#bike-year').value = String(year);
  hooks.updateModelPresets();
  assert.doesNotMatch(element('#bike-model-preset').innerHTML, /\b(?:shrine|fire[ -]?fighter|peace[ -]+officer|police)\b/i);
}
for (const name of ['Ultra Limited Shrine', 'Firefighter Edition', 'Fire Fighter Edition', 'Peace Officer Edition', 'Police Road King']) {
  assert.equal(isExcludedSpecialModel({ name }), true, name);
}
assert.equal(isExcludedSpecialModel({ name: 'Road King', family: 'Touring' }), false);
assert.equal(isExcludedSpecialModel({ name: 'Road King', family: 'Police Touring' }), true);
assert.equal(isExcludedSpecialModel({ name: 'Road King', code: 'FLHP' }), true);
assert.equal(isExcludedSpecialModel({ name: 'Electra Glide', code: 'FLHTP' }), true);
element('#bike-year').value = '2018';
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /CVO Street Glide \(FLHXSE\)/);
assert.match(element('#bike-model-preset').innerHTML, /CVO Road Glide \(FLTRXSE\)/);
element('#bike-year').value = '2017';
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /Street Glide Special \(FLHXS\)/);
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /value="nhtsa:8516"/);
element('#bike-model-preset').value = 'FLHXS';
hooks.applyModelPreset();
assert.equal(element('#bike-spoked').checked, false);
element('#bike-year').value = '2026';
hooks.updateModelPresets();
element('#bike-model-preset').value = 'FLHXL';
hooks.applyModelPreset();
assert.equal(element('#bike-spoked').checked, false);
element('#bike-year').value = '2027';
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /Road Glide \(FLTRX\)/);
assert.match(element('#bike-model-preset').innerHTML, /Street Glide \(FLHX\)/);
for (const code of ['FLHLTSE', 'FLHXLSE', 'FLTRXSE', 'FLTRXSTSE']) {
  assert.match(element('#bike-model-preset').innerHTML, new RegExp(`\\(${code}\\)`));
}
element('#bike-model-preset').value = 'FLTRX';
hooks.applyModelPreset();
assert.equal(element('#bike-spoked').checked, true);
element('#bike-year').value = '2017';
hooks.updateModelPresets();
element('#bike-model-preset').value = 'FLHXS';
hooks.applyModelPreset();
element('#bike-model').value = 'old name';
element('#bike-year').value = '2025';
element('#bike-year').listeners.change();
assert.equal(element('#bike-model-preset').value, '');
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /FLHXS/);
assert.match(element('#bike-model-preset').innerHTML, /My model is not listed/);
assert.match(element('#bike-model-preset').innerHTML, /Reviewed models/);
assert.equal(element('#bike-model').value, '');
assert.equal(element('#bike-spoked').checked, false);
assert.match(element('#bike-model-notice').textContent, /Only reviewed models are listed/);
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /value="nhtsa:/);
const originalModels = catalog.models;
catalog.models = [...originalModels, { year: 2025, code: 'XL883', name: 'Sportster', engineFamily: 'Sportster' }];
hooks.updateModelPresets();
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /Sportster/);
catalog.models = originalModels;
element('#bike-year').value = '2001';
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /Sportster 1200 Custom \(XL1200C\)/);
catalog.models = [...originalModels,
  { year: 2001, code: 'XL883', name: 'Sportster 883', engineFamily: 'Evolution' },
  { year: 2002, code: 'XL1200C', name: 'Sportster 1200 Custom', engineFamily: 'Evolution' }];
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /Sportster 1200 Custom \(XL1200C\)/);
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /Sportster 883/);
catalog.models = originalModels;
element('#bike-year').value = '2025';
hooks.updateModelPresets('__other__');
element('#bike-model-preset').value = '__other__';
element('#bike-model-preset').listeners.change();
assert.match(element('#bike-model-notice').textContent, /not available yet/);
const touring2022Unknown = findModel(catalog, 2022, 'FLTRXS');
hooks.state.profile = { ...touring2022Unknown, id: 'touring-2022', modelCode: touring2022Unknown.code, odometer: toKm(45000, 'mi'), distanceUnit: 'mi' };
hooks.state.schedule = selectSchedule(hooks.state.profile, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022);
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule();
assert.deepEqual(previewLabels(), checklistLabels());
assert.match(element('#current-checklist').innerHTML, /Check engine coolant level, freeze point and leaks if equipped/);
assert.match(element('#current-checklist').innerHTML, /Replace engine coolant if equipped/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
assert.match(element('#current-checklist').innerHTML, /84–108 in-lb \(9\.5–12\.2 N·m\)/);
assert.match(element('#current-checklist').innerHTML, /Spark plug type:<\/span> <span>Not yet verified for this model\.<\/span>/);
assert.match(element('#current-checklist').innerHTML, /2022 Touring owner manual.*273–276 \(printed pages 261–264\)/);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(50000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Rebuild front forks/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Rebuild front forks<\/strong><\/label><small>[^<]*More frequently under severe riding conditions/);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(55000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(55000);
assert.match(element('#current-interval-title').textContent, /55,000 mi/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Later service intervals have not been verified/);
assert.deepEqual(previewLabels(), checklistLabels());
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(200000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
const touring2023 = findModel(catalog, 2023, 'FLHFB');
hooks.state.profile = { ...touring2023, id: 'touring-2023', modelCode: touring2023.code, odometer: toKm(45000, 'mi'), distanceUnit: 'mi' };
hooks.state.schedule2023 = schedule2023;
hooks.state.specs2023 = specs2023;
hooks.state.schedule = schedule2023;
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule();
assert.deepEqual(previewLabels(), checklistLabels());
assert.match(element('#current-checklist').innerHTML, /Check engine coolant level, freeze point and leaks if equipped/);
assert.match(element('#current-checklist').innerHTML, /Replace engine coolant if equipped/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
assert.match(element('#current-checklist').innerHTML, /84–108 in-lb \(9\.5–12\.2 N·m\)/);
assert.match(element('#current-checklist').innerHTML, /Spark plug type:<\/span> <span>Not yet verified for this model\.<\/span>/);
assert.match(element('#current-checklist').innerHTML, /2023 Touring owner manual/);
assert.match(element('#current-checklist').innerHTML, /267–271 \(printed pages 253–257\)/);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(200000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
hooks.state.schedule2024 = schedule2024;
hooks.state.specs2024 = specs2024;
hooks.state.schedule = schedule2024;
hooks.state.history = [];
for (const [code, manual, pages] of [
  ['FLHX', /2024 Harley-Davidson Owner&#39;s Manual: FLHX and FLTRX Models/, /251–255 \(printed pages 237–241\)/],
  ['FLHTK', /2024 Harley-Davidson Owner&#39;s Manual: FLTRK, FLHRXS and FLHTK Models/, /253–257 \(printed pages 239–243\)/]
]) {
  const model = findModel(catalog, 2024, code);
  hooks.state.profile = { ...model, id: `touring-2024-${code}`, modelCode: code, odometer: 0, distanceUnit: 'mi' };
  hooks.state.checklist = null;
  hooks.renderDashboard();
  hooks.renderSchedule();
  assert.deepEqual(previewLabels(), checklistLabels());
  assert.match(element('#current-checklist').innerHTML, /Inspect rear sprocket isolators for wear at each rear tire change/);
  assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
  assert.match(element('#current-checklist').innerHTML, /84–108 in-lb \(9\.5–12\.2 N·m\)/);
  assert.match(element('#current-checklist').innerHTML, /Spark plug type:<\/span> <span>Not yet verified for this model\.<\/span>/);
  assert.match(element('#current-checklist').innerHTML, /Check front tire pressure and tread<\/strong><\/label><small>Also at least annually/);
  assert.match(element('#current-checklist').innerHTML, /Check rear tire pressure and tread<\/strong><\/label><small>Also at least annually/);
  assert.match(element('#current-checklist').innerHTML, manual);
  assert.match(element('#current-checklist').innerHTML, pages);
  hooks.state.profile = { ...hooks.state.profile, odometer: toKm(5000, 'mi') };
  hooks.renderDashboard();
  assert.match(element('#current-checklist').innerHTML, /Inspect air cleaner filter<\/strong><\/label><small>More frequently under severe riding conditions/);
  hooks.state.profile = { ...hooks.state.profile, odometer: toKm(200000, 'mi') };
  hooks.state.checklist = null;
  hooks.renderDashboard();
  assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
}
const touring2025 = findModel(catalog, 2025, 'FLHX');
hooks.state.profile = { ...touring2025, id: 'touring-2025', modelCode: touring2025.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule2025 = schedule2025;
hooks.state.specs2025 = specs2025;
hooks.state.schedule = schedule2025;
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule();
hooks.renderMotorcycle();
assert.match(informationCard('dimensions-weight'), /811 lb \(368 kg\)[\s\S]*approximately 90% fuel/);
assert.match(informationCard('dimensions-weight'), /26\.1 in \(664 mm\)[\s\S]*180 lb/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.match(element('#current-checklist').innerHTML, /Inspect rear sprocket isolators for wear at each rear tire change/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
assert.match(element('#current-checklist').innerHTML, /4\.75 qt \(4\.5 L\)/);
assert.match(element('#current-checklist').innerHTML, /0\.031–0\.035 in \(0\.80–0\.90 mm\)/);
assert.match(element('#current-checklist').innerHTML, /Spark plug type:<\/span> <span>Not yet verified for this model\.<\/span>/);
assert.match(element('#current-checklist').innerHTML, /Also at least annually/);
assert.match(element('#current-checklist').innerHTML, /2025 Harley-Davidson Owner&#39;s Manual: FLHX, FLHXU and FLTRX Models/);
assert.match(element('#current-checklist').innerHTML, /266–269 \(printed pages 252–255\)/);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(5000, 'mi') };
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Inspect air cleaner filter<\/strong><\/label><small>More frequently under severe riding conditions/);
const touring2026 = findModel(catalog, 2026, 'FLHX');
hooks.state.profile = { ...touring2026, id: 'touring-2026', modelCode: touring2026.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule2026 = schedule2026;
hooks.state.specs2026 = specs2026;
hooks.state.schedule = schedule2026;
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule();
hooks.renderMotorcycle();
assert.match(informationCard('dimensions-weight'), /811 lb \(368 kg\)[\s\S]*approximately 90% fuel/);
assert.match(informationCard('dimensions-weight'), /26\.4 in \(671 mm\)[\s\S]*180 lb/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.match(element('#current-checklist').innerHTML, /Lubricate brake and clutch controls/);
assert.match(element('#current-checklist').innerHTML, /Inspect rear sprocket isolators for wear at each rear tire change/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Inspect windshield bushings/);
hooks.renderSchedule(10000);
assert.match(element('#schedule-list').innerHTML, /Inspect windshield bushings if equipped/);
hooks.renderSchedule(5000);
assert.doesNotMatch(element('#schedule-list').innerHTML, /Inspect windshield bushings/);
const road2027 = findModel(catalog, 2027, 'FLTRX');
hooks.state.profile = { ...road2027, id: 'road-2027', modelCode: road2027.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule2027 = schedule2027;
hooks.state.specs2027 = specs2027;
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderAll();
assert.equal(hooks.state.schedule, schedule2027);
assert.equal(hooks.profileReady(), true);
assert.match(element('#profile-display').textContent, /2027 Road Glide \(FLTRX\) · Engine not verified/);
assert.match(element('#current-checklist').innerHTML, /Check engine coolant level, freeze point and leaks/);
assert.match(element('#current-checklist').innerHTML, /2027 Harley-Davidson Owner&#39;s Manual[\s\S]*287–291/);
assert.match(informationCard('engine-oil'), /Harley-Davidson H-D 360 SAE 20W-50/);
assert.match(informationCard('controls'), /HARLEY LUBE/);
assert.match(element('#motorcycle-info').innerHTML, /Center-Cooled Milwaukee-Eight/);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(55000, 'mi') };
hooks.renderDashboard();
assert.doesNotMatch(element('#current-checklist').innerHTML, /Rebuild front forks/);
hooks.state.history = [{ profileId: 'road-2027', serviceScheduleKey: '2027-touring:2027:FLTRX:Touring:FLTRX', serviceIntervalMiles: 50000, createdAt: 1 }];
hooks.renderDashboard();
assert.doesNotMatch(element('#current-interval-title').textContent, /No verified later interval/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Rebuild front forks/);
for (const [code, rearPressure] of [['FLHLTSE', '179 kPa \\(26 psi\\)'], ['FLHXLSE', '276 kPa \\(40 psi\\)'], ['FLTRXSE', '276 kPa \\(40 psi\\)'], ['FLTRXSTSE', '276 kPa \\(40 psi\\)']]) {
  const cvo = findModel(catalog, 2027, code);
  hooks.state.profile = { ...cvo, id: code, modelCode: code, odometer: 0, distanceUnit: 'mi' };
  hooks.state.schedule2027Cvo = schedule2027Cvo;
  hooks.renderAll();
  assert.equal(hooks.profileReady(), true);
  assert.equal(hooks.state.schedule, schedule2027Cvo);
  assert.match(element('#current-checklist').innerHTML, new RegExp(`2027 Harley-Davidson Owner&#39;s Manual: ${code}`));
  assert.match(informationCard('engine'), /1,977 cm³/);
  assert.match(informationCard('tires'), new RegExp(rearPressure));
  assert.match(informationCard('engine-oil'), /4\.75 qt \(4\.5 L\)/);
}
const cvo2012 = findModel(catalog, 2012, 'FLHTCUSE7');
hooks.state.profile = { ...cvo2012, id: 'cvo', modelCode: cvo2012.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule2012 = schedule2012;
hooks.state.specs2012 = specs2012;
hooks.state.schedule = schedule2012;
hooks.state.history = [];
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderMotorcycle();
assert.deepEqual(informationCardIds(), expectedInformationCardIds);
assert.match(element('#motorcycle-info').innerHTML, /2012 Ultra Classic CVO/);
assert.match(informationCard('engine'), /Twin Cam 110/);
assert.match(informationCard('tires'), /Dunlop D408F 130\/80B17/);
assert.match(informationCard('spark-plugs'), /12-18 ft-lb \(16\.3-24\.4 N·m\)/);
assert.doesNotMatch(informationCard('tires'), /Spark plug torque/);
assert.match(informationCard('engine-oil'), /Recommended engine oil[\s\S]*SYN3 Full Synthetic SAE 20W-50/);
assert.match(informationCard('fuel'), /Fuel tank capacity[\s\S]*6\.0 US gal \(22\.7 L\)/);
assert.match(informationCard('dimensions-weight'), /Seat height[\s\S]*81\.7 kg \(180 lb\) rider/);
assert.match(element('#motorcycle-info').innerHTML, /2012.*Owner/i);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Manual reference specifications · 2012/);
hooks.renderSchedule();
assert.deepEqual(previewLabels(), checklistLabels());
assert.equal(previewLabels().length, 24);
hooks.renderSchedule(5000);
assert.deepEqual(previewLabels(), checklistTasksForInterval(schedule2012, 5000, { ...hooks.state.profile, spokedWheels: true }).map(task => escapeLabel(task.label)));
const sportster2001 = findModel(catalog, 2001, 'XL1200C');
const profile2001 = { ...sportster2001, id: 'primary', modelCode: sportster2001.code, odometer: 0, distanceUnit: 'mi' };
hooks.state.profile = profile2001;
hooks.state.schedule = selectSchedule(profile2001, baseline, null, null, null, null, null, null, null, null, null, null, null, schedule2001);
assert.equal(hooks.profileReady(), true);
assert.match(hooks.taskDetails({ id: 'engine-oil' }), /3\.0 qt \(2\.84 L\), with filter/);
hooks.renderDashboard();
hooks.renderMotorcycle();
hooks.state.checklist.checked = ['primary-lubricant', 'transmission-lubricant'];
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /id="check-shared-primary-transmission-lubricant" type="checkbox" data-task-id="shared-primary-transmission-lubricant"\s*>/);
assert.deepEqual(informationCardIds(), expectedInformationCardIds);
assert.match(element('#equipment-display').textContent, /491 lb dry weight/);
assert.doesNotMatch(element('#equipment-display').textContent, /491 lb running weight/);
assert.match(informationCard('engine'), /Maximum engine torque/);
assert.match(informationCard('fuel'), /Fuel tank capacity/);
assert.match(informationCard('dimensions-weight'), /Wheelbase/);
assert.match(informationCard('engine-oil'), /Recommended engine oil/);
assert.match(informationCard('primary'), /Approximately 32 fl oz \(946 mL\)[\s\S]*9 oz/);
assert.match(informationCard('transmission'), /Approximately 32 fl oz \(946 mL\)[\s\S]*9 oz/);
assert.match(informationCard('spark-plugs'), /HD-6R12/);
assert.match(informationCard('spark-plugs'), /Spark plug gap/);
assert.doesNotMatch(informationCard('spark-plugs'), /Recommended engine oil/);
assert.match(informationCard('tires'), /Front tire size[\s\S]*Not yet verified/);
assert.match(informationCard('tires'), /Dunlop Harley-Davidson tires only/);
assert.match(element('#current-checklist').innerHTML, /<details class="task-details"><summary>Model-specific service information/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /<details class="task-details" open>/);
assert.match(element('#current-checklist').innerHTML, /3\.0 qt \(2\.84 L\), with filter/);
assert.match(element('#current-checklist').innerHTML, /Harley-Davidson HD 360 SAE 20W-50/);
assert.match(element('#current-checklist').innerHTML, /Dunlop Harley-Davidson tires only/);
hooks.renderSchedule(10000);
assert.match(element('#current-checklist').innerHTML, /2001 XLH Models Owner manual, PDF pages 158-159, 161-202/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Manual reference specifications · 2001 Sportster 1200 Custom/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Maximum engine torque/);
assert.match(element('#motorcycle-info').innerHTML, /2001 Sportster 1200 Custom/);
assert.match(element('#motorcycle-info').innerHTML, /Maximum engine torque/);
assert.match(element('#motorcycle-info').innerHTML, /2001 XLH Models Owner manual/);
assert.match(element('#motorcycle-info').innerHTML, /11-18 ft-lb \(14\.9-24\.4 N·m\)/);
assert.match(element('#motorcycle-info').innerHTML, /HD-6R12/);
assert.match(element('#motorcycle-info').innerHTML, /0\.038-0\.043 in \(0\.97-1\.09 mm\)/);
hooks.state.profile = { ...profile2001, odometer: toKm(60000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(hooks.state.checklist.targetMiles, 50000);
assert.deepEqual(previewLabels(), checklistLabels(), 'The final missed interval must include the same additional time/distance tasks as the checklist.');
hooks.state.profile = profile;
hooks.state.schedule = schedule;
hooks.renderSchedule(1000);

runInNewContext('renderAll = () => {};', context);
hooks.state.history = [];
hooks.state.profile = { ...profile, odometer: toKm(5200, 'mi') };
hooks.state.schedule = schedule;
hooks.state.checklist = null;
hooks.renderDashboard();
await hooks.chooseServiceChecklist(10000);
hooks.openHistoryDialog(true);
assert.match(element('#history-title-input').value, /10,000 mi/);
element('#history-date').value = '2026-12-21';
element('#history-notes').value = '';
await element('#history-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(hooks.state.history.at(-1).serviceIntervalMiles, 10000);
assert.equal(hooks.state.history.at(-1).serviceScheduleKey, hooks.state.checklist.scheduleKey);
hooks.renderDashboard();
assert.equal(hooks.state.checklist.targetMiles, 15000);
assert.doesNotMatch(element('#current-checklist').innerHTML, /service window has passed/);
hooks.state.history = [];
hooks.state.checklist = null;
for (const [year, code, name] of [[2017, 'FLHP', 'Police Road King'], [2022, 'FLHTK-SHRINE', 'Ultra Limited Shrine']]) {
  hooks.state.profile = { ...profile, id: 'primary', year, modelCode: code, model: name };
  hooks.state.schedule = year === 2017 ? schedule : schedule2022;
  assert.equal(hooks.profileReady(), false);
  hooks.renderDashboard();
  assert.equal(element('#next-service-miles').textContent, 'Unavailable');
  element('#bike-year').value = String(year);
  hooks.renderBikeForm();
  assert.equal(element('#bike-model-preset').value, '__other__');
  assert.equal(element('#bike-model').value, name);
}
hooks.state.profile = profile;
hooks.state.schedule = schedule;
element('#bike-year').value = '2017';
hooks.updateModelPresets('__other__');
element('input[name="distance-unit"]:checked').value = 'mi';
element('#bike-odometer').value = '100';
element('#bike-model').value = 'Street Glide';
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].model, 'Street Glide');
assert.equal(saved.at(-1)[1].modelCandidateId, undefined);
assert.equal(saved.at(-1)[1].modelCode, '');
assert.equal(hooks.profileReady(), false);
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(element('#next-service-miles').textContent, 'Unavailable');
assert.match(element('#interval-chips').innerHTML, /Select a listed motorcycle/);
hooks.renderBikeForm();
assert.equal(element('#bike-model-preset').value, '__other__');
assert.equal(element('#bike-model').value, 'Street Glide');
element('#bike-model-preset').value = '__other__';
element('#bike-model').value = 'My missing model';
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].model, 'My missing model');
assert.equal(saved.at(-1)[1].modelCode, '');
assert.equal(hooks.profileReady(), false);
element('#bike-year').value = '2017';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FLHXS';
element('#bike-model-preset').listeners.change();
element('#bike-spoked').checked = false;
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].engineFamily, 'Milwaukee-Eight');
assert.equal(saved.at(-1)[1].family, 'Touring');
assert.equal(saved.at(-1)[1].engine, '107');
assert.equal(saved.at(-1)[1].wheelsConfirmed, true);
assert.equal(saved.at(-1)[1].spokedWheels, false);
assert.equal(hooks.profileReady(), true);

element('#bike-year').value = '2018';
element('#bike-year').listeners.change();
assert.match(element('#bike-model-preset').innerHTML, /Breakout 114 \(FXBRS\)/);
element('#bike-model-preset').value = 'FXBRS';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].engine, '114');
assert.equal(saved.at(-1)[1].clutch, 'Cable');
assert.equal(hooks.profileReady(), true);
hooks.state.schedule = schedule2018;
hooks.renderDashboard();
hooks.renderSchedule();
assert.match(element('#current-checklist').innerHTML, /clutch adjustment/i);
assert.match(element('#current-checklist').innerHTML, /PDF pages 13–14/);

element('#bike-year').value = '2020';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FLHTK';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].engine, '114');
assert.equal(saved.at(-1)[1].cooling, 'Twin-Cooled / liquid-cooled heads');
assert.equal(hooks.profileReady(), true);
hooks.state.schedule = schedule2020;
hooks.renderDashboard();
hooks.renderSchedule();
assert.match(element('#current-checklist').innerHTML, /engine oil/i);
assert.match(element('#current-checklist').innerHTML, /2020 Touring owner manual.*PDF pages 267–270 \(printed pages 255–258\)/);
assert.match(element('#current-checklist').innerHTML, /4\.5 L \(4\.75 US qt\), including filter/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
hooks.state.profile.odometer = toKm(30000, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(30000);
assert.match(element('#current-checklist').innerHTML, /Replace coolant if equipped/);
assert.deepEqual(previewLabels(), checklistLabels());
assert.doesNotMatch(element('#schedule-list').innerHTML, /<input|<button|<a[ >]|<details/);
hooks.state.profile.odometer = toKm(200000, 'mi');
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(200000);
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);
assert.deepEqual(previewLabels(), checklistLabels());
element('#bike-year').value = '2020';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FXST';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
hooks.state.schedule = schedule2020;
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(saved.at(-1)[1].clutch, 'Cable');
assert.match(element('#current-checklist').innerHTML, /clutch adjustment/i);
assert.doesNotMatch(element('#current-checklist').innerHTML, /clutch fluid|coolant/i);
assert.match(element('#current-checklist').innerHTML, /PDF pages 19–20/);

const model2021 = catalog.models.find(model => model.year === 2021 && model.code === 'FLHX');
hooks.state.profile = { ...model2021, id: 'primary', modelCode: model2021.code, model: `${model2021.name} (${model2021.code})`, odometer: 0, distanceUnit: 'mi' };
hooks.state.schedule = selectSchedule(model2021, baseline, schedule, schedule2018, null, null, null, null, schedule2020, null, schedule2019, schedule2021);
assert.equal(hooks.state.schedule, schedule2021);
hooks.renderDashboard();
hooks.renderSchedule();
assert.match(element('#current-checklist').innerHTML, /4\.5 L \(4\.75 US qt\), including filter/);
assert.match(element('#current-checklist').innerHTML, /19–28\.5 N·m \(14–21 ft-lb\)/);
assert.match(element('#current-checklist').innerHTML, /2021 Touring owner manual.*PDF pages 275–278 \(printed pages 261–264\)/);
assert.match(element('#current-checklist').innerHTML, /Motorcycle Safety Recall Information \| Harley-Davidson USA/);
assert.match(element('#current-checklist').innerHTML, /Lubricate clutch cable/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /clutch fluid/i);
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(45000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
hooks.renderSchedule(45000);
assert.match(element('#current-checklist').innerHTML, /Replace engine coolant if equipped/);
assert.deepEqual(previewLabels(), checklistLabels());
hooks.state.profile = { ...hooks.state.profile, odometer: toKm(200000, 'mi') };
hooks.state.checklist = null;
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Every 100,000 mi/);

element('#bike-year').value = '2022';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FLHCS';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
hooks.state.schedule = schedule2022;
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(hooks.profileReady(), true);
assert.match(element('#current-checklist').innerHTML, /clutch system/i);
assert.match(element('#current-checklist').innerHTML, /2022 Softail FL.*PDF pages 3–23/);
hooks.state.profile.odometer = toKm(50000, 'mi');
hooks.state.checklist = {
  id: 'current',
  targetMiles: 50000,
  scheduleKey: `${schedule2022.id}:2022:FLHCS:Softail:FL`,
  checked: ['engine-oil']
};
hooks.renderDashboard();
assert.equal(element('#next-service-miles').textContent, '50,000 mi (≈ 80,467 km)');
assert.equal(element('#complete-service').disabled, false);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Later service intervals have not been verified/);
assert.match(element('#distance-left').textContent, /49,900–50,100 mi \(≈ 80,306–80,628 km\)/);
assert.doesNotMatch(element('#current-checklist').innerHTML, /Replace fuel filter element/);
assert.deepEqual(hooks.state.checklist.checked, ['engine-oil']);
hooks.state.profile.odometer = toKm(90000, 'mi');
hooks.renderDashboard();
assert.match(element('#current-checklist').innerHTML, /Replace fuel filter element/);
assert.match(element('#current-checklist').innerHTML, /100,000 mi \(≈ 160,934 km\)/);
element('#bike-year').value = '2022';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FXLRST';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
hooks.state.schedule = schedule2022;
hooks.renderDashboard();
hooks.renderSchedule();
assert.equal(saved.at(-1)[1].engine, '117');
assert.match(element('#current-checklist').innerHTML, /2022 Softail FX.*PDF pages 3–23/);
element('#bike-year').value = '2022';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FLHTK';
element('#bike-model-preset').listeners.change();
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
hooks.state.schedule = selectSchedule(hooks.state.profile, baseline, schedule, schedule2018, schedule2023, schedule2024, schedule2025, null, schedule2020, schedule2022);
hooks.renderDashboard();
hooks.renderSchedule();
assert.match(element('#current-checklist').innerHTML, /2022 Touring owner manual.*273–276 \(printed pages 261–264\)/);

hooks.state.profile = { id: 'primary', year: 2025, model: 'My missing model', modelCode: '', odometer: 0, distanceUnit: 'mi' };
hooks.state.checklist = { id: 'current', targetMiles: 1000, checked: ['engine-oil'] };
element('#history-date').value = '2025-01-01';
element('#history-odometer').value = '100';
element('#history-title-input').value = 'Service';
element('#history-notes').value = '';
const count = saved.length;
await element('#history-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(hooks.state.history.length, 1);
assert.equal(hooks.state.checklist.checked[0], 'engine-oil');
assert.equal(saved.slice(count).some(([store]) => store === 'state'), false);

for (const store of Object.values(stores)) store.clear();
stores.profile.set('primary', structuredClone({ ...profile, nickname: 'First bike' }));
stores.history.set('legacy', { id: 'legacy', date: '2020-01-01', km: 100, title: 'Old service', notes: '' });
stores.state.set('current', { id: 'current', targetMiles: 1000, checked: ['engine-oil'] });
await hooks.loadLocalData();
assert.equal(hooks.state.profile.id, 'primary');
assert.equal(hooks.state.history[0].id, 'legacy');
assert.equal(hooks.state.checklist.checked[0], 'engine-oil');

element('#garage-add').listeners.click();
element('#bike-year').value = '2018';
element('#bike-year').listeners.change();
element('#bike-model-preset').value = 'FLHR';
element('#bike-model-preset').listeners.change();
element('#bike-nickname').value = 'Second bike';
element('#bike-photo').files = [{ type: 'image/png', size: 3, base64: 'AQID' }];
element('#bike-odometer').value = '100';
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
const secondId = hooks.state.profile.id;
assert.notEqual(secondId, 'primary');
assert.equal(hooks.state.profile.nickname, 'Second bike');
assert.equal(hooks.state.profile.photoDataUrl, 'data:image/png;base64,AQID');
assert.equal(hooks.state.history.length, 0);
assert.equal(stores.state.get('active-profile').profileId, secondId);
assert.equal(stores.profile.size, 2);
hooks.renderGarage();
assert.match(element('#garage-select').innerHTML, /First bike/);
assert.match(element('#garage-select').innerHTML, /Second bike/);
assert.equal(element('#bike-photo-display').src, 'data:image/png;base64,AQID');
assert.equal(element('#bike-photo-display').classList.contains('bike-photo-placeholder'), false);

const garage = element('#garage-select');
garage.value = 'primary';
await garage.listeners.change({ target: garage });
hooks.renderGarage();
assert.equal(hooks.state.profile.nickname, 'First bike');
assert.equal(hooks.state.history[0].id, 'legacy');
assert.equal(hooks.state.checklist.checked[0], 'engine-oil');
assert.equal(element('#bike-photo-display').src, 'assets/motorcycle-silhouette.png');
assert.equal(element('#bike-photo-display').classList.contains('bike-photo-placeholder'), true);
assert.equal(element('#bike-photo-display').alt, 'Motorcycle silhouette. Add a photo in Edit profile.');
garage.value = secondId;
await garage.listeners.change({ target: garage });
hooks.renderGarage();
assert.equal(element('#bike-photo-display').classList.contains('bike-photo-placeholder'), false);
assert.equal(hooks.state.profile.nickname, 'Second bike');
assert.equal(hooks.state.history.length, 0);
assert.equal(hooks.state.checklist == null, true);
hooks.state.schedule = schedule2018;
hooks.state.checklist = { id: `checklist:${secondId}`, targetMiles: 1000, checked: ['engine-oil'] };
element('#history-date').value = '2025-01-01';
element('#history-odometer').value = '200';
element('#history-title-input').value = 'Second bike service';
await element('#history-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(hooks.state.history[0].profileId, secondId);
assert.equal(stores.state.get(`checklist:${secondId}`).checked.length, 0);
assert.equal(stores.state.get('current').checked[0], 'engine-oil');
garage.value = 'primary';
await garage.listeners.change({ target: garage });
assert.equal(hooks.state.history.length, 1);
assert.equal(hooks.state.history[0].id, 'legacy');
garage.value = secondId;
await garage.listeners.change({ target: garage });
assert.equal(hooks.state.history.length, 1);
assert.equal(hooks.state.history[0].title, 'Second bike service');
await hooks.loadLocalData();
assert.equal(hooks.state.profile.id, secondId);
assert.equal(hooks.state.history[0].title, 'Second bike service');
failChecklistRead = true;
garage.value = 'primary';
await garage.listeners.change({ target: garage });
assert.equal(hooks.state.profile.id, secondId);
assert.equal(stores.state.get('active-profile').profileId, secondId);
assert.equal(garage.value, secondId);
assert.match(element('#toast').textContent, /Could not switch motorcycle/);
failChecklistRead = false;

element('#edit-bike').listeners.click();
element('#bike-photo').files = [];
element('#bike-nickname').value = 'Renamed bike';
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(stores.profile.get(secondId).photoDataUrl, 'data:image/png;base64,AQID');
assert.equal(stores.profile.get(secondId).nickname, 'Renamed bike');
element('#edit-bike').listeners.click();
element('#bike-photo').files = [{ type: 'image/jpeg', size: 3, base64: 'BAUG' }];
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(stores.profile.get(secondId).photoDataUrl, 'data:image/jpeg;base64,BAUG');
const garageBackup = { application: 'grrgm', schemaVersion: 1, profile: [...stores.profile.values()], history: [...stores.history.values()], state: [...stores.state.values()] };
element('#edit-bike').listeners.click();
element('#bike-photo').files = [{ type: 'image/svg+xml', size: 3, base64: 'AQID' }];
const beforeInvalidPhoto = saved.length;
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.length, beforeInvalidPhoto);
assert.match(element('#toast').textContent, /Choose a JPEG/);
element('#bike-photo').files = [{ type: 'image/png', size: 5 * 1024 * 1024 + 1, base64: 'AQID' }];
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.length, beforeInvalidPhoto);
assert.match(element('#toast').textContent, /at most 5 MB/);
element('#bike-photo').files = [];
element('#bike-photo-remove').checked = true;
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(stores.profile.get(secondId).photoDataUrl, undefined);

await hooks.importBackup({ text: async () => JSON.stringify(garageBackup) });
assert.equal(hooks.state.profiles.length, 2);
assert.equal(hooks.state.profile.id, secondId);
assert.equal(hooks.state.profile.photoDataUrl, 'data:image/jpeg;base64,BAUG');
assert.equal(hooks.state.history[0].profileId, secondId);
const invalidBackup = structuredClone(garageBackup);
invalidBackup.profile[1].photoDataUrl = 'data:image/svg+xml;base64,AQID';
await assert.rejects(hooks.importBackup({ text: async () => JSON.stringify(invalidBackup) }), /profile.*invalid/i);
assert.equal(stores.profile.size, 2);
const invalidReference = structuredClone(garageBackup);
invalidReference.history[0].profileId = 'missing';
await assert.rejects(hooks.importBackup({ text: async () => JSON.stringify(invalidReference) }), /history.*invalid/i);
assert.equal(stores.profile.size, 2);
const invalidChoice = structuredClone(garageBackup);
invalidChoice.state.find(item => item.id === 'current').serviceChoiceForMissedMiles = -1;
await assert.rejects(hooks.importBackup({ text: async () => JSON.stringify(invalidChoice) }), /state.*invalid/i);
const legacyBackup = { application: 'grrgm', schemaVersion: 1, profile: [{ ...profile }], history: [{ id: 'old', date: '2020-01-01', km: 1, title: 'Old', notes: '' }], state: [{ id: 'current', targetMiles: 1000, checked: ['engine-oil'] }] };
await hooks.importBackup({ text: async () => JSON.stringify(legacyBackup) });
assert.equal(hooks.state.profile.id, 'primary');
assert.equal(hooks.state.history[0].id, 'old');
assert.equal(hooks.state.checklist.checked[0], 'engine-oil');

await hooks.importBackup({ text: async () => JSON.stringify(garageBackup) });
confirmDelete = false;
await element('#garage-delete').listeners.click();
assert.equal(stores.profile.size, 2);
assert.equal(hooks.state.profile.id, secondId);
confirmDelete = true;
failDelete = true;
await element('#garage-delete').listeners.click();
assert.equal(stores.profile.size, 2);
assert.equal(hooks.state.profile.id, secondId);
assert.match(element('#toast').textContent, /Could not delete motorcycle/);
failDelete = false;
await element('#garage-delete').listeners.click();
assert.equal(stores.profile.has(secondId), false);
assert.equal(stores.state.has(`checklist:${secondId}`), false);
assert.equal([...stores.history.values()].some(entry => entry.profileId === secondId), false);
assert.equal(hooks.state.profile.id, 'primary');
assert.equal(hooks.state.history[0].id, 'legacy');
assert.equal(hooks.state.checklist.checked[0], 'engine-oil');
assert.equal(stores.state.get('active-profile').profileId, 'primary');
await element('#garage-delete').listeners.click();
assert.equal(stores.profile.size, 0);
assert.equal(stores.history.size, 0);
assert.equal(stores.state.has('current'), false);
assert.equal(stores.state.has('active-profile'), false);
assert.equal(hooks.state.profile, null);
hooks.renderGarage();
assert.equal(element('#garage-delete').disabled, true);

console.log('Verified model selection and unavailable-profile tests passed.');
