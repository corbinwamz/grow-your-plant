import type { GardenSave, OwnedPlant, WateringResult } from '../types/garden';

export const GARDEN_STORAGE_KEY = 'plant-pal:garden:v2';
export const LEGACY_GARDEN_STORAGE_KEY = 'plant-pal:garden:v1';
export const LEGACY_WATERING_KEY = 'plant-pal:last-watered:v1';
export const DAILY_CARE_COINS = 10;
// Set false to restore daily care and the normal growth thresholds.
export const DEMO_MODE = true;
export const DEMO_WATERING_INTERVAL_MS = 5_000;
export const PLANT_SHOP = [
  { id: 'pothos-seedling', speciesId: 'pothos', name: 'Golden pothos', price: 30 },
] as const;

type LegacyPlant = Omit<OwnedPlant, 'lastCareDay'>;
type KeyValueStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export function getLocalCareDay(date: Date): string {
  const year = date.getFullYear();
  if (!Number.isFinite(date.getTime()) || year < 0 || year > 9999) {
    throw new RangeError('A valid calendar date is required.');
  }
  return [String(year).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function canCareOnDay(plant: Pick<OwnedPlant, 'lastCareDay'>, day: string): boolean {
  // A day in the past must not undo a recorded care day or create another reward.
  return plant.lastCareDay === null || day > plant.lastCareDay;
}

export function getCareStatus(
  plant: Pick<OwnedPlant, 'lastCareDay' | 'lastWatered'>,
  date: Date,
  demoMode = false,
) {
  const day = getLocalCareDay(date);
  if (!demoMode) return { canWater: canCareOnDay(plant, day), secondsRemaining: 0 };
  const remaining = plant.lastWatered === null ? 0
    : Math.max(0, new Date(plant.lastWatered).getTime() + DEMO_WATERING_INTERVAL_MS - date.getTime());
  return { canWater: remaining === 0, secondsRemaining: Math.ceil(remaining / 1000) };
}

function isSavedDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

function isCareDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLegacyPlant(value: unknown): value is LegacyPlant {
  return (
    isRecord(value) &&
    typeof value.id === 'string' && value.id.trim().length > 0 &&
    value.speciesId === 'pothos' &&
    typeof value.name === 'string' && value.name.trim().length > 0 &&
    (value.lastWatered === null || isSavedDate(value.lastWatered)) &&
    typeof value.careDays === 'number' && Number.isSafeInteger(value.careDays) &&
    value.careDays >= 0
  );
}

function isOwnedPlant(value: unknown): value is OwnedPlant {
  if (!isRecord(value)) return false;
  const careDay = value.lastCareDay;
  return isLegacyPlant(value) &&
    (value.lastWatered === null ? careDay === null : isCareDay(careDay));
}

export function createStarterGarden(legacyWatering: string | null = null): GardenSave {
  const lastWatered = isSavedDate(legacyWatering) ? legacyWatering : null;
  return {
    version: 2,
    coins: 30,
    selectedPlantId: 'starter-pothos',
    plants: [{
      id: 'starter-pothos',
      speciesId: 'pothos',
      name: 'Golden pothos',
      lastWatered,
      lastCareDay: lastWatered ? getLocalCareDay(new Date(lastWatered)) : null,
      // The original timestamp proves one care day, not the full earlier history.
      careDays: lastWatered ? 1 : 0,
    }],
  };
}

function parseBaseGarden(savedValue: string, expectedVersion: 1 | 2) {
  const value: unknown = JSON.parse(savedValue);
  if (
    !isRecord(value) || value.version !== expectedVersion ||
    typeof value.coins !== 'number' || !Number.isSafeInteger(value.coins) || value.coins < 0 ||
    !Array.isArray(value.plants) || value.plants.length === 0 ||
    !value.plants.every(isLegacyPlant)
  ) {
    throw new Error('The saved plant collection could not be read.');
  }

  const plants = value.plants;
  if (new Set(plants.map((plant) => plant.id)).size !== plants.length) {
    throw new Error('The saved plant collection contains duplicate plant IDs.');
  }
  const selectedPlant = plants.find((plant) => plant.id === value.selectedPlantId);
  return { coins: value.coins, plants, selectedPlantId: selectedPlant?.id ?? plants[0].id };
}

export function parseGardenSave(savedValue: string): GardenSave {
  const garden = parseBaseGarden(savedValue, 2);
  const plants = garden.plants;
  if (!plants.every(isOwnedPlant)) throw new Error('The saved care days could not be read.');
  return { ...garden, version: 2, plants };
}

function migrateLegacyGarden(savedValue: string): GardenSave {
  const garden = parseBaseGarden(savedValue, 1);
  return {
    ...garden,
    version: 2,
    plants: garden.plants.map((plant) => ({
      ...plant,
      lastCareDay: plant.lastWatered ? getLocalCareDay(new Date(plant.lastWatered)) : null,
    })),
  };
}

export function createGardenStorage(storage: KeyValueStorage, { demoMode = false } = {}) {
  let pending: Promise<void> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.then(() => undefined, () => undefined);
    return result;
  }

  async function readGarden(): Promise<GardenSave> {
    const savedValue = await storage.getItem(GARDEN_STORAGE_KEY);
    if (savedValue !== null) return parseGardenSave(savedValue);

    const legacyGarden = await storage.getItem(LEGACY_GARDEN_STORAGE_KEY);
    const garden = legacyGarden !== null
      ? migrateLegacyGarden(legacyGarden)
      : createStarterGarden(await storage.getItem(LEGACY_WATERING_KEY));
    await storage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(garden));
    // Keep both older save formats as backups; never replace an unreadable save with a fresh wallet.
    return garden;
  }

  return {
    loadGarden: () => enqueue(readGarden),

    buyPlant: (productId: string) => enqueue(async () => {
      const product = PLANT_SHOP.find((item) => item.id === productId);
      if (!product) throw new Error('This plant is not available in the shop.');
      const garden = await readGarden();
      if (garden.coins < product.price) throw new Error('Not enough coins to buy this plant.');

      // IDs remain distinct even when several plants have the same species and name.
      let number = garden.plants.length + 1;
      while (garden.plants.some((plant) => plant.id === `${product.speciesId}-${number}`)) {
        number += 1;
      }
      const plant: OwnedPlant = {
        id: `${product.speciesId}-${number}`,
        speciesId: product.speciesId,
        name: `${product.name} ${number}`,
        lastWatered: null,
        lastCareDay: null,
        careDays: 0,
      };
      const updatedGarden: GardenSave = {
        ...garden,
        coins: garden.coins - product.price,
        selectedPlantId: plant.id,
        plants: [...garden.plants, plant],
      };
      // The payment and new plant are one save: either both succeed or neither does.
      await storage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(updatedGarden));
      return { garden: updatedGarden, plantId: plant.id };
    }),

    selectPlant: (plantId: string) => enqueue(async () => {
      const garden = await readGarden();
      if (!garden.plants.some((plant) => plant.id === plantId)) {
        throw new Error('This plant is not in your collection.');
      }
      const selectedGarden = { ...garden, selectedPlantId: plantId };
      await storage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(selectedGarden));
      return selectedGarden;
    }),

    recordPlantWatering: (plantId: string, date: Date): Promise<WateringResult> => enqueue(async () => {
      const garden = await readGarden();
      const plant = garden.plants.find((ownedPlant) => ownedPlant.id === plantId);
      if (!plant) throw new Error('This plant is not in your collection.');

      const day = getLocalCareDay(date);
      if (!getCareStatus(plant, date, demoMode).canWater) return { garden, coinsEarned: 0 };

      const coins = garden.coins + DAILY_CARE_COINS;
      const careDays = plant.careDays + 1;
      if (!Number.isSafeInteger(coins) || !Number.isSafeInteger(careDays)) {
        throw new RangeError('The new progress totals would exceed the safe integer limit.');
      }
      const updatedGarden: GardenSave = {
        ...garden,
        coins,
        plants: garden.plants.map((ownedPlant) => ownedPlant.id === plantId
          ? { ...ownedPlant, lastWatered: date.toISOString(), lastCareDay: day, careDays }
          : ownedPlant),
      };
      // One write commits the coins, care-day count, and watering time together.
      await storage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(updatedGarden));
      return { garden: updatedGarden, coinsEarned: DAILY_CARE_COINS };
    }),
  };
}
