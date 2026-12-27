import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('Auth routes (/api/auth)', () => {
  const app = createApp();

  beforeEach(async () => {
    await prisma.giftContribution.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
  });

  it('registers a GUEST user and ignores any attempt to send role ADMIN', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Convidado Teste',
      email: 'convidado@example.com',
      password: 'password123',
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Convidado Teste',
      email: 'convidado@example.com',
      role: 'GUEST',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']?.[0]).toMatch(/casa_token=/);
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly/i);
  });

  it('logs in an ADMIN user, returns role ADMIN, and /me returns current user', async () => {
    await prisma.user.create({
      data: {
        name: 'Jonas',
        email: 'jonas@casa.local',
        passwordHash: await hashPassword('secret123'),
        role: 'ADMIN',
      },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jonas@casa.local',
      password: 'secret123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('ADMIN');
    const cookie = loginRes.headers['set-cookie'];
    expect(cookie).toBeDefined();

    const meRes = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('jonas@casa.local');
  });

  it('rejects invalid password with 401 and unauthenticated /me with 401', async () => {
    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);

    await prisma.user.create({
      data: {
        name: 'May',
        email: 'may@casa.local',
        passwordHash: await hashPassword('correct123'),
        role: 'ADMIN',
      },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'may@casa.local',
      password: 'wrong',
    });
    expect(loginRes.status).toBe(401);
  });

  it('clears auth cookie on logout', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie']?.[0]).toMatch(/casa_token=;/);
  });
});
