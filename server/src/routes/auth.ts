import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  clearAuthCookie,
  hashPassword,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../lib/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres').max(80),
  email: z.string().trim().email('Email inválido').toLowerCase(),
  password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Email inválido').toLowerCase(),
  password: z.string().min(1, 'Senha obrigatória'),
});

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    res.status(409).json({ error: 'Já existe uma conta com este email' });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: 'GUEST',
    },
    select: { id: true, name: true, email: true, role: true },
  });

  const user = {
    id: created.id,
    name: created.name,
    email: created.email,
    role: 'GUEST' as const,
  };
  setAuthCookie(res, signAuthToken(user));
  res.status(201).json({ user });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Dados inválidos' });
    return;
  }

  const found = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!found || !(await verifyPassword(parsed.data.password, found.passwordHash))) {
    res.status(401).json({ error: 'Email ou senha incorretos' });
    return;
  }

  const user = {
    id: found.id,
    name: found.name,
    email: found.email,
    role: (found.role === 'ADMIN' ? 'ADMIN' : 'GUEST') as 'ADMIN' | 'GUEST',
  };
  setAuthCookie(res, signAuthToken(user));
  res.json({ user });
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});
