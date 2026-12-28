import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  api,
  ApiError,
  CONTRIBUTION_STATUS_META,
  CONTRIBUTION_TYPE_LABEL,
  formatCurrencyBRL,
  type AdminRsvpItem,
  type AdminRsvpSummary,
  type AdminUserItem,
  type CategoryItem,
  type Gift,
  type GiftContribution,
  type PixConfig,
  type StoreType,
} from '../api/client';

type AdminTab = 'GIFTS' | 'CONTRIBUTIONS' | 'RSVPS' | 'USERS' | 'PIX';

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
  const [rsvps, setRsvps] = useState<AdminRsvpItem[]>([]);
  const [rsvpSummary, setRsvpSummary] = useState<AdminRsvpSummary>({
    confirmedGuests: 0,
    totalCompanions: 0,
    totalPeople: 0,
    declined: 0,
  });
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [editingContribId, setEditingContribId] = useState<string | null>(null);
  const [editingDonorName, setEditingDonorName] = useState('');

  const [pixConfig, setPixConfig] = useState<PixConfig>({
    id: 1,
    pixKey: '',
    merchantName: 'Jonas e Mayra',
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
      const [giftsRes, contribRes, rsvpRes, usersRes, pixRes, catRes] = await Promise.all([
        api.gifts.list({ includeInactive: true }),
        api.admin.listContributions(),
        api.admin.listRsvps(),
        api.admin.listUsers(),
        api.admin.getPixConfig(),
        api.categories.list(),
      ]);
      setGifts(giftsRes.gifts);
      setContributions(contribRes.contributions);
      setRsvps(rsvpRes.rsvps);
      setRsvpSummary(rsvpRes.summary);
      setUsers(usersRes.users);
      setPixConfig(pixRes.pixConfig);
      setCategories(catRes.categories);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao carregar dados administrativos',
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

  async function handleFetchPreview() {
    if (!form.productUrl.trim()) {
      setFeedback({ type: 'error', text: 'Cole o link do produto antes de buscar os dados.' });
      return;
    }
    setFeedback(null);
    setFetchingPreview(true);
    try {
      const preview = await api.gifts.preview(form.productUrl.trim());
      setForm((prev) => ({
        ...prev,
        store: preview.store || prev.store,
        title: preview.title || prev.title,
        imageUrl: preview.imageUrl || prev.imageUrl,
        priceReais:
          preview.priceCents !== null
            ? (preview.priceCents / 100).toFixed(2).replace('.', ',')
            : prev.priceReais,
      }));
      if (preview.warning) {
        setFeedback({ type: 'success', text: preview.warning });
      } else {
        setFeedback({ type: 'success', text: 'Nome, foto e preço importados do link!' });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Não foi possível ler os dados do link.',
      });
    } finally {
      setFetchingPreview(false);
    }
  }

  async function handleCreateCategory() {
    const name = newCategoryName.trim();
    if (name.length < 2) {
      setFeedback({ type: 'error', text: 'Informe um nome com pelo menos 2 caracteres.' });
      return;
    }
    setFeedback(null);
    setCreatingCategory(true);
    try {
      const res = await api.categories.create(name);
      setCategories((prev) => [...prev, res.category]);
      setForm((prev) => ({ ...prev, category: res.category.name }));
      setNewCategoryName('');
      setFeedback({ type: 'success', text: `Categoria "${res.category.name}" criada!` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao criar categoria',
      });
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleDeleteCategory(cat: CategoryItem) {
    setFeedback(null);
    try {
      await api.categories.remove(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      if (form.category === cat.name) {
        setForm((prev) => ({ ...prev, category: 'Casa' }));
      }
      setFeedback({ type: 'success', text: `Categoria "${cat.name}" removida.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao remover categoria',
      });
    }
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
      setFeedback({ type: 'success', text: 'Recebimento confirmado!' });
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

  async function handleSaveDonorName(id: string) {
    setFeedback(null);
    try {
      await api.admin.updateContribution(id, editingDonorName);
      setEditingContribId(null);
      setEditingDonorName('');
      setFeedback({ type: 'success', text: 'Nome atualizado com sucesso!' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao atualizar nome',
      });
    }
  }

  async function handleDeleteContribution(id: string) {
    setFeedback(null);
    try {
      await api.admin.deleteContribution(id);
      setFeedback({ type: 'success', text: 'Contribuição removida.' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao remover contribuição',
      });
    }
  }

  async function handleResetUserPassword(e: FormEvent, userId: string) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await api.admin.resetUserPassword(userId, newPassword);
      setFeedback({
        type: 'success',
        text: 'Senha redefinida com sucesso! Já pode repassar a nova senha ao convidado.',
      });
      setResetTargetId(null);
      setNewPassword('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erro ao redefinir senha',
      });
    } finally {
      setSaving(false);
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
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <main className="container" style={{ padding: '32px 20px 64px', maxWidth: 980 }}>
      <div style={{ marginBottom: 22 }}>
        <h1 style={{ fontSize: '1.9rem' }}>Painel Administrativo — Jonas & Mayra</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
          Gerencie presentes, presenças confirmadas, contas de convidados e chave Pix.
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
          className={`btn ${tab === 'RSVPS' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('RSVPS')}
        >
          Presenças ({rsvpSummary.totalPeople})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'USERS' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('USERS')}
        >
          <Users size={16} />
          Usuários ({users.length})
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
                <select
                  id="gift-category"
                  className="select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                  {!categories.some((c) => c.name === form.category) && form.category && (
                    <option value={form.category}>{form.category}</option>
                  )}
                </select>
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
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  id="gift-url"
                  type="url"
                  className="input"
                  style={{ flex: '1 1 260px' }}
                  required
                  placeholder="https://s.shopee.com.br/... ou https://meli.la/..."
                  value={form.productUrl}
                  onChange={(e) => setForm({ ...form, productUrl: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={fetchingPreview}
                  onClick={() => void handleFetchPreview()}
                >
                  <Search size={16} />
                  {fetchingPreview ? 'Buscando...' : 'Importar foto e dados'}
                </button>
              </div>
            </div>

            {form.imageUrl && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <img
                  src={form.imageUrl}
                  alt="Prévia do produto"
                  style={{
                    width: 64,
                    height: 64,
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                  }}
                />
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Prévia da foto importada
                </span>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg-muted)',
              }}
            >
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="Nova categoria (ex: Gourmet)"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={creatingCategory}
                  onClick={() => void handleCreateCategory()}
                >
                  <Plus size={16} />
                  {creatingCategory ? 'Criando...' : 'Criar categoria'}
                </button>
              </div>
              {categories.some((c) => !c.isFixed) && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Personalizadas:
                  </span>
                  {categories
                    .filter((c) => !c.isFixed)
                    .map((cat) => (
                      <span
                        key={cat.id}
                        className="badge badge-other"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        {cat.name}
                        <button
                          type="button"
                          aria-label={`Remover categoria ${cat.name}`}
                          onClick={() => void handleDeleteCategory(cat)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: 'inherit',
                            cursor: 'pointer',
                            padding: 0,
                            display: 'inline-flex',
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    ))}
                </div>
              )}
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

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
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

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
            contributions.map((c) => {
              const statusMeta = CONTRIBUTION_STATUS_META[c.status];
              return (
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{c.gift?.title || 'Presente em dinheiro via Pix'}</strong>
                      <span className={statusMeta.badgeClass}>{statusMeta.label}</span>
                    </div>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      De: <strong>{c.donorName || c.user?.name || 'Desconhecido'}</strong>
                      {c.user?.email ? ` (${c.user.email})` : ''} •{' '}
                      <strong>{formatCurrencyBRL(c.amountCents)}</strong> •{' '}
                      {CONTRIBUTION_TYPE_LABEL[c.type]}
                    </p>
                    {editingContribId === c.id && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <input
                          type="text"
                          className="input"
                          style={{ flex: '1 1 180px' }}
                          placeholder="Nome do remetente"
                          value={editingDonorName}
                          onChange={(e) => setEditingDonorName(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => void handleSaveDonorName(c.id)}
                        >
                          Salvar nome
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setEditingContribId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                    {c.message && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>
                        Recado: “{c.message}”
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setEditingContribId(c.id);
                        setEditingDonorName(c.donorName || c.user?.name || 'Desconhecido');
                      }}
                    >
                      <Edit3 size={15} />
                      Editar nome
                    </button>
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
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void handleDeleteContribution(c.id)}
                    >
                      <Trash2 size={15} />
                      Excluir
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'RSVPS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
            }}
          >
            <div className="card" style={{ padding: 16 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Total de pessoas confirmadas
              </span>
              <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                {rsvpSummary.totalPeople}
              </div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Convidados que vão
              </span>
              <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>
                {rsvpSummary.confirmedGuests}
              </div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Acompanhantes
              </span>
              <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>
                {rsvpSummary.totalCompanions}
              </div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Não poderão ir
              </span>
              <div style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--danger)' }}>
                {rsvpSummary.declined}
              </div>
            </div>
          </div>

          {rsvps.length === 0 ? (
            <div className="card" style={{ padding: 28, textAlign: 'center' }}>
              Nenhum convidado respondeu à lista de presença ainda.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rsvps.map((r) => (
                <div
                  key={r.id}
                  className="card"
                  style={{
                    padding: 16,
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong>{r.user.name}</strong>
                      <span
                        className={
                          r.status === 'GOING' ? 'badge badge-success' : 'badge badge-danger'
                        }
                      >
                        {r.status === 'GOING'
                          ? `Confirmado (+${r.companions} ${r.companions === 1 ? 'acompanhante' : 'acompanhantes'})`
                          : 'Não poderá comparecer'}
                      </span>
                    </div>
                    {r.status === 'GOING' && r.companionNames?.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        {r.companionNames.map((compName, idx) => (
                          <span key={`${r.id}-${idx}`} className="badge badge-other">
                            + {compName}
                          </span>
                        ))}
                      </div>
                    )}
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {r.user.email}
                      {r.note ? ` • Observação: “${r.note}”` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'USERS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ padding: 16 }}>
            <div className="field">
              <label htmlFor="user-search">
                Buscar usuário por nome ou e-mail (para redefinir senha esquecida)
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  color="var(--text-muted)"
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                  }}
                />
                <input
                  id="user-search"
                  type="search"
                  className="input"
                  placeholder="Digite o e-mail ou nome do convidado..."
                  style={{ paddingLeft: 36 }}
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="card"
              style={{
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{u.name}</strong>
                    <span
                      className={
                        u.role === 'ADMIN' ? 'badge badge-shopee' : 'badge badge-other'
                      }
                    >
                      {u.role === 'ADMIN' ? 'Administrador' : 'Convidado'}
                    </span>
                    {u.rsvpStatus === 'GOING' && (
                      <span className="badge badge-success">Presença confirmada</span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {u.email} • {u.contributionsCount}{' '}
                    {u.contributionsCount === 1 ? 'presente' : 'presentes'}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setResetTargetId(resetTargetId === u.id ? null : u.id);
                    setNewPassword('');
                  }}
                >
                  <KeyRound size={15} />
                  Redefinir senha
                </button>
              </div>

              {resetTargetId === u.id && (
                <form
                  onSubmit={(e) => handleResetUserPassword(e, u.id)}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 10,
                    alignItems: 'center',
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <input
                    type="text"
                    className="input"
                    style={{ maxWidth: 280 }}
                    placeholder="Nova senha (mín. 6 caracteres)"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Salvando...' : 'Salvar nova senha'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setResetTargetId(null)}
                  >
                    Cancelar
                  </button>
                </form>
              )}
            </div>
          ))}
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
            <label htmlFor="pix-key">Chave Pix (CPF, telefone, e-mail ou aleatória)</label>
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
            <label htmlFor="pix-txid">Prefixo do identificador (código Pix)</label>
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
