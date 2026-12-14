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
