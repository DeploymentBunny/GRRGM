import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { specificationsForTask } from '../js/specifications.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const data = await read('../data/specifications-2017.json');
const data2018 = await read('../data/specifications-2018.json');
const catalog = await read('../data/catalog.json');
const schedule = await read('../data/schedules/2017-m8.json');
const schedule2018 = await read('../data/schedules/2018-m8.json');
import { scheduleReady, tasksForInterval } from '../js/schedules.js';
const models = catalog.models.filter(model => model.year === 2017 && model.engineFamily === 'Milwaukee-Eight');
for (const model of models) {
  for (const task of [...schedule.tasks, ...schedule.timeOrDistance]) {
    const details = specificationsForTask(data, model, task.id);
    if (task.id === 'forks') assert.equal(details, null, `${model.code}: ${task.id}`);
    else assert.ok(details, `${model.code}: ${task.id}`);
  }
}
const street = models.find(model => model.code === 'FLHX');
const road = models.find(model => model.code === 'FLTRX');
assert.equal(specificationsForTask(data, { ...street, year: 2018 }, 'tires'), null);
assert.equal(specificationsForTask(data, { ...street, engineFamily: 'Twin Cam' }, 'tires'), null);
assert.equal(specificationsForTask(data, null, 'tires'), null);
assert.ok(specificationsForTask(data, street, 'unknown').notice);
const fixture = { ...data, entries: [{ topicId: 'tires', field: 'Front tire pressure', modelCodes: ['FLHX'], value: 'test value' }] };
assert.equal(specificationsForTask(fixture, street, 'tires').fields[0].entries[0].value, 'test value');
assert.equal(specificationsForTask(fixture, road, 'tires').fields[0].entries.length, 0);
assert.equal(specificationsForTask(fixture, street, 'tires').fields[1].entries.length, 0);

