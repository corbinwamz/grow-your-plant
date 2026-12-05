import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLANT_SPECIES } from '@/constants/plant-species';
import { useWatering } from '@/hooks/use-watering';
import { getPlantGrowth } from '@/utils/plant-growth';
import { DEMO_MODE, DEMO_WATERING_INTERVAL_MS } from '@/utils/garden-save';

export default function PlantCareScreen({ plantId }: { plantId: string | undefined }) {
  const {
    garden,
    selectedPlant,
    lastWatered,
    isLoading,
    isSaving,
    loadFailed,
    saveFailed,
    hasRecorded,
    dailyCareAvailable,
    secondsRemaining,
    dailyCareCoins,
    rewardCoins,
    retryLoading,
    recordWatering,
  } = useWatering(plantId);
  const wateringDisabled = isLoading || isSaving || loadFailed || !dailyCareAvailable;

  function backToPlants() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (isLoading || loadFailed || !selectedPlant) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Pressable accessibilityRole="button" onPress={backToPlants} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹ My Plants</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>
            {isLoading ? 'Loading plant...' : loadFailed ? 'Could not load your plants' : 'Plant not found'}
          </Text>
          <Text style={styles.description}>
            {isLoading
              ? 'Getting your saved collection.'
              : loadFailed
                ? 'Your saved collection has not been changed. Please try again.'
                : 'This plant is not in your collection. Return to My Plants to choose another.'}
          </Text>
          {loadFailed && (
            <Pressable accessibilityRole="button" onPress={retryLoading} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const species = PLANT_SPECIES[selectedPlant.speciesId];
  const growth = getPlantGrowth(selectedPlant.careDays, DEMO_MODE);
  const artwork = species.growthImages[growth.stage];
  const plantNumber = (garden?.plants.findIndex((plant) => plant.id === selectedPlant.id) ?? 0) + 1;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to My Plants"
          onPress={backToPlants}
          style={styles.backButton}>
          <Text style={styles.backButtonText}>‹ My Plants</Text>
        </Pressable>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={[styles.eyebrow, styles.headerEyebrow]}>YOUR LITTLE GREEN CORNER</Text>
            {garden && <Text style={styles.coinBalance}>{garden.coins} coins</Text>}
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Plant Pal
          </Text>
          <Text style={styles.subtitle}>Small moments of care. A happier plant.</Text>
          {DEMO_MODE && <Text style={styles.growthStage}>
            Demo mode · water every {DEMO_WATERING_INTERVAL_MS / 1000} seconds
          </Text>}
        </View>

        <View style={styles.plantCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.eyebrow}>MEET YOUR PLANT</Text>
            <Text style={styles.plantNumber}>{String(plantNumber).padStart(2, '0')}</Text>
          </View>

          <Image
            source={artwork.image}
            style={styles.plantImage}
            contentFit="contain"
            accessibilityLabel={artwork.description}
          />

          <View style={styles.plantDetails}>
            <Text accessibilityRole="header" style={styles.plantName}>
              {selectedPlant.name}
            </Text>
            <Text style={styles.botanicalName}>{species.botanicalName}</Text>
            <View accessibilityLiveRegion="polite" style={styles.growthDetails}>
              <Text style={styles.growthStage}>{growth.label}</Text>
              <Text style={styles.description}>
                {selectedPlant.careDays} {DEMO_MODE
                  ? (selectedPlant.careDays === 1 ? 'watering' : 'waterings')
                  : (selectedPlant.careDays === 1 ? 'care day' : 'care days')}
              </Text>
              <Text style={styles.description}>{growth.progressText}</Text>
            </View>
            <View style={styles.divider} />
            <Text style={styles.eyebrow}>LAST WATERED</Text>
            <Text accessibilityLiveRegion="polite" style={styles.description}>
              {lastWatered
                ? lastWatered.toLocaleString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : 'No watering recorded yet.'}
            </Text>

            <Text accessibilityLiveRegion="polite" style={styles.description}>
              {DEMO_MODE
                ? dailyCareAvailable ? `Ready! Water to earn ${dailyCareCoins} coins.`
                  : `Ready to water in ${secondsRemaining}s.`
                : dailyCareAvailable ? `Water once today to earn ${dailyCareCoins} coins.`
                  : 'Daily care complete. Come back tomorrow.'}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityHint={`Water this plant and earn ${dailyCareCoins} coins`}
              accessibilityState={{ disabled: wateringDisabled, busy: isSaving }}
              disabled={wateringDisabled}
              onPress={recordWatering}
              style={({ pressed }) => [
                styles.waterButton,
                pressed && styles.waterButtonPressed,
                wateringDisabled && styles.waterButtonDisabled,
              ]}>
              <Text style={styles.waterButtonText}>{isSaving ? 'Saving...' : 'Water'}</Text>
            </Pressable>

            {hasRecorded && (
              <Text accessibilityLiveRegion="polite" style={styles.confirmation}>
                {DEMO_MODE ? 'Watering saved!' : 'Daily care saved!'} +{rewardCoins} coins.
              </Text>
            )}

            {saveFailed && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                Could not save this watering. Your previous record is unchanged. Tap Water to try
                again.
              </Text>
            )}
          </View>
        </View>

        <Text style={styles.footer}>A little care goes a long way.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F7F5EE',
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    padding: 24,
    gap: 20,
  },
  header: {
    gap: 10,
    paddingTop: 0,
  },
  backButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  backButtonText: {
    color: '#284E38',
    fontSize: 16,
    fontWeight: '600',
  },
  eyebrow: {
    color: '#526449',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerEyebrow: {
    flex: 1,
  },
  coinBalance: {
    color: '#7A5120',
    backgroundColor: '#F1E5C9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
  },
  title: {
    color: '#213B2B',
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.5,
  },
  subtitle: {
    color: '#5C6658',
    fontSize: 15,
    lineHeight: 23,
  },
  plantCard: {
    backgroundColor: '#FFFDFA',
    borderWidth: 1,
    borderColor: '#E2E4D8',
    borderRadius: 28,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 16,
    gap: 12,
  },
  plantNumber: {
    color: '#7A6350',
    fontSize: 12,
    fontWeight: '600',
  },
  plantImage: {
    width: '100%',
    aspectRatio: 1.4,
  },
  plantDetails: {
    padding: 24,
    gap: 8,
  },
  plantName: {
    color: '#213B2B',
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.6,
  },
  botanicalName: {
    color: '#5C6658',
    fontSize: 14,
    fontStyle: 'italic',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E4D8',
    marginVertical: 10,
  },
  growthDetails: {
    gap: 4,
    padding: 14,
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: '#EEF2E7',
  },
  growthStage: {
    color: '#284E38',
    fontSize: 16,
    fontWeight: '700',
  },
  description: {
    color: '#5C6658',
    fontSize: 15,
    lineHeight: 24,
  },
  waterButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#284E38',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginTop: 8,
  },
  waterButtonPressed: {
    backgroundColor: '#183624',
  },
  waterButtonDisabled: {
    opacity: 0.6,
  },
  waterButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  confirmation: {
    color: '#284E38',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 4,
  },
  errorText: {
    color: '#9A3427',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 4,
  },
  retryButton: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#284E38',
    padding: 12,
  },
  retryButtonText: {
    color: '#284E38',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    color: '#5C6658',
    fontSize: 13,
    textAlign: 'center',
    paddingBottom: 16,
  },
});
