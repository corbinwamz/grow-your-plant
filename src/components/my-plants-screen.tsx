import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLANT_SPECIES } from '@/constants/plant-species';
import { useGarden } from '@/context/garden-context';
import { DEMO_MODE, DEMO_WATERING_INTERVAL_MS, getCareStatus } from '@/utils/garden-save';
import { getPlantGrowth } from '@/utils/plant-growth';

export default function MyPlantsScreen() {
  const { garden, now, isLoading, loadFailed, isSaving, retryLoading, choosePlant } = useGarden();
  const [openingPlantId, setOpeningPlantId] = useState<string | null>(null);
  const [selectionFailed, setSelectionFailed] = useState(false);
  const opening = useRef(false);

  async function openPlant(plantId: string) {
    if (isLoading || loadFailed || isSaving || opening.current) return;
    opening.current = true;
    setOpeningPlantId(plantId);
    setSelectionFailed(false);
    try {
      if (await choosePlant(plantId)) {
        router.push({ pathname: '/plant/[id]', params: { id: plantId } });
      }
    } catch {
      setSelectionFailed(true);
    } finally {
      opening.current = false;
      setOpeningPlantId(null);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        data={garden?.plants ?? []}
        keyExtractor={(plant) => plant.id}
        numColumns={2}
        contentContainerStyle={styles.content}
        columnWrapperStyle={styles.row}
        extraData={{ selectedPlantId: garden?.selectedPlantId, isSaving, openingPlantId, now }}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <Text style={styles.brand}>PLANT PAL</Text>
              {garden && <Text style={styles.coins}>{garden.coins} coins</Text>}
            </View>
            <Text accessibilityRole="header" style={styles.title}>My Plants</Text>
            <Text style={styles.subtitle}>
              {garden
                ? `${garden.plants.length} ${garden.plants.length === 1 ? 'plant' : 'plants'} in your green corner.`
                : 'Your little green corner, all in one place.'}
            </Text>
            {DEMO_MODE && <Text style={styles.selectedLabel}>
              Demo mode · water every {DEMO_WATERING_INTERVAL_MS / 1000} seconds
            </Text>}
            <Link href="/shop" asChild>
              <Pressable accessibilityRole="button" style={styles.retryButton}>
                <Text style={styles.retryText}>Plant Shop</Text>
              </Pressable>
            </Link>
            {selectionFailed && (
              <Text accessibilityRole="alert" style={styles.error}>
                Could not save your selection. Tap the plant to try again.
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.notice}>
            {isLoading ? (
              <>
                <ActivityIndicator color="#284E38" />
                <Text style={styles.subtitle}>Loading your plants...</Text>
              </>
            ) : loadFailed ? (
              <>
                <Text accessibilityRole="alert" style={styles.error}>
                  Could not load your plant collection. Your saved data has not been changed.
                </Text>
                <Pressable accessibilityRole="button" onPress={retryLoading} style={styles.retryButton}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </>
            ) : <Text style={styles.subtitle}>Your plant collection is empty.</Text>}
          </View>
        }
        ListFooterComponent={garden ? (
          <Text style={styles.footer}>Tap a plant to open its care screen.</Text>
        ) : undefined}
        renderItem={({ item }) => {
          const species = PLANT_SPECIES[item.speciesId];
          const growth = getPlantGrowth(item.careDays, DEMO_MODE);
          const careStatus = getCareStatus(item, new Date(now), DEMO_MODE);
          const artwork = species.growthImages[growth.stage];
          const selected = garden?.selectedPlantId === item.id;
          const isOpening = openingPlantId === item.id;

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.name}, ${growth.label}. ${growth.progressText}`}
              accessibilityHint="View this plant's care screen"
              accessibilityState={{ selected, disabled: isSaving, busy: isOpening }}
              disabled={isSaving}
              onPress={() => openPlant(item.id)}
              style={({ pressed }) => [
                styles.card,
                selected && styles.selectedCard,
                (pressed || isOpening) && styles.pressedCard,
              ]}>
              <Image source={artwork.image} contentFit="contain" style={styles.image} />
              <View style={styles.cardDetails}>
                <Text style={styles.plantName}>{item.name}</Text>
                <Text style={styles.selectedLabel}>{growth.label}</Text>
                <Text style={styles.careDate}>{growth.progressText}</Text>
                <Text style={styles.careDate}>
                  {item.lastWatered
                    ? `Last care: ${new Date(item.lastWatered).toLocaleDateString()}`
                    : 'No care recorded yet'}
                </Text>
                <Text style={styles.selectedLabel}>
                  {DEMO_MODE
                    ? careStatus.canWater ? 'Ready to water' : `Water in ${careStatus.secondsRemaining}s`
                    : careStatus.canWater ? 'Ready for daily care' : 'Daily care complete'}
                </Text>
                <Text style={styles.selectedLabel}>
                  {isOpening ? 'Opening...' : selected ? 'Selected plant' : 'Open plant'}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F5EE' },
  content: { flexGrow: 1, width: '100%', maxWidth: 640, alignSelf: 'center', padding: 24 },
  row: { justifyContent: 'space-between', marginBottom: 16 },
  header: { gap: 12, paddingTop: 16, paddingBottom: 28 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { color: '#526449', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  coins: {
    color: '#7A5120', backgroundColor: '#F1E5C9', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '700',
  },
  title: { color: '#213B2B', fontSize: 38, fontWeight: '700', letterSpacing: -1 },
  subtitle: { color: '#5C6658', fontSize: 15, lineHeight: 23 },
  card: {
    width: '48%', backgroundColor: '#FFFDFA', borderWidth: 1,
    borderColor: '#E2E4D8', borderRadius: 22, overflow: 'hidden',
  },
  selectedCard: { borderColor: '#284E38' },
  pressedCard: { opacity: 0.7 },
  image: { width: '100%', aspectRatio: 1 },
  cardDetails: { padding: 14, gap: 8 },
  plantName: { color: '#213B2B', fontSize: 17, lineHeight: 23, fontWeight: '600' },
  careDate: { color: '#5C6658', fontSize: 12, lineHeight: 19 },
  selectedLabel: { color: '#284E38', fontSize: 12, lineHeight: 19, fontWeight: '700' },
  notice: { gap: 16, paddingVertical: 32 },
  error: { color: '#9A3427', fontSize: 14, lineHeight: 22 },
  retryButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#284E38', borderRadius: 12, padding: 12,
  },
  retryText: { color: '#284E38', fontSize: 16, fontWeight: '600' },
  footer: { color: '#5C6658', fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 16 },
});
