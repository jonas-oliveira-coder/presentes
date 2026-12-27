import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Gift, Heart, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const GALLERY_PHOTOS = [
  {
    src: '/photos/couple-bible.jpg',
    alt: 'Jonas e Mayra com a Bíblia Sagrada em foco',
    caption: 'Firmados na Palavra',
    position: 'center 35%',
  },
  {
    src: '/photos/couple-cross.jpg',
    alt: 'Jonas e Mayra abraçados diante da cruz à beira do lago',
    caption: 'Unidos na fé e no amor',
    position: 'center 25%',
  },
  {
    src: '/photos/couple-boat.jpg',
    alt: 'Jonas e Mayra em um barquinho no lago sorrindo um para o outro',
    caption: 'Caminhando juntos',
    position: 'center 20%',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <main className="container" style={{ padding: '28px 20px 72px' }}>
      <section
        className="card invitation-hero animate-enter"
        style={{ padding: '38px 34px', marginBottom: 36 }}
      >
        <div className="landing-hero-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span
              className="badge"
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
                fontSize: 'clamp(2.1rem, 4.5vw, 3.1rem)',
                letterSpacing: '0.03em',
                fontWeight: 600,
              }}
            >
              JONAS &amp; MAYRA
            </h1>

            <blockquote
              style={{
                margin: 0,
                padding: '12px 16px',
                borderLeft: '3px solid var(--accent-primary)',
                background: 'rgba(230, 238, 248, 0.55)',
                borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                color: 'var(--text-primary)',
                fontStyle: 'italic',
                fontSize: '0.98rem',
              }}
            >
              “Assim, já não são dois, mas uma só carne. Portanto, o que Deus uniu, ninguém
              separe.”
              <footer
                style={{
                  marginTop: 4,
                  fontStyle: 'normal',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  color: 'var(--accent-primary)',
                }}
              >
                — Mateus 19:6
              </footer>
            </blockquote>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.98rem' }}>
              Preparamos este espaço com muito carinho para compartilhar esse momento com
              você. Aqui você pode confirmar sua presença e escolher um presente da nossa
              lista ou enviar via Pix.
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
            className="photo-frame"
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

      <section aria-labelledby="gallery-heading" style={{ marginBottom: 40 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <h2 id="gallery-heading" style={{ fontSize: '1.75rem' }}>
            Um pouco do nosso ensaio
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: 6 }}>
            Momentos especiais que celebram o início da nossa família.
          </p>
        </div>

        <div className="gallery-grid">
          {GALLERY_PHOTOS.map((photo, idx) => (
            <figure
              key={photo.src}
              className="photo-frame animate-stagger"
              style={
                {
                  margin: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  '--index': idx,
                } as CSSProperties
              }
            >
              <div style={{ aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: 10 }}>
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  style={{ objectPosition: photo.position }}
                />
              </div>
              <figcaption
                style={{
                  textAlign: 'center',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  paddingBottom: 4,
                }}
              >
                {photo.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section
        className="card animate-enter"
        style={{
          padding: '30px 24px',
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
        <h2 style={{ fontSize: '1.45rem' }}>Sua presença é o nosso maior presente</h2>
        <p style={{ maxWidth: 540, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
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
