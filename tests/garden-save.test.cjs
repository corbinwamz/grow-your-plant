const assert = require('node:assert/strict');
const test = require('node:test');

// Use a known local timezone to cover calendar boundaries and daylight-saving changes.
process.env.TZ = 'America/Denver';

const {
  GARDEN_STORAGE_KEY,
  LEGACY_GARDEN_STORAGE_KEY,
  LEGACY_WATERING_KEY,
  getLocalCareDay,
  createGardenStorage,
  createStarterGarden,
} = require('../src/utils/garden-save.ts');

function memoryStorage(entries = []) {
  const storage = {
    values: new Map(entries),
    failNextWrite: false,
    async getItem(key) {
      return storage.values.get(key) ?? null;
    },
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

function twoPlantGarden() {
  const garden = createStarterGarden();
  garden.coins = 17;
  garden.plants.push({
    id: 'second-pothos', speciesId: 'pothos', name: 'Little leaf',
    lastWatered: null, lastCareDay: null, careDays: 0,
  });
  garden.selectedPlantId = 'second-pothos';
  return garden;
}

test('a new collection starts with one plant and 30 coins, granted only once', async () => {
  const storage = memoryStorage();
  const garden = await createGardenStorage(storage).loadGarden();
  assert.equal(garden.coins, 30);
  assert.equal(garden.plants.length, 1);
  assert.equal(garden.plants[0].lastWatered, null);
  assert.equal(garden.plants[0].careDays, 0);
  assert.equal(garden.selectedPlantId, garden.plants[0].id);

  garden.coins = 4;
  storage.values.set(GARDEN_STORAGE_KEY, JSON.stringify(garden));
  assert.equal((await createGardenStorage(storage).loadGarden()).coins, 4);
});

test('migration preserves the existing watering time and the original save', async () => {
  const previousDate = '2026-11-28T22:34:21.000Z';
  const storage = memoryStorage([[LEGACY_WATERING_KEY, previousDate]]);
  const garden = await createGardenStorage(storage).loadGarden();
  assert.equal(garden.plants[0].lastWatered, previousDate);
  assert.equal(garden.plants[0].careDays, 1);
  assert.equal(storage.values.get(LEGACY_WATERING_KEY), previousDate);

  storage.values.set(LEGACY_WATERING_KEY, '2026-11-29T00:00:00.000Z');
  assert.deepEqual(await createGardenStorage(storage).loadGarden(), garden);
});

test('an invalid legacy date is treated as no recorded watering', async () => {
  const storage = memoryStorage([[LEGACY_WATERING_KEY, 'not a date']]);
  assert.equal((await createGardenStorage(storage).loadGarden()).plants[0].lastWatered, null);
});

test('a failed migration leaves the old record intact and can be retried', async () => {
  const previousDate = '2026-11-28T22:34:21.000Z';
  const storage = memoryStorage([[LEGACY_WATERING_KEY, previousDate]]);
  storage.failNextWrite = true;
  const gardenStorage = createGardenStorage(storage);
  await assert.rejects(gardenStorage.loadGarden(), /Simulated storage failure/);
  assert.equal(storage.values.has(GARDEN_STORAGE_KEY), false);
  assert.equal(storage.values.get(LEGACY_WATERING_KEY), previousDate);
  assert.equal((await gardenStorage.loadGarden()).plants[0].lastWatered, previousDate);
});

test('selection persists across reloads without changing plants or coins', async () => {
  const original = twoPlantGarden();
  const storage = memoryStorage([[GARDEN_STORAGE_KEY, JSON.stringify(original)]]);
  const gardenStorage = createGardenStorage(storage);
  assert.equal((await gardenStorage.loadGarden()).selectedPlantId, 'second-pothos');
  await gardenStorage.selectPlant('starter-pothos');
  const restored = await createGardenStorage(storage).loadGarden();
  assert.equal(restored.selectedPlantId, 'starter-pothos');
  assert.equal(restored.coins, 17);
  assert.deepEqual(restored.plants, original.plants);
});

test('different plants can each earn a reward on the same day', async () => {
  const storage = memoryStorage([[GARDEN_STORAGE_KEY, JSON.stringify(twoPlantGarden())]]);
  const gardenStorage = createGardenStorage(storage);
  const firstDate = new Date('2026-11-30T10:00:00.000Z');
  const secondDate = new Date('2026-11-30T11:00:00.000Z');
  await Promise.all([
    gardenStorage.recordPlantWatering('starter-pothos', firstDate),
    gardenStorage.recordPlantWatering('second-pothos', secondDate),
  ]);
  const restored = await createGardenStorage(storage).loadGarden();
  assert.equal(restored.plants[0].lastWatered, firstDate.toISOString());
  assert.equal(restored.plants[1].lastWatered, secondDate.toISOString());
  assert.equal(restored.coins, 37);
  assert.equal(restored.plants[0].careDays, 1);
  assert.equal(restored.plants[1].careDays, 1);
  assert.equal(restored.selectedPlantId, 'second-pothos');
});

test('a failed save preserves the existing collection and does not block a retry', async () => {
  const previousSave = JSON.stringify(twoPlantGarden());
  const storage = memoryStorage([[GARDEN_STORAGE_KEY, previousSave]]);
  const gardenStorage = createGardenStorage(storage);
  const date = new Date('2026-11-30T10:00:00.000Z');
  storage.failNextWrite = true;
  await assert.rejects(gardenStorage.recordPlantWatering('starter-pothos', date));
  assert.equal(storage.values.get(GARDEN_STORAGE_KEY), previousSave);
  const saved = await gardenStorage.recordPlantWatering('starter-pothos', date);
  assert.equal(saved.garden.plants[0].lastWatered, date.toISOString());
  assert.equal(saved.garden.coins, 27);
  assert.equal(saved.garden.plants[0].careDays, 1);
  assert.equal(saved.coinsEarned, 10);
});

test('unreadable collections are preserved instead of silently replacing player progress', async () => {
  const duplicateIds = twoPlantGarden();
  duplicateIds.plants[1].id = duplicateIds.plants[0].id;
  const invalidDate = createStarterGarden();
  invalidDate.plants[0].lastWatered = 'invalid';
  const invalidSaves = [
    'not JSON',
    JSON.stringify({ ...createStarterGarden(), version: 99 }),
    JSON.stringify({ ...createStarterGarden(), coins: -1 }),
    JSON.stringify({ ...createStarterGarden(), plants: [] }),
    JSON.stringify(duplicateIds),
    JSON.stringify(invalidDate),
  ];
  for (const savedValue of invalidSaves) {
    const storage = memoryStorage([[GARDEN_STORAGE_KEY, savedValue]]);
    await assert.rejects(createGardenStorage(storage).loadGarden());
    assert.equal(storage.values.get(GARDEN_STORAGE_KEY), savedValue);
  }
});

test('a missing selected plant falls back to the first owned plant', async () => {
  const garden = twoPlantGarden();
  garden.selectedPlantId = 'missing';
  const storage = memoryStorage([[GARDEN_STORAGE_KEY, JSON.stringify(garden)]]);
  assert.equal((await createGardenStorage(storage).loadGarden()).selectedPlantId, 'starter-pothos');
});

test('unknown plant IDs cannot change the collection', async () => {
  const previousSave = JSON.stringify(twoPlantGarden());
  const storage = memoryStorage([[GARDEN_STORAGE_KEY, previousSave]]);
  const gardenStorage = createGardenStorage(storage);
  await assert.rejects(gardenStorage.selectPlant('missing'), /not in your collection/);
  await assert.rejects(gardenStorage.recordPlantWatering('missing', new Date()), /not in your collection/);
  assert.equal(storage.values.get(GARDEN_STORAGE_KEY), previousSave);
});

test('first daily watering adds 10 coins and one care day in the same save', async () => {
  const storage = memoryStorage();
  const date = new Date(2026, 11, 1, 9);
  const result = await createGardenStorage(storage).recordPlantWatering('starter-pothos', date);
  assert.equal(result.coinsEarned, 10);
  assert.equal(result.garden.coins, 40);
  assert.equal(result.garden.plants[0].careDays, 1);
  assert.equal(result.garden.plants[0].lastCareDay, '2026-12-01');
  assert.equal(result.garden.plants[0].lastWatered, date.toISOString());
  assert.deepEqual(await createGardenStorage(storage).loadGarden(), result.garden);
});

test('reopening and watering again on the same day does not award or change the timestamp', async () => {
  const storage = memoryStorage();
  const first = await createGardenStorage(storage).recordPlantWatering(
    'starter-pothos', new Date(2026, 11, 1, 9)
  );
  const savedValue = storage.values.get(GARDEN_STORAGE_KEY);
  const repeated = await createGardenStorage(storage).recordPlantWatering(
    'starter-pothos', new Date(2026, 11, 1, 18)
  );
  assert.equal(repeated.coinsEarned, 0);
  assert.deepEqual(repeated.garden, first.garden);
  assert.equal(storage.values.get(GARDEN_STORAGE_KEY), savedValue);
});

test('rapid concurrent taps on one plant grant only one daily reward', async () => {
  const storage = memoryStorage();
  const gardenStorage = createGardenStorage(storage);
  const results = await Promise.all([9, 10, 11].map((hour) =>
    gardenStorage.recordPlantWatering('starter-pothos', new Date(2026, 11, 1, hour))
  ));
  assert.equal(results.reduce((total, result) => total + result.coinsEarned, 0), 10);
  const restored = await gardenStorage.loadGarden();
  assert.equal(restored.coins, 40);
  assert.equal(restored.plants[0].careDays, 1);
  assert.equal(restored.plants[0].lastWatered, new Date(2026, 11, 1, 9).toISOString());
});

test('local midnight makes care available without waiting 24 hours', async () => {
  const gardenStorage = createGardenStorage(memoryStorage());
  await gardenStorage.recordPlantWatering('starter-pothos', new Date(2026, 11, 1, 23, 59));
  const nextDay = await gardenStorage.recordPlantWatering(
    'starter-pothos', new Date(2026, 11, 2, 0, 1)
  );
  assert.equal(nextDay.coinsEarned, 10);
  assert.equal(nextDay.garden.coins, 50);
  assert.equal(nextDay.garden.plants[0].careDays, 2);
});

test('care remains daily across a 23-hour daylight-saving day', async () => {
  const gardenStorage = createGardenStorage(memoryStorage());
  const first = new Date(2026, 2, 8, 0, 5);
  const next = new Date(2026, 2, 9, 0, 5);
  assert.equal(next.getTime() - first.getTime(), 23 * 60 * 60 * 1000);
  await gardenStorage.recordPlantWatering('starter-pothos', first);
  const result = await gardenStorage.recordPlantWatering('starter-pothos', next);
  assert.equal(result.coinsEarned, 10);
  assert.equal(result.garden.plants[0].careDays, 2);
});

test('missed days do not add care days, and earlier dates cannot create extra rewards', async () => {
  const gardenStorage = createGardenStorage(memoryStorage());
  const first = await gardenStorage.recordPlantWatering('starter-pothos', new Date(2026, 11, 2, 9));
  const earlier = await gardenStorage.recordPlantWatering('starter-pothos', new Date(2026, 11, 1, 9));
  assert.equal(earlier.coinsEarned, 0);
  assert.deepEqual(earlier.garden, first.garden);
  const later = await gardenStorage.recordPlantWatering('starter-pothos', new Date(2026, 11, 6, 9));
  assert.equal(later.garden.plants[0].careDays, 2);
  assert.equal(later.garden.coins, 50);
});

function legacyCollection() {
  const garden = twoPlantGarden();
  garden.version = 1;
  garden.plants[0].lastWatered = new Date(2026, 10, 30, 10).toISOString();
  garden.plants[0].careDays = 5;
  for (const plant of garden.plants) delete plant.lastCareDay;
  return garden;
}

test('collection migration preserves coins, selection, watering, and growth without a new grant', async () => {
  const oldGarden = legacyCollection();
  const previousSave = JSON.stringify(oldGarden);
  const storage = memoryStorage([[LEGACY_GARDEN_STORAGE_KEY, previousSave]]);
  const garden = await createGardenStorage(storage).loadGarden();
  assert.equal(garden.version, 2);
  assert.equal(garden.coins, 17);
  assert.equal(garden.selectedPlantId, 'second-pothos');
  assert.equal(garden.plants[0].careDays, 5);
  assert.equal(garden.plants[0].lastCareDay, '2026-11-30');
  assert.equal(garden.plants[0].lastWatered, oldGarden.plants[0].lastWatered);
  assert.equal(garden.plants[1].lastCareDay, null);
  assert.equal(storage.values.get(LEGACY_GARDEN_STORAGE_KEY), previousSave);
  assert.deepEqual(await createGardenStorage(storage).loadGarden(), garden);
});

test('the care day carried over from an old collection cannot be rewarded again that day', async () => {
  const storage = memoryStorage([[LEGACY_GARDEN_STORAGE_KEY, JSON.stringify(legacyCollection())]]);
  const result = await createGardenStorage(storage).recordPlantWatering(
    'starter-pothos', new Date(2026, 10, 30, 18)
  );
  assert.equal(result.coinsEarned, 0);
  assert.equal(result.garden.coins, 17);
  assert.equal(result.garden.plants[0].careDays, 5);
});

test('a failed collection migration preserves the old collection and can be retried', async () => {
  const previousSave = JSON.stringify(legacyCollection());
  const storage = memoryStorage([[LEGACY_GARDEN_STORAGE_KEY, previousSave]]);
  storage.failNextWrite = true;
  const gardenStorage = createGardenStorage(storage);
  await assert.rejects(gardenStorage.loadGarden(), /Simulated storage failure/);
  assert.equal(storage.values.has(GARDEN_STORAGE_KEY), false);
  assert.equal(storage.values.get(LEGACY_GARDEN_STORAGE_KEY), previousSave);
  assert.equal((await gardenStorage.loadGarden()).coins, 17);
});

test('an unreadable old collection never falls back to a fresh wallet', async () => {
  const storage = memoryStorage([
    [LEGACY_GARDEN_STORAGE_KEY, 'broken collection'],
    [LEGACY_WATERING_KEY, '2026-11-30T10:00:00.000Z'],
  ]);
  await assert.rejects(createGardenStorage(storage).loadGarden());
  assert.equal(storage.values.has(GARDEN_STORAGE_KEY), false);
  assert.equal(storage.values.get(LEGACY_GARDEN_STORAGE_KEY), 'broken collection');
});

test('invalid care days and missing daily markers are rejected without replacing the save', async () => {
  for (const invalidDay of ['2026-02-30', 'today', undefined]) {
    const garden = createStarterGarden('2026-11-30T10:00:00.000Z');
    garden.plants[0].lastCareDay = invalidDay;
    const previousSave = JSON.stringify(garden);
    const storage = memoryStorage([[GARDEN_STORAGE_KEY, previousSave]]);
    await assert.rejects(createGardenStorage(storage).loadGarden());
    assert.equal(storage.values.get(GARDEN_STORAGE_KEY), previousSave);
  }
});

test('invalid dates and unsafe progress totals cannot corrupt the save', async () => {
  const invalidDateStorage = memoryStorage([[GARDEN_STORAGE_KEY, JSON.stringify(createStarterGarden())]]);
  const previousSave = invalidDateStorage.values.get(GARDEN_STORAGE_KEY);
  await assert.rejects(createGardenStorage(invalidDateStorage).recordPlantWatering('starter-pothos', new Date(NaN)));
  assert.equal(invalidDateStorage.values.get(GARDEN_STORAGE_KEY), previousSave);

  for (const field of ['coins', 'careDays']) {
    const garden = createStarterGarden();
    if (field === 'coins') garden.coins = Number.MAX_SAFE_INTEGER;
    else garden.plants[0].careDays = Number.MAX_SAFE_INTEGER;
    const serialized = JSON.stringify(garden);
    const storage = memoryStorage([[GARDEN_STORAGE_KEY, serialized]]);
    await assert.rejects(createGardenStorage(storage).recordPlantWatering('starter-pothos', new Date(2026, 11, 1)));
    assert.equal(storage.values.get(GARDEN_STORAGE_KEY), serialized);
  }
});

test('local care-day keys use the phone calendar rather than the UTC date', () => {
  const lateEvening = new Date(2026, 11, 1, 23, 30);
  assert.equal(lateEvening.toISOString().slice(0, 10), '2026-12-02');
  assert.equal(getLocalCareDay(lateEvening), '2026-12-01');
});
