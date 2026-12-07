import { ApiError } from "./types";

const DEFAULT_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8080";

let token: string | null = null;
let baseUrl = DEFAULT_BASE;
let refreshSession: (() => Promise<boolean>) | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function configureApi(next: { token: string | null; baseUrl: string }) {
  token = next.token;
  baseUrl = next.baseUrl.replace(/\/$/, "");
}

export function setRefreshSession(handler: () => Promise<boolean>) {
  refreshSession = handler;
}

export function getBaseUrl() {
  return baseUrl;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  return request(path, init, true);
}

async function request<T>(path: string, init: RequestInit | undefined, canRefresh: boolean): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body != null) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Sem conexão com o servidor. Confira o endereço e se a API está no ar.", 0);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (response.status === 401 && canRefresh && token && !path.startsWith("/api/auth/")) {
    const renewed = await renew();
    if (renewed) {
      return request(path, init, false);
    }
  }

  if (!response.ok) {
    const fieldMessage = data?.fields ? Object.values(data.fields).find((value) => typeof value === "string") : null;
    throw new ApiError(
      typeof fieldMessage === "string" ? fieldMessage : (data?.message ?? "Não foi possível concluir."),
      response.status,
      data?.fields ?? {},
    );
  }
  return data as T;
}

function renew() {
  if (!refreshInFlight) {
    refreshInFlight = (refreshSession?.() ?? Promise.resolve(false)).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}
