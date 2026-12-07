import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";
import { markPlan } from "./format";
import { lineTotal, offerText, type OfferKind } from "./offer";
import { ApiError, type Purchase, type PurchaseItem, type ShoppingList, type Supermarket } from "./types";

const CART_KEY = "acompanhaai.pending-cart";
const MARKETS_KEY = "acompanhaai.markets";
const LISTS_KEY = "acompanhaai.shopping-lists";
const OPEN_KEY = "acompanhaai.open-purchase";

export type PendingItem = {
  localId: string;
  serverId: string | null;
  barcode: string;
  productName: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  unitPrice: number;
  quantity: number;
  offerKind: OfferKind;
  offerTake: number | null;
  offerPay: number | null;
  offerPercent: number | null;
  offerFromQuantity: number | null;
  offerFromPrice: number | null;
  state: "new" | "clean" | "dirty" | "removed";
};

export type PendingCart = {
  id: string;
  serverId: string | null;
  supermarketId: string | null;
  supermarketName: string;
  pendingMarketName: string | null;
  startedAt: string;
  budget: number | null;
  shoppingListId: string | null;
  shoppingListName: string | null;
  plan: { id: string; name: string }[];
  finish: boolean;
  discard: boolean;
  items: PendingItem[];
};

export type ItemDraft = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  unitPrice: string;
  quantity: number;
  offerKind: OfferKind;
  offerTake: number | null;
  offerPay: number | null;
  offerPercent: number | null;
  offerFromQuantity: number | null;
  offerFromPrice: string | null;
};

const listeners = new Set<() => void>();
let chain: Promise<unknown> = Promise.resolve();

export function isOffline(error: unknown) {
  return error instanceof ApiError && error.status === 0;
}

export function subscribePending(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hasPending(cart: PendingCart | null) {
  if (!cart) {
    return false;
  }
  if (!cart.serverId || cart.pendingMarketName || cart.finish || cart.discard) {
    return true;
  }
  return cart.items.some((item) => item.state !== "clean");
}

export async function cachedMarkets() {
  const raw = await AsyncStorage.getItem(MARKETS_KEY);
  return raw ? (JSON.parse(raw) as Supermarket[]) : [];
}

export async function rememberMarkets(markets: Supermarket[]) {
  await AsyncStorage.setItem(MARKETS_KEY, JSON.stringify(markets));
}

export async function cachedLists() {
  const raw = await AsyncStorage.getItem(LISTS_KEY);
  return raw ? (JSON.parse(raw) as ShoppingList[]) : [];
}

export async function rememberLists(lists: ShoppingList[]) {
  await AsyncStorage.setItem(LISTS_KEY, JSON.stringify(lists));
}

export async function rememberOpen(purchase: Purchase | null) {
  if (!purchase) {
    await AsyncStorage.removeItem(OPEN_KEY);
    return;
  }
  if (purchase.id.startsWith("local:")) {
    return;
  }
  await AsyncStorage.setItem(OPEN_KEY, JSON.stringify(purchase));
}

export async function readOpen() {
  return rememberedOpen();
}

async function rememberedOpen() {
  const raw = await AsyncStorage.getItem(OPEN_KEY);
  return raw ? (JSON.parse(raw) as Purchase) : null;
}

export async function readPending() {
  const raw = await AsyncStorage.getItem(CART_KEY);
  return raw ? (JSON.parse(raw) as PendingCart) : null;
}

export function asPurchase(cart: PendingCart): Purchase {
  const visible = cart.items.filter((item) => item.state !== "removed");
  const items = visible.map(asItem);
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0);
  return {
    id: cart.serverId ?? cart.id,
    status: "IN_PROGRESS",
    supermarketId: cart.supermarketId ?? "",
    supermarketName: cart.supermarketName,
    startedAt: cart.startedAt,
    finishedAt: null,
    budget: cart.budget ?? null,
    shoppingListId: cart.shoppingListId ?? null,
    shoppingListName: cart.shoppingListName ?? null,
    plan: markPlan(cart.plan, items.map((item) => item.productName)),
    total,
    itemCount: items.length,
    items,
  };
}

