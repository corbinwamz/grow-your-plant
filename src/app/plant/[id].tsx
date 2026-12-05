import { useLocalSearchParams } from 'expo-router';

import PlantCareScreen from '@/components/plant-care-screen';

export default function PlantRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlantCareScreen key={id} plantId={typeof id === 'string' ? id : undefined} />;
}
