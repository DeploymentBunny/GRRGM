import { normalizeInterval } from './distance.js';

export function selectSchedule(profile, baseline, schedule2017, schedule2018, schedule2023, schedule2024, schedule2025, twinCam2017, schedule2020, schedule2022, schedule2019, schedule2021) {
  if (profile?.engineFamily === 'Twin Cam') {
    if (Number(profile.year) === 2017 && profile.family === 'Dyna' && twinCam2017) return twinCam2017;
    return baseline;
  }
  if (Number(profile?.year) === 2017) return schedule2017;
  if (Number(profile?.year) === 2019 && profile.family === 'Touring' && schedule2019?.coverage.variants.includes(profile.scheduleVariant)) return schedule2019;
  if (Number(profile?.year) === 2020 && schedule2020?.coverage.families.includes(profile.family)) return schedule2020;
  if (Number(profile?.year) === 2021 && profile.family === 'Touring' && schedule2021?.coverage.variants.includes(profile.scheduleVariant)) return schedule2021;
  if (Number(profile?.year) === 2022 && schedule2022?.coverage.families.includes(profile.family) && schedule2022.coverage.variants.includes(profile.scheduleVariant)) return schedule2022;
  if (schedule2025?.coverage.years.includes(Number(profile?.year))) return schedule2025;
  if (schedule2024?.coverage.years.includes(Number(profile?.year))) return schedule2024;
  if (schedule2023?.coverage.years.includes(Number(profile?.year))) return schedule2023;
  if (schedule2018.coverage.years.includes(Number(profile?.year))) return schedule2018;
  return baseline;
}

export function scheduleReady(profile) {
  const year = Number(profile?.year);
  if (profile?.engineFamily === 'Twin Cam') {
    return year === 2017 && profile.family === 'Dyna' && ['FXDLS', 'OTHER'].includes(profile.scheduleVariant);
  }
  if (year < 2017) return false;
  if (year === 2019) return profile.family === 'Touring' && ['FLHR', 'FLHRC', 'FLHRXS', 'FLHT', 'FLHTCU', 'FLHTK', 'FLHTKL', 'FLHTK SHRINE', 'FLHX', 'FLHXS', 'FLTRU', 'FLTRX', 'FLTRXS'].includes(profile.scheduleVariant);
  if (year === 2020) return ['Touring', 'Softail'].includes(profile.family);
  if (year === 2021) return profile.family === 'Touring' && ['FLH', 'FLHR', 'FLHTK-SHRINE', 'FLHXS', 'FLHT', 'FLTRXS', 'FLHX', 'FLHRXS', 'FLHTK', 'FLTRK', 'FLTRX'].includes(profile.scheduleVariant);
  if (year === 2022) return profile.family === 'Softail' ? ['FL', 'FX'].includes(profile.scheduleVariant) : profile.family === 'Touring' && ['FLHT', 'FLHR', 'FLTR'].includes(profile.scheduleVariant);
  if (year === 2025 || year === 2024) {
    const families = ['Softail', 'Touring', 'Police Touring', 'CVO Touring', 'Trike'];
    if (!families.includes(profile.family)) return false;
    if (profile.family === 'Softail') return ['FL', 'FX'].includes(profile.scheduleVariant);
    return profile.family !== 'CVO Touring' ||
      ['FLHXSE', 'FLTRXSE', 'FLTRXSTSE'].includes(profile.scheduleVariant);
  }
  if (year === 2023) {
    const families = ['Softail', 'Touring', 'Police Touring', 'CVO Touring', 'Trike'];
    if (!families.includes(profile.family)) return false;
    return profile.family !== 'CVO Touring' ||
      ['FLHXSE', 'FLTRKSEANV', 'FLTRXSE'].includes(profile.scheduleVariant);
  }
  if (![2017, 2018].includes(year)) return false;
  const families = ['Touring', 'Police Touring', 'Trike', 'CVO Touring'];
  if (year !== 2017) families.push('Softail');
  if (!families.includes(profile.family)) return false;
  const variants = year !== 2017 ? ['FLHTKSE', 'FLHXSE', 'FLTRXSE'] : ['FLHTKSE', 'FLHXSE'];
  return profile.family !== 'CVO Touring' || variants.includes(profile.scheduleVariant);
}

export function taskApplies(task, profile) {
  if (!profile) return !task.requires && !task.families && !task.variants;
  if (task.requires === 'spokedWheels' && !profile.spokedWheels) return false;
  if (task.requires === 'liquidCooling' &&
      !profile.cooling.startsWith('Twin-Cooled') &&
      !profile.cooling.startsWith('Center-Cooled')) return false;
  if (task.families && !task.families.includes(profile.family)) return false;
  if (task.variants && !task.variants.includes(profile.scheduleVariant)) return false;
  return true;
}

export function annualTasksForProfile(schedule, profile) {
  return schedule.tasks.filter(task => task.annual && taskApplies(task, profile));
}

export function tasksForInterval(schedule, targetMiles, profile) {
  if (!scheduleReady(profile)) return [];
  if (schedule.coverage?.throughMiles !== undefined && targetMiles > schedule.coverage.throughMiles) return [];
  const normalized = normalizeInterval(targetMiles, schedule);
  return schedule.tasks.filter(task => taskApplies(task, profile) &&
    (task.intervals === 'all' || (task.repeatEveryMiles && targetMiles >= task.repeatFromMiles
      ? (targetMiles - task.repeatFromMiles) % task.repeatEveryMiles === 0
      : task.intervals.includes(normalized))));
}
