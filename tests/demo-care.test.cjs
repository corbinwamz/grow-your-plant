const assert = require('node:assert/strict');
const test = require('node:test');
const { createGardenStorage, getCareStatus } = require('../src/utils/garden-save.ts');
const { getPlantGrowth } = require('../src/utils/plant-growth.ts');

function memoryStorage() {
  const values = new Map();
  return {
    failNextWrite: false,
    async getItem(key) { return values.get(key) ?? null; },
    async setItem(key, value) {
      if (this.failNextWrite) {
        this.failNextWrite = false;
        throw new Error('Simulated storage failure');
      }
      values.set(key, value);
    },
  };
}

test('demo care unlocks at exactly five seconds and the saved cooldown survives reopening', async () => {
  const storage = memoryStorage();
  const game = createGardenStorage(storage, { demoMode: true });
  const start = new Date(2026, 11, 4, 12).getTime();
  const first = await game.recordPlantWatering('starter-pothos', new Date(start));
  assert.equal(first.coinsEarned, 10);
  assert.equal(first.garden.coins, 40);
  const reopened = createGardenStorage(storage, { demoMode: true });
  const early = await reopened.recordPlantWatering('starter-pothos', new Date(start + 4999));
  assert.equal(early.coinsEarned, 0);
  assert.deepEqual(early.garden, first.garden);
  assert.deepEqual(getCareStatus(first.garden.plants[0], new Date(start + 4001), true),
    { canWater: false, secondsRemaining: 1 });
  const second = await reopened.recordPlantWatering('starter-pothos', new Date(start + 5000));
  assert.equal(second.coinsEarned, 10);
  assert.equal(second.garden.plants[0].careDays, 2);
  assert.equal(getPlantGrowth(2, true).stage, 'young');
  const third = await reopened.recordPlantWatering('starter-pothos', new Date(start + 10000));
  assert.equal(third.garden.coins, 60);
  assert.equal(getPlantGrowth(third.garden.plants[0].careDays, true).stage, 'mature');
});

test('rapid demo taps at a cooldown boundary grant only one reward', async () => {
  const game = createGardenStorage(memoryStorage(), { demoMode: true });
  const start = new Date(2026, 11, 4, 12).getTime();
  await game.recordPlantWatering('starter-pothos', new Date(start));
  const results = await Promise.all([0, 0, 0].map(() =>
    game.recordPlantWatering('starter-pothos', new Date(start + 5000))));
  assert.equal(results.reduce((sum, result) => sum + result.coinsEarned, 0), 10);
  assert.equal((await game.loadGarden()).coins, 50);
});

test('failed demo saves can be retried, and moving the clock backward gives no reward', async () => {
  const storage = memoryStorage();
  const game = createGardenStorage(storage, { demoMode: true });
  const start = new Date(2026, 11, 4, 12).getTime();
  const first = await game.recordPlantWatering('starter-pothos', new Date(start));
  storage.failNextWrite = true;
  await assert.rejects(game.recordPlantWatering('starter-pothos', new Date(start + 5000)), /Simulated/);
  assert.deepEqual(await game.loadGarden(), first.garden);
  assert.equal((await game.recordPlantWatering('starter-pothos', new Date(start - 5000))).coinsEarned, 0);
  assert.equal((await game.recordPlantWatering('starter-pothos', new Date(start + 5000))).coinsEarned, 10);
});

test('returning to daily rules blocks another reward on a demo watering day', async () => {
  const storage = memoryStorage();
  const demo = createGardenStorage(storage, { demoMode: true });
  const start = new Date(2026, 11, 4, 12).getTime();
  await demo.recordPlantWatering('starter-pothos', new Date(start));
  await demo.recordPlantWatering('starter-pothos', new Date(start + 5000));
  const daily = createGardenStorage(storage);
  assert.equal((await daily.recordPlantWatering('starter-pothos', new Date(start + 10000))).coinsEarned, 0);
  assert.equal(getPlantGrowth(2).stage, 'seedling');
  assert.equal(getPlantGrowth(2, true).stage, 'young');
  assert.equal(getPlantGrowth(3, true).progressText, 'Fully grown! Watering still earns coins.');
});

test('crossing midnight does not shorten the demo cooldown', async () => {
  const game = createGardenStorage(memoryStorage(), { demoMode: true });
  const start = new Date(2026, 11, 4, 23, 59, 59).getTime();
  await game.recordPlantWatering('starter-pothos', new Date(start));
  assert.equal((await game.recordPlantWatering('starter-pothos', new Date(start + 2000))).coinsEarned, 0);
  assert.equal((await game.recordPlantWatering('starter-pothos', new Date(start + 5000))).coinsEarned, 10);
});
