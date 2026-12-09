import { normalizeInterval } from './distance.js';

export function selectSchedule(profile, baseline, schedule2017, schedule2018) {
  if (Number(profile?.year) === 2017) return schedule2017;
  if (schedule2018.coverage.years.includes(Number(profile?.year))) return schedule2018;
  return baseline;
}

export function scheduleReady(profile) {
  const year = Number(profile?.year);
  if (![2017, 2018, 2019].includes(year)) return true;
  const families = ['Touring', 'Police Touring', 'Trike', 'CVO Touring'];
  if (year !== 2017) families.push('Softail');
  if (!families.includes(profile.family)) return false;
  const variants = year !== 2017 ? ['FLHTKSE', 'FLHXSE', 'FLTRXSE'] : ['FLHTKSE', 'FLHXSE'];
  return profile.family !== 'CVO Touring' || variants.includes(profile.scheduleVariant);
}

export function taskApplies(task, profile) {
  if (!profile) return !task.requires && !task.families && !task.variants;
  if (task.requires === 'spokedWheels' && !profile.spokedWheels) return false;
  if (task.requires === 'liquidCooling' && !profile.cooling.startsWith('Twin-Cooled')) return false;
  if (task.families && !task.families.includes(profile.family)) return false;
  if (task.variants && !task.variants.includes(profile.scheduleVariant)) return false;
  return true;
}

export function tasksForInterval(schedule, targetMiles, profile) {
  if (!scheduleReady(profile)) return [];
  const normalized = normalizeInterval(targetMiles, schedule);
  return schedule.tasks.filter(task => taskApplies(task, profile) &&
    (task.intervals === 'all' || (task.repeatEveryMiles && targetMiles >= task.repeatFromMiles
      ? (targetMiles - task.repeatFromMiles) % task.repeatEveryMiles === 0
      : task.intervals.includes(normalized))));
}
