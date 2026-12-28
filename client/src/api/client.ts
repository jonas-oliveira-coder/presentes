export type UserRole = 'ADMIN' | 'GUEST';
export type StoreType = 'SHOPEE' | 'MERCADO_LIVRE' | 'OTHER';
export type ContributionType = 'PURCHASE_LINK' | 'PIX';
export type ContributionStatus = 'RESERVED' | 'PENDING_PIX' | 'CONFIRMED' | 'CANCELLED';
export type RsvpStatus = 'GOING' | 'NOT_GOING';

export const CONTRIBUTION_STATUS_META: Record<
  ContributionStatus,
  { label: string; badgeClass: string }
> = {
  RESERVED: { label: 'Reservado (Compra na loja)', badgeClass: 'badge badge-warning' },
  PENDING_PIX: {
    label: 'Pix aguardando confirmação',
    badgeClass: 'badge badge-warning',
  },
  CONFIRMED: { label: 'Confirmado', badgeClass: 'badge badge-success' },
  CANCELLED: { label: 'Cancelado', badgeClass: 'badge badge-danger' },
};

export const CONTRIBUTION_TYPE_LABEL: Record<ContributionType, string> = {
  PURCHASE_LINK: 'Compra na loja',
  PIX: 'Pix direto',
};

export interface Rsvp {
  id: string;
  userId: string;
  status: RsvpStatus;
  companions: number;
  companionNames: string[];
  note: string | null;
  updatedAt: string;
}

export interface AdminRsvpItem extends Rsvp {
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AdminRsvpSummary {
  confirmedGuests: number;
  totalCompanions: number;
  totalPeople: number;
  declined: number;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  rsvpStatus: RsvpStatus | null;
  rsvpCompanions: number;
  contributionsCount: number;
}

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
  giftId: string | null;
  userId: string | null;
  donorName?: string | null;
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
  } | null;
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

export interface CategoryItem {
  id: string;
  name: string;
  isFixed: boolean;
}

export interface ProductPreview {
  title: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  store: StoreType;
  warning?: string;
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
    preview: (url: string) =>
      request<ProductPreview>('/api/gifts/preview', {
        method: 'POST',
        body: JSON.stringify({ url }),
      }),
  },
  categories: {
    list: () => request<{ categories: CategoryItem[] }>('/api/categories'),
    create: (name: string) =>
      request<{ category: CategoryItem }>('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/api/categories/${id}`, {
        method: 'DELETE',
      }),
  },
  contributions: {
    mine: () => request<{ contributions: GiftContribution[] }>('/api/contributions/me'),
    create: (body: { giftId: string; type: ContributionType; donorName?: string; message?: string }) =>
      request<{ contribution: GiftContribution }>('/api/contributions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    createFreePix: (body: { amountCents: number; donorName?: string; message?: string }) =>
      request<{ contribution: GiftContribution }>('/api/contributions/pix-free', {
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
    updateContribution: (id: string, donorName: string) =>
      request<{ contribution: GiftContribution }>(
        `/api/admin/contributions/${id}`,
        { method: 'PATCH', body: JSON.stringify({ donorName }) },
      ),
    deleteContribution: (id: string) =>
      request<{ ok: boolean }>(`/api/admin/contributions/${id}`, {
        method: 'DELETE',
      }),
    listRsvps: () =>
      request<{ rsvps: AdminRsvpItem[]; summary: AdminRsvpSummary }>('/api/admin/rsvps'),
    listUsers: (q?: string) => {
      const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      return request<{ users: AdminUserItem[] }>(`/api/admin/users${qs}`);
    },
    resetUserPassword: (id: string, newPassword: string) =>
      request<{ ok: boolean }>(`/api/admin/users/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),
  },
  rsvp: {
    getMine: () => request<{ rsvp: Rsvp | null }>('/api/rsvp/me'),
    upsert: (body: {
      status: RsvpStatus;
      companions: number;
      companionNames?: string[];
      note?: string;
    }) =>
      request<{ rsvp: Rsvp }>('/api/rsvp/me', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
  },
};

export function formatCurrencyBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
