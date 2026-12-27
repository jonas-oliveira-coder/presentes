import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('Categories routes (/api/categories)', () => {
  const app = createApp();

  async function createAndLogin(role: 'ADMIN' | 'GUEST', email: string) {
    await prisma.user.create({
      data: {
        name: role === 'ADMIN' ? 'Jonas' : 'Convidado',
        email,
        passwordHash: await hashPassword('pass123'),
        role,
      },
    });
    const res = await request(app).post('/api/auth/login').send({
      email,
      password: 'pass123',
    });
    return res.headers['set-cookie'];
  }

  beforeEach(async () => {
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();
  });

  it('returns fixed categories on GET /api/categories and rejects GUEST creation', async () => {
    const listRes = await request(app).get('/api/categories');
    expect(listRes.status).toBe(200);
    expect(listRes.body.categories.length).toBeGreaterThanOrEqual(8);
    expect(listRes.body.categories.some((c: { name: string; isFixed: boolean }) => c.name === 'Cozinha' && c.isFixed)).toBe(true);

    const guestCookie = await createAndLogin('GUEST', 'guest@example.com');
    const createRes = await request(app)
      .post('/api/categories')
      .set('Cookie', guestCookie)
      .send({ name: 'Jardim' });
    expect(createRes.status).toBe(403);
  });

  it('allows ADMIN to create and delete custom categories, but blocks deleting fixed ones', async () => {
    const adminCookie = await createAndLogin('ADMIN', 'admin@example.com');

    const createRes = await request(app)
      .post('/api/categories')
      .set('Cookie', adminCookie)
      .send({ name: 'Varanda Gourmet' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.category.isFixed).toBe(false);

    const delCustom = await request(app)
      .delete(`/api/categories/${createRes.body.category.id}`)
      .set('Cookie', adminCookie);
    expect(delCustom.status).toBe(200);

    const listRes = await request(app).get('/api/categories');
    const fixed = listRes.body.categories.find((c: { isFixed: boolean }) => c.isFixed);
    const delFixed = await request(app)
      .delete(`/api/categories/${fixed.id}`)
      .set('Cookie', adminCookie);
    expect(delFixed.status).toBe(400);
  });
});