const covered = ['FLTRX', 'FLHR', 'FLHTKL', 'FLHTCU', 'FLHRC', 'FLHXS', 'FLHX', 'FLHTK', 'FLTRU', 'FLTRXS', 'FLHRXS'];
const fieldEntries = (model, task, field) => specificationsForTask(data, model, task).fields.find(item => item.label === field).entries;
for (const code of covered) {
  const model = models.find(item => item.code === code);
  assert.ok(model, `Missing manual model ${code}`);
  for (const [task, field] of [
    ['engine-oil', 'Service fill quantity'], ['primary-lube', 'Service fill quantity'],
    ['transmission-lube', 'Service fill quantity'],
    ['tires', 'Front tire pressure'], ['tires', 'Rear tire pressure'],
    ['brakes', 'Front brake pad wear limit'], ['brakes', 'Rear brake pad wear limit']
  ]) assert.equal(fieldEntries(model, task, field).length, 1, `${code}: ${field}`);
  for (const position of ['Front', 'Rear']) {
    const pressure = fieldEntries(model, 'tires', `${position} tire pressure`)[0];
    const tire = fieldEntries(model, 'tires', `${position} tire size`)[0];
    assert.ok(tire && pressure.condition.includes(tire.value), `${code}: ${position} tire must match the reviewed pressure condition`);
  }
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    const [torque] = fieldEntries(model, task, 'Drain plug torque');
    assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)');
    assert.ok(torque.condition && torque.reference && torque.sourceId === 'hd-2017-touring-owner');
  }
  assert.equal(fieldEntries(model, 'transmission-lube', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  assert.equal(fieldEntries(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fieldEntries(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fieldEntries(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fieldEntries(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.match(fieldEntries(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(fieldEntries(model, 'controls', 'Lubricant')[0].value, 'HARLEY LUBE');
  assert.ok(!specificationsForTask(data, model, 'engine-oil').fields.some(field => field.label === 'Filter'));
}
assert.match(fieldEntries(street, 'engine-oil', 'Service fill quantity')[0].condition, /initially add 3\.8 L/i);
assert.match(fieldEntries(street, 'primary-lube', 'Service fill quantity')[0].condition, /wet fill/i);
assert.match(fieldEntries(street, 'brakes', 'Front brake pad wear limit')[0].condition, /before reaching/i);
assert.match(fieldEntries(models.find(item => item.code === 'FLHRC'), 'tires', 'Front tire pressure')[0].condition, /D402F.*laced/i);
assert.match(fieldEntries(models.find(item => item.code === 'FLHRXS'), 'tires', 'Rear tire pressure')[0].condition, /180\/55B18/);
for (const code of ['FLHTCUTG']) {
  const other = models.find(item => item.code === code);
  assert.equal(fieldEntries(other, 'engine-oil', 'Service fill quantity').length, 0, `${code} must not inherit Touring data`);
  assert.equal(fieldEntries(other, 'engine-oil', 'Drain plug torque').length, 0, `${code} must not inherit Touring torque`);
  assert.equal(fieldEntries(other, 'transmission-lube', 'Filler plug/dipstick torque').length, 0);
  assert.ok(specificationsForTask(data, other, 'spark-plugs').fields.every(field => field.entries.length === 0));
}
const cvo2017 = models.find(model => model.code === 'FLHTKSE');
const cvoSource = 'hd-2017-flhtkse-owner';
for (const [task, field] of [
  ['engine-oil', 'Service fill quantity'], ['engine-oil', 'Drain plug torque'],
  ['primary-lube', 'Service fill quantity'], ['primary-lube', 'Drain plug torque'],
  ['transmission-lube', 'Service fill quantity'], ['transmission-lube', 'Drain plug torque'],
  ['transmission-lube', 'Filler plug/dipstick torque'], ['spark-plugs', 'Spark plug torque'],
  ['brakes', 'Front brake pad wear limit'], ['brakes', 'Rear brake pad wear limit'],
  ['coolant', 'Cooling system capacity'], ['cvo-fuel-door', 'Lubricant']
]) {
  const entries = fieldEntries(cvo2017, task, field);
  assert.equal(entries.length, 1, `FLHTKSE: ${task} ${field}`);
  assert.equal(entries[0].sourceId, cvoSource);
}
for (const position of ['Front', 'Rear']) {
  const [pressure] = fieldEntries(cvo2017, 'tires', `${position} tire pressure`);
  const [tire] = fieldEntries(cvo2017, 'tires', `${position} tire size`);
  assert.equal(pressure.sourceId, cvoSource);
  assert.ok(pressure.condition.includes(tire.value));
}
assert.equal(fieldEntries(cvo2017, 'spark-plugs', 'Spark plug type').length, 0);
assert.ok(data.overview.filter(entry => entry.modelCodes.includes('FLHTKSE')).every(entry => entry.sourceId === cvoSource));
assert.ok([...data.entries, ...data.overview].filter(entry => entry.sourceId === cvoSource).every(entry => entry.modelCodes.join(',') === 'FLHTKSE'));
const streetCvo2017 = models.find(model => model.code === 'FLHXSE');
assert.equal(streetCvo2017.specificationCoverage, 'limited');
assert.equal(fieldEntries(streetCvo2017, 'spark-plugs', 'Spark plug torque')[0].value, '89–133 in-lb (10–15 N·m)');
assert.equal(fieldEntries(streetCvo2017, 'spark-plugs', 'Spark plug type').length, 0);
assert.equal(fieldEntries(streetCvo2017, 'engine-oil', 'Service fill quantity')[0].value, '4.5 L (4.75 US qt), including filter');
assert.equal(fieldEntries(streetCvo2017, 'engine-oil', 'Oil type and grade').length, 3);
assert.equal(fieldEntries(streetCvo2017, 'engine-oil', 'Oil type and grade')[0].sourceId, 'hd-2017-flhxse-oil');
assert.equal(fieldEntries(streetCvo2017, 'engine-oil', 'Drain plug torque').length, 0);
assert.equal(fieldEntries(streetCvo2017, 'primary-lube', 'Service fill quantity').length, 0);
assert.match(fieldEntries(streetCvo2017, 'primary-lube', 'Dry fill quantity')[0].condition, /Dry fill only/);
assert.equal(fieldEntries(streetCvo2017, 'tires', 'Rear tire size')[0].value, 'Dunlop D407 180/55B18 M/C 80H');
assert.equal(fieldEntries(streetCvo2017, 'brakes', 'Front brake pad wear limit').length, 0);
assert.equal(fieldEntries(streetCvo2017, 'transmission-lube', 'Filler plug/dipstick torque').length, 0);
for (const position of ['Front', 'Rear']) {
  const [pressure] = fieldEntries(streetCvo2017, 'tires', `${position} tire pressure`);
  const [tire] = fieldEntries(streetCvo2017, 'tires', `${position} tire size`);
  assert.ok(pressure.condition.includes(tire.value));
  assert.match(pressure.condition, /Cold at 20 °C/);
}
assert.ok([...data.entries, ...data.overview].filter(entry => entry.sourceId.startsWith('hd-2017-flhxse-')).every(entry => entry.modelCodes.join(',') === 'FLHXSE'));
const covered2018 = ['FLHR', 'FLHXS', 'FLHTCU', 'FLTRXS', 'FLHRC', 'FLHRXS', 'FLHX', 'FLHTK ANV', 'FLHTK', 'FLTRU', 'FLHX ANV', 'FLTRX', 'FLHXS ANX', 'FLHTKL'];
const fields2018 = (model, task, field) => specificationsForTask(data2018, model, task).fields.find(item => item.label === field).entries;
for (const code of covered2018) {
  const model = catalog.models.find(item => item.year === 2018 && item.code === code);
  assert.ok(model, `Missing 2018 manual model ${code}`);
  assert.equal(model.family, 'Touring');
  assert.ok(scheduleReady(model));
  assert.ok(tasksForInterval(schedule2018, 1000, model).some(task => task.id === 'engine-oil'));
  assert.ok(tasksForInterval(schedule2018, 20000, model).some(task => task.id === 'transmission-lube'));
  assert.equal(specificationsForTask(data2018, model, 'forks'), null);
  assert.equal(fields2018(model, 'spark-plugs', 'Spark plug type').length, 0);
  assert.equal(fields2018(model, 'spark-plugs', 'Spark plug size')[0].value, '10 mm');
  assert.equal(fields2018(model, 'spark-plugs', 'Spark plug gap')[0].value, '0.031–0.035 in (0.80–0.90 mm)');
  assert.equal(fields2018(model, 'spark-plugs', 'Spark plug torque')[0].value, '84–108 in-lb (9.5–12.2 N·m)');
  assert.match(fields2018(model, 'engine-oil', 'Cold-weather service')[0].condition, /less than 15 mi/);
  assert.equal(fields2018(model, 'controls', 'Lubricant')[0].value, 'HARLEY LUBE');
  for (const task of ['engine-oil', 'primary-lube', 'transmission-lube']) {
    assert.equal(fields2018(model, task, 'Service fill quantity').length, 1, `${code}: ${task}`);
    const [torque] = fields2018(model, task, 'Drain plug torque');
    assert.equal(torque.value, '19–28.5 N·m (14–21 ft-lb)');
    assert.match(torque.condition, /new O-ring/i);
    assert.equal(torque.sourceId, 'hd-2018-touring-owner');
  }
  assert.equal(fields2018(model, 'transmission-lube', 'Filler plug/dipstick torque')[0].value, '2.8–8.5 N·m (25–75 in-lb)');
  assert.equal(fields2018(model, 'brakes', 'Front brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  assert.equal(fields2018(model, 'brakes', 'Rear brake pad wear limit')[0].value, '0.4 mm (0.016 in) friction material minimum');
  for (const field of ['Front tire pressure', 'Rear tire pressure']) {
    const entries = fields2018(model, 'tires', field);
    assert.equal(entries.length, ['FLHTK ANV', 'FLHX ANV', 'FLHXS ANX'].includes(code) ? 0 : 1, `${code}: ${field}`);
  }
}
for (const [code, tire] of [['FLHXS', '180/55B18'], ['FLTRXS', '180/55B18'], ['FLHX', '180/65B16']]) {
  const model = catalog.models.find(item => item.year === 2018 && item.code === code);
  assert.match(fields2018(model, 'tires', 'Rear tire pressure')[0].condition, new RegExp(tire));
}
for (const code of covered2018) {
  const model = catalog.models.find(item => item.year === 2018 && item.code === code);
  for (const position of ['Front', 'Rear']) {
    const [pressure] = fields2018(model, 'tires', `${position} tire pressure`);
    const [tire] = fields2018(model, 'tires', `${position} tire size`);
    if (pressure) assert.ok(tire && pressure.condition.includes(tire.value), `${code}: ${position} tire must match the reviewed pressure condition`);
    else assert.equal(tire, undefined, `${code}: ${position} tire must remain unverified`);
  }
}
for (const code of ['FLHTCUTG', 'FLHXSE', 'FLHC']) {
  const model = catalog.models.find(item => item.year === 2018 && item.code === code);
  assert.equal(fields2018(model, 'engine-oil', 'Service fill quantity').length, 0, `${code} must not inherit Touring data`);
  assert.equal(fields2018(model, 'engine-oil', 'Drain plug torque').length, 0);
  assert.ok(specificationsForTask(data2018, model, 'spark-plugs').fields.every(field => field.entries.length === 0));
}
assert.equal(specificationsForTask(data2018, street, 'tires'), null);
console.log('2017 specification scoping and missing-data tests passed.');
console.log('2018 Touring specification and schedule scoping tests passed.');
