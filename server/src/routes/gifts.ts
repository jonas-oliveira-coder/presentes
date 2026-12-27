import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { fetchProductPreview } from '../lib/productMetadata.js';
import {
  AUTH_COOKIE_NAME,
  requireAdmin,
  requireAuth,
  verifyAuthToken,
} from '../lib/auth.js';

export const giftsRouter = Router();

const ACTIVE_CONTRIBUTION_STATUSES = ['RESERVED', 'PENDING_PIX', 'CONFIRMED'] as const;

const giftBodySchema = z.object({
  title: z.string().trim().min(2, 'Título obrigatório').max(140),
  description: z.string().trim().max(500).optional().nullable(),
  priceCents: z.number().int().positive('Preço deve ser maior que zero'),
  imageUrl: z
    .string()
    .trim()
    .url('URL da imagem inválida')
    .optional()
    .nullable()
    .or(z.literal('')),
  productUrl: z
    .string()
    .trim()
    .url('URL do produto inválida')
    .refine(
      (u) => u.startsWith('http://') || u.startsWith('https://'),
      'URL deve começar com http:// ou https://',
    ),
  store: z.enum(['SHOPEE', 'MERCADO_LIVRE', 'OTHER']).default('SHOPEE'),
  category: z.string().trim().min(1).max(60).default('Casa'),
  quantity: z.number().int().min(1).max(99).default(1),
  isActive: z.boolean().default(true),
});

const giftPatchSchema = giftBodySchema.partial();

function withAvailability<
  T extends {
    quantity: number;
    contributions: { status: string }[];
  },
>(gift: T) {
  const occupied = gift.contributions.filter((c) =>
    ACTIVE_CONTRIBUTION_STATUSES.includes(
      c.status as (typeof ACTIVE_CONTRIBUTION_STATUSES)[number],
    ),
  ).length;
  const { contributions: _c, ...rest } = gift;
  return {
    ...rest,
    occupiedQuantity: occupied,
    availableQuantity: Math.max(0, gift.quantity - occupied),
  };
}

giftsRouter.get('/', async (req, res) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  const caller = token ? verifyAuthToken(token) : null;
  const includeInactive =
    req.query.includeInactive === 'true' && caller?.role === 'ADMIN';

  const store = typeof req.query.store === 'string' ? req.query.store : undefined;
  const category =
    typeof req.query.category === 'string' ? req.query.category : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const onlyAvailable = req.query.onlyAvailable === 'true';

  const gifts = await prisma.gift.findMany({
    where: {
      ...(includeInactive ? {} : { isActive: true }),
      ...(store && store !== 'ALL' ? { store } : {}),
      ...(category && category !== 'ALL' ? { category } : {}),
    },
    include: {
      contributions: {
        select: { status: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let mapped = gifts.map(withAvailability);
  if (q) {
    mapped = mapped.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        (g.description && g.description.toLowerCase().includes(q)) ||
        g.category.toLowerCase().includes(q),
    );
  }
  if (onlyAvailable) {
    mapped = mapped.filter((g) => g.availableQuantity > 0);
  }

  res.json({ gifts: mapped });
});

giftsRouter.get('/:id', async (req, res) => {
  const id = String(req.params.id);
  const gift = await prisma.gift.findUnique({
    where: { id },
    include: { contributions: { select: { status: true } } },
  });

  if (!gift || !gift.isActive) {
    res.status(404).json({ error: 'Presente não encontrado' });
    return;
  }

  res.json({ gift: withAvailability(gift) });
});

const previewBodySchema = z.object({
  url: z
    .string()
    .trim()
    .url('URL do produto inválida')
    .refine(
      (u) => u.startsWith('http://') || u.startsWith('https://'),
      'URL deve começar com http:// ou https://',
    ),
});

giftsRouter.post('/preview', requireAuth, requireAdmin, async (req, res) => {
  const parsed = previewBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'URL inválida' });
    return;
  }

  try {
    const preview = await fetchProductPreview(parsed.data.url);
    res.json(preview);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'URL não permitida',
    });
  }
});

giftsRouter.post('/', requireAuth, requireAdmin, async (req, res) => {
  const parsed = giftBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const created = await prisma.gift.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      priceCents: parsed.data.priceCents,
      imageUrl: parsed.data.imageUrl || null,
      productUrl: parsed.data.productUrl,
      store: parsed.data.store,
      category: parsed.data.category,
      quantity: parsed.data.quantity,
      isActive: parsed.data.isActive,
    },
    include: { contributions: { select: { status: true } } },
  });

  res.status(201).json({ gift: withAvailability(created) });
});

giftsRouter.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  const parsed = giftPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const id = String(req.params.id);
  const existing = await prisma.gift.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Presente não encontrado' });
    return;
  }

  const updated = await prisma.gift.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description || null }
        : {}),
      ...(parsed.data.priceCents !== undefined
        ? { priceCents: parsed.data.priceCents }
        : {}),
      ...(parsed.data.imageUrl !== undefined
        ? { imageUrl: parsed.data.imageUrl || null }
        : {}),
      ...(parsed.data.productUrl !== undefined
        ? { productUrl: parsed.data.productUrl }
        : {}),
      ...(parsed.data.store !== undefined ? { store: parsed.data.store } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.quantity !== undefined ? { quantity: parsed.data.quantity } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
    include: { contributions: { select: { status: true } } },
  });

  res.json({ gift: withAvailability(updated) });
});

giftsRouter.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const existing = await prisma.gift.findUnique({
    where: { id },
    include: { contributions: { select: { id: true } } },
  });

  if (!existing) {
    res.status(404).json({ error: 'Presente não encontrado' });
    return;
  }

  if (existing.contributions.length > 0) {
    await prisma.gift.update({
      where: { id },
      data: { isActive: false },
    });
    res.json({ ok: true, archived: true });
    return;
  }

  await prisma.gift.delete({ where: { id } });
  res.json({ ok: true, archived: false });
});
