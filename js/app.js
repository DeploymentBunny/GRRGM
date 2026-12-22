import { getRecord, getAllRecords, putRecord, putProfileAndActivate, deleteRecord, deleteMotorcycle, replaceAll, exportAll } from './db.js';
import { toKm, fromKm, serviceIntervals, normalizeInterval, migrateChecklist, SERVICE_WINDOW_MILES } from './distance.js';
import { selectSchedule, scheduleReady, taskApplies, taskIsAnnual, tasksForInterval, checklistTasksForInterval, distanceTasksForInterval, annualTasksForProfile } from './schedules.js';
import { modelsForYear, findModel, findCandidate, profileModel } from './models.js';
import { MOTORCYCLE_INFORMATION_GROUPS, specificationsForGroup, specificationsForTask } from './specifications.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DATA_VERSION = 1;
const state = { catalog: null, candidates: null, schedule: null, baseline: null, schedule2001: null, schedule2012: null, schedule2017: null, schedule2018: null, schedule2019: null, schedule2020: null, schedule2021: null, schedule2022: null, schedule2023: null, schedule2024: null, schedule2025: null, schedule2026: null, schedule2027: null, schedule2027Cvo: null, twinCam2017: null, procedures: null, specs: null, specs2001: null, specs2012: null, specs2017: null, specs2018: null, specs2019: null, specs2020: null, specs2021: null, specs2022: null, specs2023: null, specs2024: null, specs2025: null, specs2026: null, specs2027: null, sources: null, profiles: [], profile: null, history: [], checklist: null, previewInterval: null, previewScheduleKey: null, editingNew: false, deferredInstall: null };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MOTORCYCLE_SILHOUETTE = 'assets/motorcycle-silhouette.png';
const SUPPORTED_ENGINE_FAMILIES = new Set(['Twin Cam', 'Milwaukee-Eight', 'Evolution']);

function isSupportedModel(model) {
  if (model.year === 2027) return model.family === 'Touring' && model.engineFamily === 'Not sure' &&
    ['FLTRX', 'FLHXL', 'FLHRXST', 'FLTRXL', 'FLHX', 'FLHXST', 'FLTRXST'].includes(model.code) ||
    model.engineFamily === 'Milwaukee-Eight' && (
      model.family === 'CVO Touring' && ['FLHXLSE', 'FLTRXSE', 'FLTRXSTSE'].includes(model.code) ||
      model.family === 'CVO Trike' && model.code === 'FLHLTSE');
  return SUPPORTED_ENGINE_FAMILIES.has(model.engineFamily) &&
    (model.engineFamily !== 'Evolution' || model.year === 2001 && model.code === 'XL1200C');
}

function validPhoto(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4 + 30) return false;
  const match = /^data:image\/(?:jpeg|png|gif|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[1].length % 4 !== 0) return false;
  const padding = match[1].endsWith('==') ? 2 : match[1].endsWith('=') ? 1 : 0;
  return match[1].length / 4 * 3 - padding <= MAX_PHOTO_BYTES;
}

function readPhoto(file) {
  if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_BYTES || file.size === 0) {
    throw new Error('Choose a JPEG, PNG, GIF or WebP photo of at most 5 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => validPhoto(reader.result) ? resolve(reader.result) : reject(new Error('The photo could not be read as a supported image.'));
    reader.onerror = () => reject(reader.error || new Error('The photo could not be read.'));
    reader.readAsDataURL(file);
  });
}

function checklistId(profile) {
  return profile?.id === 'primary' ? 'current' : `checklist:${profile.id}`;
}

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
}

function riskLabel(risk) {
  return { basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' }[risk] || risk;
}

function modelSpecifications(model) {
  if (!model) return null;
  const data = state[`specs${model.year}`];
  if (!data || data.year !== model.year) throw new Error(`Missing specification data for ${model.year}.`);
  return data;
}

function taskDetails(task) {
  if (task.id === 'recalls') {
    return '<p><a href="https://www.harley-davidson.com/us/en/tools/service-recalls.html" target="_blank" rel="noreferrer">Motorcycle Safety Recall Information | Harley-Davidson USA</a></p>';
  }
  const model = profileModel(state.catalog, state.profile);
  const data = modelSpecifications(model);
  const details = data && specificationsForTask(data, model, task.id);
  if (!details || !details.fields.length) return '';
  const fields = details.fields.map(field => {
    const values = specificationFieldMarkup(field);
    return `<li><span>${escapeHtml(field.label)}:</span> ${values}</li>`;
  }).join('');
  const coverageNotice = model.specificationCoverage === 'limited' ? '<p>Limited model-specific information: only selected manual excerpts have been reviewed.</p>' : '';
  return `<details class="task-details"><summary>Model-specific service information</summary>${coverageNotice}${fields ? `<ul>${fields}</ul>` : ''}<p>${escapeHtml(details.notice)}</p><p>Verify against the official manual before work.</p></details>`;
}

function specificationEntryMarkup(entry) {
  const source = state.sources.sources.find(item => item.id === entry.sourceId);
  const reference = source.url
    ? `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a>`
    : escapeHtml(source.title);
  return `<div><strong>${escapeHtml(entry.value)}</strong>${entry.condition ? ` · ${escapeHtml(entry.condition)}` : ''}<small>${reference} · ${escapeHtml(entry.reference)} · reviewed ${escapeHtml(source.reviewed)}</small></div>`;
}

function specificationFieldMarkup(field) {
  return field.entries.length ? field.entries.map(specificationEntryMarkup).join('') : '<span>Not yet verified for this model.</span>';
}

function catalogInformation(group, model, overview) {
  if (!model) return [];
  const fields = [];
  const add = (label, value) => {
    if (value !== undefined && value !== null && value !== 'Not sure' && !overview.some(entry => entry.label === label)) fields.push({ label, value });
  };
  if (group.id === 'engine') {
    add('Engine family', model.engineFamily);
    add('Engine designation', model.engine);
    if (model.engineDisplacementCc != null) add('Engine displacement', `${model.engineDisplacementCc} cc`);
    add('Factory cooling', model.cooling);
  } else if (group.id === 'transmission') {
    if (model.transmissionSpeeds != null) add('Transmission speeds', String(model.transmissionSpeeds));
    add('Factory clutch', model.clutch);
  } else if (group.id === 'dimensions-weight') {
    if (model.dryWeightLb != null) add('Dry weight', `${model.dryWeightLb} lb`);
    if (model.runningWeightLb != null) add('Running weight', `${model.runningWeightLb} lb`);
    for (const [label, key] of [['GVWR', 'gvwrLb'], ['Front GAWR', 'gawrFrontLb'], ['Rear GAWR', 'gawrRearLb'], ['Maximum added weight', 'maxAddedWeightLb']]) {
      if (model[key] != null) add(label, `${model[key]} lb`);
    }
    for (const [label, key] of [['Wheelbase', 'wheelbase'], ['Overall length', 'length'], ['Overall width', 'width'], ['Overall height', 'height'], ['Ground clearance', 'groundClearance'], ['Seat height', 'seatHeight']]) {
      const dimensions = model.dimensions;
      if (dimensions && dimensions[`${key}In`] != null && dimensions[`${key}Mm`] != null) add(label, `${dimensions[`${key}In`]} in (${dimensions[`${key}Mm`]} mm)`);
    }
  }
  return fields;
}

function motorcycleInformationGroupMarkup(group, data, model) {
  const information = specificationsForGroup(data, model, group);
  const overview = information?.overview || [];
  const catalogFields = catalogInformation(group, model, overview);
  const fields = [
    ...overview.map(entry => ({ label: entry.label, entries: [entry] })),
    ...(information?.topics || []).flatMap(topic => topic.fields)
  ];
  const items = [
    ...catalogFields.map(field => `<div class="spec-item"><span>${escapeHtml(field.label)}</span><strong>${escapeHtml(field.value)}</strong></div>`),
    ...fields.map(field => `<div class="spec-item"><span>${escapeHtml(field.label)}</span><div>${specificationFieldMarkup(field)}</div></div>`)
  ];
  const content = items.length
    ? `<div class="spec-list">${items.join('')}</div>`
    : '<p>Not available in this overview yet. Check the checklist and the official manual.</p>';
  const catalogSources = catalogFields.length ? `<p><small>Factory catalog information; fitted equipment may differ. Model-level sources (not field-specific): ${model.sourceIds.map(id => {
    const source = state.sources.sources.find(item => item.id === id);
    return source.url ? `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}</a>` : escapeHtml(source.title);
  }).join(' · ')}</small></p>` : '';
  const notices = (information?.topics || []).filter(topic => topic.fields.some(field => field.entries.length)).map(topic => `<p>${escapeHtml(topic.notice)}</p>`).join('');
  return `<section class="panel motorcycle-topic" data-information-group="${group.id}"><h3>${escapeHtml(group.label)}</h3>${content}${catalogSources}${notices}</section>`;
}

