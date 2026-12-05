export type GrowthStage = 'seedling' | 'young' | 'mature';

export function getPlantGrowth(careDays: number, demoMode = false) {
  if (!Number.isSafeInteger(careDays) || careDays < 0) {
    throw new RangeError('Care days must be a nonnegative whole number.');
  }

  const youngAt = demoMode ? 2 : 3;
  const matureAt = demoMode ? 3 : 7;
  const stage: GrowthStage = careDays >= matureAt ? 'mature' : careDays >= youngAt ? 'young' : 'seedling';
  const label = stage === 'mature' ? 'Mature' : stage === 'young' ? 'Young' : 'Seedling';
  const daysToNextStage = stage === 'mature' ? 0 : (stage === 'young' ? matureAt : youngAt) - careDays;
  const unit = demoMode ? (daysToNextStage === 1 ? 'watering' : 'waterings')
    : (daysToNextStage === 1 ? 'care day' : 'care days');
  const progressText = stage === 'mature'
    ? `Fully grown! ${demoMode ? 'Watering' : 'Daily care'} still earns coins.`
    : `${daysToNextStage} more ${unit} until ${stage === 'young' ? 'mature' : 'young'}.`;

  return { stage, label, progressText };
}
