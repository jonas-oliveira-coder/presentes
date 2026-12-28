import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('RSVP routes (/api/rsvp & /api/admin/rsvps)', () => {
  const app = createApp();

  async function createAndLogin(role: 'ADMIN' | 'GUEST', email: string) {
    await prisma.user.create({
      data: {
        name: role === 'ADMIN' ? 'Jonas' : email.split('@')[0],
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
    await prisma.rsvp.deleteMany();
    await prisma.giftContribution.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
  });

  it('allows guest to upsert RSVP and forces companions=0 when NOT_GOING', async () => {
    const guestCookie = await createAndLogin('GUEST', 'ana@example.com');

    const initial = await request(app).get('/api/rsvp/me').set('Cookie', guestCookie);
    expect(initial.status).toBe(200);
    expect(initial.body.rsvp).toBeNull();

    const goingRes = await request(app)
      .put('/api/rsvp/me')
      .set('Cookie', guestCookie)
      .send({
        status: 'GOING',
        companionNames: ['Pedro', 'Maria'],
        note: 'Chegaremos cedo!',
      });
    expect(goingRes.status).toBe(200);
    expect(goingRes.body.rsvp).toMatchObject({
      status: 'GOING',
      companions: 2,
      companionNames: ['Pedro', 'Maria'],
      note: 'Chegaremos cedo!',
    });

    const notGoingRes = await request(app)
      .put('/api/rsvp/me')
      .set('Cookie', guestCookie)
      .send({ status: 'NOT_GOING', companions: 3 });
    expect(notGoingRes.status).toBe(200);
    expect(notGoingRes.body.rsvp.status).toBe('NOT_GOING');
    expect(notGoingRes.body.rsvp.companions).toBe(0);

    const count = await prisma.rsvp.count();
    expect(count).toBe(1);
  });

  it('returns RSVP summary to ADMIN and rejects GUEST on /api/admin/rsvps', async () => {
    const adminCookie = await createAndLogin('ADMIN', 'jonas@casa.local');
    const g1Cookie = await createAndLogin('GUEST', 'g1@example.com');
    const g2Cookie = await createAndLogin('GUEST', 'g2@example.com');

    await request(app)
      .put('/api/rsvp/me')
      .set('Cookie', g1Cookie)
      .send({ status: 'GOING', companions: 1 });
    await request(app)
      .put('/api/rsvp/me')
      .set('Cookie', g2Cookie)
      .send({ status: 'NOT_GOING', companions: 0 });

    const forbidden = await request(app).get('/api/admin/rsvps').set('Cookie', g1Cookie);
    expect(forbidden.status).toBe(403);

    const adminRes = await request(app).get('/api/admin/rsvps').set('Cookie', adminCookie);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.rsvps).toHaveLength(2);
    expect(adminRes.body.summary).toEqual({
      confirmedGuests: 1,
      totalCompanions: 1,
      totalPeople: 2,
      declined: 1,
    });
  });
});
