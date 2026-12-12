import { getRecord, getAllRecords, putRecord, deleteRecord, replaceAll, exportAll } from './db.js';
import { toKm, fromKm, serviceIntervals, normalizeInterval, migrateChecklist } from './distance.js';
import { selectSchedule, scheduleReady, taskApplies, tasksForInterval } from './schedules.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DATA_VERSION = 1;
const state = { catalog: null, schedule: null, baseline: null, schedule2017: null, schedule2018: null, schedule2023: null, schedule2024: null, schedule2025: null, procedures: null, specs: null, sources: null, profile: null, history: [], checklist: null, selectedInterval: 1000, deferredInstall: null };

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

function formatDistance(value, unit) {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(value)} ${unit}`;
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

function familiesForYear(year) {
  return state.catalog.familiesByYear[String(year)] || [];
}

function fillSelect(select, values, selected) {
  select.innerHTML = values.map(v => `<option${String(v) === String(selected) ? ' selected' : ''}>${escapeHtml(v)}</option>`).join('');
}

function variantOptionsFor(year, family) {
  if ((year === 2024 || year === 2025) && family === 'Softail') return [
    ['FL', 'Softail FL models'],
    ['FX', 'Softail FX models']
  ];
  if (family !== 'CVO Touring') return [];
  if (year === 2017) return [['FLHTKSE', 'CVO Ultra (FLHTKSE)'], ['FLHXSE', 'CVO Street Glide (FLHXSE)']];
  if (year === 2018 || year === 2019) return [
    ['FLHTKSE', 'CVO Ultra (FLHTKSE)'],
    ['FLHXSE', 'CVO Street Glide (FLHXSE)'],
    ['FLTRXSE', 'CVO Road Glide (FLTRXSE)']
  ];
  if (year === 2023) return [
    ['FLHXSE', 'CVO Street Glide (FLHXSE)'],
    ['FLTRKSEANV', 'CVO Road Glide Limited Anniversary (FLTRKSEANV)'],
    ['FLTRXSE', 'CVO Road Glide (FLTRXSE)']
  ];
  if (year === 2024 || year === 2025) return [
    ['FLHXSE', 'CVO Street Glide (FLHXSE)'],
    ['FLTRXSE', 'CVO Road Glide (FLTRXSE)'],
    ['FLTRXSTSE', 'CVO Road Glide ST (FLTRXSTSE)']
  ];
  return [];
}

function updateVariantField(selected = $('#bike-schedule-variant').value) {
  const year = Number($('#bike-year').value);
  const variants = variantOptionsFor(year, $('#bike-family').value);
  const select = $('#bike-schedule-variant');
  select.innerHTML = `<option value="">Select the correct model</option>${variants.map(([value, label]) => `<option value="${value}">${escapeHtml(label)}</option>`).join('')}`;
  if (variants.some(([value]) => value === selected)) select.value = selected;
  const visible = variants.length > 0;
  $('#bike-schedule-variant-label').classList.toggle('hidden', !visible);
  select.required = visible;
}

function renderBikeForm() {
  const p = state.profile || {};
  fillSelect($('#bike-year'), state.catalog.years, p.year || state.catalog.years.at(-1));
  fillSelect($('#bike-family'), familiesForYear(p.year || state.catalog.years.at(-1)), p.family);
  fillSelect($('#bike-engine'), state.catalog.engines, p.engine || state.catalog.engines[0]);
  fillSelect($('#bike-cooling'), state.catalog.equipment.cooling, p.cooling || state.catalog.equipment.cooling[0]);
  fillSelect($('#bike-clutch'), state.catalog.equipment.clutch, p.clutch || state.catalog.equipment.clutch[0]);
  updateVariantField(p.scheduleVariant || '');
  $('#bike-model').value = p.model || '';
  const unit = p.id ? profileUnit() : 'mi';
  $(`input[name="distance-unit"][value="${unit}"]`).checked = true;
  $('#bike-unit-label').textContent = unit;
  $('#bike-odometer').dataset.unit = unit;
  $('#bike-odometer').value = inputDistance(p.odometer ?? 0, unit);
  $('#bike-spoked').checked = Boolean(p.spokedWheels);
}

function profileName(profile) {
  if (!profile) return 'Milwaukee-Eight · 2017–2026';
  const model = profile.model || profile.family;
  const variant = profile.scheduleVariant ? ` (${profile.scheduleVariant})` : '';
  return `${profile.year} ${model}${variant} · M8 ${profile.engine}`;
}

function renderDashboard() {
  const hasProfile = Boolean(state.profile);
  $('#no-bike').classList.toggle('hidden', hasProfile);
  $('#dashboard-content').classList.toggle('hidden', !hasProfile);
  $('#add-history').disabled = !hasProfile;
  $('#bike-summary').textContent = profileName(state.profile);
  if (!hasProfile) return;

  const { previous, next: target } = serviceIntervals(state.profile.odometer, state.schedule);
  const normalized = normalizeInterval(target, state.schedule);
  const tasks = tasksForInterval(state.schedule, target, state.profile);
  const ready = scheduleReady(state.profile);
  $('#next-service-miles').textContent = formatDistance(target, 'mi');
  $('#previous-service').textContent = previous === null ? 'Previous interval: none' : `Previous interval: ${formatDistance(previous, 'mi')}`;
  $('#distance-left').textContent = `Approximately ${formatDistance(Math.max(0, target - fromKm(state.profile.odometer, 'mi')), 'mi')} remaining · ${formatDistance(normalized, 'mi')} checklist`;
  $('#odometer-display').textContent = formatDistance(fromKm(state.profile.odometer, profileUnit()), profileUnit());
  $('#profile-display').textContent = `${state.profile.year} ${state.profile.family}${state.profile.scheduleVariant ? ` · ${state.profile.scheduleVariant}` : ''}`;
  $('#equipment-display').textContent = `M8 ${state.profile.engine} · ${state.profile.cooling} · ${state.profile.clutch} clutch`;
  $('#current-interval-title').textContent = `${formatDistance(target, 'mi')} service`;

  const specific = state.schedule !== state.baseline;
  const scheduleKey = specific ? `${state.schedule.id}:${state.profile.family}:${state.profile.scheduleVariant || ''}${Number(state.profile.year) === 2019 ? ':2019' : ''}` : state.schedule.id;
  if (!state.checklist || state.checklist.targetMiles !== target || (state.checklist.scheduleKey !== scheduleKey && (state.checklist.scheduleKey || specific))) state.checklist = { id: 'current', targetMiles: target, scheduleKey, checked: [] };
  $('#complete-service').disabled = !ready;
  $('#current-checklist').innerHTML = ready ? tasks.map(task => {
    const checked = state.checklist.checked.includes(task.id);
    const notes = [task.dealerRecommended ? 'A service shop is recommended if data, tools, or skills are unavailable' : '', task.annual ? 'Also at least annually where specified by the schedule' : '', task.severeUse ? 'More frequently under severe riding conditions' : ''].filter(Boolean).join(' · ');
    return `<label class="check-item"><input type="checkbox" data-task-id="${task.id}" ${checked ? 'checked' : ''}><span><strong>${escapeHtml(task.label)}</strong><small>${escapeHtml(notes || task.action)}</small></span><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></label>`;
  }).join('') : '<div class="notice danger">This year, family, or model is not covered by a verified schedule. Consult its official manual; select the exact CVO Touring model where prompted.</div>';
  updateProgress();
  renderTimeTasks();
}

function updateProgress() {
  const boxes = $$('#current-checklist input[type=checkbox]');
  const checked = boxes.filter(box => box.checked).length;
  $('#progress-pill').textContent = `${checked} / ${boxes.length}`;
}

function renderTimeTasks() {
  $('#time-tasks').innerHTML = !scheduleReady(state.profile) ? 'No verified schedule covers this year, family, or model. Consult the correct official manual.' : state.schedule.timeOrDistance.filter(task => taskApplies(task, state.profile)).map(task => {
    const timing = task.months && task.miles ? `${task.months} months or ${formatDistance(task.miles, 'mi')}, whichever comes first` : task.months ? `${task.months} months` : task.miles ? formatDistance(task.miles, 'mi') : task.condition ? '' : 'Manual for the exact model required';
    return `<div class="due-item"><strong>${escapeHtml(task.label)}</strong><span>${escapeHtml([timing, task.condition].filter(Boolean).join(' · '))}</span></div>`;
  }).join('');
}

function renderSchedule(interval = state.selectedInterval) {
  state.selectedInterval = Number(interval);
  $('#interval-chips').innerHTML = state.schedule.intervalsMiles.map(miles => `<button class="interval-chip ${miles === state.selectedInterval ? 'active' : ''}" data-miles="${miles}" role="listitem" type="button">${formatDistance(miles, 'mi')}</button>`).join('');
  const ready = scheduleReady(state.profile);
  const tasks = tasksForInterval(state.schedule, state.selectedInterval, state.profile);
  const year = state.schedule === state.schedule2017 ? 2017 : state.schedule === state.schedule2018 ? 2018 : state.schedule === state.schedule2023 ? 2023 : state.schedule === state.schedule2024 ? 2024 : state.schedule === state.schedule2025 ? 2025 : null;
  const pages = year === 2025
    ? state.schedule2025.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2025.sourcePages[state.profile?.family] || ''
    : year === 2024
    ? state.schedule2024.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2024.sourcePages[state.profile?.family] || ''
    : year === 2023
      ? state.schedule2023.sourcePages[state.profile?.family]?.[state.profile?.scheduleVariant] || state.schedule2023.sourcePages[state.profile?.family] || ''
    : year === 2017 ? '4–10 and 21–22' : '4–16';
  let scheduleLabel = `${year} schedule`;
  if (year === 2018 && Number(state.profile?.year) === 2019) {
    scheduleLabel = '2019 schedule, using the 2018 schedule based on user-provided information';
  } else if ((year === 2024 || year === 2025) && state.profile?.family === 'CVO Touring') {
    scheduleLabel = `${year} ${state.profile.scheduleVariant} schedule`;
  } else if ((year === 2024 || year === 2025) && state.profile?.family === 'Softail') {
    scheduleLabel = `${year} Softail ${state.profile.scheduleVariant} schedule`;
  } else if (year === 2023 && state.profile?.family === 'CVO Touring') {
    scheduleLabel = `2023 ${state.profile.scheduleVariant} schedule`;
  }
  const source = year ? state.sources.sources.find(item => item.id === `hd-${year}-schedule`) : null;
  const sourceTitle = year >= 2023 ? source.title : `Harley-Davidson ${year} Maintenance Schedules`;
  $('#schedule-notice').innerHTML = !ready ? 'No verified schedule covers this year, family, or model. Consult the correct official manual.' : year ? `${scheduleLabel}: <a href="${escapeHtml(source.url)}" target="_blank" rel="noreferrer">${escapeHtml(sourceTitle)}</a>, PDF pages ${pages}. For torque instructions, see Shop Practices in the model-specific service manual.` : 'General baseline only; not verified for the selected model year and configuration. Consult the correct official schedule.';
  $('#schedule-interval-title').textContent = formatDistance(state.selectedInterval, 'mi');
  $('#schedule-count').textContent = `${tasks.length} items`;
  $('#schedule-list').innerHTML = tasks.map(task => `<div class="schedule-row"><div><strong>${escapeHtml(task.label)}</strong><p>${escapeHtml([task.action, task.annual ? 'also time-based' : '', task.manualRequired ? 'official manual required' : ''].filter(Boolean).join(' · '))}</p></div><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></div>`).join('');
  $('#time-distance-list').innerHTML = (ready ? state.schedule.timeOrDistance : []).filter(task => taskApplies(task, state.profile)).map(task => {
    const parts = [task.months ? `${task.months} months` : '', task.miles ? formatDistance(task.miles, 'mi') : '', task.whicheverFirst ? 'whichever comes first' : '', task.condition || ''].filter(Boolean);
    return `<div class="schedule-row"><div><strong>${escapeHtml(task.label)}</strong><p>${escapeHtml(parts.join(' · '))}</p></div><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></div>`;
  }).join('');
}

function renderProcedures() {
  $('#procedure-list').innerHTML = state.procedures.procedures.map(proc => `<article class="procedure-card" data-risk="${proc.risk}"><button class="procedure-card-header" type="button" aria-expanded="false"><div><h3>${escapeHtml(proc.title)}</h3><p>${escapeHtml(proc.summary)}</p></div><span>＋</span></button><div class="procedure-card-body"><p><strong>Prepare:</strong> ${proc.tools.map(escapeHtml).join(' · ')}</p><ol>${proc.steps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ol><div class="procedure-warning"><strong>Warning:</strong> ${escapeHtml(proc.warning)}</div></div></article>`).join('');
  $('#spec-list').innerHTML = state.specs.verified.map(spec => `<div class="spec-item"><span>${escapeHtml(spec.label)} · ${escapeHtml(spec.scope)}</span><strong>${escapeHtml(spec.value)}</strong></div>`).join('');
  $('#torque-notice').textContent = state.specs.torqueNotice;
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
  $('#source-list').innerHTML = state.sources.sources.map(source => `<a class="source-link" href="${source.url}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}<span>${escapeHtml(source.publisher)} · reviewed ${source.reviewed}</span></a>`).join('');
}

