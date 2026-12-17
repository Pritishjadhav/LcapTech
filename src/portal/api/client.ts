/// <reference types="vite/client" />

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: BodyInit | Record<string, any> | any[] | null;
  isFormData?: boolean;
  skipCache?: boolean;
}

const inflightGetRequests = new Map<string, Promise<any>>();
const shortGetCache = new Map<string, { expiresAt: number; data: any }>();
const SHORT_CACHE_TTL_MS = 2000;
let rateLimitCooldownUntil = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(res: Response, data: any): number {
  const header = res.headers.get('retry-after');
  if (header) {
    const asNum = Number(header);
    if (Number.isFinite(asNum) && asNum > 0) {
      return Math.min(asNum * 1000, 15000);
    }
    const asDate = Date.parse(header);
    if (Number.isFinite(asDate)) {
      return Math.min(Math.max(1000, asDate - Date.now()), 15000);
    }
  }
  const bodyRetry = Number(data?.retryAfterSeconds);
  if (Number.isFinite(bodyRetry) && bodyRetry > 0) {
    return Math.min(bodyRetry * 1000, 15000);
  }
  return 2000;
}

async function executeFetchWithRetry<T>(
  path: string,
  fetchInit: RequestInit,
  isSafeGet: boolean
): Promise<T> {
  const maxAttempts = isSafeGet ? 3 : 1;
  let attempt = 0;

  while (true) {
    attempt += 1;

    if (isSafeGet && rateLimitCooldownUntil > Date.now()) {
      const waitMs = Math.min(rateLimitCooldownUntil - Date.now(), 5000);
      if (waitMs > 0) await sleep(waitMs);
    }

    const res = await fetch(`${API_BASE}${path}`, fetchInit);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await res.json().catch(() => ({}))
      : null;

    if (res.status === 429) {
      const baseWait = parseRetryAfterMs(res, data);
      const jitter = Math.floor(Math.random() * 400);
      const backoff = Math.min(baseWait * attempt + jitter, 15000);
      rateLimitCooldownUntil = Date.now() + Math.min(baseWait, 5000);

      if (isSafeGet && attempt < maxAttempts) {
        await sleep(backoff);
        continue;
      }
    }

    if (!res.ok) {
      if (
        res.status === 401 &&
        typeof window !== 'undefined' &&
        !path.startsWith('/api/auth/login') &&
        !path.startsWith('/api/auth/me')
      ) {
        window.dispatchEvent(new CustomEvent('lcap:session-expired'));
      }
      const fallbackMessage =
        res.status === 400
          ? 'Invalid request. Please check your input.'
          : res.status === 401
            ? 'Invalid credentials. Please check your email and password.'
            : res.status === 403
              ? 'Unauthorized access. You do not have permission to perform this action.'
              : res.status === 429
                ? 'Too many requests. Please wait a moment and try again.'
                : res.status === 503
                  ? 'Service temporarily unavailable. Please try again shortly.'
                  : res.status >= 500
                    ? 'Internal server error or backend service unavailable. Please try again shortly.'
                    : `Request failed with status ${res.status}`;

      throw new ApiError(data?.error || fallbackMessage, res.status, data);
    }

    if (isSafeGet) {
      shortGetCache.set(path, { expiresAt: Date.now() + SHORT_CACHE_TTL_MS, data });
    }
    return data as T;
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { isFormData, skipCache, headers, body, ...rest } = options;
  const method = (rest.method || 'GET').toUpperCase();
  const isSafeGet = method === 'GET' && !skipCache;

  if (!isSafeGet && method !== 'GET') {
    shortGetCache.clear();
  }

  if (isSafeGet) {
    const cached = shortGetCache.get(path);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    const existing = inflightGetRequests.get(path);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const isMultipart = isFormData || (typeof FormData !== 'undefined' && body instanceof FormData);
  const serializedBody: BodyInit | undefined =
    body === undefined || body === null
      ? undefined
      : isMultipart || typeof body === 'string'
        ? (body as BodyInit)
        : JSON.stringify(body);

  const fetchInit: RequestInit = {
    credentials: 'include',
    headers: {
      ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      ...(headers || {}),
    },
    body: serializedBody,
    ...rest,
  };

  if (isSafeGet) {
    const promise = executeFetchWithRetry<T>(path, fetchInit, true).finally(() => {
      inflightGetRequests.delete(path);
    });
    inflightGetRequests.set(path, promise);
    return promise;
  }

  return executeFetchWithRetry<T>(path, fetchInit, false);
}

export function getReceiptPdfUrl(
  role: 'employee' | 'admin',
  receiptId: string,
  inline = false
): string {
  const prefix = role === 'admin' ? '/api/admin/receipts' : '/api/employee/receipts';
  return `${API_BASE}${prefix}/${receiptId}/pdf${inline ? '?inline=true' : ''}`;
}

export function getSalarySlipPdfUrl(
  role: 'employee' | 'admin',
  slipId: string,
  inline = false
): string {
  const prefix = role === 'admin' ? '/api/admin/salary-slips' : '/api/employee/salary-slips';
  return `${API_BASE}${prefix}/${slipId}/pdf${inline ? '?inline=true' : ''}`;
}

export async function downloadAuthenticatedPdf(
  path: string,
  fallbackFilename: string
): Promise<void> {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.error || `Failed to download PDF (status ${res.status}).`);
  }

  const blob = await res.blob();
  const cd = res.headers.get('content-disposition') || '';
  const match = cd.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}
