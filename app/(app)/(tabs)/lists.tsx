import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../src/api";
import { isOffline, rememberLists } from "../../../src/offline";
import { Trash } from "../../../src/icons";
import { useResponsive } from "../../../src/layout";
import { colors, fonts, shadow } from "../../../src/theme";
import type { ShoppingList } from "../../../src/types";
import { Button, Field, FormError, Screen, Title } from "../../../src/ui";

export default function ListsScreen() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [listName, setListName] = useState("");
  const [product, setProduct] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState("");
  const [knownNames, setKnownNames] = useState<string[]>([]);
  const [picker, setPicker] = useState<"purchases" | "lists" | null>(null);
  const layout = useResponsive();
  const open = lists.find((list) => list.id === openId) ?? null;
  const deleting = lists.find((list) => list.id === deleteId) ?? null;

  const load = useCallback(async () => {
    try {
      const found = await api<ShoppingList[]>("/api/shopping-lists");
      setLists(found);
      await rememberLists(found);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível carregar as listas.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (!openId) {
      return;
    }
    let active = true;
    api<string[]>("/api/products/known")
      .then((names) => {
        if (active) {
          setKnownNames(names);
        }
      })
      .catch(() => {
        if (active) {
          setKnownNames([]);
        }
      });
    return () => {
      active = false;
    };
  }, [openId]);

  async function createList() {
    const next = name.trim();
    if (!next) {
      setError("Dê um nome para a lista.");
      return;
    }
    setBusy(true);
    try {
      const created = await api<ShoppingList>("/api/shopping-lists", {
        method: "POST",
        body: JSON.stringify({ name: next }),
      });
      setName("");
      setListName(created.name);
      setError("");
      await load();
      setOpenId(created.id);
    } catch (caught) {
      setError(message(caught, "Não foi possível criar a lista."));
    } finally {
      setBusy(false);
    }
  }

  async function addProduct(chosen?: string) {
    if (!open) {
      return;
    }
    const next = (chosen ?? product).trim();
    if (!next) {
      setError("Escreva o produto.");
      return;
    }
    setBusy(true);
    try {
      const updated = await api<ShoppingList>(`/api/shopping-lists/${open.id}/items`, {
        method: "POST",
        body: JSON.stringify({ name: next }),
      });
      setProduct("");
      setError("");
      setLists((current) => {
        const next = current.map((list) => (list.id === updated.id ? updated : list));
        void rememberLists(next);
        return next;
      });
    } catch (caught) {
      setError(message(caught, "Não foi possível incluir o produto."));
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(itemId: string) {
    if (!open) {
      return;
    }
    try {
      const updated = await api<ShoppingList>(`/api/shopping-lists/${open.id}/items/${itemId}`, { method: "DELETE" });
      setLists((current) => current.map((list) => (list.id === updated.id ? updated : list)));
      setError("");
    } catch (caught) {
      setError(message(caught, "Não foi possível tirar o produto."));
    }
  }

  async function renameList() {
    if (!open) {
      return false;
    }
    const next = listName.trim();
    if (!next) {
      setError("Dê um nome para a lista.");
      return false;
    }
    if (next === open.name) {
      return true;
    }
    setBusy(true);
    try {
      const updated = await api<ShoppingList>(`/api/shopping-lists/${open.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: next }),
      });
      setLists((current) => {
        const replaced = current.map((list) => (list.id === updated.id ? updated : list));
        void rememberLists(replaced);
        return replaced;
      });
      setListName(updated.name);
      setError("");
      return true;
    } catch (caught) {
      setError(message(caught, "Não foi possível alterar o nome."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveList() {
    if (!open) {
      return;
    }
    if (!(await renameList())) {
      return;
    }
    const pending = product.trim();
    if (pending) {
      setBusy(true);
      try {
        const updated = await api<ShoppingList>(`/api/shopping-lists/${open.id}/items`, {
          method: "POST",
          body: JSON.stringify({ name: pending }),
        });
        setLists((current) => {
          const next = current.map((list) => (list.id === updated.id ? updated : list));
          void rememberLists(next);
          return next;
        });
      } catch (caught) {
        setError(message(caught, "Não foi possível incluir o produto."));
        setBusy(false);
        return;
      } finally {
        setBusy(false);
      }
    }
    setProduct("");
    setError("");
    setSavedNote(`Lista ${listName.trim()} salva. Ela já pode ser escolhida ao começar a compra.`);
    setOpenId(null);
  }

  async function removeList() {
    if (!deleteId) {
      return;
    }
    const id = deleteId;
    setDeleteId(null);
    try {
      await api(`/api/shopping-lists/${id}`, { method: "DELETE" });
      if (openId === id) {
        setOpenId(null);
      }
      await load();
    } catch (caught) {
      setError(message(caught, "Não foi possível apagar a lista."));
    }
  }

  const already = new Set((open?.items ?? []).map((item) => fold(item.name)));
  const query = fold(product);
  const fromOtherLists = uniqueNames(
    lists.filter((list) => list.id !== openId).flatMap((list) => list.items.map((item) => item.name)),
  ).filter((item) => !already.has(fold(item)) && matches(item, query));
  const fromPurchases = uniqueNames(knownNames).filter((item) => !already.has(fold(item)));

  return (
    <Screen>
      {open ? null : (
        <View style={[styles.pad, { paddingHorizontal: layout.gutter }]}>
          <Title kicker="listas" title="O que pretende comprar." subtitle="Monte a lista antes de sair. Ao começar a compra, escolha uma lista ou siga sem ela." />
        </View>
      )}
      <View style={{ paddingHorizontal: layout.gutter, gap: layout.space.sm }}>
        <FormError message={error} />
        {savedNote && !open ? <Text style={[styles.saved, { fontSize: layout.type.aux }]}>{savedNote}</Text> : null}
      </View>
      {open ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={[styles.editorHead, { paddingHorizontal: layout.gutter, gap: layout.space.sm }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Voltar às listas" onPress={() => setOpenId(null)} style={styles.backHit}>
              <Text style={[styles.back, { fontSize: layout.type.body }]}>Listas</Text>
            </Pressable>
            <Field
              label="Nome da lista"
              value={listName}
              onChangeText={setListName}
              onBlur={() => {
                if (listName.trim() && listName.trim() !== open.name) {
                  void renameList();
                }
              }}
            />
          </View>
          <Text style={[styles.section, { paddingHorizontal: layout.gutter, fontSize: layout.type.aux }]}>
            Produtos · {open.items.length}
          </Text>
          <FlatList
            style={{ flex: 1 }}
            data={open.items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.list, { paddingHorizontal: layout.gutter, gap: layout.space.sm }]}
            ListEmptyComponent={<Text style={[styles.empty, { fontSize: layout.type.body }]}>Nenhum produto ainda. Inclua um nome abaixo.</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={[styles.name, { flex: 1, fontSize: layout.type.body }]}>{item.name}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Tirar ${item.name}`} onPress={() => removeProduct(item.id)} style={styles.removeHit}>
                  <Text style={[styles.remove, { fontSize: layout.type.aux }]}>Tirar</Text>
                </Pressable>
              </View>
            )}
          />
          <View style={[styles.dock, { paddingHorizontal: layout.gutter, paddingBottom: layout.space.md, gap: layout.space.sm }]}>
            <View style={styles.addRow}>
              <View style={{ flex: 1 }}>
                <Field label="Produto" value={product} onChangeText={setProduct} placeholder="Nome avulso" />
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Incluir produto" onPress={() => void addProduct()} style={styles.addHit}>
                <Text style={styles.addLabel}>Incluir</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Compras anteriores" onPress={() => setPicker("purchases")} style={styles.select}>
              <Text style={[styles.selectLabel, { fontSize: layout.type.body }]}>Compras anteriores · {fromPurchases.length}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Outras listas" onPress={() => setPicker("lists")} style={styles.select}>
              <Text style={[styles.selectLabel, { fontSize: layout.type.body }]}>Outras listas · {fromOtherLists.length}</Text>
            </Pressable>
            <Button label="Salvar lista" onPress={saveList} loading={busy} />
            <Pressable accessibilityRole="button" accessibilityLabel="Apagar lista" onPress={() => setDeleteId(open.id)} style={styles.removeHit}>
              <Text style={[styles.remove, { fontSize: layout.type.body }]}>Apagar lista</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <>
          <FlatList
            style={{ flex: 1 }}
            data={lists}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.list, { paddingHorizontal: layout.gutter, gap: layout.space.md }]}
            ListEmptyComponent={<Text style={[styles.empty, { fontSize: layout.type.body }]}>Quando criar uma lista, ela aparece aqui para usar na próxima compra.</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.items.length} produtos`} style={{ flex: 1 }} onPress={() => { setSavedNote(""); setListName(item.name); setOpenId(item.id); }}>
                  <Text style={[styles.name, { fontSize: layout.type.body }]}>{item.name}</Text>
                  <Text style={[styles.meta, { fontSize: layout.type.aux }]}>
                    {item.items.length} {item.items.length === 1 ? "produto" : "produtos"}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Excluir ${item.name}`} onPress={() => setDeleteId(item.id)} style={styles.iconHit}>
                  <Trash color={colors.danger} />
                </Pressable>
              </View>
            )}
          />
          <View style={[styles.dock, { paddingHorizontal: layout.gutter, paddingBottom: layout.space.md, gap: layout.space.sm }]}>
            <Field label="Nova lista" value={name} onChangeText={setName} placeholder="Exemplo: feira da semana" />
            <Button label="Criar lista" onPress={createList} loading={busy} />
          </View>
        </>
      )}
      <Modal visible={picker != null} animationType="slide" transparent onRequestClose={() => setPicker(null)}>
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheet, { paddingHorizontal: layout.gutter, paddingBottom: layout.space.xl, gap: layout.space.sm }]}>
            <Text style={[styles.dialogTitle, { fontSize: layout.type.section }]}>{picker === "purchases" ? "Compras anteriores" : "Outras listas"}</Text>
            <FlatList
              data={picker === "purchases" ? fromPurchases : fromOtherLists}
              keyExtractor={(item) => item}
              style={{ maxHeight: 360 }}
              ListEmptyComponent={<Text style={[styles.empty, { fontSize: layout.type.body }]}>Nenhum nome restante.</Text>}
              renderItem={({ item }) => (
                <Pressable accessibilityRole="button" accessibilityLabel={`Incluir ${item}`} onPress={() => void addProduct(item)} style={styles.selectOption}>
                  <Text style={[styles.choiceLabel, { fontSize: layout.type.body }]}>{item}</Text>
                </Pressable>
              )}
            />
            <Button label="Fechar" tone="secondary" onPress={() => setPicker(null)} />
          </View>
        </View>
      </Modal>
      <Modal visible={deleteId != null} transparent animationType="fade" onRequestClose={() => setDeleteId(null)}>
        <View style={styles.backdrop}>
          <Pressable accessibilityLabel="Cancelar" style={StyleSheet.absoluteFill} onPress={() => setDeleteId(null)} />
          <View style={[styles.dialog, { marginHorizontal: layout.gutter, padding: layout.gutter, gap: layout.space.md }]}>
            <Text style={[styles.kicker, { fontSize: layout.type.aux }]}>lista</Text>
            <Text style={[styles.dialogTitle, { fontSize: layout.type.section }]}>Apagar lista</Text>
            <Text style={[styles.copy, { fontSize: layout.type.body }]}>A lista {deleting?.name} sai do celular. Uma compra já aberta deixa de usar esses produtos.</Text>
            <Button label="Apagar" tone="danger" onPress={removeList} />
            <Button label="Cancelar" tone="secondary" onPress={() => setDeleteId(null)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function uniqueNames(names: string[]) {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of names) {
    const key = fold(name);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    unique.push(name.trim());
  }
  return unique.sort((left, right) => left.localeCompare(right, "pt-BR"));
}

