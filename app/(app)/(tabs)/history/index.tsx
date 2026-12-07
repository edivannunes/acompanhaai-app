import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../../src/api";
import { money, when } from "../../../../src/format";
import { useResponsive } from "../../../../src/layout";
import { PurchaseDetail } from "../../../../src/purchase-detail";
import { colors, fonts, shadow } from "../../../../src/theme";
import type { Purchase } from "../../../../src/types";
import { FormError, Screen, Title } from "../../../../src/ui";

export default function HistoryScreen() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const layout = useResponsive();

  const load = useCallback(async () => {
    try {
      setPurchases(await api<Purchase[]>("/api/purchases?status=FINISHED"));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar o histórico.");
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
        <Title kicker="histórico" title="Compras salvas" subtitle="Cada ida ao mercado fica registrada com o supermercado e o total." />
      </View>
      <View style={{ paddingHorizontal: layout.gutter }}>
        <FormError message={error} />
      </View>
      <View style={{ flex: 1, flexDirection: layout.tablet ? "row" : "column" }}>
        <FlatList
          style={{ flex: 1 }}
          data={purchases}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}
          ListEmptyComponent={<Text style={[styles.empty, { fontSize: layout.type.body }]}>Quando você salvar uma compra, ela aparece aqui para comparar com as próximas.</Text>}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.supermarketName}, ${money(item.total)}`}
              style={[styles.card, item.id === selectedId && layout.tablet && styles.cardOn]}
              onPress={() => (layout.tablet ? setSelectedId(item.id) : router.push(`/(app)/(tabs)/history/${item.id}`))}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { fontSize: layout.type.body }]}>{item.supermarketName}</Text>
                <Text style={[styles.meta, { fontSize: layout.type.aux }]}>
                  {when(item.finishedAt ?? item.startedAt)} · {item.itemCount} {item.itemCount === 1 ? "produto" : "produtos"}
                </Text>
              </View>
              <Text style={[styles.total, { fontSize: layout.type.section }]}>{money(item.total)}</Text>
            </Pressable>
          )}
        />
        {layout.tablet ? (
          <View style={styles.panel}>
            {selectedId ? <PurchaseDetail id={selectedId} /> : <Text style={[styles.empty, { fontSize: layout.type.body, padding: layout.gutter }]}>Selecione uma compra para ver os produtos.</Text>}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 22, paddingTop: 12 },
  list: { paddingHorizontal: 22, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, ...shadow },
  cardOn: { borderWidth: 2, borderColor: colors.blue },
  panel: { flex: 1, borderLeftWidth: 1, borderLeftColor: colors.line },
  name: { color: colors.ink, fontFamily: fonts.bold, fontSize: 17, fontWeight: "700" },
  meta: { color: colors.muted, fontFamily: fonts.regular, marginTop: 4 },
  total: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 18, fontWeight: "700" },
  empty: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  error: { color: colors.danger, fontFamily: fonts.regular, paddingHorizontal: 22, marginBottom: 8 },
});
