/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React, { useState } from 'react';

type DevicePlatform = 'ios' | 'android' | 'desktop';

const DISMISS_KEY = 'installBannerDismissed';

const detectPlatform = (): DevicePlatform => {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (
    /iPhone|iPad/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'desktop';
};

const isStandaloneApp = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
};

const readDismissed = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
};

interface PlatformCopy {
  badge: string;
  title: string;
  intro: string;
  steps: string[];
  footer: string;
  icon: string;
  containerClass: string;
  stripeClass: string;
  badgeClass: string;
  iconWrapClass: string;
  stepNumClass: string;
}

const PLATFORM_CONTENT: Record<DevicePlatform, PlatformCopy> = {
  ios: {
    badge: 'iPhone e iPad • Consigliato Safari',
    title: "Per usare meglio l'app su iPhone e iPad",
    intro:
      "Apri l'app in Safari (non da browser interni di email o social) e aggiungila alla schermata Home, così si apre a tutto schermo e la fotocamera funziona in modo più fluido.",
    steps: [
      'Tocca il tasto Condividi (il quadrato con la freccia in alto).',
      'Tocca Mostra altro, se non vedi subito la voce.',
      'Scegli Aggiungi alla schermata Home, poi Aggiungi.',
    ],
    footer: "Da ora in poi apri l'app dalla sua icona.",
    icon: '📱',
    containerClass: 'bg-amber-50 border-amber-400 text-slate-900',
    stripeClass: 'bg-amber-500',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    iconWrapClass: 'bg-amber-100 border-amber-300',
    stepNumClass: 'bg-amber-500 text-white',
  },
  android: {
    badge: 'Android • Consigliato Chrome',
    title: "Per usare meglio l'app su Android",
    intro:
      "Usa Google Chrome (evita i browser interni di email, WhatsApp o social) per avere permessi fotocamera e audio stabili.",
    steps: [
      'Tocca il menu ⋮ in alto a destra in Chrome.',
      'Scegli «Installa app» oppure «Aggiungi a schermata Home».',
      "Conferma e apri sempre l'app dalla sua icona.",
    ],
    footer: "Così l'app si apre a tutto schermo e in modo più fluido.",
    icon: '📲',
    containerClass: 'bg-sky-50 border-sky-400 text-slate-900',
    stripeClass: 'bg-sky-600',
    badgeClass: 'bg-sky-100 text-sky-950 border-sky-300',
    iconWrapClass: 'bg-sky-100 border-sky-300',
    stepNumClass: 'bg-sky-600 text-white',
  },
  desktop: {
    badge: 'PC e Mac • Chrome / Edge / Safari',
    title: "Per usare meglio l'app su PC e Mac",
    intro:
      "Consigliamo Google Chrome o Microsoft Edge (su Mac anche Safari), evitando anteprime incorporate o schede in incognito che possono bloccare la fotocamera.",
    steps: [
      "Apri l'app a finestra ampia e consenti l'accesso alla webcam quando richiesto.",
      "Posiziona la webcam frontale all'altezza del busto, con buona luce davanti a te.",
      'Mantieni il volume attivo per ascoltare chiaramente la voce guida.',
    ],
    footer: 'Per la massima stabilità chiudi eventuali altre app che usano la webcam.',
    icon: '💻',
    containerClass: 'bg-indigo-50 border-indigo-300 text-slate-900',
    stripeClass: 'bg-indigo-600',
    badgeClass: 'bg-indigo-100 text-indigo-950 border-indigo-300',
    iconWrapClass: 'bg-indigo-100 border-indigo-300',
    stepNumClass: 'bg-indigo-600 text-white',
  },
};

export const InstallHint: React.FC = () => {
  const [standalone] = useState<boolean>(() => isStandaloneApp());
  const [platform] = useState<DevicePlatform>(() => detectPlatform());
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  if (standalone || dismissed) {
    return null;
  }

  const content = PLATFORM_CONTENT[platform];

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignora eventuali errori di accesso a localStorage
    }
    setDismissed(true);
  };

  return (
    <section
      aria-label="Per usare meglio l'app, aggiungila alla schermata Home"
      className="relative z-10 rounded-xl border border-amber-300 bg-amber-50 text-slate-900 shadow-sm overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <p className="text-xs sm:text-sm font-semibold text-amber-950 leading-snug min-w-0">
          Per usare meglio l&apos;app, aggiungila alla schermata Home
        </p>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            aria-expanded={isExpanded}
            className="min-h-[44px] px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Come fare
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Chiudi"
            className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-amber-200/70 text-amber-950 text-base font-bold flex items-center justify-center cursor-pointer"
          >
            ×
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className={`border-t border-amber-300 ${content.containerClass}`}>
          <div className={`h-1 w-full ${content.stripeClass}`} aria-hidden="true" />
          <div className="p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xl flex-shrink-0 ${content.iconWrapClass}`}
                aria-hidden="true"
              >
                {content.icon}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <span
                  className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${content.badgeClass}`}
                >
                  {content.badge}
                </span>
                <h3 className="font-serif font-bold text-base text-slate-900 leading-snug">
                  {content.title}
                </h3>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {content.intro}
                </p>
              </div>
            </div>

            <ol className="space-y-2">
              {content.steps.map((step, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 bg-white/85 border border-slate-200/80 rounded-xl px-3 py-2 text-sm text-slate-900 leading-snug"
                >
                  <span
                    className={`w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 ${content.stepNumClass}`}
                  >
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <p className="text-sm font-semibold text-slate-800 leading-snug">
              {content.footer}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default InstallHint;
