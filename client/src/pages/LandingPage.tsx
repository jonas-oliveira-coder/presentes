import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Gift, Heart, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const GALLERY_PHOTOS = [
  {
    src: '/photos/couple-bible.jpg',
    alt: 'Jonas e Mayra com a Bíblia Sagrada em foco',
    position: 'center 35%',
  },
  {
    src: '/photos/couple-cross.jpg',
    alt: 'Jonas e Mayra abraçados diante da cruz à beira do lago',
    position: 'center 25%',
  },
  {
    src: '/photos/couple-boat.jpg',
    alt: 'Jonas e Mayra em um barquinho no lago sorrindo um para o outro',
    position: 'center 20%',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <main className="container" style={{ padding: '24px 20px 68px' }}>
      <section
        className="card invitation-hero animate-enter"
        style={{ padding: '38px 34px', marginBottom: 34 }}
      >
        <div className="landing-hero-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span
              className="badge landing-hero-badge"
              style={{
                alignSelf: 'flex-start',
                background: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
                border: '1px solid var(--frame-line)',
              }}
            >
              <Sparkles size={14} />
              Nossa Nova Casa
            </span>

            <h1
              style={{
                fontSize: 'clamp(2.35rem, 5vw, 3.4rem)',
                letterSpacing: '0.08em',
                fontWeight: 600,
              }}
            >
              JONAS &amp; MAYRA
            </h1>

            <p
              style={{
                margin: 0,
                color: 'var(--accent-primary)',
                fontFamily: 'var(--font-display)',
                fontStyle: 'italic',
                fontSize: '1.18rem',
                lineHeight: 1.45,
              }}
            >
              “Assim, já não são dois, mas uma só carne. Portanto, o que Deus uniu, ninguém
              separe.”
              <span
                style={{
                  display: 'block',
                  marginTop: 4,
                  fontStyle: 'normal',
                  fontFamily: 'var(--font-sans)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  letterSpacing: '0.04em',
                }}
              >
                MATEUS 19:6
              </span>
            </p>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem' }}>
              Preparamos este espaço com muito carinho para compartilhar esse momento com
              você. Confirme sua presença e escolha um presente da nossa lista ou envie via
              Pix.
            </p>

            <div
              className="landing-hero-actions"
              style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 4 }}
            >
              <Link to="/presentes" className="btn btn-primary">
                <Gift size={17} />
                Ver Lista de Presentes
              </Link>
              <Link
                to={user ? '/me' : '/login'}
                state={user ? undefined : { from: '/me' }}
                className="btn btn-secondary"
              >
                <CalendarCheck size={17} />
                Confirmar Presença
              </Link>
            </div>
          </div>

          <div
            className="photo-frame landing-hero-photo"
            style={{ aspectRatio: '4 / 5', maxHeight: 460, width: '100%' }}
          >
            <img
              src="/photos/couple-hero.jpg"
              alt="Jonas e Mayra sorrindo à beira do lago"
              style={{ objectPosition: 'center 20%' }}
            />
          </div>
        </div>
      </section>

      <section aria-label="Galeria do casal" style={{ marginBottom: 38 }}>
        <div className="gallery-grid">
          {GALLERY_PHOTOS.map((photo, idx) => (
            <div
              key={photo.src}
              className="photo-frame animate-stagger"
              style={{ '--index': idx } as CSSProperties}
            >
              <div style={{ aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: 10 }}>
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  style={{ objectPosition: photo.position }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        className="card animate-enter"
        style={{
          padding: '28px 22px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          background: 'linear-gradient(135deg, #ffffff 0%, var(--accent-primary-soft) 100%)',
          border: '1px solid var(--frame-line)',
        }}
      >
        <Heart size={24} color="var(--accent-primary)" />
        <h2 style={{ fontSize: '1.55rem' }}>Sua presença é o nosso maior presente</h2>
        <p style={{ maxWidth: 520, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          Confirme se você poderá estar conosco e, se desejar nos abençoar com um mimo para
          a casa nova, explore nossa lista de presentes.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
          <Link to="/presentes" className="btn btn-primary">
            <Gift size={17} />
            Escolher um presente
          </Link>
          <Link
            to={user ? '/me' : '/login'}
            state={user ? undefined : { from: '/me' }}
            className="btn btn-pix"
          >
            <CalendarCheck size={17} />
            Marcar presença
          </Link>
        </div>
      </section>
    </main>
  );
}
