import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('Admin Users routes (/api/admin/users)', () => {
  const app = createApp();

  async function createAndLogin(role: 'ADMIN' | 'GUEST', name: string, email: string) {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword('oldpass123'),
        role,
      },
    });
    const res = await request(app).post('/api/auth/login').send({
      email,
      password: 'oldpass123',
    });
    return { user, cookie: res.headers['set-cookie'] };
  }

  beforeEach(async () => {
    await prisma.rsvp.deleteMany();
    await prisma.giftContribution.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
  });

  it('lists and searches users for ADMIN and rejects GUEST with 403', async () => {
    const admin = await createAndLogin('ADMIN', 'Jonas', 'jonas@casa.local');
    const guest = await createAndLogin('GUEST', 'Carla Silva', 'carla@example.com');
    await createAndLogin('GUEST', 'Pedro Costa', 'pedro@example.com');

    const forbidden = await request(app)
      .get('/api/admin/users')
      .set('Cookie', guest.cookie);
    expect(forbidden.status).toBe(403);

    const searchRes = await request(app)
      .get('/api/admin/users?q=carla')
      .set('Cookie', admin.cookie);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.users).toHaveLength(1);
    expect(searchRes.body.users[0].email).toBe('carla@example.com');
    expect(searchRes.body.users[0].passwordHash).toBeUndefined();
  });

  it('allows ADMIN to reset a user password and rejects weak passwords', async () => {
    const admin = await createAndLogin('ADMIN', 'Mayra', 'may@casa.local');
    const guest = await createAndLogin('GUEST', 'Lucas', 'lucas@example.com');

    const weakRes = await request(app)
      .post(`/api/admin/users/${guest.user.id}/reset-password`)
      .set('Cookie', admin.cookie)
      .send({ newPassword: '123' });
    expect(weakRes.status).toBe(400);

    const resetRes = await request(app)
      .post(`/api/admin/users/${guest.user.id}/reset-password`)
      .set('Cookie', admin.cookie)
      .send({ newPassword: 'novaSenha123' });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.ok).toBe(true);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'lucas@example.com',
      password: 'novaSenha123',
    });
    expect(loginNew.status).toBe(200);
  });
});
