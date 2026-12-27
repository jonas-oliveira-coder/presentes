import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../lib/auth.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

const pixConfigSchema = z.object({
  pixKey: z.string().trim().min(3, 'Chave Pix obrigatória').max(140),
  merchantName: z.string().trim().min(2).max(25),
  merchantCity: z.string().trim().min(2).max(15),
  txidPrefix: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .regex(/^[a-zA-Z0-9]+$/, 'Prefixo deve ser alfanumérico')
    .default('CASA'),
});

adminRouter.get('/pix-config', async (_req, res) => {
  const pixConfig = await prisma.pixConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      pixKey: '',
      merchantName: 'Jonas e May',
      merchantCity: 'Brasil',
      txidPrefix: 'CASA',
    },
  });
  res.json({ pixConfig });
});

adminRouter.put('/pix-config', async (req, res) => {
  const parsed = pixConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const pixConfig = await prisma.pixConfig.upsert({
    where: { id: 1 },
    update: parsed.data,
    create: { id: 1, ...parsed.data },
  });

  res.json({ pixConfig });
});

adminRouter.get('/contributions', async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;

  const contributions = await prisma.giftContribution.findMany({
    where: status && status !== 'ALL' ? { status } : undefined,
    include: {
      gift: {
        select: { id: true, title: true, priceCents: true, store: true },
      },
      user: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ contributions });
});

adminRouter.post('/contributions/:id/confirm', async (req, res) => {
  const existing = await prisma.giftContribution.findUnique({
    where: { id: req.params.id },
  });

  if (!existing) {
    res.status(404).json({ error: 'Contribuição não encontrada' });
    return;
  }

  if (existing.status === 'CANCELLED') {
    res.status(400).json({ error: 'Contribuição cancelada não pode ser confirmada' });
    return;
  }

  const updated = await prisma.giftContribution.update({
    where: { id: existing.id },
    data: {
      status: 'CONFIRMED',
      confirmedAt: new Date(),
    },
  });

  res.json({ contribution: updated });
});