function procedureDetailsMarkup(task) {
  if (state.profile?.engineFamily !== 'Milwaukee-Eight') return '';
  const procedure = state.procedures.procedures.find(item => item.taskIds.includes(task.id));
  if (!procedure) return '';
  return `<details class="task-details task-procedure"><summary>Procedure steps: ${escapeHtml(procedure.title)}</summary><p>${escapeHtml(procedure.summary)}</p><p><strong>Prepare:</strong> ${procedure.tools.map(escapeHtml).join(' · ')}</p><ol>${procedure.steps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ol><div class="procedure-warning"><strong>Warning:</strong> ${escapeHtml(procedure.warning)}</div></details>`;
}

function checklistReferenceMarkup() {
  const model = profileModel(state.catalog, state.profile);
  if (model?.engineFamily === 'Milwaukee-Eight' && ![2017, 2018, 2019].includes(Number(model.year))) {
    const entries = state.specs.verified.map(spec => `<div class="spec-item"><span>${escapeHtml(spec.label)} · ${escapeHtml(spec.scope)}</span>${specificationEntryMarkup({ ...spec, condition: spec.scope, reference: spec.scope })}</div>`).join('');
    return `<details class="task-details checklist-reference"><summary>General maintenance references · Milwaukee-Eight</summary><div class="spec-list">${entries}</div><p>${escapeHtml(state.specs.torqueNotice)}</p></details>`;
  }
  return '';
}

function renderMotorcycle() {
  const container = $('#motorcycle-info');
  if (!state.profile) {
    container.innerHTML = '<div class="notice">Add a motorcycle to see its information.</div>';
    return;
  }
  const model = profileModel(state.catalog, state.profile);
  const data = modelSpecifications(model);
  const coverageNotice = model?.specificationCoverage === 'limited' ? '<div class="notice">Limited model-specific information: only selected manual excerpts have been reviewed. Missing details remain unverified.</div>' : '';
  container.innerHTML = `<p>${escapeHtml(profileName(state.profile))}</p><p>Factory catalog information and model-specific manual references. Verify against the official manual before work.</p>${coverageNotice}<div class="motorcycle-information-grid">${MOTORCYCLE_INFORMATION_GROUPS.map(group => motorcycleInformationGroupMarkup(group, data, model)).join('')}</div>`;
}

function serviceScheduleKey() {
  const specific = state.schedule !== state.baseline;
  return specific
    ? `${state.schedule.id}:${state.profile.year}:${state.profile.modelCode}:${state.profile.family}:${state.profile.scheduleVariant || ''}`
    : state.schedule.id;
}

function nextScheduledInterval(miles, schedule) {
  const index = schedule.intervalsMiles.findIndex(interval => interval > miles);
  if (index !== -1) return schedule.intervalsMiles[index];
  if (schedule.coverage?.throughMiles !== undefined) return null;
  return miles + schedule.repeatEveryMiles;
}

function latestCompletedServiceMiles(scheduleKey) {
  const latest = state.history
    .filter(entry => entry.serviceScheduleKey === scheduleKey && Number.isFinite(entry.serviceIntervalMiles))
    .reduce((current, entry) => !current || entry.createdAt >= current.createdAt ? entry : current, null);
  return latest?.serviceIntervalMiles ?? null;
}

function serviceChecklistOptions() {
  const intervals = serviceIntervals(state.profile.odometer, state.schedule);
  const currentMiles = fromKm(state.profile.odometer, 'mi');
  const scheduleKey = serviceScheduleKey();
  const completedMiles = latestCompletedServiceMiles(scheduleKey);
  const target = completedMiles !== null && (intervals.next === null || completedMiles >= intervals.next)
    ? nextScheduledInterval(completedMiles, state.schedule)
    : intervals.next;
  const missed = intervals.previous !== null &&
    (completedMiles === null || completedMiles < intervals.previous) &&
    currentMiles > intervals.previous + SERVICE_WINDOW_MILES + 1e-9 &&
    (intervals.next === null || currentMiles < intervals.next - SERVICE_WINDOW_MILES - 1e-9) &&
    checklistTasksForInterval(state.schedule, intervals.previous, scheduleProfile()).length
    ? intervals.previous
    : null;
  const choices = missed === null ? [] : [missed, ...(target !== null ? [target] : [])];
  const savedChoice = state.checklist?.scheduleKey === scheduleKey ? state.checklist.serviceChoiceMiles : null;
  const selectedTarget = choices.length
    ? choices.includes(savedChoice) ? savedChoice : missed
    : target;
  return { ...intervals, currentMiles, scheduleKey, target: selectedTarget, missed, choices };
}

function serviceChoiceMarkup(options) {
  if (options.missed === null ||
      (state.checklist?.scheduleKey === options.scheduleKey &&
       state.checklist.serviceChoiceForMissedMiles === options.missed &&
       state.checklist.serviceChoiceMiles === options.target)) return '';
  const next = options.choices.find(miles => miles !== options.missed);
  const missed = formatServiceDistance(options.missed);
  const nextAction = next === undefined
    ? '<p>No later service interval has been verified for this model. Consult the official manual.</p>'
    : `<button class="button button-small button-ghost" type="button" data-service-target="${next}">Use ${formatServiceDistance(next)} early</button>`;
  return `<div class="notice service-choice"><p>The ${missed} service window has passed. Choose a checklist:</p><div class="panel-actions"><button class="button button-small" type="button" data-service-target="${options.missed}">Use missed ${missed}</button>${nextAction}</div></div>`;
}

