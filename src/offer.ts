export type OfferKind = "NONE" | "TAKE_PAY" | "SECOND_DISCOUNT" | "FROM_QUANTITY";

export function lineTotal(input: {
  unitPrice: number;
  quantity: number;
  kind: OfferKind;
  take?: number;
  pay?: number;
  percent?: number;
  fromQuantity?: number;
  fromPrice?: number;
}) {
  const { unitPrice, quantity, kind } = input;
  if (kind === "TAKE_PAY" && input.take && input.pay) {
    const groups = Math.floor(quantity / input.take);
    const remainder = quantity % input.take;
    return round2(unitPrice * (groups * input.pay + remainder));
  }
  if (kind === "SECOND_DISCOUNT" && input.percent) {
    const discounted = round2((unitPrice * (100 - input.percent)) / 100);
    const pairs = Math.floor(quantity / 2);
    const remainder = quantity % 2;
    return round2((unitPrice + discounted) * pairs + unitPrice * remainder);
  }
  if (kind === "FROM_QUANTITY" && input.fromQuantity && input.fromPrice != null && quantity >= input.fromQuantity) {
    return round2(input.fromPrice * quantity);
  }
  return round2(unitPrice * quantity);
}

export function offerText(input: {
  kind: OfferKind;
  take?: number | null;
  pay?: number | null;
  percent?: number | null;
  fromQuantity?: number | null;
  fromPrice?: number | null;
}) {
  if (input.kind === "TAKE_PAY" && input.take && input.pay) {
    return `Leve ${input.take} pague ${input.pay}`;
  }
  if (input.kind === "SECOND_DISCOUNT" && input.percent) {
    return `2ª unidade com ${input.percent}% de desconto`;
  }
  if (input.kind === "FROM_QUANTITY" && input.fromQuantity && input.fromPrice != null) {
    return `A partir de ${input.fromQuantity} un. sai por ${input.fromPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
  }
  return "";
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}
