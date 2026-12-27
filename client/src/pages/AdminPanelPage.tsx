import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Edit3, Plus, Trash2, XCircle } from 'lucide-react';
import {
  api,
  ApiError,
  formatCurrencyBRL,
  type Gift,
  type GiftContribution,
  type PixConfig,
  type StoreType,
} from '../api/client';

type AdminTab = 'GIFTS' | 'CONTRIBUTIONS' | 'PIX';

const EMPTY_GIFT_FORM = {
  title: '',
  description: '',
  priceReais: '',
  imageUrl: '',
  productUrl: '',
  store: 'SHOPEE' as StoreType,
  category: 'Cozinha',
  quantity: '1',
};

export function AdminPanelPage() {
  const [tab, setTab] = useState<AdminTab>('GIFTS');
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [contributions, setContributions] = useState<GiftContribution[]>([]);
  const [pixConfig, setPixConfig] = useState<PixConfig>({
    id: 1,
    pixKey: '',
    merchantName: 'Jonas e May',
    merchantCity: 'Brasil',
    txidPrefix: 'CASA',
  });

  const [form, setForm] = useState(EMPTY_GIFT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [giftsRes, contribRes, pixRes] = await Promise.all([
        api.gifts.list({ includeInactive: true }),
        api.admin.listContributions(),
        api.admin.getPixConfig(),
      ]);
      setGifts(giftsRes.gifts);
      setContributions(contribRes.contributions);
      setPixConfig(pixRes.pixConfig);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao carregar dados admin',
      });
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function startEdit(gift: Gift) {
    setEditingId(gift.id);
    setForm({
      title: gift.title,
      description: gift.description || '',
      priceReais: (gift.priceCents / 100).toFixed(2).replace('.', ','),
      imageUrl: gift.imageUrl || '',
      productUrl: gift.productUrl,
      store: gift.store,
      category: gift.category,
      quantity: String(gift.quantity),
    });
    setTab('GIFTS');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveGift(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const normalized = form.priceReais.replace(/\./g, '').replace(',', '.');
    const priceCents = Math.round(Number(normalized) * 100);
    if (!Number.isFinite(priceCents) || priceCents <= 0) {
      setFeedback({ type: 'error', text: 'Informe um preço válido em reais (ex: 149,90).' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description || undefined,
        priceCents,
        imageUrl: form.imageUrl || undefined,
        productUrl: form.productUrl,
        store: form.store,
        category: form.category,
        quantity: Number(form.quantity) || 1,
      };
      if (editingId) {
        await api.gifts.update(editingId, payload);
        setFeedback({ type: 'success', text: 'Presente atualizado com sucesso!' });
      } else {
        await api.gifts.create(payload);
        setFeedback({ type: 'success', text: 'Presente cadastrado na lista!' });
      }
      setForm(EMPTY_GIFT_FORM);
      setEditingId(null);
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao salvar presente',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteGift(id: string) {
    setFeedback(null);
    try {
      const res = await api.gifts.remove(id);
      setFeedback({
        type: 'success',
        text: res.archived
          ? 'Presente arquivado (já possui reservas no histórico).'
          : 'Presente removido.',
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao remover presente',
      });
    }
  }

  async function handleConfirmContribution(id: string) {
    setFeedback(null);
    try {
      await api.admin.confirmContribution(id);
      setFeedback({ type: 'success', text: 'Presente confirmado!' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao confirmar',
      });
    }
  }

  async function handleCancelContribution(id: string) {
    setFeedback(null);
    try {
      await api.contributions.cancel(id);
      setFeedback({ type: 'success', text: 'Contribuição cancelada e item liberado.' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao cancelar',
      });
    }
  }

  async function handleSavePix(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await api.admin.updatePixConfig({
        pixKey: pixConfig.pixKey,
        merchantName: pixConfig.merchantName,
        merchantCity: pixConfig.merchantCity,
        txidPrefix: pixConfig.txidPrefix,
      });
      setPixConfig(res.pixConfig);
      setFeedback({ type: 'success', text: 'Chave Pix salva com sucesso!' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao salvar chave Pix',
      });
    } finally {
      setSaving(false);
    }
  }

  const pendingCount = contributions.filter((c) => c.status === 'PENDING_PIX').length;

  return (
    <main className="container" style={{ padding: '32px 20px 64px', maxWidth: 980 }}>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ fontSize: '1.9rem' }}>Painel Administrativo — Jonas & Mayra</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
          Gerencie os presentes com links de afiliado, configure a chave Pix e confirme recebimentos.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
        <button
          type="button"
          className={`btn ${tab === 'GIFTS' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('GIFTS')}
        >
          Presentes ({gifts.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'CONTRIBUTIONS' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('CONTRIBUTIONS')}
        >
          Pix & Reservas {pendingCount > 0 ? `(${pendingCount} pendentes)` : ''}
        </button>
        <button
          type="button"
          className={`btn ${tab === 'PIX' ? 'btn-pix' : 'btn-secondary'}`}
          onClick={() => setTab('PIX')}
        >
          Configurar Chave Pix
        </button>
      </div>

      {feedback && (
        <div
          className={feedback.type === 'success' ? 'alert-success' : 'alert-error'}
          style={{ marginBottom: 18 }}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'GIFTS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <form
            onSubmit={handleSaveGift}
            className="card"
            style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <h2 style={{ fontSize: '1.25rem' }}>
              {editingId ? 'Editar presente' : 'Cadastrar novo presente'}
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 12,
              }}
            >
              <div className="field">
                <label htmlFor="gift-title">Nome do produto</label>
                <input
                  id="gift-title"
                  className="input"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="gift-price">Valor (R$)</label>
                <input
                  id="gift-price"
                  className="input"
                  placeholder="149,90"
                  required
                  value={form.priceReais}
                  onChange={(e) => setForm({ ...form, priceReais: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="gift-store">Fonte / Loja</label>
                <select
                  id="gift-store"
                  className="select"
                  value={form.store}
                  onChange={(e) => setForm({ ...form, store: e.target.value as StoreType })}
                >
                  <option value="SHOPEE">Shopee</option>
                  <option value="MERCADO_LIVRE">Mercado Livre</option>
                  <option value="OTHER">Outra</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="gift-category">Categoria / Ambiente</label>
                <input
                  id="gift-category"
                  className="input"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="gift-qty">Quantidade</label>
                <input
                  id="gift-qty"
                  type="number"
                  min={1}
                  max={99}
                  className="input"
                  required
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="gift-image">URL da imagem (opcional)</label>
                <input
                  id="gift-image"
                  type="url"
                  className="input"
                  placeholder="https://..."
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="gift-url">Link de afiliado (Shopee / Mercado Livre)</label>
              <input
                id="gift-url"
                type="url"
                className="input"
                required
                placeholder="https://shope.ee/... ou https://mercadolivre.com/..."
                value={form.productUrl}
                onChange={(e) => setForm({ ...form, productUrl: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="gift-desc">Descrição curta (opcional)</label>
              <input
                id="gift-desc"
                className="input"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Plus size={16} />
                {saving
                  ? 'Salvando...'
                  : editingId
                    ? 'Salvar alterações'
                    : 'Adicionar à lista'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_GIFT_FORM);
                  }}
                >
                  Cancelar edição
                </button>
              )}
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {gifts.map((gift) => (
              <div
                key={gift.id}
                className="card"
                style={{
                  padding: 16,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  opacity: gift.isActive ? 1 : 0.6,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{gift.title}</strong>
                    <span className="badge badge-other">{gift.category}</span>
                    {!gift.isActive && <span className="badge badge-danger">Arquivado</span>}
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {formatCurrencyBRL(gift.priceCents)} • {gift.availableQuantity}/
                    {gift.quantity} disponíveis
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => startEdit(gift)}
                  >
                    <Edit3 size={15} />
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDeleteGift(gift.id)}
                  >
                    <Trash2 size={15} />
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'CONTRIBUTIONS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {contributions.length === 0 ? (
            <div className="card" style={{ padding: 28, textAlign: 'center' }}>
              Nenhuma reserva ou Pix registrado ainda.
            </div>
          ) : (
            contributions.map((c) => (
              <div
                key={c.id}
                className="card"
                style={{
                  padding: 16,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <strong>{c.gift.title}</strong>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Convidado: {c.user?.name} ({c.user?.email}) •{' '}
                    <strong>{formatCurrencyBRL(c.amountCents)}</strong> • {c.type} • Status:{' '}
                    <strong>{c.status}</strong>
                  </p>
                  {c.message && (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      Recado: “{c.message}”
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {c.status !== 'CONFIRMED' && c.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      className="btn btn-pix"
                      onClick={() => handleConfirmContribution(c.id)}
                    >
                      <CheckCircle2 size={15} />
                      Confirmar recebimento
                    </button>
                  )}
                  {c.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleCancelContribution(c.id)}
                    >
                      <XCircle size={15} />
                      Cancelar
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'PIX' && (
        <form
          onSubmit={handleSavePix}
          className="card"
          style={{ padding: 24, maxWidth: 540, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <h2 style={{ fontSize: '1.25rem' }}>Chave Pix Estática do Casal</h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Esta chave será usada para gerar automaticamente os QR Codes com o valor exato de
            cada presente.
          </p>

          <div className="field">
            <label htmlFor="pix-key">Chave Pix (CPF, telefone, email ou aleatória)</label>
            <input
              id="pix-key"
              className="input"
              required
              value={pixConfig.pixKey}
              onChange={(e) => setPixConfig({ ...pixConfig, pixKey: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="pix-name">Nome do recebedor (até 25 caracteres)</label>
            <input
              id="pix-name"
              className="input"
              required
              maxLength={25}
              value={pixConfig.merchantName}
              onChange={(e) => setPixConfig({ ...pixConfig, merchantName: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="pix-city">Cidade (até 15 caracteres)</label>
            <input
              id="pix-city"
              className="input"
              required
              maxLength={15}
              value={pixConfig.merchantCity}
              onChange={(e) => setPixConfig({ ...pixConfig, merchantCity: e.target.value })}
            />
          </div>

          <div className="field">
            <label htmlFor="pix-txid">Prefixo do identificador (txid)</label>
            <input
              id="pix-txid"
              className="input"
              required
              maxLength={10}
              value={pixConfig.txidPrefix}
              onChange={(e) => setPixConfig({ ...pixConfig, txidPrefix: e.target.value })}
            />
          </div>

          <button type="submit" className="btn btn-pix" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar configuração Pix'}
          </button>
        </form>
      )}
    </main>
  );
}
