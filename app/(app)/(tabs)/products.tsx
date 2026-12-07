import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../src/api";
import { money } from "../../../src/format";
import { useResponsive } from "../../../src/layout";
import { colors, fonts, shadow } from "../../../src/theme";
import type { HabitSummary } from "../../../src/types";
import { FormError, Screen, Title } from "../../../src/ui";

export default function ProductsScreen() {
  const [habits, setHabits] = useState<HabitSummary[]>([]);
  const [error, setError] = useState("");
  const layout = useResponsive();

  const load = useCallback(async () => {
    try {
      setHabits(await api<HabitSummary[]>("/api/products/habits"));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar os produtos.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={[styles.pad, { paddingHorizontal: layout.gutter }]}>
        <Title
          kicker="produtos"
          title="O que você costuma levar."
          subtitle="O menor preço usa no máximo 3 meses. Se o produto entrou depois disso, a conta começa na primeira compra."
        />
      </View>
      <View style={{ paddingHorizontal: layout.gutter }}>
        <FormError message={error} />
      </View>
      <FlatList
        key={layout.columns}
        data={habits}
        keyExtractor={(item) => item.barcode}
        numColumns={layout.columns}
        columnWrapperStyle={layout.columns > 1 ? { gap: layout.space.md } : undefined}
        contentContainerStyle={[styles.list, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Quando você salvar compras, os produtos que se repetem aparecem aqui com o melhor preço do período.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, melhor preço ${money(item.bestUnitPrice)}`} style={[styles.card, { flex: 1 }]} onPress={() => router.push(`/product/${item.barcode}`)}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.name, { fontSize: layout.type.body }]}>{item.name}</Text>
              <Text style={styles.meta}>
                {item.timesBought} {item.timesBought === 1 ? "compra" : "compras"}
                {item.packageSize ? ` · ${item.packageSize}` : ""}
              </Text>
              <Text style={styles.store}>
                {item.threeMonthLimit ? "Nos últimos 3 meses" : "Desde a primeira compra"} · {item.bestSupermarketName}
              </Text>
            </View>
            <Text style={[styles.price, { fontSize: layout.type.section }]}>{money(item.bestUnitPrice)}</Text>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 22, paddingTop: 12 },
  list: { paddingHorizontal: 22, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", gap: 12, ...shadow },
  name: { color: colors.ink, fontFamily: fonts.bold, fontSize: 17, fontWeight: "700" },
  meta: { color: colors.muted, fontFamily: fonts.regular },
  store: { color: colors.blue, fontFamily: fonts.semibold, fontWeight: "600" },
  price: { color: colors.green, fontFamily: fonts.bold, fontSize: 18, fontWeight: "700" },
  empty: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  error: { color: colors.danger, fontFamily: fonts.regular, paddingHorizontal: 22, marginBottom: 8 },
});