function retainedChecklistTasks(target) {
  const retained = new Set(state.schedule.timeOrDistance
    .filter(task => taskApplies(task, scheduleProfile()) && (!task.miles || task.whicheverFirst))
    .map(task => task.id));
  for (const task of annualTasksForProfile(state.schedule, scheduleProfile())) retained.add(task.id);
  if (target !== null) {
    for (const task of distanceTasksForInterval(state.schedule, target, scheduleProfile())) retained.add(task.id);
  }
  return state.checklist.checked.filter(id => retained.has(id));
}

async function chooseServiceChecklist(miles) {
  const options = serviceChecklistOptions();
  if (!options.choices.includes(miles) || !state.checklist) return;
  const checklist = { ...state.checklist, targetMiles: miles, serviceChoiceMiles: miles,
    serviceChoiceForMissedMiles: options.missed, checked: retainedChecklistTasks(miles) };
  await putRecord('state', checklist);
  state.checklist = checklist;
  renderDashboard();
  renderSchedule();
}

function formatDistance(value, unit) {
  return `${formatDistanceValue(value)} ${unit}`;
}

function formatDistanceValue(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(value);
}

function formatServiceDistance(miles) {
  return `${formatDistance(miles, 'mi')} (≈ ${formatDistance(Math.round(toKm(miles, 'mi')), 'km')})`;
}

function formatServiceWindow(miles) {
  const start = miles - SERVICE_WINDOW_MILES;
  const end = miles + SERVICE_WINDOW_MILES;
  return `${formatDistanceValue(start)}–${formatDistanceValue(end)} mi (≈ ${formatDistanceValue(Math.round(toKm(start, 'mi')))}–${formatDistanceValue(Math.round(toKm(end, 'mi')))} km)`;
}

function inputDistance(km, unit) {
  return Number(fromKm(km, unit).toFixed(9));
}

function profileUnit() {
  return state.profile?.distanceUnit === 'mi' ? 'mi' : 'km';
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 3200);
}

function fillSelect(select, values, selected) {
  select.innerHTML = values.map(v => `<option${String(v) === String(selected) ? ' selected' : ''}>${escapeHtml(v)}</option>`).join('');
}

function updateModelPresets(selected = '') {
  const select = $('#bike-model-preset');
  const year = $('#bike-year').value;
  const models = modelsForYear(state.catalog, year).filter(isSupportedModel);
  select.innerHTML = `<option value="">Select your model</option>${models.length ? `<optgroup label="Reviewed models">${models.map(model => `<option value="${escapeHtml(model.code)}">${escapeHtml(`${model.name} (${model.code})`)}</option>`).join('')}</optgroup>` : ''}<option value="__other__">My model is not listed</option>`;
  if (selected === '__other__' || models.some(model => model.code === selected)) select.value = selected;
}

function applyModelPreset() {
  const selected = $('#bike-model-preset').value;
  const model = findModel(state.catalog, $('#bike-year').value, selected);
  $('#bike-other-model-label').classList.toggle('hidden', selected !== '__other__');
  $('#bike-spoked-label').classList.toggle('hidden', !model);
  $('#bike-spoked').checked = Boolean(model) && model.spokedWheels !== false;
  $('#bike-model-notice').textContent = model
    ? 'Available factory configuration is prefilled; unknown equipment is marked Not sure. Confirm the wheels fitted and check the official manual for modifications and market differences.'
    : !selected
      ? 'Only reviewed models are listed. If yours is missing, choose “My model is not listed”; its service data will remain unavailable until verified.'
      : 'Your model is not available yet. We are working on it; consult its official manual in the meantime.';
}

function renderBikeForm() {
  const p = state.editingNew ? {} : state.profile || {};
  $('#bike-nickname').value = p.nickname || '';
  $('#bike-photo').value = '';
  $('#bike-photo-remove').checked = false;
  $('#bike-photo-remove-label').classList.toggle('hidden', !p.photoDataUrl);
  fillSelect($('#bike-year'), state.catalog.years, p.year || state.catalog.years.at(-1));
  const candidate = findCandidate(state.candidates, p.year, p.modelCandidateId);
  const mapped = candidate && modelsForYear(state.catalog, p.year).find(model => model.nhtsaModelId === candidate.id && isSupportedModel(model));
  updateModelPresets(profileModel(state.catalog, p) ? p.modelCode : mapped ? mapped.code : p.id ? '__other__' : '');
  applyModelPreset();
  $('#bike-model').value = profileModel(state.catalog, p) ? '' : p.model || '';
  const unit = p.distanceUnit === 'km' ? 'km' : 'mi';
  $(`input[name="distance-unit"][value="${unit}"]`).checked = true;
  $('#bike-unit-label').textContent = unit;
  $('#bike-odometer').dataset.unit = unit;
  $('#bike-odometer').value = inputDistance(p.odometer ?? 0, unit);
  if (profileModel(state.catalog, p) && p.wheelsConfirmed === true) $('#bike-spoked').checked = Boolean(p.spokedWheels);
}

function profileReady() {
  return Boolean(profileModel(state.catalog, state.profile)) &&
    state.schedule !== state.baseline && scheduleReady(state.profile);
}

function profileName(profile, includeNickname = true) {
  if (!profile) return 'Selected reviewed motorcycle models';
  const model = profileModel(state.catalog, profile);
  const details = model ? `${model.year} ${model.name} (${model.code}) · ${model.engineFamily === 'Not sure' ? 'Engine not verified' : `${model.engineFamily} ${model.engine}`}`
    : `${profile.year} ${profile.model || 'Model not selected'}`;
  return includeNickname && profile.nickname ? `${profile.nickname} · ${details}` : details;
}

