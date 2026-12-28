import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../lib/auth.js';

export const rsvpRouter = Router();

const rsvpSchema = z.object({
  status: z.enum(['GOING', 'NOT_GOING']),
  companions: z.number().int().min(0).max(10).default(0),
  companionNames: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  note: z.string().trim().max(300).optional().nullable(),
});

export function parseCompanionNames(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function formatRsvp<T extends { companionNamesJson?: string | null }>(rsvp: T) {
  const { companionNamesJson, ...rest } = rsvp;
  return {
    ...rest,
    companionNames: parseCompanionNames(companionNamesJson),
  };
}

rsvpRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rsvp = await prisma.rsvp.findUnique({
    where: { userId: req.user!.id },
  });
  res.json({ rsvp: rsvp ? formatRsvp(rsvp) : null });
});

rsvpRouter.put('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = rsvpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const isGoing = parsed.data.status === 'GOING';
  const companionNames = isGoing
    ? (parsed.data.companionNames ?? []).map((n) => n.trim()).filter(Boolean)
    : [];
  const companions = isGoing
    ? parsed.data.companionNames !== undefined
      ? companionNames.length
      : parsed.data.companions
    : 0;
  const companionNamesJson = JSON.stringify(companionNames);
  const note = parsed.data.note?.trim() || null;

  const rsvp = await prisma.rsvp.upsert({
    where: { userId: req.user!.id },
    update: {
      status: parsed.data.status,
      companions,
      companionNamesJson,
      note,
    },
    create: {
      userId: req.user!.id,
      status: parsed.data.status,
      companions,
      companionNamesJson,
      note,
    },
  });

  res.json({ rsvp: formatRsvp(rsvp) });
});
