import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import {
  api,
  ApiError,
  formatCurrencyBRL,
  type GiftContribution,
} from '../api/client';
import { useAuth } from '../context/AuthContext';

interface FreePixModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const PRESET_AMOUNTS_REAIS = [30, 50, 100, 150, 200] as const;

export function FreePixModal({ onClose, onSuccess }: FreePixModalProps) {
  const { user } = useAuth();
  const [amountInput, setAmountInput] = useState('50,00');
  const [donorName, setDonorName] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contribution, setContribution] = useState<GiftContribution | null>(null);
  const [copied, setCopied] = useState(false);

  function selectPreset(value: number) {
    setAmountInput(`${value},00`);
    setError(null);
  }

  async function handleGeneratePix() {
    setError(null);
    const normalized = amountInput.replace(/\./g, '').replace(',', '.').trim();
    const amountCents = Math.round(Number(normalized) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 100) {
      setError('Informe um valor válido a partir de R$ 1,00.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.contributions.createFreePix({
        amountCents,
        donorName: donorName.trim() || undefined,
        message: message.trim() || undefined,
      });
      setContribution(res.contribution);
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao gerar Pix');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!contribution?.pixPayload) return;
    await navigator.clipboard.writeText(contribution.pixPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-pix-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card animate-enter"
        style={{
          width: '100%',
          maxWidth: 500,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 id="free-pix-modal-title" style={{ fontSize: '1.35rem' }}>
              Presentear com Pix
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: 4 }}>
              Escolha um valor sugerido ou digite quanto deseja enviar para o casal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="btn btn-secondary"
            style={{ minHeight: 36, padding: '0 10px', flexShrink: 0 }}
          >
            <X size={18} />
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {!contribution ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Valores sugeridos
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {PRESET_AMOUNTS_REAIS.map((val) => {
                  const isSelected = amountInput === `${val},00`;
                  return (
                    <button
                      key={val}
                      type="button"
                      className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ minHeight: 38, padding: '0 14px', fontSize: '0.88rem' }}
                      onClick={() => selectPreset(val)}
                    >
                      R$ {val}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <label htmlFor="free-pix-amount">Ou digite outro valor em R$</label>
              <input
                id="free-pix-amount"
                type="text"
                inputMode="decimal"
                className="input"
                placeholder="Ex: 75,00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
              />
            </div>

            {!user && (
              <div className="field">
                <label htmlFor="free-pix-donor">Seu nome</label>
                <input
                  id="free-pix-donor"
                  type="text"
                  className="input"
                  placeholder="Deixe em branco para Desconhecido"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="free-pix-message">Recado para Jonas &amp; Mayra</label>
              <textarea
                id="free-pix-message"
                className="input"
                rows={2}
                placeholder="Deixe uma mensagem de carinho..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                style={{ paddingTop: 10, minHeight: 68, resize: 'vertical' }}
              />
            </div>

            <button
              type="button"
              className="btn btn-pix"
              disabled={loading}
              onClick={handleGeneratePix}
            >
              <QrCode size={18} />
              {loading ? 'Gerando Pix...' : 'Gerar QR Code Pix'}
            </button>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="alert-success">
              Pix de <strong>{formatCurrencyBRL(contribution.amountCents)}</strong> gerado!
              Escaneie o QR Code ou copie o código abaixo.
            </div>

            {contribution.pixPayload && (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    padding: 16,
                    background: '#fff',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <QRCodeSVG value={contribution.pixPayload} size={188} />
                </div>

                <div className="field">
                  <label htmlFor="free-pix-code">Pix Copia e Cola</label>
                  <textarea
                    id="free-pix-code"
                    readOnly
                    className="input"
                    value={contribution.pixPayload}
                    rows={3}
                    style={{
                      paddingTop: 10,
                      minHeight: 78,
                      fontSize: '0.8rem',
                      fontFamily: 'monospace',
                    }}
                  />
                </div>

                <button type="button" className="btn btn-primary" onClick={handleCopy}>
                  {copied ? <Check size={17} /> : <Copy size={17} />}
                  {copied ? 'Código copiado!' : 'Copiar código Pix'}
                </button>
              </>
            )}

            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Concluir
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
