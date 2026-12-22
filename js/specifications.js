export const MOTORCYCLE_INFORMATION_GROUPS = [
  { id: 'engine', label: 'Engine', overviewLabels: ['Engine configuration', 'Engine displacement', 'Bore × stroke', 'Compression ratio', 'Maximum engine torque'], topicIds: [] },
  { id: 'fuel', label: 'Fuel', overviewLabels: ['Fuel tank capacity', 'Fuel reserve', 'Low fuel warning'], topicIds: [] },
  { id: 'dimensions-weight', label: 'Dimensions and Weight', overviewLabels: ['Dry weight', 'Running weight', 'Maximum running weight', 'Maximum additional weight', 'GVWR', 'Front GAWR', 'Rear GAWR', 'Wheelbase', 'Overall length', 'Overall width', 'Overall height', 'Ground clearance', 'Seat height'], topicIds: [] },
  { id: 'tires', label: 'Tires', overviewLabels: [], topicIds: ['tires', 'front-tire-pressure', 'rear-tire-pressure'] },
  { id: 'engine-oil', label: 'Engine Oil', overviewLabels: [], topicIds: ['engine-oil'] },
  { id: 'primary', label: 'Primary Chaincase', overviewLabels: [], topicIds: ['primary-lube', 'primary-lubricant'] },
  { id: 'transmission', label: 'Transmission', overviewLabels: [], topicIds: ['transmission-lube', 'transmission-lubricant'] },
  { id: 'spark-plugs', label: 'Spark Plugs', overviewLabels: [], topicIds: ['spark-plugs'] },
  { id: 'brakes', label: 'Brakes', overviewLabels: [], topicIds: ['brakes'] },
  { id: 'coolant', label: 'Coolant', overviewLabels: [], topicIds: ['engine-coolant'] },
  { id: 'controls', label: 'Controls', overviewLabels: [], topicIds: ['controls'] }
];

function supportsSpecifications(data, model) {
  const isReviewed2012Model = model?.year === 2012 &&
    model.engineFamily === 'Twin Cam' && model.code === 'FLHTCUSE7';
  const isReviewed2027Model = model?.year === 2027 &&
    model.engineFamily === 'Not sure' && ['FLTRX', 'FLHXL', 'FLHRXST', 'FLTRXL', 'FLHX', 'FLHXST', 'FLTRXST'].includes(model.code);
  if (model?.year === 2027) return Boolean(data?.year === 2027 && (
    isReviewed2027Model && model.family === 'Touring' ||
    model.engineFamily === 'Milwaukee-Eight' && (
      model.family === 'CVO Touring' && ['FLHXLSE', 'FLTRXSE', 'FLTRXSTSE'].includes(model.code) ||
      model.family === 'CVO Trike' && model.code === 'FLHLTSE'
    )));
  return Boolean(data && model && model.year === data.year &&
    (model.engineFamily === 'Milwaukee-Eight' || isReviewed2012Model ||
      model.year === 2001 && model.engineFamily === 'Evolution' && model.code === 'XL1200C'));
}

function fieldsForTopic(data, model, topic) {
  return topic.fields.map(label => ({
    label,
    entries: data.entries.filter(entry => entry.topicId === topic.id && entry.field === label && entry.modelCodes.includes(model.code))
  }));
}

export function specificationsForGroup(data, model, group) {
  if (!supportsSpecifications(data, model)) return null;
  return {
    overview: (data.overview || []).filter(entry => group.overviewLabels.includes(entry.label) && entry.modelCodes.includes(model.code)),
    topics: data.topics.filter(topic => group.topicIds.includes(topic.id)).map(topic => ({
      notice: topic.notice,
      fields: fieldsForTopic(data, model, topic)
    }))
  };
}

export function specificationsForTask(data, model, taskId) {
  if (!supportsSpecifications(data, model)) return null;
  if (data.excludedTaskIds.includes(taskId)) return null;
  const topic = data.topics.find(item => item.taskIds.includes(taskId));
  if (!topic) return { notice: 'No model-specific specifications have been verified for this action. Consult the correct official service manual.', fields: [] };
  return {
    notice: topic.notice,
    fields: fieldsForTopic(data, model, topic)
  };
}
