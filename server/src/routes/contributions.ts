import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  AUTH_COOKIE_NAME,
  requireAuth,
  verifyAuthToken,
  type AuthenticatedRequest,
} from '../lib/auth.js';
import { generateStaticPixPayload } from '../lib/pix.js';

export const contributionsRouter = Router();

const ACTIVE_STATUSES = ['RESERVED', 'PENDING_PIX', 'CONFIRMED'] as const;

function getOptionalUser(req: Request) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  return token ? verifyAuthToken(token) : null;
}

const createContributionSchema = z.object({
  giftId: z.string().min(1, 'Presente obrigatório'),
  type: z.enum(['PURCHASE_LINK', 'PIX']),
  donorName: z.string().trim().max(80).optional(),
  message: z.string().trim().max(300).optional(),
});

const createFreePixSchema = z.object({
  amountCents: z
    .number()
    .int('Valor inválido')
    .min(100, 'O valor mínimo é R$ 1,00')
    .max(10_000_000, 'Valor máximo excedido'),
  donorName: z.string().trim().max(80).optional(),
  message: z.string().trim().max(300).optional(),
});

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

contributionsRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const contributions = await prisma.giftContribution.findMany({
    where: { userId: req.user!.id },
    include: {
      gift: {
        select: {
          id: true,
          title: true,
          priceCents: true,
          imageUrl: true,
          productUrl: true,
          store: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ contributions });
});

contributionsRouter.post('/pix-free', async (req, res) => {
  const parsed = createFreePixSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const caller = getOptionalUser(req);
  const donorName = parsed.data.donorName?.trim() || caller?.name || 'Desconhecido';

  const pixConfig = await prisma.pixConfig.findUnique({ where: { id: 1 } });
  if (!pixConfig || !pixConfig.pixKey.trim()) {
    res.status(400).json({
      error: 'Chave Pix ainda não configurada pelos anfitriões',
    });
    return;
  }

  const txidSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const pixPayload = generateStaticPixPayload({
    pixKey: pixConfig.pixKey,
    merchantName: pixConfig.merchantName,
    merchantCity: pixConfig.merchantCity,
    amountCents: parsed.data.amountCents,
    txid: `${pixConfig.txidPrefix}${txidSuffix}`,
  });

  const contribution = await prisma.giftContribution.create({
    data: {
      giftId: null,
      userId: caller?.id ?? null,
      donorName,
      type: 'PIX',
      status: 'PENDING_PIX',
      amountCents: parsed.data.amountCents,
      message: parsed.data.message || null,
      pixPayload,
    },
    include: {
      gift: {
        select: {
          id: true,
          title: true,
          priceCents: true,
          imageUrl: true,
          productUrl: true,
          store: true,
        },
      },
    },
  });

  res.status(201).json({ contribution });
});

contributionsRouter.post('/', async (req, res) => {
  const parsed = createContributionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const caller = getOptionalUser(req);
  if (parsed.data.type === 'PURCHASE_LINK' && !caller) {
    res.status(401).json({ error: 'Faça login para reservar um presente da loja' });
    return;
  }
  const donorName = parsed.data.donorName?.trim() || caller?.name || 'Desconhecido';

  try {
    const contribution = await prisma.$transaction(async (tx) => {
      const gift = await tx.gift.findUnique({ where: { id: parsed.data.giftId } });
      if (!gift || !gift.isActive) {
        throw new HttpError(404, 'Presente não encontrado ou indisponível');
      }

      const activeCount = await tx.giftContribution.count({
        where: {
          giftId: gift.id,
          status: { in: [...ACTIVE_STATUSES] },
        },
      });

      if (activeCount >= gift.quantity) {
        throw new HttpError(409, 'Este presente já atingiu o limite de reservas');
      }

      let pixPayload: string | null = null;
      if (parsed.data.type === 'PIX') {
        const pixConfig = await tx.pixConfig.findUnique({ where: { id: 1 } });
        if (!pixConfig || !pixConfig.pixKey.trim()) {
          throw new HttpError(
            400,
            'Chave Pix ainda não configurada pelos anfitriões',
          );
        }

        const txidSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
        pixPayload = generateStaticPixPayload({
          pixKey: pixConfig.pixKey,
          merchantName: pixConfig.merchantName,
          merchantCity: pixConfig.merchantCity,
          amountCents: gift.priceCents,
          txid: `${pixConfig.txidPrefix}${txidSuffix}`,
        });
      }

      return tx.giftContribution.create({
        data: {
          giftId: gift.id,
          userId: caller?.id ?? null,
          donorName,
          type: parsed.data.type,
          status: parsed.data.type === 'PIX' ? 'PENDING_PIX' : 'RESERVED',
          amountCents: gift.priceCents,
          message: parsed.data.message || null,
          pixPayload,
        },
        include: {
          gift: {
            select: {
              id: true,
              title: true,
              priceCents: true,
              imageUrl: true,
              productUrl: true,
              store: true,
            },
          },
        },
      });
    });

    res.status(201).json({ contribution });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

contributionsRouter.post(
  '/:id/cancel',
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const existing = await prisma.giftContribution.findUnique({
      where: { id },
    });

    if (!existing) {
      res.status(404).json({ error: 'Contribuição não encontrada' });
      return;
    }

    const isOwner = existing.userId === req.user!.id;
    const isAdmin = req.user!.role === 'ADMIN';
    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Você não pode cancelar esta contribuição' });
      return;
    }

    if (existing.status === 'CONFIRMED' && !isAdmin) {
      res.status(400).json({ error: 'Contribuição já confirmada pelo administrador' });
      return;
    }

    const updated = await prisma.giftContribution.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED' },
    });

    res.json({ contribution: updated });
  },
);
