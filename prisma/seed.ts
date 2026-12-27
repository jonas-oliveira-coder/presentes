import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

export const FIXED_CATEGORIES = [
  'Cozinha',
  'Banheiro',
  'Quarto',
  'Sala',
  'Lavanderia',
  'Eletrodomésticos',
  'Móveis',
  'Casa',
] as const;

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  const admins = [
    {
      name: process.env.ADMIN_JONAS_NAME || 'Jonas',
      email: (process.env.ADMIN_JONAS_EMAIL || 'jonas@casa.local').toLowerCase(),
      password: process.env.ADMIN_JONAS_PASSWORD || 'changeme123',
    },
    {
      name: process.env.ADMIN_MAY_NAME || 'Mayra',
      email: (process.env.ADMIN_MAY_EMAIL || 'may@casa.local').toLowerCase(),
      password: process.env.ADMIN_MAY_PASSWORD || 'changeme123',
    },
  ];

  for (const admin of admins) {
    const passwordHash = await bcrypt.hash(admin.password, 10);
    await prisma.user.upsert({
      where: { email: admin.email },
      update: { name: admin.name, role: 'ADMIN' },
      create: {
        name: admin.name,
        email: admin.email,
        passwordHash,
        role: 'ADMIN',
      },
    });
  }

  await prisma.pixConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      pixKey: '',
      merchantName: 'Jonas e Mayra',
      merchantCity: 'Brasil',
      txidPrefix: 'CASA',
    },
  });

  for (const name of FIXED_CATEGORIES) {
    await prisma.category.upsert({
      where: { name },
      update: { isFixed: true },
      create: { name, isFixed: true },
    });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prisma = new PrismaClient();
  seedDatabase(prisma)
    .then(() => {
      console.log('Seed concluído com sucesso.');
    })
    .catch((err) => {
      console.error('Erro no seed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
