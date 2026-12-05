const assert = require('node:assert/strict');
const test = require('node:test');
const { getPlantGrowth } = require('../src/utils/plant-growth.ts');
const { createGardenStorage } = require('../src/utils/garden-save.ts');

test('growth changes at exactly 3 and 7 care days, and stays mature afterward', () => {
  for (const [days, stage] of [[0, 'seedling'], [2, 'seedling'], [3, 'young'],
    [6, 'young'], [7, 'mature'], [100, 'mature']]) {
    assert.equal(getPlantGrowth(days).stage, stage);
  }
  assert.equal(getPlantGrowth(2).progressText, '1 more care day until young.');
  assert.equal(getPlantGrowth(3).progressText, '4 more care days until mature.');
  assert.equal(getPlantGrowth(6).progressText, '1 more care day until mature.');
  assert.equal(getPlantGrowth(7).progressText, 'Fully grown! Daily care still earns coins.');
});

test('only saved daily care advances growth, and growth survives reopening', async () => {
  const values = new Map();
  const storage = {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => { values.set(key, value); },
  };
  const game = createGardenStorage(storage);
  for (let day = 1; day <= 7; day++) {
    const date = new Date(2026, 11, day, 12);
    const result = await game.recordPlantWatering('starter-pothos', date);
    const duplicate = await game.recordPlantWatering('starter-pothos', date);
    assert.equal(result.garden.plants[0].careDays, day);
    assert.equal(duplicate.garden.plants[0].careDays, day);
    const restored = await createGardenStorage(storage).loadGarden();
    assert.equal(getPlantGrowth(restored.plants[0].careDays).stage,
      day >= 7 ? 'mature' : day >= 3 ? 'young' : 'seedling');
  }
  const eighthDay = await game.recordPlantWatering('starter-pothos', new Date(2026, 11, 8, 12));
  assert.equal(eighthDay.coinsEarned, 10);
  assert.equal(getPlantGrowth(eighthDay.garden.plants[0].careDays).stage, 'mature');
});
