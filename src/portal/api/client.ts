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
}

export async function apiRequest<T = any>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { isFormData, headers, body, ...rest } = options;

  const isMultipart = isFormData || (typeof FormData !== 'undefined' && body instanceof FormData);
  const serializedBody: BodyInit | undefined =
    body === undefined || body === null
      ? undefined
      : isMultipart || typeof body === 'string'
        ? (body as BodyInit)
        : JSON.stringify(body);

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      ...(headers || {}),
    },
    body: serializedBody,
    ...rest,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : null;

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
              ? 'Too many login attempts. Please wait a few minutes and try again.'
              : res.status === 503
                ? 'Service temporarily unavailable. Please try again shortly.'
                : res.status >= 500
                  ? 'Internal server error or backend service unavailable. Please try again shortly.'
                  : `Request failed with status ${res.status}`;

    throw new ApiError(data?.error || fallbackMessage, res.status, data);
  }

  return data as T;
}

export function getReceiptPdfUrl(
  role: 'employee' | 'admin',
  receiptId: string,
  inline = false
): string {
  const prefix = role === 'admin' ? '/api/admin/receipts' : '/api/employee/receipts';
  return `${API_BASE}${prefix}/${receiptId}/pdf${inline ? '?inline=true' : ''}`;
}