async function saveChecklist() {
  state.checklist.checked = $$('#current-checklist input:checked').map(box => box.dataset.taskId);
  await putRecord('state', state.checklist);
  updateProgress();
}

function openBikeDialog() {
  renderBikeForm();
  $('#bike-dialog').showModal();
}

function openHistoryDialog(prefill = false) {
  if (!state.profile) return openBikeDialog();
  $('#history-date').value = new Date().toISOString().slice(0,10);
  const unit = profileUnit();
  const next = serviceIntervals(state.profile.odometer, state.schedule).next;
  $('#history-unit-label').textContent = unit;
  $('#history-odometer').value = inputDistance(state.profile.odometer, unit);
  $('#history-title-input').value = prefill ? `${formatDistance(next, 'mi')} service` : '';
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
  const profile = backup.profile[0];
  if (profile && (!state.catalog.years.includes(Number(profile.year)) || !Number.isFinite(Number(profile.odometer)))) throw new Error('The profile in the backup is invalid.');
  if (!confirm('Import will replace your current local profile, history, and checklist. Continue?')) return;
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
  const profile = state.profile ? `${state.profile.year} ${state.profile.family}, M8 ${state.profile.engine}` : 'No local profile';
  const title = encodeURIComponent('Data correction: ');
  const body = encodeURIComponent(`## What appears incorrect\n\n\n## Expected information and source\n\n\n## App context\n- Profile: ${profile}\n- Data reviewed: ${state.sources.lastReviewed}\n\nDo not include personal information.`);
  location.href = `${base}/issues/new?title=${title}&body=${body}&labels=data-correction`;
}