export async function queueStart(market: {
  id: string | null;
  name: string;
  budget: number;
  shoppingListId?: string | null;
  shoppingListName?: string | null;
  plan?: { id: string; name: string }[];
}) {
  return mutate(async (current) => {
    if (current && hasPending(current)) {
      return current;
    }
    const cart: PendingCart = {
      id: localId(),
      serverId: null,
      supermarketId: market.id,
      supermarketName: market.name,
      pendingMarketName: market.id ? null : market.name,
      startedAt: new Date().toISOString(),
      budget: market.budget,
      shoppingListId: market.shoppingListId ?? null,
      shoppingListName: market.shoppingListName ?? null,
      plan: market.plan ?? [],
      finish: false,
      discard: false,
      items: [],
    };
    return cart;
  });
}

export async function queueAdd(purchaseId: string, draft: ItemDraft) {
  return mutate(async (current) => {
    const remembered = await rememberedOpen();
    const cart = current && (current.serverId === purchaseId || current.id === purchaseId)
      ? current
      : remembered && remembered.id === purchaseId
        ? fromPurchase(remembered)
        : {
            id: purchaseId.startsWith("local:") ? purchaseId : localId(),
            serverId: purchaseId.startsWith("local:") ? null : purchaseId,
            supermarketId: null,
            supermarketName: "Compra atual",
            pendingMarketName: null,
            startedAt: new Date().toISOString(),
            budget: null,
            shoppingListId: null,
            shoppingListName: null,
            plan: [],
            finish: false,
            discard: false,
            items: [],
          };
    const next = draftItem(draft);
    const existing = cart.items.find((item) => item.state !== "removed" && sameLine(item, next));
    if (existing) {
      existing.quantity = Math.min(999, existing.quantity + next.quantity);
      if (existing.state === "clean") {
        existing.state = "dirty";
      }
    } else {
      cart.items.push(next);
    }
    return cart;
  });
}

export async function queueEdit(purchaseId: string, itemId: string, draft: ItemDraft) {
  return mutate(async (current) => {
    let cart = current;
    if (!cart || (cart.serverId !== purchaseId && cart.id !== purchaseId)) {
      const open = await rememberedOpen();
      cart = open && open.id === purchaseId ? fromPurchase(open) : cart;
    }
    if (!cart) {
      return current;
    }
    const item = cart.items.find((entry) => entry.localId === itemId || entry.serverId === itemId);
    if (!item || item.state === "removed") {
      return cart;
    }
    item.productName = draft.name;
    item.brand = draft.brand;
    item.imageUrl = draft.imageUrl;
    item.packageSize = draft.packageSize;
    item.unitPrice = Number(draft.unitPrice);
    item.quantity = draft.quantity;
    item.offerKind = draft.offerKind;
    item.offerTake = draft.offerTake;
    item.offerPay = draft.offerPay;
    item.offerPercent = draft.offerPercent;
    item.offerFromQuantity = draft.offerFromQuantity;
    item.offerFromPrice = draft.offerFromPrice ? Number(draft.offerFromPrice) : null;
    if (item.state === "clean") {
      item.state = "dirty";
    }
    return cart;
  });
}

export async function queueQuantity(base: Purchase, itemId: string, quantity: number) {
  return mutate(async (current) => {
    const cart = current ?? fromPurchase(base);
    const item = cart.items.find((entry) => entry.localId === itemId || entry.serverId === itemId);
    if (!item || item.state === "removed") {
      return cart;
    }
    item.quantity = quantity;
    if (item.state === "clean") {
      item.state = "dirty";
    }
    return cart;
  });
}

export async function queueRemove(base: Purchase, itemId: string) {
  return mutate(async (current) => {
    const cart = current ?? fromPurchase(base);
    const item = cart.items.find((entry) => entry.localId === itemId || entry.serverId === itemId);
    if (!item) {
      return cart;
    }
    if (item.state === "new") {
      cart.items = cart.items.filter((entry) => entry.localId !== item.localId);
    } else {
      item.state = "removed";
    }
    return cart;
  });
}

export async function queueFinish(base: Purchase) {
  return mutate(async (current) => {
    const cart = current ?? fromPurchase(base);
    cart.finish = true;
    return cart;
  });
}

export async function queueDiscard(base: Purchase) {
  return mutate(async (current) => {
    const cart = current ?? fromPurchase(base);
    if (!cart.serverId && cart.items.every((item) => item.state === "new" || item.state === "removed")) {
      return null;
    }
    cart.discard = true;
    return cart;
  });
}