function matches(name: string, query: string) {
  return query.length === 0 || fold(name).includes(query);
}

function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function message(caught: unknown, fallback: string) {
  if (isOffline(caught)) {
    return "Sem rede. A lista fica disponível quando a conexão voltar.";
  }
  return caught instanceof Error ? caught.message : fallback;
}

const styles = StyleSheet.create({
  pad: { paddingTop: 12 },
  list: { paddingBottom: 12, paddingTop: 8 },
  editorHead: { paddingTop: 8 },
  backHit: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  back: { color: colors.blue, fontFamily: fonts.bold, fontWeight: "700" },
  section: { color: colors.muted, fontFamily: fonts.bold, fontWeight: "700", textTransform: "uppercase", marginTop: 4 },
  dock: { paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
  addRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  addHit: { minHeight: 52, minWidth: 96, borderRadius: 16, backgroundColor: colors.green, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  addLabel: { color: colors.white, fontFamily: fonts.bold, fontWeight: "700" },
  sheetBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(18, 60, 53, 0.35)" },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 18 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, ...shadow },
  name: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  meta: { color: colors.muted, fontFamily: fonts.regular },
  empty: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 22 },
  remove: { color: colors.danger, fontFamily: fonts.bold, fontWeight: "700" },
  removeHit: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  iconHit: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  saved: { color: colors.greenDark, fontFamily: fonts.semibold, backgroundColor: colors.mint, borderRadius: 14, padding: 12, fontWeight: "600" },
  choiceLabel: { color: colors.ink, fontFamily: fonts.bold, fontWeight: "700" },
  select: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, justifyContent: "center" },
  selectLabel: { color: colors.ink, fontFamily: fonts.semibold, fontWeight: "600" },
  selectOption: { minHeight: 48, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: colors.line },
  backdrop: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(18, 60, 53, 0.35)" },
  dialog: { width: "100%", maxWidth: 420, backgroundColor: colors.card, borderRadius: 16, ...shadow },
  kicker: { color: colors.green, fontFamily: fonts.bold, fontWeight: "700", textTransform: "uppercase" },
  dialogTitle: { color: colors.greenDark, fontFamily: fonts.bold, fontWeight: "700" },
  copy: { color: colors.muted, fontFamily: fonts.regular, lineHeight: 22 },
});
