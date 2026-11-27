import { useRef } from 'react';

const SCAN_PATH = '/app/budgets/scan';
const HERO_GIF = '/animations/budget-scan-pen-hero.gif';

export default function BudgetScanBanner() {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const goScan = () => {
    window.location.href = SCAN_PATH;
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        sessionStorage.setItem('quotix-scan-image', reader.result as string);
        sessionStorage.setItem('quotix-scan-mime', file.type || 'image/jpeg');
      } catch {
        /* quota */
      }
      window.location.href = SCAN_PATH;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <section className="mgf-crm-ai-scan-banner" aria-labelledby="ai-scan-title">
      <div className="mgf-crm-ai-scan-banner__aurora" aria-hidden="true" />

      <div className="mgf-crm-ai-scan-banner__layout">
        <div className="mgf-crm-ai-scan-banner__copy">
          <div className="mgf-crm-ai-scan-banner__badge">
            <span className="mgf-crm-ai-scan-banner__badge-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" />
                <path d="M5 19l1 3 1-3 3-1-3-1-1-3-1 3-3 1 3 1 1 3z" />
              </svg>
            </span>
            Asistente IA · Escaneo inteligente
          </div>

          <h2 id="ai-scan-title" className="mgf-crm-ai-scan-banner__title">
            Crea tu presupuesto desde una foto a mano
          </h2>

          <p className="mgf-crm-ai-scan-banner__lead">
            Sube una foto de tu presupuesto en cuaderno o papel. La IA extrae conceptos y montos y te devuelve un borrador
            editable antes de guardar.
          </p>

          <ol className="mgf-crm-ai-scan-banner__steps">
            <li>
              <span>1</span> Toma o sube una foto
            </li>
            <li>
              <span>2</span> La IA lee tu letra
            </li>
            <li>
              <span>3</span> Revisas el borrador
            </li>
          </ol>

          <div className="mgf-crm-ai-scan-banner__panel">
            <div className="mgf-crm-ai-scan-banner__actions">
              <label className="mgf-crm-ai-scan-banner__btn mgf-crm-ai-scan-banner__btn--camera">
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="sr-only"
                  onChange={onFile}
                />
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                Tomar foto
              </label>

              <label className="mgf-crm-ai-scan-banner__btn">
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={onFile}
                />
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" />
                  <path d="M4 20h16a2 2 0 002-2V6a2 2 0 00-2-2H8l-2 2H4a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Galería
              </label>

              <button type="button" className="mgf-crm-ai-scan-banner__btn mgf-crm-ai-scan-banner__btn--primary" onClick={goScan}>
                Escanear presupuesto
              </button>
            </div>
          </div>
        </div>

        <div className="mgf-crm-ai-scan-banner__hero" data-budget-scan-pen>
          <div className="mgf-crm-ai-scan-banner__hero-stage" aria-hidden="true">
            <div className="mgf-crm-ai-scan-banner__hero-glow" />
            <div className="mgf-crm-ai-scan-banner__hero-ring mgf-crm-ai-scan-banner__hero-ring--outer" />
            <div className="mgf-crm-ai-scan-banner__hero-ring mgf-crm-ai-scan-banner__hero-ring--inner" />

            <div className="mgf-crm-ai-scan-banner__paper" data-pen-paper>
              <div className="mgf-crm-ai-scan-banner__paper-header">
                <span />
                <span />
                <span />
              </div>
              <div className="mgf-crm-ai-scan-banner__paper-line" />
              <div className="mgf-crm-ai-scan-banner__paper-line" />
              <div className="mgf-crm-ai-scan-banner__paper-line" />
              <div className="mgf-crm-ai-scan-banner__paper-line mgf-crm-ai-scan-banner__paper-line--short" />
            </div>

            <div className="mgf-crm-ai-scan-banner__pen-visual">
              <img
                className="mgf-crm-ai-scan-banner__hero-gif is-visible"
                src={HERO_GIF}
                alt=""
                width={720}
                height={405}
                loading="lazy"
                decoding="async"
              />
            </div>

            <span className="mgf-crm-ai-scan-banner__sparkle mgf-crm-ai-scan-banner__sparkle--1">✦</span>
            <span className="mgf-crm-ai-scan-banner__sparkle mgf-crm-ai-scan-banner__sparkle--2">✦</span>
            <span className="mgf-crm-ai-scan-banner__sparkle mgf-crm-ai-scan-banner__sparkle--3">✦</span>

            <div className="mgf-crm-ai-scan-banner__hero-chip">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" />
              </svg>
              <span className="mgf-crm-ai-scan-banner__hero-chip-label">IA activa</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}