export async function flushPending() {
  return mutate(async (current) => {
    if (!current || !hasPending(current)) {
      return current;
    }
    try {
      return await send(current);
    } catch (caught) {
      if (isOffline(caught)) {
        return current;
      }
      throw caught;
    }
  });
}

async function persist(cart: PendingCart | null) {
  if (cart) {
    await AsyncStorage.setItem(CART_KEY, JSON.stringify(cart));
  } else {
    await AsyncStorage.removeItem(CART_KEY);
  }
}

async function send(cart: PendingCart): Promise<PendingCart | null> {
  if (cart.discard) {
    if (cart.serverId) {
      await api(`/api/purchases/${cart.serverId}`, { method: "DELETE" });
    }
    return null;
  }
  if (cart.pendingMarketName) {
    const market = await api<Supermarket>("/api/supermarkets", {
      method: "POST",
      body: JSON.stringify({ name: cart.pendingMarketName }),
    });
    cart.supermarketId = market.id;
    cart.pendingMarketName = null;
    await persist(cart);
    const known = await cachedMarkets();
    await rememberMarkets([...known.filter((entry) => entry.id !== market.id), market]);
  }
  if (!cart.serverId) {
    if (!cart.supermarketId) {
      throw new ApiError("Escolha o supermercado de novo quando a rede voltar.", 0);
    }
    try {
      const created = await api<Purchase>("/api/purchases", {
        method: "POST",
        body: JSON.stringify({ supermarketId: cart.supermarketId, budget: cart.budget, shoppingListId: cart.shoppingListId }),
      });
      cart.serverId = created.id;
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        const open = await api<Purchase | undefined>("/api/purchases/current");
        if (!open?.id) {
          throw caught;
        }
        cart.serverId = open.id;
        cart.supermarketName = open.supermarketName;
        cart.budget = open.budget;
        cart.shoppingListId = open.shoppingListId ?? null;
        cart.shoppingListName = open.shoppingListName ?? null;
        cart.plan = (open.plan ?? []).map((item) => ({ id: item.id, name: item.name }));
      } else {
        throw caught;
      }
    }
    await persist(cart);
  }
  for (const item of cart.items) {
    if (item.state === "removed" && item.serverId) {
      await api(`/api/purchases/${cart.serverId}/items/${item.serverId}`, { method: "DELETE" });
      item.serverId = null;
    }
  }
  cart.items = cart.items.filter((item) => item.state !== "removed");
  await persist(cart);
  for (const item of cart.items) {
    if (item.state === "new") {
      const saved = await api<Purchase>(`/api/purchases/${cart.serverId}/items`, {
        method: "POST",
        body: JSON.stringify(itemBody(item)),
      });
      const match = saved.items.find((entry) => entry.barcode === item.barcode && Number(entry.unitPrice) === item.unitPrice && entry.offerKind === item.offerKind);
      item.serverId = match?.id ?? item.serverId;
      item.state = "clean";
      await persist(cart);
    } else if (item.state === "dirty" && item.serverId) {
      await api(`/api/purchases/${cart.serverId}/items/${item.serverId}`, {
        method: "PATCH",
        body: JSON.stringify({
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          name: item.productName,
          brand: item.brand,
          offerKind: item.offerKind,
          offerTake: item.offerTake,
          offerPay: item.offerPay,
          offerPercent: item.offerPercent,
          offerFromQuantity: item.offerFromQuantity,
          offerFromPrice: item.offerFromPrice,
        }),
      });
      item.state = "clean";
      await persist(cart);
    }
  }
  if (cart.finish && cart.serverId) {
    await api(`/api/purchases/${cart.serverId}/finish`, { method: "POST" });
    return null;
  }
  return hasPending(cart) ? cart : null;
}

