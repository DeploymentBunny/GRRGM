import { getRecord, getAllRecords, putRecord, deleteRecord, replaceAll, exportAll } from './db.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const DATA_VERSION = 1;
const state = { catalog: null, schedule: null, procedures: null, specs: null, sources: null, profile: null, history: [], checklist: null, selectedInterval: 1600, deferredInstall: null };

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
}

function riskLabel(risk) {
  return { basic: 'Grund', intermediate: 'Mellan', advanced: 'Avancerad' }[risk] || risk;
}

function formatKm(km) {
  return `${new Intl.NumberFormat('sv-SE').format(km)} km`;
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

function normalizeInterval(targetKm) {
  if (targetKm <= 80000) return targetKm;
  const step = Math.ceil((targetKm - 80000) / 8000);
  return (((step - 1) % 10) + 1) * 8000;
}

function nextIntervalKm(odometer) {
  const exact = state.schedule.intervalsKm.find(km => km > odometer);
  if (exact) return exact;
  return 80000 + Math.ceil(Math.max(1, odometer - 80000 + 1) / 8000) * 8000;
}

function taskApplies(task, profile = state.profile) {
  if (!profile) return !task.requires && !task.families;
  if (task.requires === 'spokedWheels' && !profile.spokedWheels) return false;
  if (task.requires === 'liquidCooling' && !profile.cooling.startsWith('Twin-Cooled')) return false;
  if (task.families && !task.families.includes(profile.family)) return false;
  return true;
}

function tasksForInterval(targetKm, profile = state.profile) {
  const normalized = normalizeInterval(targetKm);
  return state.schedule.tasks.filter(task => {
    if (!taskApplies(task, profile)) return false;
    return task.intervals === 'all' || task.intervals.includes(normalized);
  });
}

function renderBikeForm() {
  const p = state.profile || {};
  fillSelect($('#bike-year'), state.catalog.years, p.year || state.catalog.years.at(-1));
  fillSelect($('#bike-family'), familiesForYear(p.year || state.catalog.years.at(-1)), p.family);
  fillSelect($('#bike-engine'), state.catalog.engines, p.engine || state.catalog.engines[0]);
  fillSelect($('#bike-cooling'), state.catalog.equipment.cooling, p.cooling || state.catalog.equipment.cooling[0]);
  fillSelect($('#bike-clutch'), state.catalog.equipment.clutch, p.clutch || state.catalog.equipment.clutch[0]);
  $('#bike-model').value = p.model || '';
  $('#bike-odometer').value = p.odometer ?? 0;
  $('#bike-spoked').checked = Boolean(p.spokedWheels);
}

function profileName(profile) {
  if (!profile) return 'Milwaukee-Eight · 2017–2026';
  return `${profile.year} ${profile.model || profile.family} · M8 ${profile.engine}`;
}

function renderDashboard() {
  const hasProfile = Boolean(state.profile);
  $('#no-bike').classList.toggle('hidden', hasProfile);
  $('#dashboard-content').classList.toggle('hidden', !hasProfile);
  $('#add-history').disabled = !hasProfile;
  $('#bike-summary').textContent = profileName(state.profile);
  if (!hasProfile) return;

  const target = nextIntervalKm(state.profile.odometer);
  const normalized = normalizeInterval(target);
  const tasks = tasksForInterval(target);
  $('#next-service-km').textContent = formatKm(target);
  $('#distance-left').textContent = `${formatKm(Math.max(0, target - state.profile.odometer))} kvar · motsvarar ${formatKm(normalized)}-steget`;
  $('#odometer-display').textContent = formatKm(state.profile.odometer);
  $('#profile-display').textContent = `${state.profile.year} ${state.profile.family}`;
  $('#equipment-display').textContent = `M8 ${state.profile.engine} · ${state.profile.cooling} · ${state.profile.clutch} koppling`;
  $('#current-interval-title').textContent = `${formatKm(target)} service`;

  if (!state.checklist || state.checklist.targetKm !== target) state.checklist = { id: 'current', targetKm: target, checked: [] };
  $('#current-checklist').innerHTML = tasks.map(task => {
    const checked = state.checklist.checked.includes(task.id);
    const notes = [task.dealerRecommended ? 'Verkstad rekommenderas om data/verktyg/kompetens saknas' : '', task.annual ? 'Även minst årligen där schemat anger det' : '', task.severeUse ? 'Tätare vid krävande körning' : ''].filter(Boolean).join(' · ');
    return `<label class="check-item"><input type="checkbox" data-task-id="${task.id}" ${checked ? 'checked' : ''}><span><strong>${escapeHtml(task.label)}</strong><small>${escapeHtml(notes || task.action)}</small></span><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></label>`;
  }).join('');
  updateProgress();
  renderTimeTasks();
}

function updateProgress() {
  const boxes = $$('#current-checklist input[type=checkbox]');
  const checked = boxes.filter(box => box.checked).length;
  $('#progress-pill').textContent = `${checked} / ${boxes.length}`;
}

function renderTimeTasks() {
  $('#time-tasks').innerHTML = state.schedule.timeOrDistance.filter(task => taskApplies(task)).map(task => {
    const timing = task.months && task.km ? `${task.months} månader eller ${formatKm(task.km)}, först inträffat` : task.months ? `${task.months} månader` : task.km ? formatKm(task.km) : 'Exakt modellmanual krävs';
    return `<div class="due-item"><strong>${escapeHtml(task.label)}</strong><span>${escapeHtml(timing)}${task.condition ? ` · ${escapeHtml(task.condition)}` : ''}</span></div>`;
  }).join('');
}

function renderSchedule(interval = state.selectedInterval) {
  state.selectedInterval = Number(interval);
  $('#interval-chips').innerHTML = state.schedule.intervalsKm.map(km => `<button class="interval-chip ${km === state.selectedInterval ? 'active' : ''}" data-km="${km}" role="listitem" type="button">${formatKm(km)}</button>`).join('');
  const tasks = tasksForInterval(state.selectedInterval);
  $('#schedule-interval-title').textContent = formatKm(state.selectedInterval);
  $('#schedule-count').textContent = `${tasks.length} punkter`;
  $('#schedule-list').innerHTML = tasks.map(task => `<div class="schedule-row"><div><strong>${escapeHtml(task.label)}</strong><p>${escapeHtml([task.action, task.annual ? 'även tidsstyrd' : '', task.manualRequired ? 'officiell manual krävs' : ''].filter(Boolean).join(' · '))}</p></div><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></div>`).join('');
  $('#time-distance-list').innerHTML = state.schedule.timeOrDistance.filter(task => taskApplies(task)).map(task => {
    const parts = [task.months ? `${task.months} månader` : '', task.km ? formatKm(task.km) : '', task.whicheverFirst ? 'det som inträffar först' : '', task.condition || ''].filter(Boolean);
    return `<div class="schedule-row"><div><strong>${escapeHtml(task.label)}</strong><p>${escapeHtml(parts.join(' · '))}</p></div><span class="risk risk-${task.risk}">${riskLabel(task.risk)}</span></div>`;
  }).join('');
}

function renderProcedures() {
  $('#procedure-list').innerHTML = state.procedures.procedures.map(proc => `<article class="procedure-card" data-risk="${proc.risk}"><button class="procedure-card-header" type="button" aria-expanded="false"><div><h3>${escapeHtml(proc.title)}</h3><p>${escapeHtml(proc.summary)}</p></div><span>＋</span></button><div class="procedure-card-body"><p><strong>Förbered:</strong> ${proc.tools.map(escapeHtml).join(' · ')}</p><ol>${proc.steps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ol><div class="procedure-warning"><strong>Varning:</strong> ${escapeHtml(proc.warning)}</div></div></article>`).join('');
  $('#spec-list').innerHTML = state.specs.verified.map(spec => `<div class="spec-item"><span>${escapeHtml(spec.label)} · ${escapeHtml(spec.scope)}</span><strong>${escapeHtml(spec.value)}</strong></div>`).join('');
  $('#torque-notice').textContent = state.specs.torqueNotice;
}

function renderHistory() {
  const list = $('#history-list');
  if (!state.profile) {
    list.innerHTML = '<div class="empty-state"><h3>Profil saknas</h3><p>Skapa en motorcykelprofil innan du sparar historik.</p></div>';
    return;
  }
  if (!state.history.length) {
    list.innerHTML = '<div class="empty-state"><h3>Ingen service registrerad</h3><p>Poster lagras lokalt. Exportera regelbundet en backup.</p></div>';
    return;
  }
  list.innerHTML = [...state.history].sort((a,b) => b.date.localeCompare(a.date)).map(entry => `<article class="history-card"><time class="history-date" datetime="${entry.date}">${new Date(`${entry.date}T12:00:00`).toLocaleDateString('sv-SE',{day:'numeric',month:'short',year:'numeric'})}</time><div><h3>${escapeHtml(entry.title)}</h3><p>${formatKm(entry.km)}${entry.notes ? ` · ${escapeHtml(entry.notes)}` : ''}</p></div><button class="delete-button" data-history-id="${entry.id}" type="button" aria-label="Ta bort ${escapeHtml(entry.title)}">Ta bort</button></article>`).join('');
}

function renderSources() {
  $('#source-list').innerHTML = state.sources.sources.map(source => `<a class="source-link" href="${source.url}" target="_blank" rel="noreferrer">${escapeHtml(source.title)}<span>${escapeHtml(source.publisher)} · granskad ${source.reviewed}</span></a>`).join('');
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
  $('#history-km').value = prefill ? Math.max(state.profile.odometer, nextIntervalKm(state.profile.odometer)) : state.profile.odometer;
  $('#history-title-input').value = prefill ? `${formatKm(nextIntervalKm(state.profile.odometer))} service` : '';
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
  toast('Backup exporterad. Förvara filen säkert.');
}

async function importBackup(file) {
  const backup = JSON.parse(await file.text());
  if (backup.application !== 'grrgm' || backup.schemaVersion !== DATA_VERSION) throw new Error('Filen är inte en kompatibel GRRGM-backup.');
  for (const key of ['profile','history','state']) if (!Array.isArray(backup[key])) throw new Error(`Backup saknar ${key}.`);
  const profile = backup.profile[0];
  if (profile && (!state.catalog.years.includes(Number(profile.year)) || !Number.isFinite(Number(profile.odometer)))) throw new Error('Profilen i backupen är ogiltig.');
  if (!confirm('Import ersätter nuvarande lokala profil, historik och checklista. Fortsätta?')) return;
  await replaceAll({ profile: backup.profile, history: backup.history, state: backup.state });
  await loadLocalData();
  renderAll();
  toast('Backup importerad.');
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
  state.checklist = await getRecord('state', 'current');
}

function renderAll() {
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
  $('#bike-year').addEventListener('change', event => fillSelect($('#bike-family'), familiesForYear(event.target.value)));
  $('#bike-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (event.submitter?.value === 'cancel') { $('#bike-dialog').close(); return; }
    const year = Number($('#bike-year').value);
    const odometer = Number($('#bike-odometer').value);
    if (!state.catalog.years.includes(year) || !Number.isFinite(odometer) || odometer < 0) return toast('Kontrollera årsmodell och mätarställning.');
    state.profile = { id:'primary', year, family:$('#bike-family').value, model:$('#bike-model').value.trim(), engine:$('#bike-engine').value, cooling:$('#bike-cooling').value, clutch:$('#bike-clutch').value, odometer:Math.round(odometer), spokedWheels:$('#bike-spoked').checked, updatedAt:new Date().toISOString() };
    await putRecord('profile', state.profile);
    state.checklist = null;
    $('#bike-dialog').close();
    renderAll();
    toast('Profil sparad lokalt.');
  });
  $('#current-checklist').addEventListener('change', saveChecklist);
  $('#reset-checklist').addEventListener('click', async () => { if (!state.checklist) return; state.checklist.checked = []; await putRecord('state', state.checklist); renderDashboard(); });
  $('#complete-service').addEventListener('click', () => openHistoryDialog(true));
  $('#add-history').addEventListener('click', () => openHistoryDialog(false));
  $('#history-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (event.submitter?.value === 'cancel') { $('#history-dialog').close(); return; }
    const km = Number($('#history-km').value);
    if (!Number.isFinite(km) || km < 0) return toast('Ogiltig mätarställning.');
    const entry = { id:crypto.randomUUID(), date:$('#history-date').value, km:Math.round(km), title:$('#history-title-input').value.trim(), notes:$('#history-notes').value.trim(), createdAt:new Date().toISOString() };
    await putRecord('history', entry);
    state.history.push(entry);
    if (km > state.profile.odometer) { state.profile.odometer = Math.round(km); await putRecord('profile', state.profile); }
    if (state.checklist) { state.checklist.checked = []; await putRecord('state', state.checklist); }
    $('#history-dialog').close();
    renderAll();
    toast('Servicepost sparad lokalt.');
  });
  $('#history-list').addEventListener('click', async event => {
    const id = event.target.dataset.historyId;
    if (!id || !confirm('Ta bort serviceposten?')) return;
    await deleteRecord('history', id);
    state.history = state.history.filter(entry => entry.id !== id);
    renderHistory();
  });
  $('#interval-chips').addEventListener('click', event => { if (event.target.dataset.km) renderSchedule(event.target.dataset.km); });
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
    [state.catalog, state.schedule, state.procedures, state.specs, state.sources] = await Promise.all([
      fetchJson('data/catalog.json'), fetchJson('data/schedules/common-m8.json'), fetchJson('data/procedures.json'), fetchJson('data/specifications.json'), fetchJson('data/sources.json')
    ]);
    await loadLocalData();
    bindEvents();
    renderAll();
    if (localStorage.getItem('grrgm-disclaimer-v1') !== 'accepted') showDisclaimer(true);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  } catch (error) {
    console.error(error);
    document.body.innerHTML = `<main class="shell"><div class="notice danger"><strong>Appen kunde inte starta.</strong><br>${escapeHtml(error.message)}</div></main>`;
  }
}

init();