function renderGarage() {
  const select = $('#garage-select');
  select.innerHTML = state.profiles.length
    ? state.profiles.map(profile => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profileName(profile))}</option>`).join('')
    : '<option value="">No motorcycles yet</option>';
  select.disabled = !state.profiles.length;
  select.value = state.profile?.id || '';
  $('#edit-bike').disabled = !state.profile;
  $('#garage-delete').disabled = !state.profile;
  const photo = $('#bike-photo-display');
  const hasPhoto = validPhoto(state.profile?.photoDataUrl);
  photo.classList.toggle('bike-photo-placeholder', !hasPhoto);
  photo.src = hasPhoto ? state.profile.photoDataUrl : MOTORCYCLE_SILHOUETTE;
  photo.alt = hasPhoto
    ? `Photo of ${state.profile.nickname || state.profile.model || 'motorcycle'}`
    : 'Motorcycle silhouette. Add a photo in Edit profile.';
}

function checklistItemMarkup(task) {
  const checked = state.checklist.checked.includes(task.id);
  const timeTask = state.schedule.timeOrDistance.find(item => item.id === task.id && taskApplies(item, scheduleProfile()));
  const timing = timeTask ? [
    timeTask.months ? `${timeTask.months} months` : '',
    timeTask.miles ? formatServiceDistance(timeTask.miles) : '',
    timeTask.whicheverFirst ? 'whichever comes first' : '',
    timeTask.condition || ''
  ].filter(Boolean).join(' · ') : '';
  const repeat = timeTask && (timeTask.months || timeTask.miles) &&
    ([state.schedule2012, state.schedule2017, state.schedule2018, state.schedule2019, state.schedule2021].includes(state.schedule) ||
      timeTask.repeatDistanceModelCodes?.includes(state.profile.modelCode || state.profile.code)) ? 'Every ' : '';
  const notes = [
    task.dealerRecommended ? 'A service shop is recommended if data, tools, or skills are unavailable' : '',
    taskIsAnnual(task, state.profile) ? 'Also at least annually where specified by the schedule' : '',
    ((task.severeUse && !task.severeUseExcludedModelCodes?.includes(state.profile.modelCode || state.profile.code)) || task.severeUseModelCodes?.includes(state.profile.modelCode || state.profile.code)) ? 'More frequently under severe riding conditions' : '',
    timing ? `${repeat}${timing}` : ''
  ].filter(Boolean).join(' · ');
  return `<div class="check-item"><input id="check-${escapeHtml(task.id)}" type="checkbox" data-task-id="${escapeHtml(task.id)}" ${checked ? 'checked' : ''}><div><label for="check-${escapeHtml(task.id)}"><strong>${escapeHtml(task.label)}</strong></label><small>${escapeHtml(notes || task.action)}</small>${procedureDetailsMarkup(task)}${taskDetails(task)}</div><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></div>`;
}

function checklistTasks(target, options) {
  const tasks = checklistTasksForInterval(state.schedule, target, scheduleProfile(), options.currentMiles);
  if (target !== null && target === options.target && options.next === null && options.missed !== null) {
    const taskIds = new Set(tasks.map(task => task.id));
    const laterTasks = checklistTasksForInterval(state.schedule, null, scheduleProfile(), options.currentMiles);
    tasks.push(...laterTasks.filter(task => !taskIds.has(task.id)));
  }
  return tasks;
}

function renderDashboard() {
  const hasProfile = Boolean(state.profile);
  $('#no-bike').classList.toggle('hidden', hasProfile);
  $('#dashboard-content').classList.toggle('hidden', !hasProfile);
  $('#add-history').disabled = !hasProfile;
  $('#bike-summary').textContent = profileName(state.profile);
  if (!hasProfile) return;

  const ready = profileReady();
  $('#odometer-display').textContent = formatDistance(fromKm(state.profile.odometer, profileUnit()), profileUnit());
  $('#profile-display').textContent = profileName(state.profile);
  const model = profileModel(state.catalog, state.profile);
  $('#equipment-display').textContent = ready ? [
    state.profile.cooling,
    `${state.profile.clutch} clutch`,
    model.engineDisplacementCc ? `${model.engineDisplacementCc.toLocaleString()} cc` : '',
    model.transmissionSpeeds ? `${model.transmissionSpeeds}-speed` : '',
    model.dryWeightLb ? `${model.dryWeightLb} lb dry weight` : '',
    model.runningWeightLb ? `${model.runningWeightLb} lb running weight` : '',
    model.gvwrLb ? `${model.gvwrLb.toLocaleString()} lb GVWR` : ''
  ].filter(Boolean).join(' · ') : 'Select a listed model to see verified details.';
  $('#complete-service').disabled = !ready;
  $('#reset-checklist').disabled = !ready;
  if (!ready) {
    $('#next-service-miles').textContent = 'Unavailable';
    $('#previous-service').textContent = 'No verified schedule available';
    $('#distance-left').textContent = 'Consult the exact model-year manual.';
    $('#current-interval-title').textContent = 'No verified schedule';
    $('#current-checklist').innerHTML = '<div class="notice danger">Your model is not available yet. We are working on it. If you have an older profile, edit it and select a listed model. Consult the official manual.</div>';
    updateProgress();
    return;
  }
  const options = serviceChecklistOptions();
  const { target } = options;
  const serviceChoice = serviceChoiceMarkup(options);
  const reference = checklistReferenceMarkup() + scheduleSourceMarkup();
  const specific = state.schedule !== state.baseline;
  const scheduleKey = options.scheduleKey;
  const scheduleChanged = state.checklist && state.checklist.scheduleKey !== scheduleKey && (state.checklist.scheduleKey || specific);
  if (!state.checklist || scheduleChanged) {
    state.checklist = { id: checklistId(state.profile), targetMiles: target, scheduleKey, checked: [] };
  } else {
    const checked = state.checklist.targetMiles === target
      ? state.checklist.checked
      : retainedChecklistTasks(target);
    state.checklist = { ...state.checklist, id: checklistId(state.profile), targetMiles: target, scheduleKey, checked };
  }
  if (options.missed !== null) state.checklist.serviceChoiceMiles = target;
  else delete state.checklist.serviceChoiceMiles;
  if (state.checklist.serviceChoiceForMissedMiles !== options.missed) delete state.checklist.serviceChoiceForMissedMiles;
  if (target === null) {
    $('#complete-service').disabled = true;
    $('#next-service-miles').textContent = 'Unavailable';
    $('#previous-service').textContent = `Last verified interval: ${formatServiceDistance(options.previous)}`;
    $('#distance-left').textContent = 'Consult the exact model-year manual for later intervals.';
    $('#current-interval-title').textContent = 'No verified later interval';
    const tasks = checklistTasks(null, options);
    $('#reset-checklist').disabled = tasks.length === 0;
    $('#current-checklist').innerHTML = `${reference}${serviceChoice}<div class="notice">Later service intervals have not been verified. Consult the official manual.</div>${tasks.map(checklistItemMarkup).join('')}`;
    updateProgress();
    return;
  }
  const normalized = normalizeInterval(target, state.schedule);
  const currentMiles = options.currentMiles;
  const tasks = checklistTasks(target, options);
  const previous = serviceIntervals(toKm(target, 'mi'), state.schedule).previous;
  const withinServiceWindow = Math.abs(currentMiles - target) <= SERVICE_WINDOW_MILES + 1e-9;
  const windowStatus = withinServiceWindow
    ? 'Current mileage is within the window'
    : currentMiles < target - SERVICE_WINDOW_MILES
      ? `Opens in approximately ${formatServiceDistance(target - SERVICE_WINDOW_MILES - currentMiles)}`
      : 'Current mileage is past this window';
  $('#next-service-miles').textContent = formatServiceDistance(target);
  $('#previous-service').textContent = previous === null ? 'Previous interval: none' : `Previous interval: ${formatServiceDistance(previous)}`;
  $('#distance-left').textContent = `Service window: ${formatServiceWindow(target)} · ${windowStatus} · ${formatServiceDistance(normalized)} checklist`;
  $('#current-interval-title').textContent = `${formatServiceDistance(target)} service`;

  $('#current-checklist').innerHTML = `${reference}${serviceChoice}${tasks.map(checklistItemMarkup).join('')}`;
  updateProgress();
}

function scheduleProfile() {
  return { ...state.profile, spokedWheels: state.profile?.wheelsConfirmed === true ? state.profile.spokedWheels : true };
}

function updateProgress() {
  const boxes = $$('#current-checklist input[type=checkbox]');
  const checked = boxes.filter(box => box.checked).length;
  $('#progress-pill').textContent = `${checked} / ${boxes.length}`;
}

function scheduleSourceMarkup() {
  const year = state.schedule === state.schedule2001 ? 2001 : state.schedule === state.schedule2012 ? 2012 : state.schedule === state.twinCam2017 || state.schedule === state.schedule2017 ? 2017 : state.schedule === state.schedule2018 ? 2018 : state.schedule === state.schedule2019 ? 2019 : state.schedule === state.schedule2020 ? 2020 : state.schedule === state.schedule2021 ? 2021 : state.schedule2022 && state.schedule?.id === state.schedule2022.id ? 2022 : state.schedule === state.schedule2023 ? 2023 : state.schedule === state.schedule2024 ? 2024 : state.schedule === state.schedule2025 ? 2025 : state.schedule === state.schedule2026 ? 2026 : state.schedule === state.schedule2027 || state.schedule === state.schedule2027Cvo ? 2027 : null;
  const code = profileModel(state.catalog, state.profile)?.code;
  const manual2017 = year === 2017 && state.profile?.family === 'Touring' && Boolean(code);
  const manual2018 = year === 2018 && state.profile?.family === 'Touring' && Boolean(code);
  const manual2024Street = year === 2024 && ['FLHX', 'FLTRX'].includes(code);
  const manual2024Touring = year === 2024 && ['FLHTK', 'FLTRK', 'FLHRXS'].includes(code);
  const manual2023 = year === 2023 && state.profile?.family === 'Touring' &&
    profileModel(state.catalog, state.profile)?.sourceIds.includes('hd-2023-touring-owner');
  const manual2022 = year === 2022 && state.schedule2022.repeatScheduleModelCodes.includes(code);
  const manual2025 = year === 2025 && ['FLHX', 'FLHXU', 'FLTRX'].includes(code);
  const pages = state.schedule === state.twinCam2017 ? '12–13' : year === 2001
    ? state.schedule2001.sourcePages.Sportster
    : year === 2012
    ? '258–260 (printed pages 244–246)'
    : year === 2027
    ? state.schedule === state.schedule2027Cvo ? state.schedule2027Cvo.sourcePages[code] : state.schedule2027.sourcePages.Touring
    : year === 2026
    ? state.schedule2026.sourcePages.Touring
    : manual2025
    ? '266–269 (printed pages 252–255)'
    : year === 2025
    ? state.schedule2025.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2025.sourcePages[state.profile?.family] || ''
    : manual2024Street
    ? '251–255 (printed pages 237–241)'
    : manual2024Touring
    ? '253–257 (printed pages 239–243)'
    : year === 2024
    ? state.schedule2024.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2024.sourcePages[state.profile?.family] || ''
    : manual2023
    ? '267–271 (printed pages 253–257)'
    : year === 2023
      ? state.schedule2023.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2023.sourcePages[state.profile?.family] || ''
    : manual2017 ? '267–271 (printed pages 253–257)' : year === 2017 ? state.profile?.family === 'Trike' ? '21–22'
      : state.profile?.family === 'CVO Touring' ? state.profile.scheduleVariant === 'FLHTKSE' ? '8–9' : '10–11'
      : '4–5' : manual2018 ? '269–273 (printed pages 257–261)' : year === 2018
      ? state.profile?.family === 'Softail' ? '13–14'
        : state.profile?.family === 'Trike' ? '15–16'
        : state.profile?.family === 'CVO Touring' ? state.profile.scheduleVariant === 'FLHTKSE' ? '8–9'
          : state.profile.scheduleVariant === 'FLHXSE' ? '9–10' : '11–12'
        : '4–5' : year === 2019 ? '267–270 (printed pages 253–256)' : year === 2020 ? state.profile?.family === 'Softail' ? '19–20' : '267–270 (printed pages 255–258)'         : year === 2021 ? '275–278 (printed pages 261–264)' : manual2022 ? '273–276 (printed pages 261–264)' : year === 2022 ? '3–23' : '';
  let scheduleLabel = state.schedule === state.twinCam2017 ? '2017 Twin Cam Dyna schedule' : `${year} schedule`;
  if ((year === 2024 || year === 2025) && state.profile?.family === 'CVO Touring') {
    scheduleLabel = `${year} ${state.profile.scheduleVariant} schedule`;
  } else if ((year === 2024 || year === 2025) && state.profile?.family === 'Softail') {
    scheduleLabel = `${year} Softail ${state.profile.scheduleVariant} schedule`;
  } else if (year === 2023 && state.profile?.family === 'CVO Touring') {
    scheduleLabel = `2023 ${state.profile.scheduleVariant} schedule`;
  }
  const sourceId2022 = state.profile?.family === 'Touring' ? `hd-2022-touring-${state.profile?.scheduleVariant?.toLowerCase()}-schedule` : `hd-2022-softail-${state.profile?.scheduleVariant === 'FX' ? 'fx' : 'fl'}-schedule`;
  const source = year ? state.sources.sources.find(item => item.id === (year === 2001 ? 'hd-2001-sportster-owner' : year === 2012 ? 'hd-2012-flhtcuse7-owner' : manual2017 ? 'hd-2017-touring-owner' : manual2018 ? 'hd-2018-touring-owner' : manual2022 ? 'hd-2022-touring-owner' : year === 2022 ? sourceId2022 : year === 2019 ? 'hd-2019-touring-owner' : state.schedule === state.schedule2027Cvo ? `hd-2027-${code.toLowerCase()}-owner` : year === 2026 || year === 2027 ? `hd-${year}-touring-owner` : manual2025 ? 'hd-2025-touring-owner' : manual2024Street ? 'hd-2024-street-road-owner' : manual2024Touring ? 'hd-2024-touring-owner' : manual2023 ? 'hd-2023-touring-owner' : (year === 2020 || year === 2021) && state.profile?.family === 'Touring' ? `hd-${year}-touring-owner` : `hd-${year}-schedule`)) : null;
  const sourceTitle = year === 2001 || year === 2012 || manual2017 || manual2018 || year === 2019 || year >= 2020 ? source.title : `Harley-Davidson ${year} Maintenance Schedules`;
  const sourceReference = source?.url ? `<a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(sourceTitle)}</a>` : escapeHtml(sourceTitle);
  if (!year) return '';
  return `<details class="task-details checklist-reference"><summary>Service schedule source</summary><p>${scheduleLabel}: ${sourceReference}, PDF pages ${pages}. ${manual2017 || manual2018 || year === 2019 ? 'The manual has an unchecked Japan applicability box, interpreted as excluding Japan; verify local requirements and fitted equipment. ' : ''}For torque instructions, see Shop Practices in the model-specific service manual.</p></details>`;
}

function renderSchedule(interval) {
  if (!profileReady()) {
    $('#interval-chips').innerHTML = '<div class="notice">Select a listed motorcycle to see its service intervals.</div>';
    $('#schedule-preview').classList.add('hidden');
    $('#schedule-list').innerHTML = '';
    state.previewScheduleKey = null;
    state.previewInterval = null;
    return;
  }
  const scheduleKey = serviceScheduleKey();
  const previewKey = `${state.profile.id}:${scheduleKey}`;
  const records = state.history.filter(entry => (entry.profileId || 'primary') === state.profile.id &&
    entry.serviceScheduleKey === scheduleKey &&
    Number.isFinite(entry.serviceIntervalMiles));
  const target = state.checklist?.targetMiles ?? serviceIntervals(state.profile.odometer, state.schedule).next;
  const intervals = new Set(state.schedule.intervalsMiles);
  for (const entry of records) intervals.add(entry.serviceIntervalMiles);
  if (target !== null) intervals.add(target);
  if (state.previewScheduleKey !== previewKey) {
    state.previewScheduleKey = previewKey;
    state.previewInterval = null;
  }
  const requested = Number(interval);
  if (interval !== undefined && intervals.has(requested)) state.previewInterval = requested;
  if (!intervals.has(state.previewInterval)) state.previewInterval = target ?? state.schedule.intervalsMiles[0];
  $('#interval-chips').innerHTML = [...intervals].sort((a, b) => a - b).map(miles => {
    const entries = records.filter(entry => entry.serviceIntervalMiles === miles);
    const status = entries.length ? 'Completed' : 'Not recorded';
    const current = miles === target && !entries.length ? ' · Current checklist' : '';
    return `<div class="schedule-row" role="listitem"><button class="interval-preview" type="button" data-preview-miles="${miles}" aria-pressed="${miles === state.previewInterval}"><strong>${formatServiceDistance(miles)}</strong><span class="pill">${status}${current}</span></button></div>`;
  }).join('');
  if (state.schedule.coverage?.throughMiles === undefined) {
    $('#interval-chips').innerHTML += `<p>After ${formatServiceDistance(state.schedule.repeatAfterMiles)}, the schedule repeats every ${formatServiceDistance(state.schedule.repeatEveryMiles)}. Recorded and current later intervals are shown above.</p>`;
  }
  const tasks = checklistTasks(state.previewInterval, serviceChecklistOptions());
  $('#schedule-preview').classList.remove('hidden');
  $('#schedule-interval-title').textContent = formatServiceDistance(state.previewInterval);
  $('#schedule-list').innerHTML = tasks.map(task => `<li>${escapeHtml(task.label)}</li>`).join('');
}

function renderHistory() {
  const list = $('#history-list');
  if (!state.profile) {
    list.innerHTML = '<div class="empty-state"><h3>No profile</h3><p>Create a motorcycle profile before saving service history.</p></div>';
    return;
  }
  if (!state.history.length) {
    list.innerHTML = '<div class="empty-state"><h3>No service recorded</h3><p>Entries are stored locally. Export a backup regularly.</p></div>';
    return;
  }
  list.innerHTML = [...state.history].sort((a,b) => b.date.localeCompare(a.date)).map(entry => `<article class="history-card"><time class="history-date" datetime="${entry.date}">${new Date(`${entry.date}T12:00:00`).toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric'})}</time><div><h3>${escapeHtml(entry.title)}</h3><p>${formatDistance(fromKm(entry.km, profileUnit()), profileUnit())}${entry.notes ? ` · ${escapeHtml(entry.notes)}` : ''}</p></div><button class="delete-button" data-history-id="${entry.id}" type="button" aria-label="Delete ${escapeHtml(entry.title)}">Delete</button></article>`).join('');
}

