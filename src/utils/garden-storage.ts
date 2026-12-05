import Storage from 'expo-sqlite/kv-store';

import { createGardenStorage, DEMO_MODE } from './garden-save';

export const { loadGarden, selectPlant, recordPlantWatering, buyPlant } = createGardenStorage(Storage, {
  demoMode: DEMO_MODE,
});
