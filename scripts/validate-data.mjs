import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isExcludedSpecialModel } from '../js/models.js';
import { MOTORCYCLE_INFORMATION_GROUPS } from '../js/specifications.js';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = async path => JSON.parse(await readFile(join(root, path), 'utf8'));
const catalog = await read('data/catalog.json');
const candidates = await read('data/nhtsa-models.json');
const schedule = await read('data/schedules/common-m8.json');
const schedule2017 = await read('data/schedules/2017-m8.json');
const schedule2018 = await read('data/schedules/2018-m8.json');
const schedule2019 = await read('data/schedules/2019-touring.json');
const schedule2020 = await read('data/schedules/2020-m8.json');
const schedule2021 = await read('data/schedules/2021-touring.json');
const schedule2022 = await read('data/schedules/2022-m8.json');
const schedule2023 = await read('data/schedules/2023-m8.json');
const schedule2024 = await read('data/schedules/2024-m8.json');
const schedule2025 = await read('data/schedules/2025-m8.json');
const schedule2026 = await read('data/schedules/2026-m8.json');
const schedule2027 = await read('data/schedules/2027-touring.json');
const schedule2027Cvo = await read('data/schedules/2027-cvo.json');
const schedule2001 = await read('data/schedules/2001-sportster-1200c.json');
const schedule2012 = await read('data/schedules/2012-flhtcuse7.json');
const twinCam2017 = await read('data/schedules/2017-twincam-dyna.json');
const procedures = await read('data/procedures.json');
const specs = await read('data/specifications.json');
const specs2017 = await read('data/specifications-2017.json');
const specs2018 = await read('data/specifications-2018.json');
const specs2019 = await read('data/specifications-2019.json');
const specs2020 = await read('data/specifications-2020.json');
const specs2021 = await read('data/specifications-2021.json');
const specs2022 = await read('data/specifications-2022.json');
const specs2023 = await read('data/specifications-2023.json');
const specs2024 = await read('data/specifications-2024.json');
const specs2025 = await read('data/specifications-2025.json');
const specs2026 = await read('data/specifications-2026.json');
const specs2027 = await read('data/specifications-2027.json');
const specs2001 = await read('data/specifications-2001.json');
const specs2012 = await read('data/specifications-2012.json');
const sources = await read('data/sources.json');
const assert = (condition, message) => { if (!condition) throw new Error(message); };
assert(catalog.product === 'GRRGM', 'Product name must be GRRGM.');
assert(catalog.tagline === 'Great Rides Require Great Maintenance', 'Tagline mismatch.');
assert(catalog.descriptor === 'Maintenance Made Simple for Harley-Davidson Motorcycles', 'Descriptor mismatch.');
assert(catalog.years[0] === 1998 && catalog.years.at(-1) >= 2026, 'Model-year selection must begin in 1998 and include current catalog year.');
assert(new Set(catalog.years).size === catalog.years.length, 'Duplicate years.');
assert(schedule.intervalsMiles.join(',') === '1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000', 'Unexpected interval sequence.');
assert(schedule.repeatAfterMiles === 50000 && schedule.repeatFromMiles === 5000 && schedule.repeatEveryMiles === 5000, 'Repeat rule missing.');
assert(schedule.tasks.every(task => task.id && task.label && task.risk), 'Every task needs id, label and risk.');
assert(new Set(schedule.tasks.map(x => x.id)).size === schedule.tasks.length, 'Duplicate task id.');
assert(schedule.tasks.every(task => task.intervals === 'all' || task.intervals.every(interval => schedule.intervalsMiles.includes(interval))), 'Task has an unknown interval.');
for (const verifiedSchedule of [schedule2017, schedule2018, schedule2019, schedule2020, schedule2021, schedule2022, schedule2023, schedule2024, schedule2025, schedule2026, twinCam2017]) {
  const calibration = verifiedSchedule.tasks.find(task => task.id === 'calibration');
  assert(calibration && !calibration.families && !calibration.variants, `${verifiedSchedule.id} must check ECM calibration for all covered models.`);
}
assert(procedures.procedures.every(p => p.steps.length >= 3 && p.warning && Array.isArray(p.taskIds) && p.taskIds.length > 0), 'Procedure summary or checklist task mapping incomplete.');
const procedureTaskIds = new Set();
for (const procedure of procedures.procedures) {
  for (const id of procedure.taskIds) {
    assert(!procedureTaskIds.has(id), `Duplicate procedure task mapping ${id}.`);
    procedureTaskIds.add(id);
  }
}
assert(Array.isArray(specs.torqueValues) && specs.torqueValues.length === 0, 'Unverified torque values must not be published.');
const sourceIds = new Set(sources.sources.map(s => s.id));
assert(sourceIds.has(candidates.sourceId), 'Missing candidate model source.');
assert(/^\d{4}-\d{2}-\d{2}$/.test(candidates.retrieved), 'Missing candidate retrieval date.');
for (const year of catalog.years) {
  const entries = candidates.years[String(year)];
  assert(Array.isArray(entries) && entries.length > 0, `Missing model candidates for ${year}.`);
  assert(entries.every(entry => Number.isInteger(entry.id) && entry.id > 0 && typeof entry.name === 'string' && entry.name.trim()), `Invalid model candidate for ${year}.`);
  assert(entries.every(entry => !isExcludedSpecialModel(entry)), `Excluded special model candidate in ${year}.`);
  assert(new Set(entries.map(entry => entry.id)).size === entries.length, `Duplicate candidate id in ${year}.`);
}
const modelKeys = new Set();
for (const model of catalog.models) {
  const key = `${model.year}:${model.code}`;
  assert(!isExcludedSpecialModel(model), `Excluded special model preset ${key}.`);
  assert(!modelKeys.has(key), `Duplicate model preset ${key}.`);
  modelKeys.add(key);
  const families = catalog.familiesByYear[String(model.year)] || catalog.legacyFamilies;
  assert(catalog.years.includes(model.year) && families.includes(model.family), `Invalid year or family for ${key}.`);
  const is2027Touring = model.year === 2027 && schedule2027.coverage.models.includes(model.code) && model.family === 'Touring' && model.engineFamily === 'Not sure';
  const engines = is2027Touring ? ['Not sure'] : model.engineFamily === 'Twin Cam' ? catalog.twinCamEngines : model.engineFamily === 'Milwaukee-Eight' ? catalog.engines : model.engineFamily === 'Evolution' ? catalog.evolutionEngines : [];
  assert(model.name && model.code && engines.includes(model.engine) && typeof model.scheduleVariant === 'string', `Invalid model or engine for ${key}.`);
  if (model.engineFamily === 'Evolution') assert(model.year === 2001 && model.code === 'XL1200C', `Unverified Evolution model ${key}.`);
  assert(catalog.equipment.cooling.includes(model.cooling) && catalog.equipment.clutch.includes(model.clutch), `Invalid equipment for ${key}.`);
  assert((model.spokedWheels === null || typeof model.spokedWheels === 'boolean') && Array.isArray(model.sourceIds) && model.sourceIds.length, `Missing wheel or source data for ${key}.`);
  assert(model.specificationCoverage === undefined || model.specificationCoverage === 'limited', `Invalid specification coverage for ${key}.`);
  if (model.nhtsaModelId !== undefined) assert(candidates.years[String(model.year)].some(entry => entry.id === model.nhtsaModelId), `Invalid candidate link for ${key}.`);
  for (const id of model.sourceIds) assert(sourceIds.has(id), `Missing model source ${id}.`);
}
for (const id of schedule.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(twinCam2017.coverage.years.join(',') === '2017' && twinCam2017.coverage.families.join(',') === 'Dyna', 'Unexpected Twin Cam schedule coverage.');
assert(new Set(twinCam2017.tasks.map(task => task.id)).size === twinCam2017.tasks.length, 'Duplicate Twin Cam task id.');
for (const task of twinCam2017.tasks) {
  assert(task.id && task.label && task.risk, 'Every Twin Cam task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => twinCam2017.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(twinCam2017.timeOrDistance.map(task => task.id)).size === twinCam2017.timeOrDistance.length, 'Duplicate Twin Cam time/distance task id.');
for (const id of twinCam2017.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2017.coverage.years.join(',') === '2017', '2017 schedule must only cover 2017.');
assert(schedule2017.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2017 interval sequence mismatch.');
assert(new Set(schedule2017.tasks.map(task => task.id)).size === schedule2017.tasks.length, 'Duplicate 2017 task id.');
for (const task of schedule2017.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2017 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2017.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
for (const id of schedule2017.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2018.coverage.years.join(',') === '2018', '2018 schedule must only cover 2018.');
assert(schedule2018.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2018 interval sequence mismatch.');
assert(new Set(schedule2018.tasks.map(task => task.id)).size === schedule2018.tasks.length, 'Duplicate 2018 task id.');
for (const task of schedule2018.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2018 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2018.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
for (const id of schedule2018.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2019.coverage.years.join(',') === '2019' && schedule2019.coverage.families.join(',') === 'Touring', 'Unexpected 2019 schedule coverage.');
assert(schedule2019.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2019 interval sequence mismatch.');
assert(new Set(schedule2019.tasks.map(task => task.id)).size === schedule2019.tasks.length, 'Duplicate 2019 task id.');
for (const task of schedule2019.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2019 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2019.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2019.timeOrDistance.map(task => task.id)).size === schedule2019.timeOrDistance.length, 'Duplicate 2019 time/distance task id.');
for (const id of schedule2019.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2020.coverage.years.join(',') === '2020' && schedule2020.coverage.families.join(',') === 'Touring,Softail', 'Unexpected 2020 schedule coverage.');
assert(schedule2020.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2020 interval sequence mismatch.');
assert(new Set(schedule2020.tasks.map(task => task.id)).size === schedule2020.tasks.length, 'Duplicate 2020 task id.');
for (const task of schedule2020.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2020 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2020.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2020.timeOrDistance.map(task => task.id)).size === schedule2020.timeOrDistance.length, 'Duplicate 2020 time/distance task id.');
for (const id of schedule2020.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2021.coverage.years.join(',') === '2021' && schedule2021.coverage.families.join(',') === 'Touring', 'Unexpected 2021 schedule coverage.');
assert(schedule2021.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2021 interval sequence mismatch.');
assert(new Set(schedule2021.tasks.map(task => task.id)).size === schedule2021.tasks.length, 'Duplicate 2021 task id.');
for (const task of schedule2021.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2021 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2021.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2021.timeOrDistance.map(task => task.id)).size === schedule2021.timeOrDistance.length, 'Duplicate 2021 time/distance task id.');
for (const id of schedule2021.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2022.coverage.years.join(',') === '2022' && schedule2022.coverage.families.join(',') === 'Softail,Touring' && schedule2022.coverage.variants.join(',') === 'FL,FX,FLHT,FLHR,FLTR' && schedule2022.coverage.throughMiles === 50000, 'Unexpected 2022 schedule coverage.');
assert(schedule2022.repeatAfterMiles === 50000 && schedule2022.repeatFromMiles === 5000 && schedule2022.repeatEveryMiles === 5000, 'Unexpected 2022 Touring recurrence.');
assert(Array.isArray(schedule2022.repeatScheduleModelCodes) && schedule2022.repeatScheduleModelCodes.length && new Set(schedule2022.repeatScheduleModelCodes).size === schedule2022.repeatScheduleModelCodes.length, 'Invalid 2022 repeating models.');
for (const code of schedule2022.repeatScheduleModelCodes) assert(catalog.models.some(model => model.year === 2022 && model.family === 'Touring' && model.code === code), `Unknown 2022 repeating Touring model ${code}.`);
assert(schedule2022.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2022 interval sequence mismatch.');
assert(new Set(schedule2022.tasks.map(task => task.id)).size === schedule2022.tasks.length, 'Duplicate 2022 task id.');
for (const task of schedule2022.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2022 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2022.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
}
assert(new Set(schedule2022.timeOrDistance.map(task => task.id)).size === schedule2022.timeOrDistance.length, 'Duplicate 2022 time/distance task id.');
for (const id of schedule2022.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2023.coverage.years.join(',') === '2023', '2023 schedule must only cover 2023.');
assert(schedule2023.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2023 interval sequence mismatch.');
assert(new Set(schedule2023.tasks.map(task => task.id)).size === schedule2023.tasks.length, 'Duplicate 2023 task id.');
for (const task of schedule2023.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2023 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2023.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2023.timeOrDistance.map(task => task.id)).size === schedule2023.timeOrDistance.length, 'Duplicate 2023 time/distance task id.');
for (const id of schedule2023.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2023.coverage.cvoVariants.join(',') === 'FLHXSE,FLTRKSEANV,FLTRXSE', 'Unexpected 2023 CVO model coverage.');
assert(schedule2024.coverage.years.join(',') === '2024', '2024 schedule must only cover 2024.');
assert(schedule2024.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2024 interval sequence mismatch.');
assert(new Set(schedule2024.tasks.map(task => task.id)).size === schedule2024.tasks.length, 'Duplicate 2024 task id.');
for (const task of schedule2024.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2024 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2024.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2024.timeOrDistance.map(task => task.id)).size === schedule2024.timeOrDistance.length, 'Duplicate 2024 time/distance task id.');
for (const id of schedule2024.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2024.coverage.softailVariants.join(',') === 'FL,FX', 'Unexpected 2024 Softail model coverage.');
assert(schedule2024.coverage.cvoVariants.join(',') === 'FLHXSE,FLTRXSE,FLTRXSTSE', 'Unexpected 2024 CVO model coverage.');
assert(schedule2025.coverage.years.join(',') === '2025', '2025 schedule must only cover 2025.');
assert(schedule2025.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2025 interval sequence mismatch.');
assert(new Set(schedule2025.tasks.map(task => task.id)).size === schedule2025.tasks.length, 'Duplicate 2025 task id.');
for (const task of schedule2025.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2025 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2025.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
  if (task.repeatEveryMiles) assert(task.repeatFromMiles > 0 && task.repeatEveryMiles > 0, `Invalid recurrence in ${task.id}.`);
}
assert(new Set(schedule2025.timeOrDistance.map(task => task.id)).size === schedule2025.timeOrDistance.length, 'Duplicate 2025 time/distance task id.');
for (const scopedSchedule of [schedule2017, schedule2018, schedule2019, schedule2020, schedule2021, schedule2022, schedule2023, schedule2024, schedule2025]) {
  const year = scopedSchedule.coverage.years[0];
  for (const task of [...scopedSchedule.tasks, ...scopedSchedule.timeOrDistance]) {
    for (const field of ['modelCodes', 'excludedModelCodes', 'annualModelCodes', 'severeUseModelCodes', 'severeUseExcludedModelCodes', 'repeatModelCodes', 'repeatDistanceModelCodes', 'unknownCoolingModelCodes']) {
      if (task[field] === undefined) continue;
      assert(Array.isArray(task[field]) && task[field].length && new Set(task[field]).size === task[field].length, `Invalid ${field} for ${task.id}.`);
      for (const code of task[field]) assert(catalog.models.some(model => model.year === year && model.code === code), `Unknown ${year} model ${code} in ${task.id}.`);
    }
    if (task.repeatModelCodes) assert(task.repeatEveryMiles > 0 && task.repeatFromMiles > 0, `Missing model-scoped recurrence in ${task.id}.`);
    if (task.repeatDistanceModelCodes) assert(task.miles > 0, `Missing recurring distance in ${task.id}.`);
    if (task.unknownCoolingModelCodes) assert(task.requires === 'liquidCooling', `Missing cooling requirement in ${task.id}.`);
  }
}
for (const id of schedule2025.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2025.coverage.softailVariants.join(',') === 'FL,FX', 'Unexpected 2025 Softail model coverage.');
assert(schedule2025.coverage.cvoVariants.join(',') === 'FLHXSE,FLTRXSE,FLTRXSTSE', 'Unexpected 2025 CVO model coverage.');
assert(schedule2026.coverage.years.join(',') === '2026' && schedule2026.coverage.families.join(',') === 'Touring', 'Unexpected 2026 schedule coverage.');
assert(schedule2026.coverage.models.join(',') === 'FLHXL,FLHX,FLTRXL,FLTRX', 'Unexpected 2026 model coverage.');
assert(schedule2026.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2026 interval sequence mismatch.');
assert(new Set(schedule2026.tasks.map(task => task.id)).size === schedule2026.tasks.length, 'Duplicate 2026 task id.');
for (const task of schedule2026.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2026 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2026.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
}
assert(new Set(schedule2026.timeOrDistance.map(task => task.id)).size === schedule2026.timeOrDistance.length, 'Duplicate 2026 time/distance task id.');
for (const id of schedule2026.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2027.coverage.years.join(',') === '2027' && schedule2027.coverage.families.join(',') === 'Touring' && schedule2027.coverage.models.join(',') === 'FLTRX,FLHXL,FLHRXST,FLTRXL,FLHX,FLHXST,FLTRXST' && schedule2027.repeatAfterMiles === 50000 && schedule2027.repeatFromMiles === 5000 && schedule2027.repeatEveryMiles === 5000, 'Unexpected 2027 schedule coverage.');
assert(schedule2027.intervalsMiles.join(',') === schedule.intervalsMiles.join(','), '2027 interval sequence mismatch.');
assert(new Set(schedule2027.tasks.map(task => task.id)).size === schedule2027.tasks.length, 'Duplicate 2027 task id.');
for (const task of schedule2027.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2027 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2027.intervalsMiles.includes(interval)), `Unknown interval in ${task.id}.`);
}
assert(new Set(schedule2027.timeOrDistance.map(task => task.id)).size === schedule2027.timeOrDistance.length, 'Duplicate 2027 time/distance task id.');
for (const id of schedule2027.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2027Cvo.coverage.years.join(',') === '2027' && schedule2027Cvo.coverage.families.join(',') === 'CVO Touring,CVO Trike' && schedule2027Cvo.coverage.models.join(',') === 'FLHXLSE,FLTRXSE,FLTRXSTSE,FLHLTSE', 'Unexpected 2027 CVO coverage.');
assert(schedule2027Cvo.intervalsMiles.join(',') === schedule.intervalsMiles.join(',') && schedule2027Cvo.repeatAfterMiles === 50000 && schedule2027Cvo.repeatFromMiles === 5000 && schedule2027Cvo.repeatEveryMiles === 5000, 'Invalid 2027 CVO intervals.');
assert(new Set(schedule2027Cvo.tasks.map(task => task.id)).size === schedule2027Cvo.tasks.length, 'Duplicate 2027 CVO task id.');
for (const task of schedule2027Cvo.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2027 CVO task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2027Cvo.intervalsMiles.includes(interval)), `Unknown 2027 CVO interval in ${task.id}.`);
}
assert(new Set(schedule2027Cvo.timeOrDistance.map(task => task.id)).size === schedule2027Cvo.timeOrDistance.length, 'Duplicate 2027 CVO time/distance task id.');
for (const id of schedule2027Cvo.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2001.coverage.years.join(',') === '2001' && schedule2001.coverage.families.join(',') === 'Sportster', 'Unexpected 2001 schedule coverage.');
assert(schedule2001.coverage.models.join(',') === 'XL1200C' && schedule2001.coverage.throughMiles === 50000, 'Unexpected 2001 model or mileage coverage.');
assert(schedule2001.intervalsMiles.length === 21 && schedule2001.intervalsMiles[0] === 1000 && schedule2001.intervalsMiles.at(-1) === 50000, 'Unexpected 2001 service interval coverage.');
assert(new Set(schedule2001.tasks.map(task => task.id)).size === schedule2001.tasks.length, 'Duplicate 2001 task id.');
for (const task of schedule2001.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2001 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2001.intervalsMiles.includes(interval)), `Unknown 2001 interval in ${task.id}.`);
}
assert(new Set(schedule2001.timeOrDistance.map(task => task.id)).size === schedule2001.timeOrDistance.length, 'Duplicate 2001 time/distance task id.');
for (const id of schedule2001.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
assert(schedule2012.coverage.years.join(',') === '2012' && schedule2012.coverage.families.join(',') === 'CVO Touring', 'Unexpected 2012 schedule coverage.');
assert(schedule2012.coverage.models.join(',') === 'FLHTCUSE7', 'Unexpected 2012 model coverage.');
assert(schedule2012.intervalsMiles.join(',') === '1000,5000,10000,15000,20000,25000,30000,35000,40000,45000,50000', 'Unexpected 2012 service interval sequence.');
assert(schedule2012.repeatAfterMiles === 50000 && schedule2012.repeatFromMiles === 5000 && schedule2012.repeatEveryMiles === 5000, '2012 repeat rule mismatch.');
assert(new Set(schedule2012.tasks.map(task => task.id)).size === schedule2012.tasks.length, 'Duplicate 2012 task id.');
for (const task of schedule2012.tasks) {
  assert(task.id && task.label && task.risk, 'Every 2012 task needs id, label and risk.');
  assert(task.intervals === 'all' || task.intervals.every(interval => schedule2012.intervalsMiles.includes(interval)), `Unknown 2012 interval in ${task.id}.`);
}
assert(new Set(schedule2012.timeOrDistance.map(task => task.id)).size === schedule2012.timeOrDistance.length, 'Duplicate 2012 time/distance task id.');
for (const id of schedule2012.sourceIds) assert(sourceIds.has(id), `Missing source ${id}.`);
for (const spec of specs.verified) assert(sourceIds.has(spec.sourceId), `Specification has unknown source ${spec.sourceId}.`);
for (const [data, year, yearSchedule, ownerSource] of [
  [specs2001, 2001, schedule2001, 'hd-2001-sportster-owner'],
  [specs2012, 2012, schedule2012, 'hd-2012-flhtcuse7-owner'],
  [specs2017, 2017, schedule2017, 'hd-2017-touring-owner'],
  [specs2018, 2018, schedule2018, 'hd-2018-touring-owner'],
  [specs2019, 2019, schedule2019, 'hd-2019-touring-owner'],
  [specs2020, 2020, schedule2020, 'hd-2020-touring-owner'],
  [specs2021, 2021, schedule2021, 'hd-2021-touring-owner'],
  [specs2022, 2022, schedule2022, 'hd-2022-touring-owner'],
  [specs2023, 2023, schedule2023, 'hd-2023-touring-owner'],
  [specs2024, 2024, schedule2024, 'hd-2024-street-road-owner'],
  [specs2025, 2025, schedule2025, 'hd-2025-touring-owner'],
  [specs2026, 2026, schedule2026, 'hd-2026-touring-owner'],
  [specs2027, 2027, schedule2027, 'hd-2027-touring-owner']
]) {
assert(data.year === year, 'Incorrect specification year.');
assert(new Set(data.topics.map(topic => topic.id)).size === data.topics.length, 'Duplicate specification topic.');
const modelsBy2024Source = {
  'hd-2024-street-road-owner': ['FLHX', 'FLTRX'],
  'hd-2024-touring-owner': ['FLHTK', 'FLTRK', 'FLHRXS']
};
const cvo2027Codes = ['FLHLTSE', 'FLHXLSE', 'FLTRXSE', 'FLTRXSTSE'];
const cvo2017Sources = {
  FLHTKSE: ['hd-2017-flhtkse-owner'],
  FLHXSE: ['hd-2017-flhxse-specifications', 'hd-2017-flhxse-oil']
};
const isCvo2017Source = entry => year === 2017 && entry.modelCodes.every(code =>
  cvo2017Sources[code]?.includes(entry.sourceId));
const needsCvo2017Source = entry => year === 2017 && (entry.modelCodes.some(code => cvo2017Sources[code]) ||
  Object.values(cvo2017Sources).some(ids => ids.includes(entry.sourceId)));
const isCvo2027Source = entry => year === 2027 && entry.modelCodes.every(code =>
  cvo2027Codes.includes(code) && entry.sourceId === `hd-2027-${code.toLowerCase()}-owner`);
const taskIds = new Set([...yearSchedule.tasks, ...yearSchedule.timeOrDistance].map(task => task.id));
const mappedTaskIds = new Set();
assert(Array.isArray(data.excludedTaskIds) && data.excludedTaskIds.every(id => taskIds.has(id)), 'Invalid excluded specification task.');
for (const topic of data.topics) {
  assert(topic.id && topic.notice && topic.taskIds.length && topic.fields.length, 'Incomplete specification topic.');
  assert(new Set(topic.fields).size === topic.fields.length && topic.fields.every(field => typeof field === 'string' && field.trim()), `Invalid fields for ${topic.id}.`);
  for (const id of topic.taskIds) {
    assert(taskIds.has(id) && !mappedTaskIds.has(id) && !data.excludedTaskIds.includes(id), `Unknown, excluded or duplicate specification task ${id}.`);
    mappedTaskIds.add(id);
  }
}
for (const entry of data.entries) {
  const topic = data.topics.find(item => item.id === entry.topicId);
  const source = sources.sources.find(item => item.id === entry.sourceId);
  assert(topic && topic.fields.includes(entry.field), 'Unknown specification field.');
  assert(MOTORCYCLE_INFORMATION_GROUPS.filter(group => group.topicIds.includes(entry.topicId)).length === 1, 'Specification topic must map to exactly one motorcycle information group.');
  if (entry.field.toLowerCase().includes('torque')) {
    const allowed = (entry.field === 'Drain plug torque' && ['engine-oil', 'primary-lube', 'transmission-lube', 'primary-lubricant', 'transmission-lubricant'].includes(entry.topicId)) ||
      (entry.field === 'Filler plug/dipstick torque' && ['transmission-lube', 'transmission-lubricant'].includes(entry.topicId)) ||
      (entry.field === 'Spark plug torque' && entry.topicId === 'spark-plugs');
    assert(allowed && (entry.sourceId === ownerSource || year === 2024 && entry.sourceId === 'hd-2024-touring-owner' || isCvo2017Source(entry) || isCvo2027Source(entry)) && typeof entry.condition === 'string' && entry.condition.trim(), 'Torque requires an approved oil plug, source and installation condition.');
  }
  assert(typeof entry.value === 'string' && entry.value.trim() && typeof entry.reference === 'string' && entry.reference.trim(), 'Specification requires a value and source location.');
  assert(source && source.kind === 'primary' && (source.url || (source.access === 'user-supplied' && source.documentFile)) && /^\d{4}-\d{2}-\d{2}$/.test(source.reviewed), 'Specification requires a reviewed primary source with a URL or supplied document filename.');
  assert(Array.isArray(entry.modelCodes) && entry.modelCodes.length && new Set(entry.modelCodes).size === entry.modelCodes.length, 'Specification requires distinct model codes.');
  for (const code of entry.modelCodes) assert(catalog.models.some(model => model.year === year && model.code === code &&
    (model.engineFamily === 'Milwaukee-Eight' || year === 2001 && model.engineFamily === 'Evolution' ||
      year === 2012 && model.engineFamily === 'Twin Cam' && code === 'FLHTCUSE7' ||
      year === 2027 && model.engineFamily === 'Not sure' && model.family === 'Touring' && schedule2027.coverage.models.includes(code))), `Unknown ${year} supported model ${code}.`);
  if (needsCvo2017Source(entry)) assert(isCvo2017Source(entry), '2017 CVO specification must use only its model-specific manual.');
  if (year === 2027 && entry.modelCodes.some(code => cvo2027Codes.includes(code))) assert(isCvo2027Source(entry), '2027 CVO specification must use the model-specific manual.');
  if (year === 2024) {
    assert(modelsBy2024Source[entry.sourceId] && entry.modelCodes.every(code => modelsBy2024Source[entry.sourceId].includes(code)), '2024 specification does not match the models in its source manual.');
  }
}
if (data.overview !== undefined) {
  assert(Array.isArray(data.overview), 'Model specification overview must be an array.');
  const overviewFields = new Set();
  for (const entry of data.overview) {
    const source = sources.sources.find(item => item.id === entry.sourceId);
    assert(typeof entry.label === 'string' && entry.label.trim() && typeof entry.value === 'string' && entry.value.trim() && typeof entry.reference === 'string' && entry.reference.trim(), 'Model overview requires a label, value and source location.');
    assert(MOTORCYCLE_INFORMATION_GROUPS.filter(group => group.overviewLabels.includes(entry.label)).length === 1, 'Overview field must map to exactly one motorcycle information group.');
    assert(source && source.kind === 'primary' && (source.url || (source.access === 'user-supplied' && source.documentFile)) && /^\d{4}-\d{2}-\d{2}$/.test(source.reviewed), 'Model overview requires a reviewed primary source.');
    assert(Array.isArray(entry.modelCodes) && entry.modelCodes.length && new Set(entry.modelCodes).size === entry.modelCodes.length, 'Model overview requires distinct model codes.');
    for (const code of entry.modelCodes) {
      assert(catalog.models.some(model => model.year === year && model.code === code &&
        (model.engineFamily === 'Milwaukee-Eight' || year === 2001 && model.engineFamily === 'Evolution' ||
          year === 2012 && model.engineFamily === 'Twin Cam' && code === 'FLHTCUSE7' ||
          year === 2027 && model.engineFamily === 'Not sure' && model.family === 'Touring' && schedule2027.coverage.models.includes(code))), `Unknown ${year} supported overview model ${code}.`);
      const key = `${code}:${entry.label}`;
      assert(!overviewFields.has(key), `Duplicate ${year} overview field ${key}.`);
      overviewFields.add(key);
    }
    if (needsCvo2017Source(entry)) assert(isCvo2017Source(entry), '2017 CVO overview must use only its model-specific manual.');
    if (year === 2027 && entry.modelCodes.some(code => cvo2027Codes.includes(code))) assert(isCvo2027Source(entry), '2027 CVO overview must use the model-specific manual.');
    if (year === 2024) assert(modelsBy2024Source[entry.sourceId] && entry.modelCodes.every(code => modelsBy2024Source[entry.sourceId].includes(code)), '2024 overview does not match the models in its source manual.');
  }
}
}
for (const file of await readdir(join(root, 'data'))) assert(!file.endsWith('.tmp'), 'Temporary data file found.');
console.log(`Validated ${catalog.years.length} model years, ${schedule.tasks.length} interval tasks, ${schedule.timeOrDistance.length} time/distance tasks, ${procedures.procedures.length} procedure summaries and ${sources.sources.length} sources.`);
