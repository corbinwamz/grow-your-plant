import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { GardenProvider } from '@/context/garden-context';

export default function RootLayout() {
  return (
    <GardenProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#F7F5EE' },
        }}
      />
    </GardenProvider>
  );
}
