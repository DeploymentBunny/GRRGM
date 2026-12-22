export const MOTORCYCLE_INFORMATION_GROUPS = [
  { id: 'engine', label: 'Engine', overviewLabels: ['Engine configuration', 'Engine displacement', 'Bore × stroke', 'Compression ratio', 'Maximum engine torque'], topicIds: [] },
  { id: 'fuel', label: 'Fuel', overviewLabels: ['Fuel tank capacity', 'Fuel reserve'], topicIds: [] },
  { id: 'dimensions-weight', label: 'Dimensions and Weight', overviewLabels: ['Dry weight', 'GVWR', 'Front GAWR', 'Rear GAWR', 'Wheelbase', 'Overall length', 'Overall width', 'Overall height', 'Ground clearance', 'Seat height'], topicIds: [] },
  { id: 'tires', label: 'Tires', overviewLabels: [], topicIds: ['tires', 'front-tire-pressure', 'rear-tire-pressure'] },
  { id: 'engine-oil', label: 'Engine Oil', overviewLabels: [], topicIds: ['engine-oil'] },
  { id: 'primary', label: 'Primary Chaincase', overviewLabels: [], topicIds: ['primary-lube', 'primary-lubricant'] },
  { id: 'transmission', label: 'Transmission', overviewLabels: [], topicIds: ['transmission-lube', 'transmission-lubricant'] },
  { id: 'spark-plugs', label: 'Spark Plugs', overviewLabels: [], topicIds: ['spark-plugs'] },
  { id: 'brakes', label: 'Brakes', overviewLabels: [], topicIds: ['brakes'] },
  { id: 'coolant', label: 'Coolant', overviewLabels: [], topicIds: ['engine-coolant'] },
  { id: 'controls', label: 'Controls', overviewLabels: [], topicIds: ['controls'] }
];

export function specificationsForTask(data, model, taskId) {
  const isReviewed2012Model = model?.year === 2012 &&
    model.engineFamily === 'Twin Cam' && model.code === 'FLHTCUSE7';
  if (!model || model.year !== data.year ||
      (model.engineFamily !== 'Milwaukee-Eight' && !isReviewed2012Model &&
        !(model.year === 2001 && model.engineFamily === 'Evolution' && model.code === 'XL1200C'))) return null;
  if (data.excludedTaskIds.includes(taskId)) return null;
  const topic = data.topics.find(item => item.taskIds.includes(taskId));
  if (!topic) return { notice: 'No model-specific specifications have been verified for this action. Consult the correct official service manual.', fields: [] };
  return {
    notice: topic.notice,
    fields: topic.fields.map(label => ({
      label,
      entries: data.entries.filter(entry => entry.topicId === topic.id && entry.field === label && entry.modelCodes.includes(model.code))
    }))
  };
}