function renderSources() {
  $('#source-list').innerHTML = state.sources.sources.map(source => {
    const body = `${escapeHtml(source.title)}<span>${escapeHtml(source.publisher)} · reviewed ${source.reviewed}</span>`;
    return source.url ? `<a class="source-link" href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${body}</a>` : `<div class="source-link">${body}</div>`;
  }).join('');
}

async function saveChecklist() {
  state.checklist.checked = $$('#current-checklist input:checked').map(box => box.dataset.taskId);
  await putRecord('state', state.checklist);
  updateProgress();
}

function openBikeDialog(editingNew = false) {
  state.editingNew = editingNew;
  renderBikeForm();
  $('#bike-dialog').showModal();
}

function openHistoryDialog(prefill = false) {
  if (!state.profile) return openBikeDialog();
  $('#history-date').value = new Date().toISOString().slice(0,10);
  const unit = profileUnit();
  const next = prefill
    ? state.checklist?.targetMiles ?? serviceChecklistOptions().target
    : null;
  state.pendingService = prefill && next !== null ? { miles: next, scheduleKey: state.checklist?.scheduleKey || serviceScheduleKey() } : null;
  $('#history-unit-label').textContent = unit;
  $('#history-odometer').value = inputDistance(state.profile.odometer, unit);
  $('#history-title-input').value = next !== null ? `${formatServiceDistance(next)} service` : '';
  $('#history-notes').value = '';
  $('#history-dialog').showModal();
}

