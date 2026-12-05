import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import type { GardenSave } from '@/types/garden';
import { useCareDay } from '@/hooks/use-care-day';
import { buyPlant, loadGarden, recordPlantWatering, selectPlant } from '@/utils/garden-storage';
import { getLocalCareDay } from '@/utils/garden-save';

type GardenContextValue = {
  garden: GardenSave | null;
  careDay: string;
  now: number;
  isLoading: boolean;
  loadFailed: boolean;
  isSaving: boolean;
  retryLoading: () => void;
  choosePlant: (plantId: string) => Promise<boolean>;
  purchasePlant: (productId: string) => Promise<string | null>;
  waterPlant: (plantId: string) => Promise<{ coinsEarned: number; careDay: string } | null>;
};

const GardenContext = createContext<GardenContextValue | null>(null);

export function GardenProvider({ children }: PropsWithChildren) {
  const { careDay, now, refreshNow } = useCareDay();
  const [garden, setGarden] = useState<GardenSave | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const mutationInProgress = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function restoreGarden() {
      try {
        const savedGarden = await loadGarden();
        if (!cancelled) setGarden(savedGarden);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void restoreGarden();
    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  function retryLoading() {
    setLoadFailed(false);
    setIsLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function persistChange(operation: () => Promise<GardenSave>): Promise<boolean> {
    if (isLoading || loadFailed || mutationInProgress.current) return false;

    mutationInProgress.current = true;
    setIsSaving(true);
    try {
      const savedGarden = await operation();
      refreshNow();
      // Both screens receive the same confirmed save, including the latest watering time.
      setGarden(savedGarden);
      return true;
    } finally {
      mutationInProgress.current = false;
      setIsSaving(false);
    }
  }

  function choosePlant(plantId: string) {
    return persistChange(() => selectPlant(plantId));
  }

  async function purchasePlant(productId: string) {
    let plantId: string | null = null;
    const completed = await persistChange(async () => {
      const result = await buyPlant(productId);
      plantId = result.plantId;
      return result.garden;
    });
    return completed ? plantId : null;
  }

  async function waterPlant(plantId: string) {
    const date = new Date();
    let coinsEarned = 0;
    const completed = await persistChange(async () => {
      const result = await recordPlantWatering(plantId, date);
      coinsEarned = result.coinsEarned;
      return result.garden;
    });
    return completed ? { coinsEarned, careDay: getLocalCareDay(date) } : null;
  }

  return (
    <GardenContext.Provider value={{
      garden, careDay, now, isLoading, loadFailed, isSaving, retryLoading, choosePlant, waterPlant,
      purchasePlant,
    }}>
      {children}
    </GardenContext.Provider>
  );
}

export function useGarden() {
  const garden = useContext(GardenContext);
  if (!garden) throw new Error('useGarden must be used inside GardenProvider.');
  return garden;
}
