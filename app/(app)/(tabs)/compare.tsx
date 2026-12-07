import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { api } from "../../../src/api";
import { money, when } from "../../../src/format";
import { useResponsive } from "../../../src/layout";
import { colors, fonts, shadow } from "../../../src/theme";
import type { Comparison, Purchase } from "../../../src/types";
import { FormError, Screen, Title } from "../../../src/ui";

export default function CompareScreen() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [leftId, setLeftId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);
  const [sameStore, setSameStore] = useState(false);
  const [result, setResult] = useState<Comparison | null>(null);
  const [error, setError] = useState("");
  const layout = useResponsive();

  useFocusEffect(
    useCallback(() => {
      api<Purchase[]>("/api/purchases?status=FINISHED")
        .then(setPurchases)
        .catch((caught) => setError(caught instanceof Error ? caught.message : "Não foi possível carregar."));
    }, []),
  );

  const left = purchases.find((purchase) => purchase.id === leftId) ?? null;
  const options = purchases.filter((purchase) => purchase.id !== leftId && (!sameStore || !left || purchase.supermarketId === left.supermarketId));

  async function chooseRight(id: string) {
    if (!leftId) {
      return;
    }
    setRightId(id);
    try {
      setResult(await api<Comparison>(`/api/purchases/compare?leftId=${leftId}&rightId=${id}`));
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível comparar.");
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: layout.gutter, gap: layout.space.md, paddingBottom: layout.space.xxxl }]}>
        <Title
          kicker="comparar"
          title="Esta compra e a próxima."
          subtitle="Veja o que subiu, o que baixou e o que só entrou em uma das idas."
        />
        <View style={[styles.switchRow, { minHeight: 48 }]}>
          <Text style={styles.switchLabel}>Mesmo supermercado</Text>
          <Switch value={sameStore} onValueChange={setSameStore} trackColor={{ true: colors.blue, false: colors.line }} />
        </View>
        <View style={{ flexDirection: layout.tablet ? "row" : "column", gap: layout.space.lg }}>
          <View style={{ flex: 1, gap: layout.space.sm }}>
            <Text style={[styles.section, { fontSize: layout.type.aux }]}>Compra de referência</Text>
            {purchases.length === 0 ? <Text style={[styles.empty, { fontSize: layout.type.body }]}>Salve pelo menos duas compras para comparar.</Text> : null}
            {purchases.map((purchase) => (
              <Choice
                key={purchase.id}
                purchase={purchase}
                selected={purchase.id === leftId}
                onPress={() => {
                  setLeftId(purchase.id);
                  setRightId(null);
                  setResult(null);
                }}
              />
            ))}
          </View>
          {left ? (
            <View style={{ flex: 1, gap: layout.space.sm }}>
              <Text style={[styles.section, { fontSize: layout.type.aux }]}>Comparar com</Text>
              {options.map((purchase) => (
                <Choice key={purchase.id} purchase={purchase} selected={purchase.id === rightId} onPress={() => chooseRight(purchase.id)} />
              ))}
            </View>
          ) : null}
        </View>
        <FormError message={error} />
        {result ? (
          <View style={styles.result}>
            <Text style={styles.diffLabel}>Diferença do total</Text>
            <Text style={[styles.diffValue, { fontSize: layout.type.total, color: result.totalDifference > 0 ? colors.warning : result.totalDifference < 0 ? colors.green : colors.muted }]}>
              {result.totalDifference > 0 ? "+" : ""}
              {money(result.totalDifference)}
            </Text>
            <Text style={styles.diffHint}>
              {result.right.supermarketName} em relação a {result.left.supermarketName}. Valor positivo significa compra mais cara.
            </Text>
            {result.lines.map((line) => (
              <View key={line.barcode} style={styles.line}>
                <Text style={styles.lineName}>{line.name}</Text>
                <Text style={styles.lineMeta}>
                  {line.leftUnitPrice == null ? "não estava na primeira" : `${money(line.leftUnitPrice)} × ${line.leftQuantity}`}
                  {"  →  "}
                  {line.rightUnitPrice == null ? "saiu da segunda" : `${money(line.rightUnitPrice)} × ${line.rightQuantity}`}
                </Text>
                {line.unitPriceDifference != null ? (
                  <Text style={{ color: line.unitPriceDifference > 0 ? colors.warning : colors.green, fontFamily: fonts.bold, fontWeight: "700", fontSize: layout.type.body }}>
                    {line.unitPriceDifference > 0 ? "Subiu " : line.unitPriceDifference < 0 ? "Caiu " : "Igual "}
                    {money(Math.abs(line.unitPriceDifference))} por unidade
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Choice({ purchase, selected, onPress }: { purchase: Purchase; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={purchase.supermarketName} onPress={onPress} style={[styles.choice, selected && styles.choiceOn]}>
      <Text style={styles.choiceName}>{purchase.supermarketName}</Text>
      <Text style={styles.choiceMeta}>
        {when(purchase.finishedAt ?? purchase.startedAt)} · {money(purchase.total)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, gap: 10, paddingBottom: 40 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  switchLabel: { color: colors.ink, fontFamily: fonts.semibold, fontWeight: "600" },
  section: { marginTop: 8, color: colors.blue, fontFamily: fonts.bold, fontWeight: "700", textTransform: "uppercase", fontSize: 12 },
  empty: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  choice: { backgroundColor: colors.card, borderRadius: 14, padding: 14, minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: colors.line, ...shadow },
  choiceOn: { borderColor: colors.blue, backgroundColor: colors.mint },
  choiceName: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700", fontSize: 16 },
  choiceMeta: { color: colors.muted, fontFamily: fonts.regular, marginTop: 2 },
  error: { color: colors.danger, fontFamily: fonts.regular },
  result: { marginTop: 8, backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8, ...shadow },
  diffLabel: { color: colors.blue, fontFamily: fonts.bold, fontWeight: "700" },
  diffValue: { fontFamily: fonts.bold, fontSize: 32, fontWeight: "700" },
  diffHint: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 20 },
  line: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 3 },
  lineName: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  lineMeta: { color: colors.muted, fontFamily: fonts.regular },
});
