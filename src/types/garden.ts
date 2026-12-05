export type PlantSpeciesId = 'pothos';

export type OwnedPlant = {
  id: string;
  speciesId: PlantSpeciesId;
  name: string;
  lastWatered: string | null;
  lastCareDay: string | null;
  careDays: number;
};

export type GardenSave = {
  version: 2;
  coins: number;
  selectedPlantId: string;
  plants: OwnedPlant[];
};

export type WateringResult = {
  garden: GardenSave;
  coinsEarned: number;
};
