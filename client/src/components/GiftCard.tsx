import { ExternalLink, Gift as GiftIcon, QrCode } from 'lucide-react';
import { formatCurrencyBRL, type Gift, type StoreType } from '../api/client';

const STORE_LABEL: Record<StoreType, string> = {
  SHOPEE: 'Shopee',
  MERCADO_LIVRE: 'Mercado Livre',
  OTHER: 'Loja Parceira',
};

const STORE_CLASS: Record<StoreType, string> = {
  SHOPEE: 'badge badge-shopee',
  MERCADO_LIVRE: 'badge badge-ml',
  OTHER: 'badge badge-other',
};

interface GiftCardProps {
  gift: Gift;
  onSelect: (gift: Gift) => void;
}

export function GiftCard({ gift, onSelect }: GiftCardProps) {
  const isAvailable = gift.availableQuantity > 0;

  return (
    <article
      className="card gift-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        opacity: isAvailable ? 1 : 0.72,
      }}
    >
      <div
        style={{
          height: 196,
          background: 'var(--bg-subtle)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {gift.imageUrl ? (
          <img
            src={gift.imageUrl}
            alt={gift.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            loading="lazy"
          />
        ) : (
          <GiftIcon size={40} color="var(--text-muted)" />
        )}
        <span
          className={STORE_CLASS[gift.store]}
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            background:
              gift.store === 'SHOPEE'
                ? '#EE4D2D'
                : gift.store === 'MERCADO_LIVRE'
                  ? '#FFE600'
                  : 'rgba(15, 23, 42, 0.88)',
            color: gift.store === 'MERCADO_LIVRE' ? '#1E293B' : '#FFFFFF',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
          }}
        >
          {STORE_LABEL[gift.store]}
        </span>
        {!isAvailable && (
          <span
            className="badge badge-success"
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              background: '#15803D',
              color: '#FFFFFF',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
            }}
          >
            Já presenteado
          </span>
        )}
      </div>

      <div
        style={{
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          flex: 1,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span
            style={{
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            {gift.category}
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {gift.availableQuantity} de {gift.quantity} disp.
          </span>
        </div>

        <h3 style={{ fontSize: '1.125rem' }}>{gift.title}</h3>

        {gift.description && (
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', flex: 1 }}>
            {gift.description}
          </p>
        )}

        <div
          style={{
            marginTop: 'auto',
            paddingTop: 10,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <strong style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>
            {formatCurrencyBRL(gift.priceCents)}
          </strong>

          <button
            type="button"
            className="btn btn-primary"
            disabled={!isAvailable}
            onClick={() => onSelect(gift)}
          >
            {isAvailable ? (
              <>
                <QrCode size={16} />
                Presentear
              </>
            ) : (
              'Indisponível'
            )}
          </button>
        </div>

        <a
          href={gift.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.82rem',
            color: 'var(--text-secondary)',
            marginTop: 2,
          }}
        >
          <ExternalLink size={13} />
          Ver produto na {STORE_LABEL[gift.store]}
        </a>
      </div>
    </article>
  );
}
