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
