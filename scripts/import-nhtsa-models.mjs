import { readFile, writeFile } from 'node:fs/promises';
import { isExcludedSpecialModel } from '../js/models.js';

const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url), 'utf8'));
const years = {};
for (const year of catalog.years) {
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/harley-davidson/modelyear/${year}?format=json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`NHTSA ${year}: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.Results) || data.Count !== data.Results.length || !data.Results.length) {
    throw new Error(`NHTSA ${year}: missing or incomplete results`);
  }
  const ids = new Set();
  years[year] = data.Results.map(item => {
    if (item.Make_ID !== 3888 || !Number.isInteger(item.Model_ID) || !item.Model_Name?.trim() || ids.has(item.Model_ID)) {
      throw new Error(`NHTSA ${year}: invalid or duplicate model`);
    }
    ids.add(item.Model_ID);
    return { id: item.Model_ID, name: item.Model_Name.trim() };
  }).filter(model => !isExcludedSpecialModel(model)).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  if (!years[year].length) throw new Error(`NHTSA ${year}: no supported candidate names`);
  console.log(`${year}: ${years[year].length} candidate names`);
}
const output = { sourceId: 'nhtsa-model-names', retrieved: new Date().toISOString().slice(0, 10), years };
await writeFile(new URL('../data/nhtsa-models.json', import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
