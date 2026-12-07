import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../../src/api";
import { money, when } from "../../../src/format";
import { useResponsive } from "../../../src/layout";
import { colors, fonts, shadow } from "../../../src/theme";
import type { HabitDetail } from "../../../src/types";
import { Screen } from "../../../src/ui";

export default function ProductHabitScreen() {
  const { barcode } = useLocalSearchParams<{ barcode: string }>();
  const [habit, setHabit] = useState<HabitDetail | null>(null);
  const [error, setError] = useState("");
  const layout = useResponsive();

  useEffect(() => {
    if (!barcode) {
      return;
    }
    api<HabitDetail>(`/api/products/habits/${encodeURIComponent(barcode)}`)
      .then(setHabit)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Produto não encontrado."));
  }, [barcode]);

  if (error) {
    return <Text style={styles.error}>{error}</Text>;
  }
  if (!habit) {
    return <Text style={styles.error}>Carregando produto...</Text>;
  }

  return (
    <Screen edges={["left", "right", "bottom"]}>
    <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}>
      <Text style={[styles.name, { fontSize: layout.type.title }]}>{habit.name}</Text>
      {habit.brand ? <Text style={styles.meta}>{habit.brand}</Text> : null}
      <Text style={styles.meta}>
        {habit.timesBought} {habit.timesBought === 1 ? "compra" : "compras"}{" "}
        {habit.threeMonthLimit ? "nos últimos 3 meses" : `desde ${when(habit.comparedSince)}`}
        {habit.packageSize ? ` · ${habit.packageSize}` : ""}
      </Text>
      <View style={styles.best}>
        <Text style={styles.bestLabel}>Melhor preço</Text>
        <Text style={[styles.bestValue, { fontSize: layout.type.total }]}>{money(habit.bestUnitPrice)}</Text>
      </View>
      <Text style={styles.section}>Onde foi comprado</Text>
      {habit.purchases.map((purchase) => (
        <View key={purchase.purchaseId} style={[styles.row, purchase.bestPrice && styles.rowBest]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.store}>{purchase.supermarketName}</Text>
            <Text style={styles.meta}>
              {when(purchase.boughtAt)} · {purchase.quantity} {purchase.quantity === 1 ? "unidade" : "unidades"}
            </Text>
            {purchase.bestPrice ? <Text style={styles.badge}>Menor preço do período</Text> : null}
          </View>
          <Text style={styles.price}>{money(purchase.unitPrice)}</Text>
        </View>
      ))}
    </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, gap: 10, paddingBottom: 40 },
  name: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 28, fontWeight: "700" },
  meta: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 20 },
  best: { backgroundColor: colors.greenDark, borderRadius: 16, padding: 18, gap: 4, marginTop: 6 },
  bestLabel: { color: colors.mint, fontFamily: fonts.bold, fontWeight: "700" },
  bestValue: { color: colors.white, fontFamily: fonts.bold, fontSize: 36, fontWeight: "700" },
  section: { marginTop: 8, color: colors.muted, fontFamily: fonts.bold, fontWeight: "700", textTransform: "uppercase", fontSize: 12 },
  row: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12, ...shadow },
  rowBest: { backgroundColor: colors.mint },
  store: { color: colors.ink, fontFamily: fonts.bold, fontSize: 16, fontWeight: "700" },
  badge: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700" },
  price: { color: colors.green, fontFamily: fonts.bold, fontSize: 18, fontWeight: "700" },
  error: { color: colors.danger, fontFamily: fonts.regular, padding: 22 },
});
