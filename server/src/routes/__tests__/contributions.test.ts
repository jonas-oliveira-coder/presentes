import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('Contributions & Admin Pix routes', () => {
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
    await prisma.giftContribution.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
    await prisma.pixConfig.upsert({
      where: { id: 1 },
      update: { pixKey: '', merchantName: 'Jonas e May', merchantCity: 'Sao Paulo', txidPrefix: 'CASA' },
      create: { id: 1, pixKey: '', merchantName: 'Jonas e May', merchantCity: 'Sao Paulo', txidPrefix: 'CASA' },
    });
  });

  it('reserves a gift via PURCHASE_LINK and returns 409 on the last unit', async () => {
    const adminCookie = await createAndLogin('ADMIN', 'jonas@casa.local');
    const guest1Cookie = await createAndLogin('GUEST', 'ana@example.com');
    const guest2Cookie = await createAndLogin('GUEST', 'bruno@example.com');

    const giftRes = await request(app).post('/api/gifts').set('Cookie', adminCookie).send({
      title: 'Torradeira',
      priceCents: 12990,
      productUrl: 'https://shopee.com.br/torradeira?aff=1',
      store: 'SHOPEE',
      quantity: 1,
    });
    const giftId = giftRes.body.gift.id;

    const first = await request(app)
      .post('/api/contributions')
      .set('Cookie', guest1Cookie)
      .send({ giftId, type: 'PURCHASE_LINK', message: 'Parabéns!' });

    expect(first.status).toBe(201);
    expect(first.body.contribution.status).toBe('RESERVED');

    const second = await request(app)
      .post('/api/contributions')
      .set('Cookie', guest2Cookie)
      .send({ giftId, type: 'PURCHASE_LINK' });

    expect(second.status).toBe(409);
  });

  it('requires configured pixKey, generates valid static Pix payload, supports cancel and admin confirm', async () => {
    const adminCookie = await createAndLogin('ADMIN', 'jonas@casa.local');
    const guest1Cookie = await createAndLogin('GUEST', 'ana@example.com');
    const guest2Cookie = await createAndLogin('GUEST', 'bruno@example.com');

    const giftRes = await request(app).post('/api/gifts').set('Cookie', adminCookie).send({
      title: 'Jogo de Panelas',
      priceCents: 29900,
      productUrl: 'https://mercadolivre.com.br/panelas',
      store: 'MERCADO_LIVRE',
      quantity: 1,
    });
    const giftId = giftRes.body.gift.id;

    // Sem chave Pix configurada -> 400
    const noKeyRes = await request(app)
      .post('/api/contributions')
      .set('Cookie', guest1Cookie)
      .send({ giftId, type: 'PIX' });
    expect(noKeyRes.status).toBe(400);

    // Admin configura chave Pix
    const cfgRes = await request(app)
      .put('/api/admin/pix-config')
      .set('Cookie', adminCookie)
      .send({
        pixKey: 'jonas@casa.local',
        merchantName: 'Jonas e May',
        merchantCity: 'Sao Paulo',
        txidPrefix: 'CASA',
      });
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.pixConfig.pixKey).toBe('jonas@casa.local');

    // Convidado 1 gera Pix
    const pixRes = await request(app)
      .post('/api/contributions')
      .set('Cookie', guest1Cookie)
      .send({ giftId, type: 'PIX', message: 'Com carinho!' });
    expect(pixRes.status).toBe(201);
    expect(pixRes.body.contribution.status).toBe('PENDING_PIX');
    expect(pixRes.body.contribution.pixPayload).toContain('5406299.00');
    const contributionId = pixRes.body.contribution.id;

    // Outro convidado não pode cancelar -> 403
    const forbiddenCancel = await request(app)
      .post(`/api/contributions/${contributionId}/cancel`)
      .set('Cookie', guest2Cookie);
    expect(forbiddenCancel.status).toBe(403);

    // Admin confirma Pix -> CONFIRMED
    const confirmRes = await request(app)
      .post(`/api/admin/contributions/${contributionId}/confirm`)
      .set('Cookie', adminCookie);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.contribution.status).toBe('CONFIRMED');
    expect(confirmRes.body.contribution.confirmedAt).toBeTruthy();

    // Convidado 1 vê no /me
    const meRes = await request(app).get('/api/contributions/me').set('Cookie', guest1Cookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.contributions).toHaveLength(1);
    expect(meRes.body.contributions[0].status).toBe('CONFIRMED');
  });
});
