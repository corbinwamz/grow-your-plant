import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PLANT_SPECIES } from '@/constants/plant-species';
import { useGarden } from '@/context/garden-context';
import { DEMO_MODE, PLANT_SHOP } from '@/utils/garden-save';

export default function PlantShopScreen() {
  const { garden, isLoading, loadFailed, isSaving, retryLoading, purchasePlant } = useGarden();
  const [buyingProductId, setBuyingProductId] = useState<string | null>(null);
  const [purchasedPlantId, setPurchasedPlantId] = useState<string | null>(null);
  const [purchaseFailed, setPurchaseFailed] = useState(false);
  const buying = useRef(false);

  function backToPlants() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function purchase(productId: string) {
    if (!garden || isLoading || loadFailed || isSaving || buying.current) return;
    buying.current = true;
    setBuyingProductId(productId);
    setPurchaseFailed(false);
    setPurchasedPlantId(null);
    try {
      const plantId = await purchasePlant(productId);
      if (plantId !== null) setPurchasedPlantId(plantId);
    } catch {
      setPurchaseFailed(true);
    } finally {
      buying.current = false;
      setBuyingProductId(null);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={backToPlants} style={styles.backButton}>
          <Text style={styles.backText}>‹ My Plants</Text>
        </Pressable>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>Plant Shop</Text>
          {garden && <Text accessibilityLiveRegion="polite" style={styles.coins}>{garden.coins} coins</Text>}
        </View>
        <Text style={styles.description}>
          Grow your green corner. Buy seedlings with coins earned from {DEMO_MODE ? 'watering' : 'daily care'}.
          {'\n'}Game coins only—no real money.
        </Text>

        {isLoading ? (
          <ActivityIndicator accessibilityLabel="Loading your coins" color="#284E38" />
        ) : loadFailed || !garden ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.error}>
              Could not load your plants and coins. Your saved data has not been changed.
            </Text>
            <Pressable accessibilityRole="button" onPress={retryLoading} style={styles.outlineButton}>
              <Text style={styles.backText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {purchaseFailed && (
              <Text accessibilityRole="alert" style={styles.error}>
                Could not complete the purchase. Your coins and plants have not changed. Try again.
              </Text>
            )}
            {purchasedPlantId && (
              <View style={styles.notice}>
                <Text accessibilityLiveRegion="polite" style={styles.success}>
                  Seedling added to My Plants!
                </Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={isSaving}
                  onPress={() => router.replace({ pathname: '/plant/[id]', params: { id: purchasedPlantId } })}
                  style={styles.outlineButton}>
                  <Text style={styles.backText}>Open new plant</Text>
                </Pressable>
              </View>
            )}
            {PLANT_SHOP.map((product) => {
              const species = PLANT_SPECIES[product.speciesId];
              const shortfall = Math.max(0, product.price - garden.coins);
              const disabled = isSaving || shortfall > 0;
              return (
                <View key={product.id} style={styles.card}>
                  <Image
                    source={species.growthImages.seedling.image}
                    accessibilityLabel={species.growthImages.seedling.description}
                    contentFit="contain"
                    style={styles.image}
                  />
                  <View style={styles.cardDetails}>
                    <Text accessibilityRole="header" style={styles.plantName}>{product.name}</Text>
                    <Text style={styles.description}>Seedling · {product.price} coins</Text>
                    <Text style={styles.description}>
                      {DEMO_MODE ? 'Demo: water every 5 seconds. Young after 2 waterings. Mature after 3.'
                        : 'Young after 3 care days. Mature after 7.'} Each plant grows separately.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Buy ${product.name} seedling for ${product.price} coins`}
                      accessibilityState={{ disabled, busy: buyingProductId === product.id }}
                      disabled={disabled}
                      onPress={() => purchase(product.id)}
                      style={({ pressed }) => [styles.buyButton, (disabled || pressed) && styles.dimmed]}>
                      <Text style={styles.buyText}>
                        {buyingProductId === product.id ? 'Buying...'
                          : shortfall > 0 ? `Need ${shortfall} more coins` : `Buy · ${product.price} coins`}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F5EE' },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 24, gap: 20 },
  backButton: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  backText: { color: '#284E38', fontSize: 16, fontWeight: '600' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, color: '#213B2B', fontSize: 34, fontWeight: '700', letterSpacing: -1 },
  coins: {
    color: '#7A5120', backgroundColor: '#F1E5C9', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '700',
  },
  description: { color: '#5C6658', fontSize: 15, lineHeight: 24 },
  notice: { gap: 12, padding: 16, backgroundColor: '#EEF2E7', borderRadius: 16 },
  success: { color: '#284E38', fontSize: 16, lineHeight: 24, fontWeight: '600' },
  error: { color: '#9A3427', fontSize: 14, lineHeight: 22 },
  card: { backgroundColor: '#FFFDFA', borderWidth: 1, borderColor: '#E2E4D8', borderRadius: 24, overflow: 'hidden' },
  image: { width: '100%', aspectRatio: 1.4 },
  cardDetails: { padding: 24, gap: 10 },
  plantName: { color: '#213B2B', fontSize: 26, fontWeight: '600' },
  buyButton: {
    minHeight: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: '#284E38',
    borderRadius: 16, padding: 14, marginTop: 6,
  },
  buyText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  dimmed: { opacity: 0.6 },
  outlineButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: 12,
    borderWidth: 1, borderColor: '#284E38', borderRadius: 12,
  },
});