async function mutate(change: (current: PendingCart | null) => Promise<PendingCart | null>) {
  const run = chain.then(async () => {
    const before = await AsyncStorage.getItem(CART_KEY);
    const next = await change(await readPending());
    if (next) {
      await AsyncStorage.setItem(CART_KEY, JSON.stringify(next));
    } else {
      await AsyncStorage.removeItem(CART_KEY);
    }
    const after = await AsyncStorage.getItem(CART_KEY);
    if (before !== after) {
      listeners.forEach((listener) => listener());
    }
    return next;
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function fromPurchase(purchase: Purchase): PendingCart {
  return {
    id: purchase.id.startsWith("local:") ? purchase.id : localId(),
    serverId: purchase.id.startsWith("local:") ? null : purchase.id,
    supermarketId: purchase.supermarketId || null,
    supermarketName: purchase.supermarketName,
    pendingMarketName: null,
    startedAt: purchase.startedAt,
    budget: purchase.budget,
    shoppingListId: purchase.shoppingListId ?? null,
    shoppingListName: purchase.shoppingListName ?? null,
    plan: (purchase.plan ?? []).map((item) => ({ id: item.id, name: item.name })),
    finish: false,
    discard: false,
    items: purchase.items.map((item) => ({
      localId: item.id,
      serverId: item.id.startsWith("local:") ? null : item.id,
      barcode: item.barcode,
      productName: item.productName,
      brand: item.brand,
      imageUrl: item.imageUrl,
      packageSize: item.packageSize,
      unitPrice: Number(item.unitPrice),
      quantity: item.quantity,
      offerKind: item.offerKind ?? "NONE",
      offerTake: item.offerTake ?? null,
      offerPay: item.offerPay ?? null,
      offerPercent: item.offerPercent ?? null,
      offerFromQuantity: item.offerFromQuantity ?? null,
      offerFromPrice: item.offerFromPrice ?? null,
      state: item.id.startsWith("local:") ? "new" : "clean",
    })),
  };
}

function draftItem(draft: ItemDraft): PendingItem {
  return {
    localId: localId(),
    serverId: null,
    barcode: draft.barcode,
    productName: draft.name,
    brand: draft.brand,
    imageUrl: draft.imageUrl,
    packageSize: draft.packageSize,
    unitPrice: Number(draft.unitPrice),
    quantity: draft.quantity,
    offerKind: draft.offerKind,
    offerTake: draft.offerTake,
    offerPay: draft.offerPay,
    offerPercent: draft.offerPercent,
    offerFromQuantity: draft.offerFromQuantity,
    offerFromPrice: draft.offerFromPrice ? Number(draft.offerFromPrice) : null,
    state: "new",
  };
}

function asItem(item: PendingItem): PurchaseItem {
  const total = lineTotal({
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    kind: item.offerKind,
    take: item.offerTake ?? undefined,
    pay: item.offerPay ?? undefined,
    percent: item.offerPercent ?? undefined,
    fromQuantity: item.offerFromQuantity ?? undefined,
    fromPrice: item.offerFromPrice ?? undefined,
  });
  return {
    id: item.serverId ?? item.localId,
    barcode: item.barcode,
    productName: item.productName,
    brand: item.brand,
    imageUrl: item.imageUrl,
    packageSize: item.packageSize,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: total,
    offerKind: item.offerKind,
    offerLabel: offerText({
      kind: item.offerKind,
      take: item.offerTake,
      pay: item.offerPay,
      percent: item.offerPercent,
      fromQuantity: item.offerFromQuantity,
      fromPrice: item.offerFromPrice,
    }),
    offerTake: item.offerTake,
    offerPay: item.offerPay,
    offerPercent: item.offerPercent,
    offerFromQuantity: item.offerFromQuantity,
    offerFromPrice: item.offerFromPrice,
    priceRise: false,
    previousUnitPrice: null,
    risePercent: 0,
  };
}

function sameLine(item: PendingItem, next: PendingItem) {
  return (
    item.barcode === next.barcode &&
    item.unitPrice === next.unitPrice &&
    item.offerKind === next.offerKind &&
    item.offerTake === next.offerTake &&
    item.offerPay === next.offerPay &&
    item.offerPercent === next.offerPercent &&
    item.offerFromQuantity === next.offerFromQuantity &&
    item.offerFromPrice === next.offerFromPrice
  );
}

function itemBody(item: PendingItem) {
  return {
    barcode: item.barcode,
    unitPrice: Number(item.unitPrice.toFixed(2)),
    quantity: item.quantity,
    name: item.productName,
    brand: item.brand,
    offerKind: item.offerKind,
    offerTake: item.offerTake,
    offerPay: item.offerPay,
    offerPercent: item.offerPercent,
    offerFromQuantity: item.offerFromQuantity,
    offerFromPrice: item.offerFromPrice,
  };
}

function localId() {
  return `local:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
