export const KM_PER_MILE = 1.609344;

export function toKm(value, unit) {
  return unit === 'mi' ? value * KM_PER_MILE : value;
}

export function fromKm(km, unit) {
  return unit === 'mi' ? km / KM_PER_MILE : km;
}

export function serviceIntervals(odometerKm, schedule) {
  const miles = fromKm(odometerKm, 'mi') + 1e-9;
  const index = schedule.intervalsMiles.findIndex(interval => interval > miles);
  if (index !== -1) return { previous: index ? schedule.intervalsMiles[index - 1] : null, next: schedule.intervalsMiles[index] };
  if (schedule.coverage?.throughMiles !== undefined) return { previous: schedule.coverage.throughMiles, next: null };
  const previous = schedule.repeatAfterMiles + Math.floor((miles - schedule.repeatAfterMiles) / schedule.repeatEveryMiles) * schedule.repeatEveryMiles;
  return { previous, next: previous + schedule.repeatEveryMiles };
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
