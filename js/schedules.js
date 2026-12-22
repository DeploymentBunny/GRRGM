import { normalizeInterval } from './distance.js';

function scheduleForProfile(schedule, profile) {
  if (!schedule?.repeatScheduleModelCodes?.includes(profile?.modelCode || profile?.code) ||
      !schedule.coverage?.years?.includes(Number(profile?.year))) return schedule;
  const coverage = { ...schedule.coverage };
  delete coverage.throughMiles;
  return { ...schedule, coverage };
}

export function selectSchedule(profile, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025, twinCam2017, schedule2020, schedule2022, schedule2019, schedule2021, schedule2026, schedule2001, schedule2012, schedule2027, schedule2027Cvo) {
  if (Number(profile?.year) === 2027 && scheduleReady(profile) &&
      schedule2027Cvo?.coverage.models.includes(profile.modelCode || profile.code) &&
      schedule2027Cvo.coverage.families.includes(profile.family)) return schedule2027Cvo;
  if (Number(profile?.year) === 2027 && profile.family === 'Touring' &&
      profile.engineFamily === 'Not sure' &&
      schedule2027?.coverage.models.includes(profile.modelCode || profile.code)) return schedule2027;
  if (profile?.engineFamily === 'Twin Cam') {
    if (Number(profile.year) === 2012 && profile.family === 'CVO Touring' &&
        profile.scheduleVariant === 'FLHTCUSE7' && (profile.modelCode || profile.code) === 'FLHTCUSE7' && schedule2012) return schedule2012;
    if (Number(profile.year) === 2017 && profile.family === 'Dyna' && twinCam2017) return twinCam2017;
    return baseline;
  }
  if (profile?.engineFamily === 'Evolution') {
    if (Number(profile.year) === 2001 && profile.family === 'Sportster' && (profile.modelCode || profile.code) === 'XL1200C' && schedule2001) return schedule2001;
    return baseline;
  }
  if (Number(profile?.year) === 2017) return schedule2017;
  if (Number(profile?.year) === 2019 && profile.family === 'Touring' && schedule2019?.coverage.variants.includes(profile.scheduleVariant)) return schedule2019;
  if (Number(profile?.year) === 2020 && schedule2020?.coverage.families.includes(profile.family)) return schedule2020;
  if (Number(profile?.year) === 2021 && profile.family === 'Touring' && schedule2021?.coverage.variants.includes(profile.scheduleVariant)) return schedule2021;
  if (Number(profile?.year) === 2022 && schedule2022?.coverage.families.includes(profile.family) && schedule2022.coverage.variants.includes(profile.scheduleVariant)) return scheduleForProfile(schedule2022, profile);
  if (Number(profile?.year) === 2026 && schedule2026?.coverage.models.includes(profile.modelCode || profile.code)) return schedule2026;
  if (schedule2025?.coverage.years.includes(Number(profile?.year))) return schedule2025;
  if (schedule2024?.coverage.years.includes(Number(profile?.year))) return schedule2024;
  if (schedule2023?.coverage.years.includes(Number(profile?.year))) return schedule2023;
  if (schedule2018.coverage.years.includes(Number(profile?.year))) return schedule2018;
  return baseline;
}

