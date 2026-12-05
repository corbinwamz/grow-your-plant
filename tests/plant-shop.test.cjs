const assert = require('node:assert/strict');
const test = require('node:test');
const { createGardenStorage, createStarterGarden, GARDEN_STORAGE_KEY } = require('../src/utils/garden-save.ts');

function memoryStorage(garden = createStarterGarden()) {
  const storage = {
    values: new Map([[GARDEN_STORAGE_KEY, JSON.stringify(garden)]]),
    failNextWrite: false,
    async getItem(key) { return storage.values.get(key) ?? null; },
    async setItem(key, value) {
      if (storage.failNextWrite) {
        storage.failNextWrite = false;
        throw new Error('Simulated storage failure');
      }
      storage.values.set(key, value);
    },
  };
  return storage;
}

test('buying at the exact price saves the payment, seedling, and selection together', async () => {
  const storage = memoryStorage();
  const before = await createGardenStorage(storage).loadGarden();
  const result = await createGardenStorage(storage).buyPlant('pothos-seedling');
  assert.equal(result.garden.coins, 0);
  assert.equal(result.garden.plants.length, 2);
  assert.equal(result.garden.selectedPlantId, result.plantId);
  assert.deepEqual(result.garden.plants[0], before.plants[0]);
  assert.deepEqual(result.garden.plants[1], {
    id: result.plantId, speciesId: 'pothos', name: 'Golden pothos 2',
    lastWatered: null, lastCareDay: null, careDays: 0,
  });
  assert.deepEqual(await createGardenStorage(storage).loadGarden(), result.garden);
});

test('insufficient coins and unknown products leave the saved collection unchanged', async () => {
  const garden = createStarterGarden();
  garden.coins = 29;
  const storage = memoryStorage(garden);
  const before = storage.values.get(GARDEN_STORAGE_KEY);
  const game = createGardenStorage(storage);
  await assert.rejects(game.buyPlant('pothos-seedling'), /Not enough coins/);
  await assert.rejects(game.buyPlant('unknown'), /not available/);
  assert.equal(storage.values.get(GARDEN_STORAGE_KEY), before);
});

test('a failed purchase save keeps both the wallet and plants intact and allows retry', async () => {
  const storage = memoryStorage();
  const before = storage.values.get(GARDEN_STORAGE_KEY);
  const game = createGardenStorage(storage);
  storage.failNextWrite = true;
  await assert.rejects(game.buyPlant('pothos-seedling'), /Simulated/);
  assert.equal(storage.values.get(GARDEN_STORAGE_KEY), before);
  const retried = await game.buyPlant('pothos-seedling');
  assert.equal(retried.garden.coins, 0);
  assert.equal(retried.garden.plants.length, 2);
});

test('queued purchase requests cannot spend the same coins twice', async () => {
  const storage = memoryStorage();
  const game = createGardenStorage(storage);
  const results = await Promise.allSettled([
    game.buyPlant('pothos-seedling'), game.buyPlant('pothos-seedling'),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  const restored = await game.loadGarden();
  assert.equal(restored.coins, 0);
  assert.equal(restored.plants.length, 2);
});

test('multiple purchases have unique IDs, including when an old ID matches the candidate', async () => {
  const garden = createStarterGarden();
  garden.coins = 90;
  garden.plants[0].id = 'pothos-2';
  garden.selectedPlantId = 'pothos-2';
  const storage = memoryStorage(garden);
  const first = await createGardenStorage(storage).buyPlant('pothos-seedling');
  const second = await createGardenStorage(storage).buyPlant('pothos-seedling');
  assert.notEqual(first.plantId, second.plantId);
  assert.equal(new Set(second.garden.plants.map((plant) => plant.id)).size, 3);
  assert.equal(second.garden.coins, 30);
});

test('purchased plants can be selected and cared for independently after reopening', async () => {
  const storage = memoryStorage();
  const { plantId } = await createGardenStorage(storage).buyPlant('pothos-seedling');
  const game = createGardenStorage(storage);
  const selected = await game.selectPlant('starter-pothos');
  assert.equal(selected.selectedPlantId, 'starter-pothos');
  const date = new Date(2026, 11, 2, 12);
  const first = await game.recordPlantWatering(plantId, date);
  assert.equal(first.garden.plants[0].careDays, 0);
  assert.equal(first.garden.plants[1].careDays, 1);
  assert.equal(first.coinsEarned, 10);
  const second = await game.recordPlantWatering('starter-pothos', date);
  assert.equal(second.garden.coins, 20);
  assert.equal(second.garden.plants[0].careDays, 1);
  assert.equal(second.garden.plants[1].careDays, 1);
  assert.equal((await game.selectPlant(plantId)).selectedPlantId, plantId);
});
