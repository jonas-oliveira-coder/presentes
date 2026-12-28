import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { hashPassword, requireAdmin, requireAuth } from '../lib/auth.js';
import { formatRsvp } from './rsvp.js';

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

const updateContributionSchema = z.object({
  donorName: z.string().trim().max(80),
});

adminRouter.patch('/contributions/:id', async (req, res) => {
  const parsed = updateContributionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nome inválido' });
    return;
  }

  const existing = await prisma.giftContribution.findUnique({
    where: { id: req.params.id },
  });
  if (!existing) {
    res.status(404).json({ error: 'Contribuição não encontrada' });
    return;
  }

  const updated = await prisma.giftContribution.update({
    where: { id: existing.id },
    data: { donorName: parsed.data.donorName.trim() || 'Desconhecido' },
  });

  res.json({ contribution: updated });
});

adminRouter.delete('/contributions/:id', async (req, res) => {
  const existing = await prisma.giftContribution.findUnique({
    where: { id: req.params.id },
  });
  if (!existing) {
    res.status(404).json({ error: 'Contribuição não encontrada' });
    return;
  }

  await prisma.giftContribution.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

adminRouter.get('/rsvps', async (_req, res) => {
  const rsvps = await prisma.rsvp.findMany({
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  const going = rsvps.filter((r) => r.status === 'GOING');
  const declined = rsvps.filter((r) => r.status === 'NOT_GOING').length;
  const totalCompanions = going.reduce((sum, r) => sum + r.companions, 0);

  res.json({
    rsvps: rsvps.map(formatRsvp),
    summary: {
      confirmedGuests: going.length,
      totalCompanions,
      totalPeople: going.length + totalCompanions,
      declined,
    },
  });
});

const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(6, 'A nova senha deve ter pelo menos 6 caracteres')
    .max(128),
});

adminRouter.get('/users', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      rsvp: { select: { status: true, companions: true } },
      _count: { select: { contributions: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const filtered = q
    ? users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      )
    : users;

  res.json({
    users: filtered.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      rsvpStatus: u.rsvp?.status ?? null,
      rsvpCompanions: u.rsvp?.companions ?? 0,
      contributionsCount: u._count.contributions,
    })),
  });
});

adminRouter.post('/users/:id/reset-password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Senha inválida' });
    return;
  }

  const id = String(req.params.id);
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Usuário não encontrado' });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id },
    data: { passwordHash },
  });

  res.json({ ok: true });
});
