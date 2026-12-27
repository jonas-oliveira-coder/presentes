import net from 'node:net';

export type DetectedStore = 'SHOPEE' | 'MERCADO_LIVRE' | 'OTHER';

export interface ProductPreview {
  title: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  store: DetectedStore;
  warning?: string;
}

const PRIVATE_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/**
 * Validates that a URL is a public http(s) endpoint safe for server-side fetching.
 */
export function assertSafePublicUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('URL deve usar protocolo http ou https');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    PRIVATE_HOSTS.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    (net.isIPv4(host) && isPrivateIpv4(host)) ||
    (net.isIPv6(host) && (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')))
  ) {
    throw new Error('URL aponta para endereço interno não permitido');
  }
  return parsed;
}

export function detectStoreFromUrl(rawUrl: string): DetectedStore {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.includes('shopee')) return 'SHOPEE';
    if (host.includes('mercadolivre') || host.includes('mercadolibre') || host === 'meli.la') {
      return 'MERCADO_LIVRE';
    }
    return 'OTHER';
  } catch {
    return 'OTHER';
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractMeta(html: string, prop: string): string | null {
  const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const p1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const p2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const match = html.match(p1) || html.match(p2);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

function parseBrlToCents(raw: string): number | null {
  const cleaned = raw.replace(/\./g, '').replace(',', '.');
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val <= 0) return null;
  return Math.round(val * 100);
}

export function parseProductHtml(html: string, store: DetectedStore): Omit<ProductPreview, 'warning'> {
  let title = extractMeta(html, 'og:title') || extractMeta(html, 'twitter:title');
  if (!title) {
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleTag?.[1]) title = decodeHtmlEntities(titleTag[1]);
  }

  const imageUrl = extractMeta(html, 'og:image') || extractMeta(html, 'twitter:image');
  const description = extractMeta(html, 'og:description') || '';

  let priceCents: number | null = null;
  const metaPrice = extractMeta(html, 'product:price:amount');
  if (metaPrice) {
    const num = Number(metaPrice.replace(',', '.'));
    if (Number.isFinite(num) && num > 0) priceCents = Math.round(num * 100);
  }

  if (priceCents === null) {
    const jsonPrice = html.match(/"price"\s*:\s*([0-9]+(?:\.[0-9]+)?)/);
    if (jsonPrice?.[1]) {
      const num = Number(jsonPrice[1]);
      if (Number.isFinite(num) && num > 0) priceCents = Math.round(num * 100);
    }
  }

  if (priceCents === null && title) {
    const brlInTitle = title.match(/R\$\s*([\d.]+,\d{2})/);
    if (brlInTitle?.[1]) priceCents = parseBrlToCents(brlInTitle[1]);
  }

  if (priceCents === null && description) {
    const brlInDesc = description.match(/R\$\s*([\d.]+,\d{2})/);
    if (brlInDesc?.[1]) priceCents = parseBrlToCents(brlInDesc[1]);
  }

  if (title) {
    title = title
      .replace(/\s*-\s*R\$\s*[\d.,]+\s*$/i, '')
      .replace(/\s*\|\s*Shopee Brasil\s*$/i, '')
      .replace(/\s*\|\s*Mercado Livre\s*$/i, '')
      .trim();
  }

  return {
    title: title || null,
    imageUrl: imageUrl || null,
    priceCents,
    store,
  };
}

/**
 * Fetches product metadata (title, image, and price when exposed) from a public product URL.
 */
export async function fetchProductPreview(rawUrl: string): Promise<ProductPreview> {
  const safeUrl = assertSafePublicUrl(rawUrl);
  const store = detectStoreFromUrl(safeUrl.toString());

  // Shopee exposes OpenGraph tags only to social preview user-agents.
  const userAgent =
    store === 'SHOPEE'
      ? 'WhatsApp/2.23.20.0 A'
      : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': userAgent,
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
    });

    if (!res.ok) {
      return {
        title: null,
        imageUrl: null,
        priceCents: null,
        store,
        warning: `Não foi possível ler o link (HTTP ${res.status}). Preencha manualmente.`,
      };
    }

    const html = (await res.text()).slice(0, 250_000);
    const parsed = parseProductHtml(html, store);
    if (!parsed.title && !parsed.imageUrl) {
      return {
        ...parsed,
        warning: 'A loja não retornou prévia automática. Preencha os campos manualmente.',
      };
    }
    if (parsed.priceCents === null) {
      return {
        ...parsed,
        warning: 'Foto e nome importados! Informe o preço manualmente (a loja não exibiu na prévia).',
      };
    }
    return parsed;
  } catch {
    return {
      title: null,
      imageUrl: null,
      priceCents: null,
      store,
      warning: 'Tempo esgotado ou bloqueio ao consultar o link. Preencha manualmente.',
    };
  } finally {
    clearTimeout(timer);
  }
}