function showDisclaimer(force = false) {
  const dialog = $('#disclaimer-dialog');
  $('#accept-checkbox').checked = !force;
  $('#accept-disclaimer').disabled = force;
  dialog.dataset.force = String(force);
  dialog.showModal();
}

async function exportBackup() {
  const data = await exportAll();
  const backup = { application: 'grrgm', product: 'GRRGM', schemaVersion: DATA_VERSION, exportedAt: new Date().toISOString(), ...data };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `grrgm-backup-${new Date().toISOString().slice(0,10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  toast('Backup exported. Store the file securely.');
}

async function importBackup(file) {
  const backup = JSON.parse(await file.text());
  if (backup.application !== 'grrgm' || backup.schemaVersion !== DATA_VERSION) throw new Error('The file is not a compatible GRRGM backup.');
  for (const key of ['profile','history','state']) if (!Array.isArray(backup[key])) throw new Error(`Backup is missing ${key}.`);
  const ids = new Set();
  for (const profile of backup.profile) {
    if (!profile || typeof profile.id !== 'string' || !profile.id || ids.has(profile.id) ||
        !state.catalog.years.includes(Number(profile.year)) || !Number.isFinite(Number(profile.odometer)) || Number(profile.odometer) < 0 ||
        (profile.photoDataUrl !== undefined && !validPhoto(profile.photoDataUrl))) throw new Error('A motorcycle profile in the backup is invalid.');
    ids.add(profile.id);
  }
  const historyIds = new Set();
  for (const entry of backup.history) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || historyIds.has(entry.id) ||
        !ids.has(entry.profileId === undefined ? 'primary' : entry.profileId) ||
        typeof entry.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
        typeof entry.title !== 'string' || (entry.notes !== undefined && typeof entry.notes !== 'string') ||
        !Number.isFinite(Number(entry.km)) || Number(entry.km) < 0 ||
        (entry.serviceIntervalMiles !== undefined && (!Number.isFinite(Number(entry.serviceIntervalMiles)) || Number(entry.serviceIntervalMiles) <= 0)) ||
        (entry.serviceScheduleKey !== undefined && typeof entry.serviceScheduleKey !== 'string')) throw new Error('A service history entry in the backup is invalid.');
    historyIds.add(entry.id);
  }
  const stateIds = new Set();
  for (const item of backup.state) {
    if (!item || typeof item.id !== 'string' || !item.id || stateIds.has(item.id) ||
        (item.id === 'active-profile' && !ids.has(item.profileId)) ||
        ((item.id === 'current' || item.id.startsWith('checklist:')) &&
         (!ids.has(item.id === 'current' ? 'primary' : item.id.slice('checklist:'.length)) ||
          !Array.isArray(item.checked) || item.checked.some(id => typeof id !== 'string') ||
          (item.serviceChoiceMiles !== undefined && (!Number.isFinite(Number(item.serviceChoiceMiles)) || Number(item.serviceChoiceMiles) <= 0)) ||
          (item.serviceChoiceForMissedMiles !== undefined && (!Number.isFinite(Number(item.serviceChoiceForMissedMiles)) || Number(item.serviceChoiceForMissedMiles) <= 0))))) throw new Error('A state record in the backup is invalid.');
    stateIds.add(item.id);
  }
  if (!confirm('Import will replace all local motorcycles, photos, history, and checklists. Continue?')) return;
  await replaceAll({ profile: backup.profile, history: backup.history, state: backup.state });
  await loadLocalData();
  renderAll();
  toast('Backup imported.');
}

function reportIssue() {
  const host = location.hostname;
  const parts = location.pathname.split('/').filter(Boolean);
  let base = 'https://github.com/DeploymentBunny/GRRGM';
  if (host.endsWith('.github.io') && parts[0]) base = `https://github.com/${host.split('.')[0]}/${parts[0]}`;
  const profile = state.profile ? profileName(state.profile, false) : 'No local profile';
  const title = encodeURIComponent('Data correction: ');
  const body = encodeURIComponent(`## What appears incorrect\n\n\n## Expected information and source\n\n\n## App context\n- Profile: ${profile}\n- Data reviewed: ${state.sources.lastReviewed}\n\nDo not include personal information.`);
  location.href = `${base}/issues/new?title=${title}&body=${body}&labels=data-correction`;
}