export function scheduleReady(profile) {
  const year = Number(profile?.year);
  if (year === 2027) {
    const code = profile.modelCode || profile.code;
    return profile.family === 'Touring' && profile.engineFamily === 'Not sure' &&
      ['FLTRX', 'FLHXL', 'FLHRXST', 'FLTRXL', 'FLHX', 'FLHXST', 'FLTRXST'].includes(code) ||
      profile.engineFamily === 'Milwaukee-Eight' && profile.scheduleVariant === code &&
      (profile.family === 'CVO Touring' && ['FLHXLSE', 'FLTRXSE', 'FLTRXSTSE'].includes(code) ||
       profile.family === 'CVO Trike' && code === 'FLHLTSE');
  }
  if (profile?.engineFamily === 'Twin Cam') {
    if (year === 2012) return profile.family === 'CVO Touring' &&
      profile.scheduleVariant === 'FLHTCUSE7' && (profile.modelCode || profile.code) === 'FLHTCUSE7';
    return year === 2017 && profile.family === 'Dyna' && ['FXDLS', 'OTHER'].includes(profile.scheduleVariant);
  }
  if (profile?.engineFamily === 'Evolution') {
    return year === 2001 && profile.family === 'Sportster' && (profile.modelCode || profile.code) === 'XL1200C';
  }
  if (year < 2017) return false;
  if (year === 2026) return profile.family === 'Touring' && ['FLHXL', 'FLHX', 'FLTRXL', 'FLTRX'].includes(profile.modelCode || profile.code);
  if (year === 2019) return profile.family === 'Touring' && ['FLHR', 'FLHRC', 'FLHRXS', 'FLHT', 'FLHTCU', 'FLHTK', 'FLHTKL', 'FLHX', 'FLHXS', 'FLTRU', 'FLTRX', 'FLTRXS'].includes(profile.scheduleVariant);
  if (year === 2020) return ['Touring', 'Softail'].includes(profile.family);
  if (year === 2021) return profile.family === 'Touring' && ['FLH', 'FLHR', 'FLHXS', 'FLHT', 'FLTRXS', 'FLHX', 'FLHRXS', 'FLHTK', 'FLTRK', 'FLTRX'].includes(profile.scheduleVariant);
  if (year === 2022) return profile.family === 'Softail' ? ['FL', 'FX'].includes(profile.scheduleVariant) : profile.family === 'Touring' && ['FLHT', 'FLHR', 'FLTR'].includes(profile.scheduleVariant);
  if (year === 2025 || year === 2024) {
    const families = ['Softail', 'Touring', 'CVO Touring', 'Trike'];
    if (!families.includes(profile.family)) return false;
    if (profile.family === 'Softail') return ['FL', 'FX'].includes(profile.scheduleVariant);
    return profile.family !== 'CVO Touring' ||
      ['FLHXSE', 'FLTRXSE', 'FLTRXSTSE'].includes(profile.scheduleVariant);
  }
  if (year === 2023) {
    const families = ['Softail', 'Touring', 'CVO Touring', 'Trike'];
    if (!families.includes(profile.family)) return false;
    return profile.family !== 'CVO Touring' ||
      ['FLHXSE', 'FLTRKSEANV', 'FLTRXSE'].includes(profile.scheduleVariant);
  }
  if (![2017, 2018].includes(year)) return false;
  const families = ['Touring', 'Trike', 'CVO Touring'];
  if (year !== 2017) families.push('Softail');
  if (!families.includes(profile.family)) return false;
  const variants = year !== 2017 ? ['FLHTKSE', 'FLHXSE', 'FLTRXSE'] : ['FLHTKSE', 'FLHXSE'];
  return profile.family !== 'CVO Touring' || variants.includes(profile.scheduleVariant);
}

export function taskApplies(task, profile) {
  if (!profile) return !task.requires && !task.families && !task.variants && !task.modelCodes && !task.excludedModelCodes;
  if (task.requires === 'spokedWheels' && profile.spokedWheels === false) return false;
  if (task.requires === 'liquidCooling' &&
      !profile.cooling?.startsWith('Twin-Cooled') &&
      !profile.cooling?.startsWith('Center-Cooled') &&
      !(profile.cooling === 'Not sure' && task.unknownCoolingModelCodes?.includes(profile.modelCode || profile.code))) return false;
  if (task.families && !task.families.includes(profile.family)) return false;
  if (task.variants && !task.variants.includes(profile.scheduleVariant)) return false;
  if (task.modelCodes && !task.modelCodes.includes(profile.modelCode || profile.code)) return false;
  if (task.excludedModelCodes?.includes(profile.modelCode || profile.code)) return false;
  return true;
}

export function taskIsAnnual(task, profile) {
  return Boolean(task.annual || task.annualModelCodes?.includes(profile?.modelCode || profile?.code));
}

export function annualTasksForProfile(schedule, profile) {
  return schedule.tasks.filter(task => taskIsAnnual(task, profile) && taskApplies(task, profile));
}

export function tasksForInterval(schedule, targetMiles, profile) {
  if (!scheduleReady(profile)) return [];
  schedule = scheduleForProfile(schedule, profile);
  if (schedule.coverage?.throughMiles !== undefined && targetMiles > schedule.coverage.throughMiles) return [];
  const normalized = normalizeInterval(targetMiles, schedule);
  return schedule.tasks.filter(task => taskApplies(task, profile) &&
    (task.intervals === 'all' || (task.repeatEveryMiles && targetMiles >= task.repeatFromMiles &&
      (!task.repeatModelCodes || task.repeatModelCodes.includes(profile.modelCode || profile.code))
      ? (targetMiles - task.repeatFromMiles) % task.repeatEveryMiles === 0
      : task.intervals.includes(normalized))));
}

