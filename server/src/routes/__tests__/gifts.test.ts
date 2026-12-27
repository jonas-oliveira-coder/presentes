import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { hashPassword } from '../../lib/auth.js';

describe('Gift routes (/api/gifts)', () => {
  const app = createApp();

  async function loginAs(role: 'ADMIN' | 'GUEST', email: string) {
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
    await prisma.giftContribution.deleteMany();
    await prisma.gift.deleteMany();
    await prisma.user.deleteMany();
  });

  it('rejects GUEST on POST /api/gifts and preserves affiliate query params for ADMIN', async () => {
    const guestCookie = await loginAs('GUEST', 'guest@example.com');
    const affiliateUrl =
      'https://shopee.com.br/product/123456/789012?uls_trackid=abc123&utm_source=an_18392&utm_medium=affiliates';

    const guestRes = await request(app)
      .post('/api/gifts')
      .set('Cookie', guestCookie)
      .send({
        title: 'Cafeteira Elétrica',
        priceCents: 19990,
        productUrl: affiliateUrl,
        store: 'SHOPEE',
        category: 'Cozinha',
      });
    expect(guestRes.status).toBe(403);

    const adminCookie = await loginAs('ADMIN', 'jonas@casa.local');
    const adminRes = await request(app)
      .post('/api/gifts')
      .set('Cookie', adminCookie)
      .send({
        title: 'Cafeteira Elétrica',
        description: 'Para os cafés da manhã',
        priceCents: 19990,
        productUrl: affiliateUrl,
        store: 'SHOPEE',
        category: 'Cozinha',
        quantity: 2,
      });

    expect(adminRes.status).toBe(201);
    expect(adminRes.body.gift.productUrl).toBe(affiliateUrl);
    expect(adminRes.body.gift.availableQuantity).toBe(2);
  });

  it('lists active gifts publicly with availableQuantity and supports filters', async () => {
    const adminCookie = await loginAs('ADMIN', 'jonas@casa.local');
    await request(app).post('/api/gifts').set('Cookie', adminCookie).send({
      title: 'Air Fryer',
      priceCents: 35000,
      productUrl: 'https://mercadolivre.com.br/air-fryer?matt_tool=12345',
      store: 'MERCADO_LIVRE',
      category: 'Cozinha',
    });
    await request(app).post('/api/gifts').set('Cookie', adminCookie).send({
      title: 'Jogo de Lençol',
      priceCents: 15000,
      productUrl: 'https://shopee.com.br/lencol',
      store: 'SHOPEE',
      category: 'Quarto',
      isActive: false,
    });

    const publicRes = await request(app).get('/api/gifts');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.gifts).toHaveLength(1);
    expect(publicRes.body.gifts[0].title).toBe('Air Fryer');
    expect(publicRes.body.gifts[0].availableQuantity).toBe(1);

    const allForAdmin = await request(app)
      .get('/api/gifts?includeInactive=true')
      .set('Cookie', adminCookie);
    expect(allForAdmin.status).toBe(200);
    expect(allForAdmin.body.gifts).toHaveLength(2);
  });

  it('updates gift via PATCH and archives instead of deleting if contributions exist', async () => {
    const adminCookie = await loginAs('ADMIN', 'jonas@casa.local');
    const created = await request(app).post('/api/gifts').set('Cookie', adminCookie).send({
      title: 'Liquidificador',
      priceCents: 14900,
      productUrl: 'https://shopee.com.br/liquidificador',
      store: 'SHOPEE',
      category: 'Cozinha',
    });
    const giftId = created.body.gift.id;

    const patchRes = await request(app)
      .patch(`/api/gifts/${giftId}`)
      .set('Cookie', adminCookie)
      .send({ priceCents: 15900 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.gift.priceCents).toBe(15900);

    const guest = await prisma.user.create({
      data: {
        name: 'G',
        email: 'g2@example.com',
        passwordHash: 'x',
        role: 'GUEST',
      },
    });
    await prisma.giftContribution.create({
      data: {
        giftId,
        userId: guest.id,
        type: 'PURCHASE_LINK',
        status: 'RESERVED',
        amountCents: 15900,
      },
    });

    const delRes = await request(app)
      .delete(`/api/gifts/${giftId}`)
      .set('Cookie', adminCookie);
    expect(delRes.status).toBe(200);
    expect(delRes.body.archived).toBe(true);

    const inDb = await prisma.gift.findUnique({ where: { id: giftId } });
    expect(inDb?.isActive).toBe(false);
  });
});
