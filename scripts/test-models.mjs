import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { findModel, modelsForYear, candidatesForYear, findCandidate, profileModel } from '../js/models.js';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from '../js/schedules.js';
import { fromKm, toKm, normalizeInterval, serviceIntervals } from '../js/distance.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const catalog = await read('../data/catalog.json');
const candidates = await read('../data/nhtsa-models.json');
const baseline = await read('../data/schedules/common-m8.json');
const schedule = await read('../data/schedules/2017-m8.json');
const model = findModel(catalog, 2017, 'FLHXS');
const profile = { ...model, id: 'primary', modelCode: model.code, model: `${model.name} (${model.code})`, engineFamily: 'Milwaukee-Eight', odometer: 0, distanceUnit: 'mi' };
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
assert.equal(findModel(catalog, 2018, 'FLHR'), null);
const expected2017 = [
  ['FLHR', 'Touring', '107', 'Oil/air cooled', ''],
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
  ['FLHXSE', 'CVO Touring', '114', 'Twin-Cooled / liquid-cooled heads', 'FLHXSE'],
  ['FLHP', 'Police Touring', '107', 'Not sure', ''],
  ['FLHTP', 'Police Touring', '107', 'Not sure', ''],
  ['FLHTK SHRINE', 'Touring', '107', 'Not sure', '']
];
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
assert.ok(tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLHP')).some(task => task.id === 'police-oil-cooler'));
assert.ok(!tasksForInterval(schedule, 1000, findModel(catalog, 2017, 'FLHP')).some(task => task.id === 'coolant-inspection'));
assert.equal(findModel(catalog, 2018, 'FLHXS'), null);
assert.equal(findModel(catalog, 2017, 'FLSTC'), null);
assert.equal(modelsForYear(catalog, 2025).length, 0);
assert.ok(candidatesForYear(candidates, 2025).length > 0);
assert.equal(findCandidate(candidates, 2017, 'nhtsa:8516').name, 'Street Glide Special');
assert.equal(findCandidate(candidates, 1998, 'nhtsa:8516'), null);
for (const changes of [{ modelCode: '' }, { year: 2018 }, { engineFamily: undefined }, { family: 'Dyna' }, { engine: '114' }, { cooling: 'Not sure' }, { clutch: 'Cable' }, { scheduleVariant: 'OTHER' }]) {
  assert.equal(profileModel(catalog, { ...profile, ...changes }), null);
}
assert.equal(scheduleReady({ year: 2020, family: 'Touring' }), false);

const elements = new Map();
function element(selector) {
  if (!elements.has(selector)) {
    let html = '';
    const node = {
      value: '', textContent: '', checked: false, disabled: false, dataset: {}, listeners: {},
      classList: { toggle() {}, add() {}, remove() {} },
      addEventListener(type, handler) { this.listeners[type] = handler; },
      close() {}, showModal() {},
      set innerHTML(value) { html = value; if (selector === '#bike-model-preset') this.value = ''; },
      get innerHTML() { return html; }
    };
    elements.set(selector, node);
  }
  return elements.get(selector);
}
const document = { querySelector: element, querySelectorAll: () => [] };
const saved = [];
const app = (await readFile(new URL('../js/app.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '')
  .replace(/\binit\(\);\s*$/, '');
const context = { document, window: { addEventListener() {} }, crypto: { randomUUID: () => 'history-id' }, catalog, candidates, baseline, schedule, profile, findModel, modelsForYear, candidatesForYear, findCandidate, profileModel, selectSchedule, scheduleReady, taskApplies, tasksForInterval, fromKm, toKm, normalizeInterval, serviceIntervals, putRecord: async (...args) => saved.push(args), setTimeout, clearTimeout };
runInNewContext(`${app}
state.catalog = catalog;
state.candidates = candidates;
state.baseline = baseline;
state.schedule2017 = schedule;
state.schedule = schedule;
state.profile = profile;
state.sources = { sources: [{ id: 'hd-2017-schedule', url: 'https://example.test/2017' }] };
state.procedures = { procedures: [] };
state.specs = { verified: [], torqueNotice: '' };
globalThis.hooks = { state, profileReady, renderDashboard, renderSchedule, renderProcedures, renderBikeForm, updateModelPresets, applyModelPreset, bindEvents };
`, context);
const { hooks } = context;
assert.equal(hooks.profileReady(), true);
hooks.renderDashboard();
hooks.renderSchedule();
assert.match(element('#next-service-miles').textContent, /1,000 mi/);
assert.match(element('#current-checklist').innerHTML, /engine oil/i);
assert.match(element('#current-checklist').innerHTML, /spokes/i, 'old factory defaults must not hide unconfirmed wheel checks');
assert.match(element('#schedule-list').innerHTML, /engine oil/i);
hooks.state.profile = { ...profile, wheelsConfirmed: true, spokedWheels: false };
hooks.renderDashboard();
assert.doesNotMatch(element('#current-checklist').innerHTML, /spokes/i);

for (const invalid of [
  null, { ...profile, modelCode: '' }, { ...profile, year: 2018 }, { ...profile, engine: '114' },
  { year: 2025, family: 'Touring', engineFamily: 'Milwaukee-Eight', odometer: 0 },
  { year: 1999, family: 'Dyna', engineFamily: 'Twin Cam', odometer: 0 }
]) {
  hooks.state.profile = invalid;
  assert.equal(hooks.profileReady(), false);
  hooks.renderDashboard();
  hooks.renderSchedule();
  hooks.renderProcedures();
  if (invalid) {
    assert.equal(element('#next-service-miles').textContent, 'Unavailable');
    assert.match(element('#current-checklist').innerHTML, /not available yet/);
    assert.doesNotMatch(element('#equipment-display').textContent, /107|114|clutch/i);
    assert.equal(element('#reset-checklist').disabled, true);
  }
  assert.equal(element('#interval-chips').innerHTML, '');
  assert.equal(element('#schedule-list').innerHTML, '');
  assert.equal(element('#time-distance-list').innerHTML, '');
  assert.match(element('#procedure-list').innerHTML, /not available/);
  assert.equal(element('#spec-list').innerHTML, '');
}

hooks.state.profile = profile;
hooks.bindEvents();
hooks.state.profile = { id: 'primary', year: 2017, model: 'Road King', modelCandidateId: 'nhtsa:8508', modelCode: '', odometer: 0, distanceUnit: 'mi' };
assert.equal(hooks.profileReady(), false);
element('#bike-year').value = '2017';
hooks.renderBikeForm();
assert.equal(element('#bike-model-preset').value, 'FLHR');
assert.equal(hooks.profileReady(), false, 'opening the form must not silently activate a candidate');
hooks.state.profile = profile;
element('#bike-year').value = '2017';
hooks.updateModelPresets();
assert.match(element('#bike-model-preset').innerHTML, /Street Glide Special \(FLHXS\)/);
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /value="nhtsa:8516"/);
element('#bike-model-preset').value = 'FLHXS';
hooks.applyModelPreset();
assert.equal(element('#bike-spoked').checked, true);
element('#bike-model').value = 'old name';
element('#bike-year').value = '2025';
element('#bike-year').listeners.change();
assert.equal(element('#bike-model-preset').value, '');
assert.doesNotMatch(element('#bike-model-preset').innerHTML, /FLHXS/);
assert.match(element('#bike-model-preset').innerHTML, /My model is not listed/);
assert.equal(element('#bike-model').value, '');
assert.equal(element('#bike-spoked').checked, false);
assert.match(element('#bike-model-notice').textContent, /not verified/);
assert.match(element('#bike-model-preset').innerHTML, /value="nhtsa:8515"/);
element('#bike-model-preset').value = 'nhtsa:8515';
element('#bike-model-preset').listeners.change();
assert.match(element('#bike-model-notice').textContent, /not available yet/);
element('#bike-model-preset').value = '__other__';
element('#bike-model-preset').listeners.change();
assert.match(element('#bike-model-notice').textContent, /not available yet/);

runInNewContext('renderAll = () => {};', context);
element('input[name="distance-unit"]:checked').value = 'mi';
element('#bike-odometer').value = '100';
element('#bike-model-preset').value = 'nhtsa:8515';
await element('#bike-form').listeners.submit({ preventDefault() {}, submitter: { value: 'default' } });
assert.equal(saved.at(-1)[1].model, 'Street Glide');
assert.equal(saved.at(-1)[1].modelCandidateId, 'nhtsa:8515');
assert.equal(saved.at(-1)[1].modelCode, '');
assert.equal(hooks.profileReady(), false);
hooks.renderDashboard();
hooks.renderSchedule();
hooks.renderProcedures();
assert.equal(element('#next-service-miles').textContent, 'Unavailable');
assert.equal(element('#interval-chips').innerHTML, '');
assert.equal(element('#spec-list').innerHTML, '');
hooks.renderBikeForm();
assert.equal(element('#bike-model-preset').value, 'nhtsa:8515');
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

console.log('Verified model selection and unavailable-profile tests passed.');