async function loadLocalData() {
  state.profile = await getRecord('profile', 'primary');
  state.history = await getAllRecords('history');
  state.checklist = migrateChecklist(await getRecord('state', 'current'));
}

function renderAll() {
  state.schedule = selectSchedule(state.profile, state.baseline, state.schedule2017, state.schedule2018, state.schedule2023, state.schedule2024, state.schedule2025);
  renderDashboard();
  renderSchedule();
  renderProcedures();
  renderHistory();
  renderSources();
}

function bindEvents() {
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.toggle('active', t === tab));
    $$('.view').forEach(view => view.classList.toggle('active', view.id === `view-${tab.dataset.view}`));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $('#add-bike').addEventListener('click', openBikeDialog);
  $('#edit-bike').addEventListener('click', openBikeDialog);
  $('#update-odometer').addEventListener('click', openBikeDialog);
  $('#bike-year').addEventListener('change', event => { fillSelect($('#bike-family'), familiesForYear(event.target.value)); updateVariantField(); });
  $('#bike-family').addEventListener('change', updateVariantField);
  $$('input[name="distance-unit"]').forEach(radio => radio.addEventListener('change', event => {
    const input = $('#bike-odometer');
    const unit = event.target.value;
    if (input.value !== '') input.value = inputDistance(toKm(Number(input.value), input.dataset.unit), unit);
    input.dataset.unit = unit;
    $('#bike-unit-label').textContent = unit;
  }));
  $('#bike-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (event.submitter?.value === 'cancel') { $('#bike-dialog').close(); return; }
    const year = Number($('#bike-year').value);
    const odometer = Number($('#bike-odometer').value);
    const distanceUnit = $('input[name="distance-unit"]:checked').value;
    const odometerKm = toKm(odometer, distanceUnit);
    if (!state.catalog.years.includes(year) || !Number.isFinite(odometerKm) || odometer < 0) return toast('Check the model year and odometer reading.');
    state.profile = { id:'primary', year, family:$('#bike-family').value, model:$('#bike-model').value.trim(), scheduleVariant:$('#bike-schedule-variant').value, engine:$('#bike-engine').value, cooling:$('#bike-cooling').value, clutch:$('#bike-clutch').value, odometer:odometerKm, distanceUnit, spokedWheels:$('#bike-spoked').checked, updatedAt:new Date().toISOString() };
    await putRecord('profile', state.profile);
    $('#bike-dialog').close();
    renderAll();
    toast('Profile saved locally.');
  });
  $('#current-checklist').addEventListener('change', saveChecklist);
  $('#reset-checklist').addEventListener('click', async () => { if (!state.checklist) return; state.checklist.checked = []; await putRecord('state', state.checklist); renderDashboard(); });
  $('#complete-service').addEventListener('click', () => openHistoryDialog(true));
  $('#add-history').addEventListener('click', () => openHistoryDialog(false));
  $('#history-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (event.submitter?.value === 'cancel') { $('#history-dialog').close(); return; }
    const odometer = Number($('#history-odometer').value);
    const km = toKm(odometer, profileUnit());
    if (!Number.isFinite(km) || odometer < 0) return toast('Invalid odometer reading.');
    const entry = { id:crypto.randomUUID(), date:$('#history-date').value, km, title:$('#history-title-input').value.trim(), notes:$('#history-notes').value.trim(), createdAt:new Date().toISOString() };
    await putRecord('history', entry);
    state.history.push(entry);
    if (km > state.profile.odometer) { state.profile.odometer = km; await putRecord('profile', state.profile); }
    if (state.checklist) { state.checklist.checked = []; await putRecord('state', state.checklist); }
    $('#history-dialog').close();
    renderAll();
    toast('Service entry saved locally.');
  });
  $('#history-list').addEventListener('click', async event => {
    const id = event.target.dataset.historyId;
    if (!id || !confirm('Delete this service entry?')) return;
    await deleteRecord('history', id);
    state.history = state.history.filter(entry => entry.id !== id);
    renderHistory();
  });
  $('#interval-chips').addEventListener('click', event => { if (event.target.dataset.miles) renderSchedule(event.target.dataset.miles); });
  $('#procedure-list').addEventListener('click', event => {
    const button = event.target.closest('.procedure-card-header');
    if (!button) return;
    const card = button.closest('.procedure-card');
    const open = card.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
    button.lastElementChild.textContent = open ? '−' : '＋';
  });
  $('#export-backup').addEventListener('click', exportBackup);
  $('#import-backup').addEventListener('change', async event => { try { if (event.target.files[0]) await importBackup(event.target.files[0]); } catch (error) { toast(error.message); } finally { event.target.value = ''; } });
  $('#report-issue').addEventListener('click', reportIssue);
  $('#show-disclaimer').addEventListener('click', () => showDisclaimer(false));
  $('#close-disclaimer-x').addEventListener('click', () => { if ($('#disclaimer-dialog').dataset.force !== 'true') $('#disclaimer-dialog').close(); });
  $('#accept-checkbox').addEventListener('change', event => $('#accept-disclaimer').disabled = !event.target.checked);
  $('#accept-disclaimer').addEventListener('click', () => { localStorage.setItem('grrgm-disclaimer-v1','accepted'); $('#disclaimer-dialog').close(); });
  $('#disclaimer-dialog').addEventListener('cancel', event => { if ($('#disclaimer-dialog').dataset.force === 'true') event.preventDefault(); });
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); state.deferredInstall = event; $('#install-button').classList.remove('hidden'); });
  $('#install-button').addEventListener('click', async () => { if (!state.deferredInstall) return; state.deferredInstall.prompt(); await state.deferredInstall.userChoice; state.deferredInstall = null; $('#install-button').classList.add('hidden'); });
}

async function init() {
  try {
    [state.catalog, state.baseline, state.schedule2017, state.schedule2018, state.schedule2023, state.schedule2024, state.schedule2025, state.procedures, state.specs, state.sources] = await Promise.all([
      fetchJson('data/catalog.json'), fetchJson('data/schedules/common-m8.json'), fetchJson('data/schedules/2017-m8.json'), fetchJson('data/schedules/2018-m8.json'), fetchJson('data/schedules/2023-m8.json'), fetchJson('data/schedules/2024-m8.json'), fetchJson('data/schedules/2025-m8.json'), fetchJson('data/procedures.json'), fetchJson('data/specifications.json'), fetchJson('data/sources.json')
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
