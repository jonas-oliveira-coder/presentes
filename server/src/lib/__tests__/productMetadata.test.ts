import { describe, expect, it } from 'vitest';
import {
  assertSafePublicUrl,
  detectStoreFromUrl,
  parseProductHtml,
} from '../productMetadata.js';

describe('productMetadata', () => {
  it('blocks private and local URLs (SSRF guard)', () => {
    expect(() => assertSafePublicUrl('http://localhost:3001/test')).toThrow();
    expect(() => assertSafePublicUrl('http://127.0.0.1/test')).toThrow();
    expect(() => assertSafePublicUrl('http://192.168.1.1/admin')).toThrow();
    expect(() => assertSafePublicUrl('http://10.0.0.1/')).toThrow();
    expect(() => assertSafePublicUrl('file:///etc/passwd')).toThrow();
    expect(assertSafePublicUrl('https://meli.la/2NhcQHk').hostname).toBe('meli.la');
  });

  it('detects store from URL', () => {
    expect(detectStoreFromUrl('https://s.shopee.com.br/8KsBjlCMrg')).toBe('SHOPEE');
    expect(detectStoreFromUrl('https://meli.la/2NhcQHk')).toBe('MERCADO_LIVRE');
    expect(detectStoreFromUrl('https://www.mercadolivre.com.br/item')).toBe('MERCADO_LIVRE');
    expect(detectStoreFromUrl('https://www.amazon.com.br/dp/123')).toBe('OTHER');
  });

  it('parses Mercado Livre og:title, og:image, and price', () => {
    const html = `
      <html><head>
        <meta property="og:title" content="Micro-ondas Electrolux Branco 23L - R$ 468,35" />
        <meta property="og:image" content="https://http2.mlstatic.com/D_NQ_NP_742060.webp" />
      </head><body>{"price":468.35}</body></html>
    `;
    const parsed = parseProductHtml(html, 'MERCADO_LIVRE');
    expect(parsed.title).toBe('Micro-ondas Electrolux Branco 23L');
    expect(parsed.imageUrl).toBe('https://http2.mlstatic.com/D_NQ_NP_742060.webp');
    expect(parsed.priceCents).toBe(46835);
    expect(parsed.store).toBe('MERCADO_LIVRE');
  });

  it('parses Shopee og:title and og:image without price', () => {
    const html = `
      <html><head>
        <meta property="og:title" content="Esfregador Giratório Elétrico | Shopee Brasil" />
        <meta property="og:image" content="https://down-br.img.susercontent.com/file/abc123" />
      </head></html>
    `;
    const parsed = parseProductHtml(html, 'SHOPEE');
    expect(parsed.title).toBe('Esfregador Giratório Elétrico');
    expect(parsed.imageUrl).toBe('https://down-br.img.susercontent.com/file/abc123');
    expect(parsed.priceCents).toBeNull();
  });
});