async function loadLocalData() {
  const profiles = await getAllRecords('profile');
  const active = await getRecord('state', 'active-profile');
  const profile = profiles.find(item => item.id === active?.profileId) ||
    profiles.find(item => item.id === 'primary') || profiles[0] || null;
  const local = await loadProfileData(profile);
  Object.assign(state, { profiles, profile, ...local });
}

async function loadProfileData(profile) {
  const history = await getAllRecords('history');
  return {
    history: profile ? history.filter(entry => (entry.profileId || 'primary') === profile.id) : [],
    checklist: profile ? migrateChecklist(await getRecord('state', checklistId(profile))) : null
  };
}

function renderAll() {
  state.schedule = selectSchedule(state.profile, state.baseline, state.schedule2017, state.schedule2018, state.schedule2023, state.schedule2024, state.schedule2025, state.twinCam2017, state.schedule2020, state.schedule2022, state.schedule2019, state.schedule2021, state.schedule2026, state.schedule2001, state.schedule2012, state.schedule2027, state.schedule2027Cvo);
  renderGarage();
  renderDashboard();
  renderMotorcycle();
  renderSchedule();
  renderHistory();
  renderSources();
}

function bindEvents() {
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.toggle('active', t === tab));
    $$('.view').forEach(view => view.classList.toggle('active', view.id === `view-${tab.dataset.view}`));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $('#add-bike').addEventListener('click', () => openBikeDialog(true));
  $('#garage-add').addEventListener('click', () => openBikeDialog(true));
  $('#edit-bike').addEventListener('click', () => openBikeDialog(false));
  $('#update-odometer').addEventListener('click', () => openBikeDialog(false));
  $('#garage-delete').addEventListener('click', async () => {
    const profile = state.profile;
    if (!profile || !confirm(`Delete ${profileName(profile)}? Its photo, service history and checklist will be permanently deleted from this device. This cannot be undone.`)) return;
    $('#main').inert = true;
    try {
      await deleteMotorcycle(profile.id);
    } catch (error) {
      console.error(error);
      toast(`Could not delete motorcycle: ${error.message}`);
      $('#main').inert = false;
      return;
    }
    try {
      await loadLocalData();
      renderAll();
      toast('Motorcycle deleted.');
      $('#main').inert = false;
    } catch (error) {
      console.error(error);
      toast(`Motorcycle deleted, but the garage could not be reloaded: ${error.message}. Reload the app.`);
    }
  });
  $('#garage-select').addEventListener('change', async event => {
    const select = event.target;
    const profile = state.profiles.find(item => item.id === select.value);
    if (!profile) return;
    select.disabled = true;
    $('#main').inert = true;
    try {
      const local = await loadProfileData(profile);
      await putRecord('state', { id: 'active-profile', profileId: profile.id });
      Object.assign(state, { profile, ...local });
      renderAll();
    } catch (error) {
      console.error(error);
      select.value = state.profile?.id || '';
      toast(`Could not switch motorcycle: ${error.message}`);
    } finally {
      $('#main').inert = false;
      select.disabled = !state.profiles.length;
    }
  });
  $('#bike-year').addEventListener('change', () => {
    updateModelPresets();
    $('#bike-model').value = '';
    applyModelPreset();
  });
  $('#bike-model-preset').addEventListener('change', () => {
    $('#bike-model').value = '';
    applyModelPreset();
  });
  $$('input[name="distance-unit"]').forEach(radio => radio.addEventListener('change', event => {
    const input = $('#bike-odometer');
    const unit = event.target.value;
    if (input.value !== '') input.value = inputDistance(toKm(Number(input.value), input.dataset.unit), unit);
    input.dataset.unit = unit;
    $('#bike-unit-label').textContent = unit;
  }));
  $('#bike-form').addEventListener('submit', async event => {
    event.preventDefault();
    if ($('#bike-form').inert) return;
    if (event.submitter?.value === 'cancel') { $('#bike-dialog').close(); return; }
    const year = Number($('#bike-year').value);
    const odometer = Number($('#bike-odometer').value);
    const distanceUnit = $('input[name="distance-unit"]:checked').value;
    const odometerKm = toKm(odometer, distanceUnit);
    const code = $('#bike-model-preset').value;
    const model = findModel(state.catalog, year, code);
    const candidate = findCandidate(state.candidates, year, code);
    if (!state.catalog.years.includes(year) || !Number.isFinite(odometerKm) || odometer < 0 || (!model && !candidate && code !== '__other__')) return toast('Check the model year, model, and odometer reading.');
    $('#bike-form').inert = true;
    try {
      const creating = state.editingNew || !state.profile;
      const oldProfile = creating ? null : state.profile;
      const id = oldProfile?.id || (state.profiles.length ? crypto.randomUUID() : 'primary');
      const file = $('#bike-photo').files?.[0];
      const photoDataUrl = file ? await readPhoto(file) : $('#bike-photo-remove').checked ? undefined : oldProfile?.photoDataUrl;
      const common = { id, year, nickname: $('#bike-nickname').value.trim(), ...(photoDataUrl ? { photoDataUrl } : {}), odometer:odometerKm, distanceUnit, updatedAt:new Date().toISOString() };
      const profile = model
        ? { ...common, model:`${model.name} (${model.code})`, modelCode:model.code, family:model.family, scheduleVariant:model.scheduleVariant, engineFamily:model.engineFamily, engine:model.engine, cooling:model.cooling, clutch:model.clutch, spokedWheels:$('#bike-spoked').checked, wheelsConfirmed:true }
        : { ...common, model:candidate ? candidate.name : $('#bike-model').value.trim(), modelCode:'', ...(candidate ? { modelCandidateId:code } : {}) };
      if (creating) await putProfileAndActivate(profile);
      else await putRecord('profile', profile);
      state.profile = profile;
      state.profiles = [...state.profiles.filter(item => item.id !== id), profile];
      if (creating) { state.history = []; state.checklist = null; }
    } catch (error) {
      console.error(error);
      toast(`Could not save motorcycle: ${error.message}`);
      return;
    } finally {
      $('#bike-form').inert = false;
    }
    $('#bike-dialog').close();
    renderAll();
    toast('Profile saved locally.');
  });
  $('#current-checklist').addEventListener('change', saveChecklist);
  $('#current-checklist').addEventListener('click', event => {
    const button = event.target.closest('[data-service-target]');
    if (button) chooseServiceChecklist(Number(button.dataset.serviceTarget)).catch(error => {
      console.error(error);
      toast(`Could not select service interval: ${error.message}`);
    });
  });
  $('#reset-checklist').addEventListener('click', async () => { if (!state.checklist || !profileReady()) return; state.checklist.checked = []; await putRecord('state', state.checklist); renderDashboard(); });
  $('#complete-service').addEventListener('click', () => openHistoryDialog(true));
  $('#add-history').addEventListener('click', () => openHistoryDialog(false));
  $('#history-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (event.submitter?.value === 'cancel') { state.pendingService = null; $('#history-dialog').close(); return; }
    const odometer = Number($('#history-odometer').value);
    const km = toKm(odometer, profileUnit());
    if (!Number.isFinite(km) || odometer < 0) return toast('Invalid odometer reading.');
    const completedService = state.pendingService;
    const entry = { id:crypto.randomUUID(), profileId:state.profile.id, date:$('#history-date').value, km, title:$('#history-title-input').value.trim(), notes:$('#history-notes').value.trim(), createdAt:new Date().toISOString(), ...(completedService ? { serviceIntervalMiles: completedService.miles, serviceScheduleKey: completedService.scheduleKey } : {}) };
    await putRecord('history', entry);
    state.history.push(entry);
    state.pendingService = null;
    if (km > state.profile.odometer) { state.profile.odometer = km; await putRecord('profile', state.profile); }
    if (state.checklist && profileReady() && completedService) {
      state.checklist.checked = [];
      state.checklist.targetMiles = serviceChecklistOptions().target;
      delete state.checklist.serviceChoiceMiles;
      delete state.checklist.serviceChoiceForMissedMiles;
      await putRecord('state', state.checklist);
    } else if (state.checklist && profileReady() && serviceIntervals(state.profile.odometer, state.schedule).next !== null) {
      state.checklist.checked = [];
      await putRecord('state', state.checklist);
    }
    $('#history-dialog').close();
    renderAll();
    toast('Service entry saved locally.');
  });
  $('#history-list').addEventListener('click', async event => {
    const id = event.target.dataset.historyId;
    if (!id || !confirm('Delete this service entry?')) return;
    await deleteRecord('history', id);
    state.history = state.history.filter(entry => entry.id !== id);
    renderDashboard();
    renderSchedule();
    renderHistory();
  });
  $('#interval-chips').addEventListener('click', event => {
    const button = event.target.closest('button[data-preview-miles]');
    if (!button) return;
    const miles = Number(button.dataset.previewMiles);
    renderSchedule(miles);
    $(`#interval-chips button[data-preview-miles="${miles}"]`)?.focus();
  });
  $('#export-backup').addEventListener('click', exportBackup);
  $('#import-backup').addEventListener('change', async event => { try { if (event.target.files[0]) await importBackup(event.target.files[0]); } catch (error) { toast(error.message); } finally { event.target.value = ''; } });
  $('#report-issue').addEventListener('click', reportIssue);
  $('#show-disclaimer').addEventListener('click', () => showDisclaimer(false));
  $('#close-disclaimer-x').addEventListener('click', () => { if ($('#disclaimer-dialog').dataset.force !== 'true') $('#disclaimer-dialog').close(); });
  $('#accept-checkbox').addEventListener('change', event => $('#accept-disclaimer').disabled = !event.target.checked);
  $('#accept-disclaimer').addEventListener('click', () => { localStorage.setItem('grrgm-disclaimer-v1','accepted'); $('#disclaimer-dialog').close(); });
  $('#disclaimer-dialog').addEventListener('cancel', event => { if ($('#disclaimer-dialog').dataset.force === 'true') event.preventDefault(); });
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); state.deferredInstall = event; });
  window.addEventListener('appinstalled', () => { state.deferredInstall = null; $('#install-button').classList.add('hidden'); });
  $('#install-button').addEventListener('click', async () => {
    if (!state.deferredInstall) {
      toast('Use your browser menu to install the app or add it to your home screen.');
      return;
    }
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice;
    state.deferredInstall = null;
  });
}

