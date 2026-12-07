let last: { purchaseId: string; code: string } | null = null;

export function rememberScan(purchaseId: string, code: string) {
  last = { purchaseId, code: code.trim() };
}

export function blockedScan(purchaseId: string) {
  if (!last || last.purchaseId !== purchaseId) {
    return null;
  }
  return last.code;
}
