export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipRefresh?: boolean;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      setTimeout(() => {
        refreshPromise = null;
      }, 0);
    }
  })();
  return refreshPromise;
}

function shouldSkipAuthRefresh(path: string): boolean {
  return (
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/logout')
  );
}

function buildFetchInit(options: RequestOptions): RequestInit {
  const { body, skipRefresh, headers, ...rest } = options;
  const isJsonBody = body !== undefined && !(body instanceof FormData);
  return {
    ...rest,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(isJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: isJsonBody ? JSON.stringify(body) : (body as BodyInit | undefined),
  };
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await fetch(`/api${path}`, buildFetchInit(options));

  if (res.status === 401 && !options.skipRefresh && !shouldSkipAuthRefresh(path)) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(path, { ...options, skipRefresh: true });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? ((await res.json().catch(() => null)) as (T & ApiErrorPayload) | null)
    : null;

  if (!res.ok) {
    const error = (payload as ApiErrorPayload | null)?.error;
    throw new ApiError(
      res.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? 'Something went wrong. Please try again.',
      error?.details,
    );
  }

  return payload as T;
}

export interface FileResponse {
  blob: Blob;
  fileName: string | null;
}

function fileNameFromDisposition(value: string | null): string | null {
  if (!value) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(value)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(value)?.[1];
  return plain ?? null;
}

async function requestFile(path: string, options: RequestOptions = {}): Promise<FileResponse> {
  const res = await fetch(`/api${path}`, buildFetchInit(options));

  if (res.status === 401 && !options.skipRefresh && !shouldSkipAuthRefresh(path)) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return requestFile(path, { ...options, skipRefresh: true });
    }
  }

  if (!res.ok) {
    let error: ApiErrorPayload['error'];
    try {
      const payload = (await res.json()) as ApiErrorPayload;
      error = payload.error;
    } catch {
      error = undefined;
    }
    throw new ApiError(
      res.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? 'The file could not be downloaded. Please try again.',
      error?.details,
    );
  }

  return {
    blob: await res.blob(),
    fileName: fileNameFromDisposition(res.headers.get('content-disposition')),
  };
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'DELETE', body }),
  getFile: (path: string, options?: RequestOptions) =>
    requestFile(path, { ...options, method: 'GET' }),
  postFile: (path: string, body?: unknown, options?: RequestOptions) =>
    requestFile(path, { ...options, method: 'POST', body }),
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
