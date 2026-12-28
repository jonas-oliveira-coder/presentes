import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, QrCode, ShoppingBag, X } from 'lucide-react';
import {
  api,
  ApiError,
  formatCurrencyBRL,
  type Gift,
  type GiftContribution,
} from '../api/client';
import { useAuth } from '../context/AuthContext';

interface GiftActionModalProps {
  gift: Gift;
  onClose: () => void;
  onSuccess: () => void;
}

export function GiftActionModal({ gift, onClose, onSuccess }: GiftActionModalProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'PIX' | 'LINK'>('PIX');
  const [donorName, setDonorName] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<GiftContribution | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleGeneratePix() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.contributions.create({
        giftId: gift.id,
        type: 'PIX',
        donorName: donorName.trim() || undefined,
        message: message.trim() || undefined,
      });
      setCreated(res.contribution);
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao gerar Pix');
    } finally {
      setLoading(false);
    }
  }

  async function handleReserveLink() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.contributions.create({
        giftId: gift.id,
        type: 'PURCHASE_LINK',
        message: message.trim() || undefined,
      });
      setCreated(res.contribution);
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao reservar presente');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyPix() {
    if (!created?.pixPayload) return;
    await navigator.clipboard.writeText(created.pixPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(20, 40, 75, 0.52)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card modal-panel"
        style={{
          width: '100%',
          maxWidth: 480,
          padding: 24,
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          maxHeight: '92vh',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 id="modal-title" style={{ fontSize: '1.35rem' }}>
              {gift.title}
            </h2>
            <p style={{ color: 'var(--accent-primary)', fontWeight: 700, marginTop: 4 }}>
              {formatCurrencyBRL(gift.priceCents)}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label="Fechar janela"
            style={{ width: 36, height: 36, minHeight: 36, padding: 0, flexShrink: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {!created ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className={`btn ${tab === 'PIX' ? 'btn-pix' : 'btn-secondary'}`}
                onClick={() => setTab('PIX')}
              >
                <QrCode size={16} />
                Pix direto
              </button>
              <button
                type="button"
                className={`btn ${tab === 'LINK' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTab('LINK')}
              >
                <ShoppingBag size={16} />
                Comprar na loja
              </button>
            </div>

            <div className="field">
              <label htmlFor="gift-message">Recado para Jonas & Mayra</label>
              <textarea
                id="gift-message"
                className="textarea"
                rows={2}
                placeholder="Ex: Felicidades na casa nova!"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            {error && <div className="alert-error">{error}</div>}

            {tab === 'PIX' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Geramos um QR Code e código Copia e Cola com o valor exato de{' '}
                  <strong>{formatCurrencyBRL(gift.priceCents)}</strong>. Depois de pagar,
                  o casal confirma o recebimento no painel.
                </p>
                {!user && (
                  <div className="field">
                    <label htmlFor="gift-pix-donor">Seu nome</label>
                    <input
                      id="gift-pix-donor"
                      type="text"
                      className="input"
                      placeholder="Deixe em branco para Desconhecido"
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                    />
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-pix"
                  disabled={loading}
                  onClick={handleGeneratePix}
                >
                  {loading ? 'Gerando Pix...' : 'Gerar QR Code Pix'}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Abra o link oficial do produto abaixo para comprar na loja (nosso link
                  de afiliado será mantido) e clique em reservar para evitar presentes
                  repetidos.
                </p>
                <a
                  href={gift.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={16} />
                  Abrir produto na loja
                </a>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={handleReserveLink}
                >
                  {loading ? 'Reservando...' : 'Já comprei / Reservar item'}
                </button>
              </div>
            )}
          </>
        ) : created.type === 'PIX' && created.pixPayload ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              textAlign: 'center',
            }}
          >
            <div className="alert-success" style={{ width: '100%' }}>
              Pix registrado! Escaneie o QR Code ou copie o código abaixo para concluir.
            </div>
            <div
              style={{
                padding: 14,
                background: '#fff',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <QRCodeSVG value={created.pixPayload} size={196} />
            </div>
            <button
              type="button"
              className="btn btn-pix"
              style={{ width: '100%' }}
              onClick={handleCopyPix}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Código Pix copiado!' : 'Copiar Pix Copia e Cola'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={onClose}
            >
              Concluir
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="alert-success">
              Presente reservado com sucesso! Você pode acompanhar em "Meus Presentes".
            </div>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Fechar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
