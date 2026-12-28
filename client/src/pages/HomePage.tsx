import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, QrCode, Search, Sparkles } from 'lucide-react';
import { api, type Gift } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { GiftCard } from '../components/GiftCard';
import { GiftActionModal } from '../components/GiftActionModal';
import { FreePixModal } from '../components/FreePixModal';

function FloralCorner({ style }: { style: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      width="130"
      height="130"
      viewBox="0 0 130 130"
      fill="none"
      style={{
        position: 'absolute',
        pointerEvents: 'none',
        opacity: 0.45,
        ...style,
      }}
    >
      <circle cx="32" cy="36" r="22" fill="#8FB1DA" fillOpacity="0.45" />
      <circle cx="52" cy="24" r="14" fill="#1E4278" fillOpacity="0.28" />
      <circle cx="24" cy="64" r="12" fill="#5C85B8" fillOpacity="0.32" />
      <ellipse cx="78" cy="30" rx="18" ry="8" transform="rotate(-18 78 30)" fill="#B9CDE5" />
      <ellipse cx="30" cy="90" rx="8" ry="18" transform="rotate(14 30 90)" fill="#B9CDE5" />
      <circle cx="32" cy="36" r="5" fill="#14284B" fillOpacity="0.55" />
    </svg>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [gifts, setGifts] = useState<Gift[]>([]);
  const [serverCategories, setServerCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);
  const [freePixOpen, setFreePixOpen] = useState(false);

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

  useEffect(() => {
    api.categories
      .list()
      .then((res) => setServerCategories(res.categories.map((c) => c.name)))
      .catch(() => {});
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(serverCategories);
    gifts.forEach((g) => set.add(g.category));
    return ['ALL', ...Array.from(set)];
  }, [gifts, serverCategories]);

  function handleSelectGift(gift: Gift) {
    if (!user) {
      navigate('/login', { state: { from: '/presentes' } });
      return;
    }
    setSelectedGift(gift);
  }

  return (
    <main className="container" style={{ padding: '28px 20px 64px' }}>
      <section
        className="card invitation-hero animate-enter"
        style={{
          padding: '42px 36px',
          marginBottom: 28,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
        }}
      >
        <FloralCorner style={{ top: -18, left: -18 }} />
        <FloralCorner style={{ bottom: -18, right: -18, transform: 'rotate(180deg)' }} />

        <span
          className="badge"
          style={{
            background: 'var(--accent-primary-soft)',
            color: 'var(--accent-primary)',
            border: '1px solid var(--frame-line)',
          }}
        >
          <Sparkles size={14} />
          Lista de Presentes
        </span>

        <h1
          style={{
            fontSize: 'clamp(2rem, 4.5vw, 2.9rem)',
            letterSpacing: '0.03em',
            fontWeight: 600,
          }}
        >
          JONAS &amp; MAYRA
        </h1>

        <p
          style={{
            fontStyle: 'italic',
            color: 'var(--accent-primary)',
            fontSize: '0.96rem',
            maxWidth: 580,
          }}
        >
          “Assim, já não são dois, mas uma só carne. Portanto, o que Deus uniu, ninguém
          separe.” — Mateus 19:6
        </p>

        <p style={{ maxWidth: 620, color: 'var(--text-secondary)', fontSize: '0.98rem' }}>
          Escolha um presente da nossa curadoria na Shopee ou Mercado Livre, ou envie o
          valor exato via Pix com QR Code na hora.
        </p>

        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            justifyContent: 'center',
            width: '100%',
            maxWidth: 460,
            marginTop: 6,
          }}
        >
          <Link
            to={user ? '/me' : '/login'}
            state={user ? undefined : { from: '/me' }}
            className="btn btn-primary"
            style={{ flex: '1 1 200px' }}
          >
            <CalendarCheck size={17} />
            Confirmar presença
          </Link>
          <button
            type="button"
            className="btn btn-pix"
            style={{ flex: '1 1 200px' }}
            onClick={() => {
              if (!user) {
                navigate('/login', { state: { from: '/presentes' } });
                return;
              }
              setFreePixOpen(true);
            }}
          >
            <QrCode size={17} />
            Enviar Pix
          </button>
        </div>
      </section>

      <section
        aria-label="Filtros da lista"
        className="animate-enter"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          marginBottom: 24,
          alignItems: 'end',
          animationDelay: '80ms',
        }}
      >
        <div className="field">
          <label htmlFor="search-gifts">Buscar presente</label>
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
        <div className="card animate-enter" style={{ padding: 36, textAlign: 'center' }}>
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
          {gifts.map((gift, idx) => (
            <div
              key={gift.id}
              className="animate-stagger"
              style={{ '--index': idx } as CSSProperties}
            >
              <GiftCard gift={gift} onSelect={handleSelectGift} />
            </div>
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
      {freePixOpen && (
        <FreePixModal
          onClose={() => setFreePixOpen(false)}
          onSuccess={() => {
            void loadGifts();
          }}
        />
      )}
    </main>
  );
}
