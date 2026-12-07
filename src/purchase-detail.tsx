import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "./api";
import { money, when } from "./format";
import { useResponsive } from "./layout";
import { colors, fonts, shadow } from "./theme";
import type { Purchase } from "./types";

export function PurchaseDetail({ id }: { id: string }) {
  const layout = useResponsive();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) {
      return;
    }
    setPurchase(null);
    setError("");
    api<Purchase>(`/api/purchases/${id}`)
      .then(setPurchase)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Compra não encontrada."));
  }, [id]);

  if (error) {
    return <Text style={styles.error}>{error}</Text>;
  }
  if (!purchase) {
    return <Text style={styles.error}>Carregando compra...</Text>;
  }

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: layout.gutter, gap: layout.space.sm }]}>
      <Text style={[styles.store, { fontSize: layout.type.title }]}>{purchase.supermarketName}</Text>
      <Text style={[styles.when, { fontSize: layout.type.aux }]}>{when(purchase.finishedAt ?? purchase.startedAt)}</Text>
      <Text accessibilityLabel={`Total ${money(purchase.total)}`} style={[styles.total, { fontSize: layout.type.total }]}>{money(purchase.total)}</Text>
      {purchase.items.map((item) => (
        <View key={item.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { fontSize: layout.type.body }]}>{item.productName}</Text>
            <Text style={[styles.meta, { fontSize: layout.type.aux }]}>
              {item.quantity} × {money(item.unitPrice)}
              {item.offerLabel ? ` · ${item.offerLabel}` : ""}
            </Text>
            {item.priceRise ? (
              <Text style={[styles.rise, { fontSize: layout.type.aux }]}>
                Mais caro. Passou de 10% da última compra
                {item.previousUnitPrice != null ? `, que foi ${money(item.previousUnitPrice)}` : ""}.
              </Text>
            ) : null}
          </View>
          <Text style={[styles.line, { fontSize: layout.type.body }]}>{money(item.lineTotal)}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, gap: 8, paddingBottom: 16 },
  store: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 28, fontWeight: "700" },
  when: { color: colors.muted, fontFamily: fonts.regular },
  total: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 36, fontWeight: "700", marginBottom: 8 },
  row: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 10, ...shadow },
  name: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700", fontSize: 16 },
  meta: { color: colors.muted, fontFamily: fonts.regular, marginTop: 2 },
  line: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700" },
  rise: { color: colors.warning, fontFamily: fonts.bold, fontWeight: "700", marginTop: 4 },
  error: { color: colors.muted, fontFamily: fonts.regular, padding: 22 },
});
