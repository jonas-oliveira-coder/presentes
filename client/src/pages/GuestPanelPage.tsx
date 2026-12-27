import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, XCircle } from 'lucide-react';
import {
  api,
  ApiError,
  formatCurrencyBRL,
  type ContributionStatus,
  type GiftContribution,
} from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_META: Record<ContributionStatus, { label: string; badgeClass: string }> = {
  RESERVED: { label: 'Reservado (Compra na loja)', badgeClass: 'badge badge-warning' },
  PENDING_PIX: { label: 'Pix aguardando confirmação', badgeClass: 'badge badge-warning' },
  CONFIRMED: { label: 'Confirmado pelo casal', badgeClass: 'badge badge-success' },
  CANCELLED: { label: 'Cancelado', badgeClass: 'badge badge-danger' },
};

export function GuestPanelPage() {
  const { user } = useAuth();
  const [contributions, setContributions] = useState<GiftContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pixModalItem, setPixModalItem] = useState<GiftContribution | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.contributions.mine();
      setContributions(res.contributions);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar seus presentes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCancel(id: string) {
    try {
      await api.contributions.cancel(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao cancelar');
    }
  }

  async function handleCopy(payload: string) {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <main className="container" style={{ padding: '32px 20px 64px', maxWidth: 880 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.9rem' }}>Olá, {user?.name}</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
            Aqui estão os presentes que você reservou ou enviou via Pix.
          </p>
        </div>
        <Link to="/" className="btn btn-primary">
          Ver lista de presentes
        </Link>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Carregando...</p>
      ) : contributions.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: 8 }}>
            Você ainda não escolheu nenhum presente
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Explore a lista do Jonas e da Mayra para escolher um item ou enviar um Pix.
          </p>
          <Link to="/" className="btn btn-primary">
            Explorar presentes
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {contributions.map((item) => {
            const meta = STATUS_META[item.status];
            const canCancel =
              item.status === 'RESERVED' || item.status === 'PENDING_PIX';

            return (
              <article
                key={item.id}
                className="card"
                style={{
                  padding: 18,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: '1.15rem' }}>{item.gift.title}</h2>
                    <span className={meta.badgeClass}>{meta.label}</span>
                  </div>
                  <p style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
                    {formatCurrencyBRL(item.amountCents)}
                  </p>
                  {item.message && (
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                      Recado: “{item.message}”
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {item.type === 'PIX' &&
                    item.status === 'PENDING_PIX' &&
                    item.pixPayload && (
                      <button
                        type="button"
                        className="btn btn-pix"
                        onClick={() => setPixModalItem(item)}
                      >
                        Ver QR Code Pix
                      </button>
                    )}

                  {item.type === 'PURCHASE_LINK' &&
                    item.gift.productUrl &&
                    item.status !== 'CANCELLED' && (
                      <a
                        href={item.gift.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary"
                      >
                        <ExternalLink size={15} />
                        Abrir loja
                      </a>
                    )}

                  {canCancel && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleCancel(item.id)}
                    >
                      <XCircle size={15} />
                      Cancelar
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pixModalItem?.pixPayload && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(31, 27, 24, 0.52)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: 420,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              textAlign: 'center',
            }}
          >
            <h2 style={{ fontSize: '1.25rem' }}>{pixModalItem.gift.title}</h2>
            <p style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
              {formatCurrencyBRL(pixModalItem.amountCents)}
            </p>
            <QRCodeSVG value={pixModalItem.pixPayload} size={196} />
            <button
              type="button"
              className="btn btn-pix"
              style={{ width: '100%' }}
              onClick={() => handleCopy(pixModalItem.pixPayload!)}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copiado!' : 'Copiar Pix Copia e Cola'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setPixModalItem(null)}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
