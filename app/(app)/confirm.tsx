import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../src/api";
import { money, parsePrice, priceIncrease, priceInput, typePrice } from "../../src/format";
import { lineTotal, type OfferKind } from "../../src/offer";
import { isOffline, queueAdd, queueEdit, rememberOpen } from "../../src/offline";
import { useResponsive } from "../../src/layout";
import { colors, fonts } from "../../src/theme";
import type { Product, Purchase } from "../../src/types";
import { ApiError } from "../../src/types";
import { Button, Field, FormError, Screen } from "../../src/ui";

function textParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default function ConfirmScreen() {
  const params = useLocalSearchParams<{
    purchaseId: string;
    barcode: string;
    itemId?: string;
    name?: string;
    brand?: string;
    imageUrl?: string;
    packageSize?: string;
    unitPrice?: string;
    quantity?: string;
    offerKind?: string;
    offerTake?: string;
    offerPay?: string;
    offerPercent?: string;
    offerFromQuantity?: string;
    offerFromPrice?: string;
  }>();
  const purchaseId = textParam(params.purchaseId);
  const barcode = textParam(params.barcode);
  const itemId = textParam(params.itemId);
  const editing = itemId.length > 0;
  const [name, setName] = useState(textParam(params.name));
  const [brand, setBrand] = useState(textParam(params.brand));
  const [imageUrl, setImageUrl] = useState<string | null>(textParam(params.imageUrl) || null);
  const [packageSize, setPackageSize] = useState<string | null>(textParam(params.packageSize) || null);
  const [known, setKnown] = useState(editing);
  const [price, setPrice] = useState(priceInput(textParam(params.unitPrice)));
  const [quantity, setQuantity] = useState(textParam(params.quantity) || "1");
  const [offer, setOffer] = useState<OfferKind>((textParam(params.offerKind) || "NONE") as OfferKind);
  const [take, setTake] = useState(textParam(params.offerTake) || "3");
  const [pay, setPay] = useState(textParam(params.offerPay) || "2");
  const [percent, setPercent] = useState(textParam(params.offerPercent) || "50");
  const [fromQuantity, setFromQuantity] = useState(textParam(params.offerFromQuantity) || "3");
  const [fromPrice, setFromPrice] = useState(priceInput(textParam(params.offerFromPrice)));
  const [error, setError] = useState("");
  const [lastPrice, setLastPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const layout = useResponsive();

  useEffect(() => {
    if (!barcode || editing) {
      return;
    }
    api<Product>(`/api/products/barcode/${encodeURIComponent(barcode)}`)
      .then((product) => {
        setName(product.name);
        setBrand(product.brand ?? "");
        setImageUrl(product.imageUrl);
        setPackageSize(product.packageSize);
        setKnown(true);
      })
      .catch((caught) => {
        if (caught instanceof ApiError && (caught.status === 404 || caught.status === 0)) {
          setKnown(false);
          return;
        }
        setError(caught instanceof Error ? caught.message : "Não foi possível identificar o produto.");
      });
  }, [barcode, editing]);

  useEffect(() => {
    if (!barcode) {
      return;
    }
    let active = true;
    api<{ unitPrice: number }>(`/api/products/barcode/${encodeURIComponent(barcode)}/last-price`)
      .then((found) => {
        if (active) {
          setLastPrice(Number(found.unitPrice));
        }
      })
      .catch(() => {
        if (active) {
          setLastPrice(null);
        }
      });
    return () => {
      active = false;
    };
  }, [barcode]);

  const units = Math.max(1, Number(quantity) || 1);
  const parsed = parsePrice(price);
  const parsedFrom = parsePrice(fromPrice);
  const takeCount = Number(take);
  const payCount = Number(pay);
  const percentCount = Number(percent);
  const fromCount = Number(fromQuantity);
  const offerReady =
    offer === "NONE" ||
    (offer === "TAKE_PAY" && takeCount >= 2 && payCount >= 1 && payCount < takeCount) ||
    (offer === "SECOND_DISCOUNT" && percentCount >= 1 && percentCount <= 99) ||
    (offer === "FROM_QUANTITY" && fromCount >= 2 && parsedFrom != null && parsed != null && Number(parsedFrom) < Number(parsed));
  const preview = parsed
    ? lineTotal({
        unitPrice: Number(parsed),
        quantity: units,
        kind: offerReady ? offer : "NONE",
        take: takeCount,
        pay: payCount,
        percent: percentCount,
        fromQuantity: fromCount,
        fromPrice: parsedFrom ? Number(parsedFrom) : undefined,
      })
    : 0;
  const regular = parsed ? Number(parsed) * units : 0;
  const rise = parsed ? priceIncrease(Number(parsed), lastPrice) : null;

  async function add() {
    if (!purchaseId || !barcode) {
      return;
    }
    if (!name.trim()) {
      setError("Confirme o nome que está na embalagem.");
      return;
    }
    if (!parsed) {
      setError("Informe o preço da gôndola. Exemplo: 7,49");
      return;
    }
    if (!offerReady) {
      setError("Confira os números da oferta. No leve e pague, paga-se menos do que se leva. A partir de certa quantidade, o preço unitário precisa ser menor.");
      return;
    }
    const draft = {
      barcode,
      name: name.trim(),
      brand: brand.trim() || null,
      imageUrl,
      packageSize,
      unitPrice: parsed,
      quantity: units,
      offerKind: offer,
      offerTake: offer === "TAKE_PAY" ? takeCount : null,
      offerPay: offer === "TAKE_PAY" ? payCount : null,
      offerPercent: offer === "SECOND_DISCOUNT" ? percentCount : null,
      offerFromQuantity: offer === "FROM_QUANTITY" ? fromCount : null,
      offerFromPrice: offer === "FROM_QUANTITY" ? parsedFrom : null,
    };
    const body = {
      unitPrice: draft.unitPrice,
      quantity: draft.quantity,
      name: draft.name,
      brand: draft.brand,
      offerKind: draft.offerKind,
      offerTake: draft.offerTake,
      offerPay: draft.offerPay,
      offerPercent: draft.offerPercent,
      offerFromQuantity: draft.offerFromQuantity,
      offerFromPrice: draft.offerFromPrice,
    };
    setLoading(true);
    setError("");
    try {
      let saved: Purchase | null = null;
      if (editing) {
        if (purchaseId.startsWith("local:")) {
          await queueEdit(purchaseId, itemId, draft);
        } else {
          saved = await api<Purchase>(`/api/purchases/${purchaseId}/items/${itemId}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          });
        }
      } else if (purchaseId.startsWith("local:")) {
        await queueAdd(purchaseId, draft);
      } else {
        saved = await api<Purchase>(`/api/purchases/${purchaseId}/items`, {
          method: "POST",
          body: JSON.stringify({ barcode: draft.barcode, ...body }),
        });
      }
      if (saved) {
        await rememberOpen(saved);
      }
      router.dismissTo("/(app)/(tabs)");
    } catch (caught) {
      if (isOffline(caught)) {
        if (editing) {
          await queueEdit(purchaseId, itemId, draft);
        } else {
          await queueAdd(purchaseId, draft);
        }
        router.dismissTo("/(app)/(tabs)");
        return;
      }
      setError(caught instanceof Error ? caught.message : editing ? "Não foi possível salvar a alteração." : "Não foi possível adicionar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen edges={["left", "right", "bottom"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          contentContainerStyle={[styles.content, { paddingHorizontal: layout.gutter, gap: layout.space.md, paddingBottom: layout.space.xl }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.code, { fontSize: layout.type.aux }]}>Código {barcode}</Text>
          {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.image} /> : null}
          <Text style={[styles.lead, { fontSize: layout.type.body }]}>
            {editing
              ? "Altere o preço, a quantidade ou a oferta deste lançamento."
              : known
                ? "Confira se este é o produto da gôndola. Se o nome estiver errado, corrija antes de lançar."
                : "Esse código ainda não está na base. Escreva o nome que aparece na embalagem."}
          </Text>
          {packageSize ? <Text style={[styles.meta, { fontSize: layout.type.body }]}>{packageSize}</Text> : null}
          <Field label="Produto" value={name} onChangeText={setName} />
          <Field label="Marca (opcional)" value={brand} onChangeText={setBrand} />
          <Field prominent label="Preço de uma unidade" keyboardType="number-pad" value={price} onChangeText={(text) => setPrice(typePrice(text))} placeholder="0,00" />
          {rise != null && lastPrice != null ? (
            <Text accessibilityRole="alert" style={[styles.rise, { fontSize: layout.type.aux }]}>
              Mais caro. A etiqueta passou de 10% em relação à última compra, que foi {money(lastPrice)}.
            </Text>
          ) : null}
          <View style={{ gap: layout.space.sm }}>
            <Text style={[styles.offerTitle, { fontSize: layout.type.aux }]}>Unidades no carrinho</Text>
            <View style={styles.stepper}>
              <Pressable accessibilityRole="button" accessibilityLabel="Diminuir quantidade" style={styles.step} onPress={() => setQuantity(String(Math.max(1, units - 1)))}>
                <Text style={styles.stepLabel}>−</Text>
              </Pressable>
              <Text style={[styles.qty, { fontSize: layout.type.section }]}>{units}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Aumentar quantidade" style={styles.step} onPress={() => setQuantity(String(units + 1))}>
                <Text style={styles.stepLabel}>+</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.offerTitle}>Oferta da gôndola</Text>
          <View style={styles.offers}>
            <OfferChip label="Sem oferta" selected={offer === "NONE"} onPress={() => setOffer("NONE")} />
            <OfferChip label="Leve e pague" selected={offer === "TAKE_PAY"} onPress={() => setOffer("TAKE_PAY")} />
            <OfferChip label="2ª com desconto" selected={offer === "SECOND_DISCOUNT"} onPress={() => setOffer("SECOND_DISCOUNT")} />
            <OfferChip label="A partir de" selected={offer === "FROM_QUANTITY"} onPress={() => setOffer("FROM_QUANTITY")} />
          </View>
          {offer === "TAKE_PAY" ? (
            <View style={styles.offerPair}>
              <View style={{ flex: 1 }}>
                <Field label="Leve" keyboardType="number-pad" value={take} onChangeText={setTake} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Pague" keyboardType="number-pad" value={pay} onChangeText={setPay} />
              </View>
            </View>
          ) : null}
          {offer === "SECOND_DISCOUNT" ? (
            <Field label="Desconto da 2ª unidade (%)" keyboardType="number-pad" value={percent} onChangeText={setPercent} />
          ) : null}
          {offer === "FROM_QUANTITY" ? (
            <View style={styles.offerPair}>
              <View style={{ flex: 1 }}>
                <Field label="A partir de" keyboardType="number-pad" value={fromQuantity} onChangeText={setFromQuantity} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Preço de cada" keyboardType="number-pad" value={fromPrice} onChangeText={(text) => setFromPrice(typePrice(text))} placeholder="0,00" />
              </View>
            </View>
          ) : null}
          <View style={styles.preview}>
            <Text style={[styles.previewLabel, { fontSize: layout.type.aux }]}>Este produto entra com</Text>
            <Text style={[styles.previewValue, { fontSize: layout.type.total }]}>{money(preview)}</Text>
            {regular > preview ? <Text style={[styles.previewHint, { fontSize: layout.type.aux }]}>Sem oferta seria {money(regular)}</Text> : null}
          </View>
        </ScrollView>
        <View style={{ paddingHorizontal: layout.gutter, paddingBottom: layout.space.md, gap: layout.space.sm }}>
          <FormError message={error} />
          <Button prominent label={editing ? "Salvar alteração" : "Adicionar à compra"} onPress={add} loading={loading} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function OfferChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipLabel, selected && styles.chipLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22, gap: 14, paddingBottom: 40 },
  code: { color: colors.muted, fontFamily: fonts.bold, fontWeight: "700" },
  image: { width: "100%", height: 180, borderRadius: 16, backgroundColor: colors.card },
  lead: { color: colors.ink, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700" },
  preview: { backgroundColor: colors.mint, borderRadius: 16, padding: 16, gap: 4 },
  previewLabel: { color: colors.greenDark, fontFamily: fonts.semibold, fontSize: 13, fontWeight: "600" },
  previewValue: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 28, fontWeight: "700" },
  previewHint: { color: colors.greenDark, fontFamily: fonts.regular, fontSize: 13 },
  rise: { color: colors.warning, fontFamily: fonts.bold, fontWeight: "700" },
  offerTitle: { color: colors.muted, fontFamily: fonts.bold, fontSize: 13, fontWeight: "700", textTransform: "uppercase" },
  offers: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  offerPair: { flexDirection: "row", gap: 10 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
  step: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.mint, alignItems: "center", justifyContent: "center" },
  stepLabel: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 22, fontWeight: "700" },
  qty: { minWidth: 36, textAlign: "center", color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  chip: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 12, justifyContent: "center" },
  chipOn: { backgroundColor: colors.green, borderColor: colors.green },
  chipLabel: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  chipLabelOn: { color: colors.white },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14 },
});
