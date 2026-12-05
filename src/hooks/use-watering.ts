import { useState } from 'react';

import { useGarden } from '@/context/garden-context';
import { DEMO_MODE, getCareStatus, DAILY_CARE_COINS } from '@/utils/garden-save';

type WateringFeedback =
  | { plantId: string; kind: 'rewarded'; coins: number; careDay: string }
  | { plantId: string; kind: 'failed' };

export function useWatering(plantId: string | undefined) {
  const { garden, careDay, now, isLoading, isSaving, loadFailed, retryLoading, waterPlant } = useGarden();
  const [feedback, setFeedback] = useState<WateringFeedback | null>(null);
  // Use the route's plant ID, not the global selection: older screens can remain in the stack.
  const selectedPlant = garden?.plants.find((plant) => plant.id === plantId) ?? null;
  const lastWatered = selectedPlant?.lastWatered ? new Date(selectedPlant.lastWatered) : null;
  const careStatus = selectedPlant !== null
    ? getCareStatus(selectedPlant, new Date(now), DEMO_MODE)
    : { canWater: false, secondsRemaining: 0 };
  const dailyCareAvailable = careStatus.canWater;
  const plantFeedback = feedback?.plantId === plantId ? feedback : null;
  const rewardCoins = plantFeedback?.kind === 'rewarded' && plantFeedback.careDay === careDay &&
    (!DEMO_MODE || !dailyCareAvailable)
    ? plantFeedback.coins : 0;

  async function recordWatering() {
    if (!selectedPlant || isLoading || isSaving || loadFailed || !dailyCareAvailable) return;
    setFeedback(null);
    try {
      const result = await waterPlant(selectedPlant.id);
      if (result !== null && result.coinsEarned > 0) {
        setFeedback({
          plantId: selectedPlant.id, kind: 'rewarded', coins: result.coinsEarned, careDay: result.careDay,
        });
      }
    } catch {
      setFeedback({ plantId: selectedPlant.id, kind: 'failed' });
    }
  }

  return {
    garden,
    selectedPlant,
    lastWatered,
    isLoading,
    isSaving,
    loadFailed,
    dailyCareAvailable,
    secondsRemaining: careStatus.secondsRemaining,
    dailyCareCoins: DAILY_CARE_COINS,
    rewardCoins,
    saveFailed: plantFeedback?.kind === 'failed',
    hasRecorded: rewardCoins > 0,
    retryLoading,
    recordWatering,
  };
}
