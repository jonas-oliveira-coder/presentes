import { describe, expect, it } from 'vitest';
import { crc16Ccitt, generateStaticPixPayload } from '../pix.js';

describe('Static Pix EMV BR Code generator', () => {
  it('formats exact amount in cents and includes valid CRC16-CCITT', () => {
    const payload = generateStaticPixPayload({
      pixKey: 'jonas@casa.local',
      merchantName: 'Jonas e May',
      merchantCity: 'Sao Paulo',
      amountCents: 14990,
      txid: 'CASA123',
    });

    expect(payload.startsWith('000201')).toBe(true);
    expect(payload).toContain('br.gov.bcb.pix');
    expect(payload).toContain('jonas@casa.local');
    expect(payload).toContain('5406149.90');
    expect(payload).toContain('5802BR');
    expect(payload).toContain('62110507CASA123');

    const bodyWithoutCrc = payload.slice(0, -4);
    const actualCrc = payload.slice(-4);
    expect(actualCrc).toBe(crc16Ccitt(bodyWithoutCrc));
    expect(actualCrc).toMatch(/^[0-9A-F]{4}$/);
  });

  it('normalizes accents and truncates merchantName (25) and merchantCity (15)', () => {
    const payload = generateStaticPixPayload({
      pixKey: '+5511999998888',
      merchantName: 'João & Mayara — Casa Nova Muito Longa',
      merchantCity: 'São José dos Campos',
      amountCents: 500,
    });

    expect(payload).toContain('54045.00');
    expect(payload).toContain('5925JOAO & MAYARA  CASA NOVA ');
    expect(payload).toContain('6015SAO JOSE DOS CA');
  });

  it('throws when pixKey is empty or amountCents is not positive', () => {
    expect(() =>
      generateStaticPixPayload({
        pixKey: '   ',
        merchantName: 'Jonas',
        merchantCity: 'SP',
        amountCents: 1000,
      }),
    ).toThrow(/pixKey/i);

    expect(() =>
      generateStaticPixPayload({
        pixKey: 'jonas@casa.local',
        merchantName: 'Jonas',
        merchantCity: 'SP',
        amountCents: 0,
      }),
    ).toThrow(/amountCents/i);
  });
});
