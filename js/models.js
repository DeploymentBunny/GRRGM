export function isExcludedSpecialModel(model) {
  return /^(?:FLHP|FLHTP)$/i.test(model.code || '') ||
    /\b(?:shrine|fire[ -]?fighter|peace[ -]+officer|police)\b/i.test(`${model.name || ''} ${model.code || ''} ${model.family || ''}`);
}

export function modelsForYear(catalog, year) {
  return catalog.models.filter(model => model.year === Number(year));
}

export function findModel(catalog, year, code) {
  return modelsForYear(catalog, year).find(model => model.code === code) || null;
}

export function candidatesForYear(candidates, year) {
  return candidates.years[String(year)] || [];
}

export function findCandidate(candidates, year, value) {
  return candidatesForYear(candidates, year).find(model => `nhtsa:${model.id}` === value) || null;
}

export function profileModel(catalog, profile) {
  if (!profile || !catalog) return null;
  const model = findModel(catalog, profile.year, profile.modelCode);
  if (!model) return null;
  if (profile.family !== model.family || profile.scheduleVariant !== model.scheduleVariant ||
      profile.engineFamily !== model.engineFamily ||
      profile.engine !== model.engine || profile.cooling !== model.cooling || profile.clutch !== model.clutch) return null;
  return model;
}
