export interface PixPayloadInput {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amountCents: number;
  txid?: string;
}

function formatTlv(id: string, value: string): string {
  const length = String(value.length).padStart(2, '0');
  return `${id}${length}${value}`;
}

function sanitizeAscii(input: string, maxLength: number, fallback: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 &.-]/g, '')
    .slice(0, maxLength);

  return normalized.trim().length > 0 ? normalized : fallback;
}

function sanitizeTxid(txid?: string): string {
  const cleaned = (txid || 'CASA')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 25);

  return cleaned.length > 0 ? cleaned : '***';
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generateStaticPixPayload(input: PixPayloadInput): string {
  const pixKey = input.pixKey.trim();
  if (!pixKey) {
    throw new Error('pixKey is required to generate a Pix payload');
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error('amountCents must be a positive integer');
  }

  const amountStr = (input.amountCents / 100).toFixed(2);
  const merchantName = sanitizeAscii(input.merchantName, 25, 'CASA');
  const merchantCity = sanitizeAscii(input.merchantCity, 15, 'BRASIL');
  const txid = sanitizeTxid(input.txid);

  const merchantAccountInfo =
    formatTlv('00', 'br.gov.bcb.pix') + formatTlv('01', pixKey);
  const additionalData = formatTlv('05', txid);

  const payloadWithoutCrc =
    formatTlv('00', '01') +
    formatTlv('26', merchantAccountInfo) +
    formatTlv('52', '0000') +
    formatTlv('53', '986') +
    formatTlv('54', amountStr) +
    formatTlv('58', 'BR') +
    formatTlv('59', merchantName) +
    formatTlv('60', merchantCity) +
    formatTlv('62', additionalData) +
    '6304';

  const crc = crc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
