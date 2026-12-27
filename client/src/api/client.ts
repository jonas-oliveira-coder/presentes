export type UserRole = 'ADMIN' | 'GUEST';
export type StoreType = 'SHOPEE' | 'MERCADO_LIVRE' | 'OTHER';
export type ContributionType = 'PURCHASE_LINK' | 'PIX';
export type ContributionStatus = 'RESERVED' | 'PENDING_PIX' | 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Gift {
  id: string;
  title: string;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  productUrl: string;
  store: StoreType;
  category: string;
  quantity: number;
  isActive: boolean;
  occupiedQuantity: number;
  availableQuantity: number;
  createdAt: string;
}

export interface GiftContribution {
  id: string;
  giftId: string;
  userId: string;
  type: ContributionType;
  status: ContributionStatus;
  amountCents: number;
  message: string | null;
  pixPayload: string | null;
  createdAt: string;
  confirmedAt: string | null;
  gift: {
    id: string;
    title: string;
    priceCents: number;
    imageUrl?: string | null;
    productUrl?: string;
    store: StoreType;
  };
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface PixConfig {
  id: number;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  txidPrefix: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, data.error || 'Erro ao processar requisição');
  }
  return data as T;
}

export const api = {
  auth: {
    me: () => request<{ user: User }>('/api/auth/me'),
    login: (body: { email: string; password: string }) =>
      request<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    register: (body: { name: string; email: string; password: string }) =>
      request<{ user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  },
  gifts: {
    list: (params?: {
      store?: string;
      category?: string;
      onlyAvailable?: boolean;
      q?: string;
      includeInactive?: boolean;
    }) => {
      const sp = new URLSearchParams();
      if (params?.store) sp.set('store', params.store);
      if (params?.category) sp.set('category', params.category);
      if (params?.onlyAvailable) sp.set('onlyAvailable', 'true');
      if (params?.q) sp.set('q', params.q);
      if (params?.includeInactive) sp.set('includeInactive', 'true');
      const qs = sp.toString();
      return request<{ gifts: Gift[] }>(`/api/gifts${qs ? `?${qs}` : ''}`);
    },
    create: (body: {
      title: string;
      description?: string;
      priceCents: number;
      imageUrl?: string;
      productUrl: string;
      store: StoreType;
      category: string;
      quantity: number;
    }) =>
      request<{ gift: Gift }>('/api/gifts', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: string, body: Partial<Gift>) =>
      request<{ gift: Gift }>(`/api/gifts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    remove: (id: string) =>
      request<{ ok: boolean; archived: boolean }>(`/api/gifts/${id}`, {
        method: 'DELETE',
      }),
  },
  contributions: {
    mine: () => request<{ contributions: GiftContribution[] }>('/api/contributions/me'),
    create: (body: { giftId: string; type: ContributionType; message?: string }) =>
      request<{ contribution: GiftContribution }>('/api/contributions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    cancel: (id: string) =>
      request<{ contribution: GiftContribution }>(`/api/contributions/${id}/cancel`, {
        method: 'POST',
      }),
  },
  admin: {
    getPixConfig: () => request<{ pixConfig: PixConfig }>('/api/admin/pix-config'),
    updatePixConfig: (body: Omit<PixConfig, 'id'>) =>
      request<{ pixConfig: PixConfig }>('/api/admin/pix-config', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    listContributions: (status?: string) => {
      const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
      return request<{ contributions: GiftContribution[] }>(
        `/api/admin/contributions${qs}`,
      );
    },
    confirmContribution: (id: string) =>
      request<{ contribution: GiftContribution }>(
        `/api/admin/contributions/${id}/confirm`,
        { method: 'POST' },
      ),
  },
};

export function formatCurrencyBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
