import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { CalendarCheck, Check, Copy, ExternalLink, Plus, QrCode, UserPlus, X, XCircle } from 'lucide-react';
import {
  api,
  ApiError,
  CONTRIBUTION_STATUS_META,
  formatCurrencyBRL,
  type GiftContribution,
  type RsvpStatus,
} from '../api/client';
import { FreePixModal } from '../components/FreePixModal';
import { useAuth } from '../context/AuthContext';

export function GuestPanelPage() {
  const { user } = useAuth();
  const [contributions, setContributions] = useState<GiftContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pixModalItem, setPixModalItem] = useState<GiftContribution | null>(null);
  const [freePixOpen, setFreePixOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const [rsvpStatus, setRsvpStatus] = useState<RsvpStatus>('GOING');
  const [companionNames, setCompanionNames] = useState<string[]>([]);
  const [companionInput, setCompanionInput] = useState('');
  const [rsvpNote, setRsvpNote] = useState('');
  const [rsvpSaved, setRsvpSaved] = useState(false);
  const [rsvpSaving, setRsvpSaving] = useState(false);
  const [hasRsvp, setHasRsvp] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [contribRes, rsvpRes] = await Promise.all([
        api.contributions.mine(),
        api.rsvp.getMine(),
      ]);
      setContributions(contribRes.contributions);
      if (rsvpRes.rsvp) {
        setHasRsvp(true);
        setRsvpStatus(rsvpRes.rsvp.status);
        setCompanionNames(rsvpRes.rsvp.companionNames || []);
        setRsvpNote(rsvpRes.rsvp.note || '');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao carregar seus dados');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function handleAddCompanion() {
    const name = companionInput.trim();
    if (!name || companionNames.length >= 10) return;
    setCompanionNames((prev) => [...prev, name]);
    setCompanionInput('');
  }

  function handleRemoveCompanion(index: number) {
    setCompanionNames((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSaveRsvp(e: FormEvent) {
    e.preventDefault();
    setRsvpSaving(true);
    setRsvpSaved(false);
    setError(null);
    const pendingName = companionInput.trim();
    const finalNames =
      rsvpStatus === 'GOING'
        ? pendingName && companionNames.length < 10
          ? [...companionNames, pendingName]
          : companionNames
        : [];
    try {
      const res = await api.rsvp.upsert({
        status: rsvpStatus,
        companions: finalNames.length,
        companionNames: finalNames,
        note: rsvpNote.trim() || undefined,
      });
      setHasRsvp(true);
      setCompanionNames(res.rsvp.companionNames || []);
      setCompanionInput('');
      setRsvpSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar presença');
    } finally {
      setRsvpSaving(false);
    }
  }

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
            Confirme sua presença e acompanhe seus presentes ou Pix enviados.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', width: '100%', maxWidth: 420 }}>
          <button
            type="button"
            className="btn btn-pix"
            style={{ flex: '1 1 170px' }}
            onClick={() => setFreePixOpen(true)}
          >
            <QrCode size={16} />
            Enviar Pix
          </button>
          <Link to="/presentes" className="btn btn-primary" style={{ flex: '1 1 170px' }}>
            Ver lista de presentes
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <section
        className="card animate-enter"
        style={{
          padding: 22,
          marginBottom: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarCheck size={20} color="var(--accent-primary)" />
            <h2 style={{ fontSize: '1.25rem' }}>Confirmação de Presença</h2>
          </div>
          {hasRsvp && (
            <span className={rsvpStatus === 'GOING' ? 'badge badge-success' : 'badge badge-danger'}>
              {rsvpStatus === 'GOING'
                ? `Presença confirmada (${1 + companionNames.length} ${1 + companionNames.length === 1 ? 'pessoa' : 'pessoas'})`
                : 'Não poderei comparecer'}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveRsvp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className={`btn ${rsvpStatus === 'GOING' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: '1 1 150px' }}
              onClick={() => setRsvpStatus('GOING')}
            >
              Sim, estarei lá!
            </button>
            <button
              type="button"
              className={`btn ${rsvpStatus === 'NOT_GOING' ? 'btn-danger' : 'btn-secondary'}`}
              style={{ flex: '1 1 150px' }}
              onClick={() => setRsvpStatus('NOT_GOING')}
            >
              Não poderei ir
            </button>
          </div>

          {rsvpStatus === 'GOING' && (
            <div className="field">
              <label htmlFor="rsvp-companion-name">
                Quem vai com você? ({companionNames.length}/10 acompanhantes)
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  id="rsvp-companion-name"
                  type="text"
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="Nome (ex: Pedro)"
                  value={companionInput}
                  onChange={(e) => setCompanionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCompanion();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!companionInput.trim() || companionNames.length >= 10}
                  onClick={handleAddCompanion}
                >
                  <Plus size={16} />
                  Adicionar
                </button>
              </div>
              {companionNames.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {companionNames.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="badge badge-other"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 10px',
                        fontSize: '0.84rem',
                      }}
                    >
                      <UserPlus size={13} />
                      {name}
                      <button
                        type="button"
                        aria-label={`Remover ${name}`}
                        onClick={() => handleRemoveCompanion(idx)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'inline-flex',
                        }}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="field">
            <label htmlFor="rsvp-note">Observação ou restrição alimentar (opcional)</label>
            <input
              id="rsvp-note"
              className="input"
              placeholder="Ex: Restrição alimentar ou recado"
              value={rsvpNote}
              onChange={(e) => setRsvpNote(e.target.value)}
            />
          </div>

          {rsvpSaved && (
            <div className="alert-success">
              Sua resposta de presença foi salva com sucesso!
            </div>
          )}

          <div>
            <button type="submit" className="btn btn-primary" disabled={rsvpSaving}>
              {rsvpSaving ? 'Salvando...' : hasRsvp ? 'Atualizar presença' : 'Confirmar presença'}
            </button>
          </div>
        </form>
      </section>

      <h2 style={{ fontSize: '1.35rem', marginBottom: 14 }}>Meus Presentes</h2>

      {loading ? (
        <p style={{ color: 'var(--text-muted)' }}>Carregando...</p>
      ) : contributions.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: 8 }}>
            Você ainda não escolheu nenhum presente
          </h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
            Explore a lista do Jonas e da Mayra para escolher um item ou enviar um Pix.
          </p>
          <Link to="/presentes" className="btn btn-primary">
            Explorar presentes
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {contributions.map((item) => {
            const meta = CONTRIBUTION_STATUS_META[item.status];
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
                    <h3 style={{ fontSize: '1.15rem' }}>
                      {item.gift?.title || 'Presente em dinheiro via Pix'}
                    </h3>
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
                    item.gift?.productUrl &&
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
              maxWidth: 420,
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              textAlign: 'center',
            }}
          >
            <h2 style={{ fontSize: '1.25rem' }}>
              {pixModalItem.gift?.title || 'Presente em dinheiro via Pix'}
            </h2>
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
      {freePixOpen && (
        <FreePixModal
          onClose={() => setFreePixOpen(false)}
          onSuccess={() => {
            void load();
          }}
        />
      )}
    </main>
  );
}
