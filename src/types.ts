export type AuthResponse = {
  token: string;
  userId: string;
  name: string;
  email: string;
  refreshToken?: string;
  expiresIn?: number;
};

export type Supermarket = {
  id: string;
  name: string;
};

export type Product = {
  id: string;
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  source: string;
};

export type PurchaseItem = {
  id: string;
  barcode: string;
  productName: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  offerKind: "NONE" | "TAKE_PAY" | "SECOND_DISCOUNT" | "FROM_QUANTITY";
  offerLabel: string;
  offerTake: number | null;
  offerPay: number | null;
  offerPercent: number | null;
  offerFromQuantity: number | null;
  offerFromPrice: number | null;
  priceRise?: boolean;
  previousUnitPrice?: number | null;
  risePercent?: number;
};

export type ShoppingListItem = {
  id: string;
  name: string;
};

export type ShoppingList = {
  id: string;
  name: string;
  createdAt: string;
  items: ShoppingListItem[];
};

export type PlanItem = {
  id: string;
  name: string;
  bought: boolean;
};

export type Purchase = {
  id: string;
  status: "IN_PROGRESS" | "FINISHED";
  supermarketId: string;
  supermarketName: string;
  startedAt: string;
  finishedAt: string | null;
  budget: number | null;
  total: number;
  itemCount: number;
  items: PurchaseItem[];
  shoppingListId?: string | null;
  shoppingListName?: string | null;
  plan?: PlanItem[];
};

export type ComparisonLine = {
  barcode: string;
  name: string;
  leftUnitPrice: number | null;
  leftQuantity: number | null;
  rightUnitPrice: number | null;
  rightQuantity: number | null;
  unitPriceDifference: number | null;
};

export type HabitSummary = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  timesBought: number;
  bestUnitPrice: number;
  bestSupermarketName: string;
  bestBoughtAt: string;
  comparedSince: string;
  threeMonthLimit: boolean;
};

export type HabitPurchase = {
  purchaseId: string;
  supermarketName: string;
  boughtAt: string;
  unitPrice: number;
  quantity: number;
  bestPrice: boolean;
};

export type HabitDetail = {
  barcode: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  packageSize: string | null;
  timesBought: number;
  bestUnitPrice: number;
  comparedSince: string;
  threeMonthLimit: boolean;
  purchases: HabitPurchase[];
};

export type Comparison = {
  left: {
    id: string;
    supermarketName: string;
    startedAt: string;
    total: number;
    itemCount: number;
  };
  right: {
    id: string;
    supermarketName: string;
    startedAt: string;
    total: number;
    itemCount: number;
  };
  totalDifference: number;
  lines: ComparisonLine[];
};

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
