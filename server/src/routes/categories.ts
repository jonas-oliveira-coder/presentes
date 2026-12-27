import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAdmin, requireAuth } from '../lib/auth.js';

export const categoriesRouter = Router();

export const DEFAULT_FIXED_CATEGORIES = [
  'Cozinha',
  'Banheiro',
  'Quarto',
  'Sala',
  'Lavanderia',
  'Eletrodomésticos',
  'Móveis',
  'Casa',
] as const;

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Nome da categoria obrigatório').max(60),
});

async function ensureFixedCategories(): Promise<void> {
  const count = await prisma.category.count();
  if (count > 0) return;

  for (const name of DEFAULT_FIXED_CATEGORIES) {
    await prisma.category.upsert({
      where: { name },
      update: { isFixed: true },
      create: { name, isFixed: true },
    });
  }
}

categoriesRouter.get('/', async (_req, res) => {
  await ensureFixedCategories();
  const categories = await prisma.category.findMany({
    orderBy: [{ isFixed: 'desc' }, { name: 'asc' }],
  });
  res.json({ categories });
});

categoriesRouter.post('/', requireAuth, requireAdmin, async (req, res) => {
  const parsed = createCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Nome inválido' });
    return;
  }

  await ensureFixedCategories();
  const existing = await prisma.category.findFirst({
    where: { name: parsed.data.name },
  });
  if (existing) {
    res.status(409).json({ error: 'Categoria já existe' });
    return;
  }

  const category = await prisma.category.create({
    data: {
      name: parsed.data.name,
      isFixed: false,
    },
  });

  res.status(201).json({ category });
});

categoriesRouter.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Categoria não encontrada' });
    return;
  }
  if (existing.isFixed) {
    res.status(400).json({ error: 'Categorias fixas não podem ser removidas' });
    return;
  }

  await prisma.category.delete({ where: { id } });
  res.json({ ok: true });
});
