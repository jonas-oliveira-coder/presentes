import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import { api, type Gift } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { GiftCard } from '../components/GiftCard';
import { GiftActionModal } from '../components/GiftActionModal';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [gifts, setGifts] = useState<Gift[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);

  const loadGifts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.gifts.list({
        store: storeFilter !== 'ALL' ? storeFilter : undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        onlyAvailable,
        q: search.trim() || undefined,
      });
      setGifts(data.gifts);
    } catch {
      setError('Não foi possível carregar a lista de presentes.');
    } finally {
      setLoading(false);
    }
  }, [storeFilter, categoryFilter, onlyAvailable, search]);

  useEffect(() => {
    void loadGifts();
  }, [loadGifts]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    gifts.forEach((g) => set.add(g.category));
    return ['ALL', ...Array.from(set)];
  }, [gifts]);

  function handleSelectGift(gift: Gift) {
    if (!user) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    setSelectedGift(gift);
  }

  return (
    <main className="container" style={{ padding: '32px 20px 64px' }}>
      <section
        className="card"
        style={{
          padding: '32px 28px',
          marginBottom: 28,
          background:
            'linear-gradient(135deg, #fffdf9 0%, var(--accent-primary-soft) 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <span
          className="badge"
          style={{
            alignSelf: 'flex-start',
            background: '#fff',
            color: 'var(--accent-primary)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Sparkles size={14} />
          Lista de Casa Nova
        </span>
        <h1 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)' }}>
          Ajude a montar o cantinho do Jonas & da May
        </h1>
        <p style={{ maxWidth: 640, color: 'var(--text-secondary)', fontSize: '1rem' }}>
          Escolha um presente da nossa curadoria na Shopee ou Mercado Livre, ou envie o
          valor exato via Pix com QR Code na hora.
        </p>
      </section>

      <section
        aria-label="Filtros da lista"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          marginBottom: 24,
          alignItems: 'end',
        }}
      >
        <div className="field">
          <label htmlFor="search-gifts">Buscar presente</label>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              id="search-gifts"
              type="search"
              className="input"
              placeholder="Ex: cafeteira, panelas..."
              style={{ paddingLeft: 36 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="store-filter">Loja</label>
          <select
            id="store-filter"
            className="select"
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
          >
            <option value="ALL">Todas as lojas</option>
            <option value="SHOPEE">Shopee</option>
            <option value="MERCADO_LIVRE">Mercado Livre</option>
            <option value="OTHER">Outras lojas</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="category-filter">Ambiente / Categoria</label>
          <select
            id="category-filter"
            className="select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'Todas as categorias' : cat}
              </option>
            ))}
          </select>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 42,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.9rem',
            color: 'var(--text-secondary)',
          }}
        >
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
          />
          Somente disponíveis
        </label>
      </section>

      {error && (
        <div className="alert-error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--text-muted)', padding: '32px 0' }}>
          Carregando presentes...
        </p>
      ) : gifts.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: 8 }}>
            Nenhum presente encontrado
          </h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            Tente ajustar os filtros ou volte em breve para conferir novidades.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
            gap: 20,
          }}
        >
          {gifts.map((gift) => (
            <GiftCard key={gift.id} gift={gift} onSelect={handleSelectGift} />
          ))}
        </div>
      )}

      {selectedGift && (
        <GiftActionModal
          gift={selectedGift}
          onClose={() => setSelectedGift(null)}
          onSuccess={() => {
            void loadGifts();
          }}
        />
      )}
    </main>
  );
}
