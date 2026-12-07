export const priceRiseLimit = 10;

export function priceIncrease(current: number, previous: number | null) {
  if (previous == null || previous <= 0 || current <= previous) {
    return null;
  }
  const limit = Math.round(previous * (100 + priceRiseLimit)) / 100;
  if (current <= limit) {
    return null;
  }
  return Math.max(priceRiseLimit + 1, Math.round(((current - previous) / previous) * 100));
}

export function markPlan(plan: { id: string; name: string }[] | null | undefined, names: string[]) {
  const folded = names.map(fold);
  return (plan ?? []).map((item) => {
    const wanted = fold(item.name);
    const bought = wanted.length < 3
      ? folded.some((name) => name === wanted)
      : folded.some((name) => name === wanted || name.includes(wanted));
    return { id: item.id, name: item.name, bought };
  });
}

function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function money(value: number | string | null | undefined) {
  const amount = typeof value === "number" ? value : Number(value ?? 0);
  return amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function when(value: string | null) {
  if (!value) {
    return "";
  }
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function priceInput(value: string) {
  const amount = Number(value.trim().replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) {
    return "";
  }
  return amount.toFixed(2).replace(".", ",");
}

export function typePrice(value: string) {
  const digits = value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7);
  if (!digits) {
    return "";
  }
  const cents = digits.padStart(3, "0");
  const whole = cents.slice(0, -2);
  const fraction = cents.slice(-2);
  return `${whole},${fraction}`;
}

export function parsePrice(value: string) {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 99999.99) {
    return null;
  }
  return amount.toFixed(2);
}