async function init() {
  try {
    [state.catalog, state.candidates, state.baseline, state.schedule2017, state.schedule2018, state.schedule2019, state.schedule2020, state.schedule2021, state.schedule2022, state.schedule2023, state.schedule2024, state.schedule2025, state.schedule2026, state.schedule2027, state.schedule2027Cvo, state.twinCam2017, state.schedule2001, state.schedule2012, state.procedures, state.specs, state.specs2001, state.specs2012, state.specs2017, state.specs2018, state.specs2019, state.specs2020, state.specs2021, state.specs2022, state.specs2023, state.specs2024, state.specs2025, state.specs2026, state.specs2027, state.sources] = await Promise.all([
      fetchJson('data/catalog.json'), fetchJson('data/nhtsa-models.json'), fetchJson('data/schedules/common-m8.json'), fetchJson('data/schedules/2017-m8.json'), fetchJson('data/schedules/2018-m8.json'), fetchJson('data/schedules/2019-touring.json'), fetchJson('data/schedules/2020-m8.json'), fetchJson('data/schedules/2021-touring.json'), fetchJson('data/schedules/2022-m8.json'), fetchJson('data/schedules/2023-m8.json'), fetchJson('data/schedules/2024-m8.json'), fetchJson('data/schedules/2025-m8.json'), fetchJson('data/schedules/2026-m8.json'), fetchJson('data/schedules/2027-touring.json'), fetchJson('data/schedules/2027-cvo.json'), fetchJson('data/schedules/2017-twincam-dyna.json'), fetchJson('data/schedules/2001-sportster-1200c.json'), fetchJson('data/schedules/2012-flhtcuse7.json'), fetchJson('data/procedures.json'), fetchJson('data/specifications.json'), fetchJson('data/specifications-2001.json'), fetchJson('data/specifications-2012.json'), fetchJson('data/specifications-2017.json'), fetchJson('data/specifications-2018.json'), fetchJson('data/specifications-2019.json'), fetchJson('data/specifications-2020.json'), fetchJson('data/specifications-2021.json'), fetchJson('data/specifications-2022.json'), fetchJson('data/specifications-2023.json'), fetchJson('data/specifications-2024.json'), fetchJson('data/specifications-2025.json'), fetchJson('data/specifications-2026.json'), fetchJson('data/specifications-2027.json'), fetchJson('data/sources.json')
    ]);
    await loadLocalData();
    bindEvents();
    renderAll();
    if (localStorage.getItem('grrgm-disclaimer-v1') !== 'accepted') showDisclaimer(true);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  } catch (error) {
    console.error(error);
    document.body.innerHTML = `<main class="shell"><div class="notice danger"><strong>The app could not start.</strong><br>${escapeHtml(error.message)}</div></main>`;
  }
}

init();
