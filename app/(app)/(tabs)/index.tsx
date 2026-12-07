import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import {
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "../../../src/api";
import { useAuth } from "../../../src/auth";
import { money, parsePrice, typePrice } from "../../../src/format";
import {
  asPurchase,
  cachedLists,
  cachedMarkets,
  flushPending,
  hasPending,
  isOffline,
  queueDiscard,
  queueFinish,
  queueQuantity,
  queueRemove,
  queueStart,
  readOpen,
  readPending,
  rememberLists,
  rememberMarkets,
  rememberOpen,
  subscribePending,
} from "../../../src/offline";
import { useResponsive } from "../../../src/layout";
import { colors, fonts, shadow } from "../../../src/theme";
import type { Purchase, PurchaseItem, ShoppingList, Supermarket } from "../../../src/types";
import { Button, Field, FormError, Screen } from "../../../src/ui";

export default function CartScreen() {
  const { user, signOut } = useAuth();
  const layout = useResponsive();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [markets, setMarkets] = useState<Supermarket[]>([]);
  const [plans, setPlans] = useState<ShoppingList[]>([]);
  const [planId, setPlanId] = useState<string | null>(null);
  const [marketName, setMarketName] = useState("");
  const [budgetInput, setBudgetInput] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [chooserOpen, setChooserOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [heldItem, setHeldItem] = useState<PurchaseItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const showPending = useCallback(async () => {
    const pending = await readPending();
    if (!pending || !hasPending(pending)) {
      return false;
    }
    if (pending.finish) {
      setPurchase(null);
      setNote("Compra guardada neste celular. Ela entra no histórico quando a rede voltar.");
    } else if (pending.discard) {
      setPurchase(null);
      setNote("A exclusão desta compra será enviada quando a rede voltar.");
    } else {
      setPurchase(asPurchase(pending));
      setNote("Sem rede. Os lançamentos ficam neste celular.");
    }
    setError("");
    return true;
  }, []);

  const load = useCallback(async () => {
    const pending = await readPending();
    if (pending && hasPending(pending) && !pending.finish && !pending.discard) {
      setPurchase(asPurchase(pending));
    } else {
      const saved = await readOpen();
      if (saved?.status === "IN_PROGRESS") {
        setPurchase(saved);
      }
    }
    try {
      const flushed = await flushPending();
      if (flushed && hasPending(flushed)) {
        await showPending();
        return;
      }
      const current = await api<Purchase | undefined>("/api/purchases/current");
      setPurchase(current ?? null);
      await rememberOpen(current ?? null);
      setNote("");
      setError("");
    } catch (caught) {
      if (isOffline(caught) && (await showPending())) {
        return;
      }
      if (isOffline(caught)) {
        const saved = await readOpen();
        if (saved?.status === "IN_PROGRESS") {
          setPurchase(saved);
          setNote("Compra em andamento neste celular.");
          setError("");
          return;
        }
      }
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar a compra.");
    }
  }, [showPending]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background" && purchase?.status === "IN_PROGRESS") {
        void rememberOpen(purchase);
      }
    });
    return () => subscription.remove();
  }, [purchase]);

  useEffect(() => subscribePending(() => {
    void load();
  }), [load]);

  function chosenPlan() {
    return plans.find((list) => list.id === planId) ?? null;
  }

  async function openChooser() {
    setChooserOpen(true);
    setPlanId(null);
    try {
      const [list, savedLists] = await Promise.all([
        api<Supermarket[]>("/api/supermarkets"),
        api<ShoppingList[]>("/api/shopping-lists"),
      ]);
      setMarkets(list);
      setPlans(savedLists);
      await rememberMarkets(list);
      await rememberLists(savedLists);
    } catch (caught) {
      if (isOffline(caught)) {
        setMarkets(await cachedMarkets());
        setPlans(await cachedLists());
        return;
      }
      setError(caught instanceof Error ? caught.message : "Não foi possível listar supermercados.");
    }
  }

  function chosenBudget() {
    const budget = parsePrice(budgetInput);
    if (!budget) {
      setBudgetError("Informe quanto pretende gastar. Exemplo: 300,00");
      setBusy(false);
      return null;
    }
    setBudgetError("");
    return Number(budget);
  }

  async function startAt(supermarketId: string) {
    const budget = chosenBudget();
    if (budget == null) {
      return;
    }
    setBusy(true);
    try {
      const plan = chosenPlan();
      const created = await api<Purchase>("/api/purchases", {
        method: "POST",
        body: JSON.stringify({ supermarketId, budget, shoppingListId: plan?.id ?? null }),
      });
      setPurchase(created);
      await rememberOpen(created);
      setChooserOpen(false);
      setMarketName("");
      setBudgetInput("");
    } catch (caught) {
      if (!isOffline(caught)) {
        Alert.alert("Compra", caught instanceof Error ? caught.message : "Não foi possível começar.");
        return;
      }
      const waiting = await readPending();
      if (waiting && hasPending(waiting)) {
        Alert.alert("Compra guardada", "A compra anterior ainda está neste celular e sobe quando a rede voltar.");
        return;
      }
      const name = markets.find((market) => market.id === supermarketId)?.name ?? "Supermercado";
      const plan = chosenPlan();
      const cart = await queueStart({
        id: supermarketId,
        name,
        budget,
        shoppingListId: plan?.id ?? null,
        shoppingListName: plan?.name ?? null,
        plan: plan?.items ?? [],
      });
      if (cart) {
        setPurchase(asPurchase(cart));
        setNote("Sem rede. Os lançamentos ficam neste celular.");
        setChooserOpen(false);
        setMarketName("");
        setBudgetInput("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function createMarket() {
    const name = marketName.trim();
    if (!name) {
      return;
    }
    if (chosenBudget() == null) {
      return;
    }
    setBusy(true);
    try {
      const market = await api<Supermarket>("/api/supermarkets", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      await startAt(market.id);
    } catch (caught) {
      if (!isOffline(caught)) {
        Alert.alert("Supermercado", caught instanceof Error ? caught.message : "Não foi possível cadastrar.");
        setBusy(false);
        return;
      }
      const waiting = await readPending();
      if (waiting && hasPending(waiting)) {
        Alert.alert("Compra guardada", "A compra anterior ainda está neste celular e sobe quando a rede voltar.");
        setBusy(false);
        return;
      }
      const budget = chosenBudget();
      if (budget == null) {
        return;
      }
      const plan = chosenPlan();
      const cart = await queueStart({
        id: null,
        name,
        budget,
        shoppingListId: plan?.id ?? null,
        shoppingListName: plan?.name ?? null,
        plan: plan?.items ?? [],
      });
      if (cart) {
        setPurchase(asPurchase(cart));
        setNote("Sem rede. Os lançamentos ficam neste celular.");
        setChooserOpen(false);
        setMarketName("");
        setBudgetInput("");
      }
      setBusy(false);
    }
  }

  async function changeQuantity(item: PurchaseItem, quantity: number) {
    if (!purchase || quantity < 1) {
      return;
    }
    try {
      const updated = await api<Purchase>(`/api/purchases/${purchase.id}/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ unitPrice: item.unitPrice, quantity }),
      });
      setPurchase(updated);
      await rememberOpen(updated);
    } catch (caught) {
      if (!isOffline(caught) && !purchase.id.startsWith("local:")) {
        setError(caught instanceof Error ? caught.message : "Não foi possível atualizar a quantidade.");
        return;
      }
      const cart = await queueQuantity(purchase, item.id, quantity);
      if (cart) {
        setPurchase(asPurchase(cart));
        setNote("Sem rede. Os lançamentos ficam neste celular.");
      }
    }
  }

  function edit(item: PurchaseItem) {
    if (!purchase) {
      return;
    }
    router.push({
      pathname: "/confirm",
      params: {
        purchaseId: purchase.id,
        barcode: item.barcode,
        itemId: item.id,
        name: item.productName,
        brand: item.brand ?? "",
        imageUrl: item.imageUrl ?? "",
        packageSize: item.packageSize ?? "",
        unitPrice: String(item.unitPrice),
        quantity: String(item.quantity),
        offerKind: item.offerKind,
        offerTake: item.offerTake == null ? "" : String(item.offerTake),
        offerPay: item.offerPay == null ? "" : String(item.offerPay),
        offerPercent: item.offerPercent == null ? "" : String(item.offerPercent),
        offerFromQuantity: item.offerFromQuantity == null ? "" : String(item.offerFromQuantity),
        offerFromPrice: item.offerFromPrice == null ? "" : String(item.offerFromPrice),
      },
    });
  }

  function holdItem(item: PurchaseItem) {
    setHeldItem(item);
  }

  async function remove(item: PurchaseItem) {
    if (!purchase) {
      return;
    }
    try {
      const updated = await api<Purchase>(`/api/purchases/${purchase.id}/items/${item.id}`, { method: "DELETE" });
      setPurchase(updated);
      await rememberOpen(updated);
    } catch (caught) {
      if (!isOffline(caught) && !purchase.id.startsWith("local:")) {
        setError(caught instanceof Error ? caught.message : "Não foi possível tirar o produto.");
        return;
      }
      const cart = await queueRemove(purchase, item.id);
      setPurchase(cart ? asPurchase(cart) : null);
      setNote("Sem rede. Os lançamentos ficam neste celular.");
    }
  }

  function confirmFinish() {
    if (!purchase || busy) {
      return;
    }
    setFinishOpen(true);
  }

  async function finish() {
    if (!purchase) {
      return;
    }
    setBusy(true);
    try {
      const saved = await api<Purchase>(`/api/purchases/${purchase.id}/finish`, { method: "POST" });
      setPurchase(null);
      await rememberOpen(null);
      router.navigate(`/(app)/(tabs)/history/${saved.id}`);
    } catch (caught) {
      if (isOffline(caught) || purchase.id.startsWith("local:")) {
        await queueFinish(purchase);
        setPurchase(null);
        await rememberOpen(null);
        setNote("Compra guardada neste celular. Ela entra no histórico quando a rede voltar.");
      } else {
        Alert.alert("Salvar compra", caught instanceof Error ? caught.message : "Não foi possível salvar.");
      }
    } finally {
      setBusy(false);
    }
  }

  function discard() {
    if (!purchase) {
      return;
    }
    setDiscardOpen(true);
  }

  async function confirmDiscard() {
    if (!purchase) {
      return;
    }
    setDiscardOpen(false);
    try {
      await api(`/api/purchases/${purchase.id}`, { method: "DELETE" });
    } catch (caught) {
      if (isOffline(caught) || purchase.id.startsWith("local:")) {
        await queueDiscard(purchase);
      }
    }
    setPurchase(null);
    await rememberOpen(null);
  }

  const budget = purchase?.budget != null ? Number(purchase.budget) : null;
  const spent = Number(purchase?.total ?? 0);
  const remaining = budget == null ? null : Math.round((budget - spent) * 100) / 100;
  const overBudget = remaining != null && remaining < 0;

  return (
    <Screen>
      <View style={[styles.header, { paddingHorizontal: layout.gutter, minHeight: layout.tablet ? 72 : 56 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { fontSize: layout.type.aux }]}>Olá, {user?.name?.split(" ")[0] ?? "você"}</Text>
          <Text style={[styles.heading, { fontSize: layout.type.title }]}>Compra atual</Text>
          {layout.tablet ? <Text style={[styles.itemMeta, { fontSize: layout.type.aux }]}>O total fica visível enquanto a lista rola.</Text> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Sair" onPress={signOut} style={styles.logoutHit}>
          <Text style={[styles.logout, { fontSize: layout.type.body }]}>Sair</Text>
        </Pressable>
      </View>

      <View
        accessibilityLabel={
          budget == null
            ? undefined
            : `Compra atual ${money(spent)}. Orçamento ${money(budget)}. ${overBudget ? "Passou do orçamento" : "Disponível"} ${money(overBudget ? Math.abs(remaining ?? 0) : remaining)}`
        }
        style={[styles.totalCard, { marginHorizontal: layout.gutter, padding: layout.tablet ? layout.space.xl : layout.space.lg }]}
      >
        <Text style={[styles.totalLabel, { fontSize: layout.type.aux }]}>{purchase ? purchase.supermarketName : "Nenhuma compra aberta"}</Text>
        {budget != null ? <Text style={[styles.totalLabel, { fontSize: layout.type.aux }]}>Compra atual</Text> : null}
        <TotalFigure value={money(spent)} size={layout.type.total} />
        {budget != null ? (
          <View style={{ gap: layout.space.xs }}>
            <View style={styles.budgetRow}>
              <Text style={[styles.totalLabel, { fontSize: layout.type.aux }]}>Orçamento</Text>
              <Text style={[styles.budgetValue, { fontSize: layout.type.body }]}>{money(budget)}</Text>
            </View>
            <View style={styles.budgetRow}>
              <Text style={[styles.totalLabel, overBudget && styles.budgetOver, { fontSize: layout.type.aux }]}>{overBudget ? "Passou do orçamento" : "Disponível"}</Text>
              <Text style={[styles.budgetValue, overBudget && styles.budgetOver, { fontSize: layout.type.body }]}>{money(overBudget ? Math.abs(remaining ?? 0) : remaining)}</Text>
            </View>
          </View>
        ) : null}
        <Text style={[styles.totalHint, { fontSize: layout.type.aux }]}>
          {purchase ? `${purchase.itemCount} ${purchase.itemCount === 1 ? "produto" : "produtos"} no carrinho` : "Comece escolhendo o supermercado"}
        </Text>
      </View>

      {note ? <Text style={[styles.note, { marginHorizontal: layout.gutter, fontSize: layout.type.aux }]}>{note}</Text> : null}
      {error ? (
        <View style={{ paddingHorizontal: layout.gutter }}>
          <FormError message={error} />
        </View>
      ) : null}

      <FlatList
        key={layout.columns}
        data={purchase?.items ?? []}
        ListHeaderComponent={
          purchase?.plan && purchase.plan.length > 0 ? (
            <View style={{ gap: layout.space.sm, marginBottom: layout.space.md }}>
              <Text style={[styles.planTitle, { fontSize: layout.type.body }]}>
                {purchase.shoppingListName ?? "Lista"} · {purchase.plan.filter((item) => item.bought).length} de {purchase.plan.length} na compra
              </Text>
              {purchase.plan.every((item) => item.bought) ? (
                <Text style={[styles.planDone, { fontSize: layout.type.aux }]}>Tudo da lista está na compra.</Text>
              ) : null}
              {purchase.plan.map((item) => (
                <View key={item.id} style={[styles.planRow, item.bought && styles.planRowBought]}>
                  <Text style={[styles.planName, item.bought && styles.planNameBought, { fontSize: layout.type.body }]}>{item.name}</Text>
                  <Text style={[styles.planState, { fontSize: layout.type.aux }]}>{item.bought ? "Na compra" : "Falta comprar"}</Text>
                </View>
              ))}
            </View>
          ) : undefined
        }
        keyExtractor={(item) => item.id}
        numColumns={layout.columns}
        columnWrapperStyle={layout.columns > 1 ? { gap: layout.space.md } : undefined}
        contentContainerStyle={[styles.list, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}
        ListEmptyComponent={
          <Text style={[styles.empty, { fontSize: layout.type.body }]}>
            Aponte a câmera para o código de barras, confirme se é o produto da gôndola e lance o preço que está na etiqueta.
          </Text>
        }
        renderItem={({ item }) => (
          <Animated.View entering={FadeIn.duration(240)} layout={LinearTransition.duration(240)} style={[styles.item, { flex: 1 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.productName}
              accessibilityHint="Segure por 2 segundos para editar ou excluir"
              delayLongPress={2000}
              onLongPress={() => holdItem(item)}
              style={({ pressed }) => [{ flex: 1, gap: layout.space.xs }, pressed && { opacity: 0.55 }]}
            >
              <Text style={[styles.itemName, { fontSize: layout.type.body }]}>{item.productName}</Text>
              <Text style={[styles.itemMeta, { fontSize: layout.type.aux }]}>
                {money(item.unitPrice)} cada{item.packageSize ? ` · ${item.packageSize}` : ""}
              </Text>
              {item.offerLabel ? <Text style={styles.itemOffer}>{item.offerLabel}</Text> : null}
              {item.priceRise ? (
                <Text style={[styles.itemRise, { fontSize: layout.type.aux }]}>
                  Mais caro. Passou de 10% da última compra
                  {item.previousUnitPrice != null ? `, que foi ${money(item.previousUnitPrice)}` : ""}.
                </Text>
              ) : null}
              <Text style={styles.itemTotal}>{money(item.lineTotal)}</Text>
            </Pressable>
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.quantity === 1 ? `Remover ${item.productName}` : `Diminuir ${item.productName}`}
                style={styles.step}
                onPress={() => (item.quantity === 1 ? remove(item) : changeQuantity(item, item.quantity - 1))}
              >
                <Text style={styles.stepLabel}>{item.quantity === 1 ? "×" : "−"}</Text>
              </Pressable>
              <Text style={[styles.qty, { fontSize: layout.type.body }]}>{item.quantity}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar ${item.productName}`} style={styles.step} onPress={() => changeQuantity(item, item.quantity + 1)}>
                <Text style={styles.stepLabel}>+</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}
      />

      <View style={[styles.footer, { paddingHorizontal: layout.gutter, paddingBottom: layout.space.lg }]}>
        {purchase ? (
          <>
            <Button prominent label="Escanear produto" onPress={() => router.push({ pathname: "/scan", params: { purchaseId: purchase.id } })} />
            <Button label="Salvar no histórico" tone="secondary" onPress={confirmFinish} loading={busy} />
            <Pressable accessibilityRole="button" accessibilityLabel="Descartar compra" onPress={discard} style={styles.discardHit}>
              <Text style={[styles.discard, { fontSize: layout.type.body }]}>Descartar compra</Text>
            </Pressable>
          </>
        ) : (
          <Button label="Começar compra" onPress={openChooser} />
        )}
      </View>

      <Modal visible={chooserOpen} animationType="slide" transparent onRequestClose={() => setChooserOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <View style={[styles.modal, { paddingHorizontal: layout.gutter, paddingBottom: layout.space.xxl }]}>
            <Text style={styles.modalTitle}>Em qual supermercado?</Text>
            <Text style={[styles.planTitle, { fontSize: layout.type.body }]}>Lista de compras</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: planId == null }}
              style={[styles.planChoice, planId == null && styles.planChoiceOn]}
              onPress={() => setPlanId(null)}
            >
              <Text style={styles.marketName}>Comprar sem lista</Text>
            </Pressable>
            {plans.map((list) => (
              <Pressable
                key={list.id}
                accessibilityRole="button"
                accessibilityState={{ selected: planId === list.id }}
                accessibilityLabel={`${list.name}, ${list.items.length} produtos`}
                style={[styles.planChoice, planId === list.id && styles.planChoiceOn]}
                onPress={() => setPlanId(list.id)}
              >
                <Text style={styles.marketName}>{list.name}</Text>
                <Text style={[styles.itemMeta, { fontSize: layout.type.aux }]}>
                  {list.items.length} {list.items.length === 1 ? "produto" : "produtos"}
                </Text>
              </Pressable>
            ))}
            {plans.length === 0 ? <Text style={[styles.confirmCopy, { fontSize: layout.type.aux }]}>Crie uma lista na aba Listas antes de sair de casa.</Text> : null}
            <Text style={[styles.confirmCopy, { fontSize: layout.type.body }]}>Defina quanto pretende gastar. Durante a compra, o disponível acompanha o total.</Text>
            <Field
              label="Quanto pretende gastar"
              keyboardType="number-pad"
              value={budgetInput}
              onChangeText={(text) => {
                setBudgetInput(typePrice(text));
                setBudgetError("");
              }}
              placeholder="0,00"
            />
            <FormError message={budgetError} />
            {markets.map((market) => (
              <Pressable key={market.id} style={styles.marketRow} onPress={() => startAt(market.id)} disabled={busy}>
                <Text style={styles.marketName}>{market.name}</Text>
              </Pressable>
            ))}
            <TextInput
              value={marketName}
              onChangeText={setMarketName}
              placeholder="Novo supermercado"
              placeholderTextColor={colors.muted}
              style={styles.marketInput}
            />
            <Button label="Cadastrar e começar" onPress={createMarket} loading={busy} />
            <Button label="Fechar" tone="secondary" onPress={() => setChooserOpen(false)} />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <AppDialog
        visible={finishOpen}
        kicker="compra"
        title="Salvar no histórico"
        copy={`A compra em ${purchase?.supermarketName ?? "este mercado"} será encerrada. Depois disso ela não recebe novos produtos.`}
        onClose={() => setFinishOpen(false)}
      >
        <View style={styles.confirmTotal}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={[styles.confirmTotalValue, { fontSize: layout.type.total }]}>{money(purchase?.total ?? 0)}</Text>
        </View>
        <Button label="Salvar" onPress={() => { setFinishOpen(false); void finish(); }} />
        <Button label="Continuar comprando" tone="secondary" onPress={() => setFinishOpen(false)} />
      </AppDialog>

      <AppDialog
        visible={discardOpen}
        kicker="compra"
        title="Descartar compra"
        copy="Os produtos desta ida ao mercado serão apagados."
        onClose={() => setDiscardOpen(false)}
      >
        <Button label="Descartar" tone="danger" onPress={() => void confirmDiscard()} />
        <Button label="Continuar comprando" tone="secondary" onPress={() => setDiscardOpen(false)} />
      </AppDialog>

      <AppDialog
        visible={heldItem != null}
        kicker="produto"
        title={heldItem?.productName ?? "Produto"}
        copy="Altere o lançamento ou tire o produto desta compra."
        onClose={() => setHeldItem(null)}
      >
        <Button
          label="Editar"
          onPress={() => {
            const item = heldItem;
            setHeldItem(null);
            if (item) {
              edit(item);
            }
          }}
        />
        <Button
          label="Excluir da lista"
          tone="danger"
          onPress={() => {
            const item = heldItem;
            setHeldItem(null);
            if (item) {
              void remove(item);
            }
          }}
        />
        <Button label="Cancelar" tone="secondary" onPress={() => setHeldItem(null)} />
      </AppDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 22, paddingTop: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  kicker: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700", fontSize: 13 },
  heading: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 28, fontWeight: "700" },
  logout: { color: colors.blue, fontFamily: fonts.bold, fontWeight: "700" },
  logoutHit: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  totalCard: { margin: 22, marginBottom: 8, backgroundColor: colors.greenDark, borderRadius: 16, padding: 22, gap: 6 },
  totalLabel: { color: colors.mint, fontFamily: fonts.semibold, fontSize: 14, fontWeight: "600" },
  totalValue: { color: colors.white, fontFamily: fonts.bold, fontSize: 44, fontWeight: "700", letterSpacing: -1 },
  totalHint: { color: colors.mint, fontFamily: fonts.regular, fontSize: 14 },
  budgetRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  budgetValue: { color: colors.white, fontFamily: fonts.bold, fontWeight: "700" },
  budgetOver: { color: colors.warning },
  note: { color: colors.greenDark, fontFamily: fonts.semibold, backgroundColor: colors.mint, marginHorizontal: 22, marginBottom: 8, borderRadius: 14, padding: 12, fontWeight: "600" },
  error: { color: colors.danger, fontFamily: fonts.regular, paddingHorizontal: 22 },
  list: { paddingHorizontal: 22, paddingBottom: 12, gap: 10 },
  empty: { color: colors.muted, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, marginTop: 8 },
  item: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: "row", gap: 12, alignItems: "center", ...shadow },
  itemName: { color: colors.ink, fontFamily: fonts.bold, fontSize: 16, fontWeight: "700" },
  itemMeta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13 },
  itemOffer: { color: colors.warning, fontFamily: fonts.bold, fontSize: 13, fontWeight: "700" },
  itemRise: { color: colors.warning, fontFamily: fonts.bold, fontWeight: "700" },
  itemTotal: { color: colors.green, fontFamily: fonts.bold, fontSize: 16, fontWeight: "700" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.mint, alignItems: "center", justifyContent: "center" },
  stepLabel: { color: colors.greenDark, fontFamily: fonts.bold, fontSize: 18, fontWeight: "700" },
  qty: { minWidth: 18, textAlign: "center", color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  footer: { padding: 22, gap: 10 },
  discard: { textAlign: "center", color: colors.danger, fontFamily: fonts.bold, fontWeight: "700" },
  discardHit: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(18, 60, 53, 0.35)" },
  modal: { backgroundColor: colors.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 22, gap: 12 },
  modalTitle: { fontSize: 22, fontFamily: fonts.bold, fontWeight: "700", color: colors.greenDark },
  marketRow: { backgroundColor: colors.card, borderRadius: 14, padding: 14, minHeight: 48, justifyContent: "center", ...shadow },
  marketName: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 16, fontWeight: "600" },
  marketInput: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.ink, fontFamily: fonts.regular },
  planTitle: { color: colors.greenDark, fontFamily: fonts.bold, fontWeight: "700" },
  planDone: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700" },
  planRow: { backgroundColor: colors.card, borderRadius: 16, padding: 14, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, ...shadow },
  planRowBought: { backgroundColor: colors.mint },
  planName: { flex: 1, color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  planNameBought: { color: colors.greenDark },
  planState: { color: colors.muted, fontFamily: fonts.bold, fontWeight: "700" },
  planChoice: { backgroundColor: colors.card, borderRadius: 14, padding: 14, minHeight: 48, justifyContent: "center", borderWidth: 2, borderColor: "transparent", ...shadow },
  planChoiceOn: { borderColor: colors.blue, backgroundColor: colors.mint },
  confirmBackdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(18, 60, 53, 0.35)" },
  confirmCard: { width: "100%", backgroundColor: colors.card, borderRadius: 16, ...shadow },
  confirmCopy: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 22 },
  confirmTotal: { backgroundColor: colors.greenDark, borderRadius: 16, padding: 16, gap: 4 },
  confirmTotalValue: { color: colors.white, fontFamily: fonts.bold, fontWeight: "700", letterSpacing: -0.6 },
});

function AppDialog({
  visible,
  kicker,
  title,
  copy,
  onClose,
  children,
}: {
  visible: boolean;
  kicker: string;
  title: string;
  copy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const layout = useResponsive();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.confirmBackdrop}>
        <Pressable accessibilityLabel="Fechar" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.confirmCard, { marginHorizontal: layout.gutter, padding: layout.gutter, gap: layout.space.md, maxWidth: layout.tablet ? 420 : undefined }]}>
          <Text style={[styles.kicker, { fontSize: layout.type.aux }]}>{kicker}</Text>
          <Text style={[styles.modalTitle, { fontSize: layout.type.section }]}>{title}</Text>
          <Text style={[styles.confirmCopy, { fontSize: layout.type.body }]}>{copy}</Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

function TotalFigure({ value, size }: { value: string; size: number }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSequence(withTiming(1.04, { duration: 140 }), withTiming(1, { duration: 200 }));
  }, [scale, value]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.Text style={[styles.totalValue, motion, { fontSize: size }]}>{value}</Animated.Text>;
}
