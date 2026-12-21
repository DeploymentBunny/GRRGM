export const KM_PER_MILE = 1.609344;
export const SERVICE_WINDOW_MILES = 100;

export function toKm(value, unit) {
  return unit === 'mi' ? value * KM_PER_MILE : value;
}

export function fromKm(km, unit) {
  return unit === 'mi' ? km / KM_PER_MILE : km;
}

export function serviceIntervals(odometerKm, schedule) {
  const miles = fromKm(odometerKm, 'mi');
  const index = schedule.intervalsMiles.findIndex(interval => interval > miles);
  let previous;
  let next;
  if (index !== -1) {
    previous = index ? schedule.intervalsMiles[index - 1] : null;
    next = schedule.intervalsMiles[index];
  } else if (schedule.coverage?.throughMiles !== undefined) {
    previous = schedule.coverage.throughMiles;
    next = null;
  } else {
    previous = schedule.repeatAfterMiles + Math.floor((miles - schedule.repeatAfterMiles) / schedule.repeatEveryMiles) * schedule.repeatEveryMiles;
    next = previous + schedule.repeatEveryMiles;
  }

  const current = [previous, next].find(interval => interval !== null && Math.abs(miles - interval) <= SERVICE_WINDOW_MILES + 1e-9);
  if (current === undefined) return { previous, next };

  const currentIndex = schedule.intervalsMiles.indexOf(current);
  const previousCurrent = currentIndex > 0
    ? schedule.intervalsMiles[currentIndex - 1]
    : currentIndex === -1 && schedule.repeatEveryMiles
      ? current - schedule.repeatEveryMiles
      : null;
  return { previous: previousCurrent, next: current };
}

export function normalizeInterval(miles, schedule) {
  if (schedule.coverage?.throughMiles !== undefined) return miles;
  if (miles <= schedule.repeatAfterMiles) return miles;
  const cycleLength = schedule.repeatAfterMiles - schedule.repeatFromMiles + schedule.repeatEveryMiles;
  return schedule.repeatFromMiles + ((miles - schedule.repeatAfterMiles - schedule.repeatEveryMiles) % cycleLength);
}

export function migrateChecklist(checklist) {
  if (!checklist || checklist.targetMiles !== undefined) return checklist;
  const km = checklist.targetKm;
  if (km !== 1600 && (!Number.isInteger(km) || km < 8000 || km % 8000 !== 0)) return checklist;
  const { targetKm, ...rest } = checklist;
  return { ...rest, targetMiles: km === 1600 ? 1000 : km / 8000 * 5000 };
}