function serviceIntervalsAround(miles, schedule) {
  const intervals = schedule.intervalsMiles;
  const repeatAfterMiles = schedule.repeatAfterMiles ?? schedule.coverage?.throughMiles ?? intervals.at(-1);
  const repeatEveryMiles = schedule.repeatEveryMiles ?? intervals.at(-1) - intervals.at(-2);
  let previous;
  let current;

  if (miles > repeatAfterMiles) {
    const cycles = Math.floor((miles - repeatAfterMiles) / repeatEveryMiles);
    current = repeatAfterMiles + cycles * repeatEveryMiles;
    if (current !== miles) {
      previous = current;
      current += repeatEveryMiles;
    } else {
      previous = current - repeatEveryMiles;
    }
  } else {
    previous = intervals.filter(interval => interval < miles).at(-1);
    current = intervals.find(interval => interval >= miles);
  }

  const result = [previous, current];
  if (current === miles) {
    const next = intervals.find(interval => interval > miles) ??
      (miles > repeatAfterMiles ? miles + repeatEveryMiles
        : miles >= repeatAfterMiles ? repeatAfterMiles + repeatEveryMiles : undefined);
    if (next !== undefined) result.push(next);
  }
  return result.filter(interval => interval !== undefined);
}

function distanceTaskMilestones(task, schedule, profile, vicinityMiles) {
  if (!task.repeatDistanceModelCodes?.includes(profile.modelCode || profile.code)) {
    return [serviceIntervalsAround(task.miles, schedule)];
  }
  const cycle = Math.floor(vicinityMiles / task.miles);
  return [cycle - 1, cycle, cycle + 1]
    .filter(number => number >= 1)
    .map(number => serviceIntervalsAround(number * task.miles, schedule));
}

export function distanceTasksForOdometer(schedule, odometerMiles, profile) {
  if (!scheduleReady(profile) || !Number.isFinite(odometerMiles)) return [];
  schedule = scheduleForProfile(schedule, profile);
  const intervals = schedule.intervalsMiles;
  const repeatEveryMiles = schedule.repeatEveryMiles ?? intervals.at(-1) - intervals.at(-2);
  return schedule.timeOrDistance.filter(task => {
    if (!task.miles || !taskApplies(task, profile)) return false;
    return distanceTaskMilestones(task, schedule, profile, odometerMiles).some(milestones =>
      milestones.length && odometerMiles >= milestones[0] - repeatEveryMiles &&
      odometerMiles <= milestones.at(-1));
  });
}

export function distanceTasksForInterval(schedule, targetMiles, profile) {
  schedule = scheduleForProfile(schedule, profile);
  if (!scheduleReady(profile) ||
      (schedule.coverage?.throughMiles !== undefined && targetMiles > schedule.coverage.throughMiles)) return [];
  return schedule.timeOrDistance.filter(task => task.miles && taskApplies(task, profile) &&
    distanceTaskMilestones(task, schedule, profile, targetMiles).some(milestones => milestones.includes(targetMiles)));
}

export function checklistTasksForInterval(schedule, targetMiles, profile, odometerMiles) {
  schedule = scheduleForProfile(schedule, profile);
  const scheduledTasks = targetMiles === null ? [] : tasksForInterval(schedule, targetMiles, profile);
  if (!scheduleReady(profile)) return [];

  const taskIds = new Set();
  const checklistTasks = [];
  const addTask = task => {
    if (!taskIds.has(task.id)) {
      taskIds.add(task.id);
      checklistTasks.push(task);
    }
  };

  scheduledTasks.forEach(addTask);
  annualTasksForProfile(schedule, profile).forEach(addTask);
  if (targetMiles === null) {
    distanceTasksForOdometer(schedule, odometerMiles, profile).forEach(addTask);
  }
  schedule.timeOrDistance.filter(task => taskApplies(task, profile) &&
    (targetMiles === null
      ? !task.miles || task.whicheverFirst
      : !task.miles || task.whicheverFirst || distanceTaskMilestones(task, schedule, profile, targetMiles).some(milestones => milestones.includes(targetMiles))))
    .forEach(addTask);
  return checklistTasks;
}
