import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../lib/auth.js';

export const rsvpRouter = Router();

const rsvpSchema = z.object({
  status: z.enum(['GOING', 'NOT_GOING']),
  companions: z.number().int().min(0).max(10).default(0),
  note: z.string().trim().max(300).optional().nullable(),
});

rsvpRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rsvp = await prisma.rsvp.findUnique({
    where: { userId: req.user!.id },
  });
  res.json({ rsvp });
});

rsvpRouter.put('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = rsvpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const companions = parsed.data.status === 'GOING' ? parsed.data.companions : 0;
  const note = parsed.data.note?.trim() || null;

  const rsvp = await prisma.rsvp.upsert({
    where: { userId: req.user!.id },
    update: {
      status: parsed.data.status,
      companions,
      note,
    },
    create: {
      userId: req.user!.id,
      status: parsed.data.status,
      companions,
      note,
    },
  });

  res.json({ rsvp });
});
