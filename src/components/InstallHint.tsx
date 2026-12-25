/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React, { useState } from 'react';

const DISMISS_KEY = 'installHintDismissed';

const shouldShowInstallHint = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPhone|iPad/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) {
    return false;
  }

  const nav = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    nav.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  if (isStandalone) {
    return false;
  }

  let dismissed = false;
  try {
    dismissed = window.localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    dismissed = false;
  }

  return !dismissed;
};

export const InstallHint: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => shouldShowInstallHint());

  if (!visible) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignora eventuali errori di accesso a localStorage
    }
    setVisible(false);
  };

  return (
    <section
      aria-label="Suggerimento per installare l'app su iPhone e iPad"
      className="bg-blue-50 text-slate-900 rounded-2xl border-2 border-blue-200 p-4 sm:p-5 shadow-sm space-y-3"
    >
      <div className="space-y-1.5">
        <h3 className="font-serif font-bold text-base sm:text-lg text-slate-900 leading-snug">
          Per usare meglio l&apos;app su iPhone e iPad
        </h3>
        <p className="text-sm text-slate-700 leading-relaxed">
          Aggiungi l&apos;app alla schermata Home, così si apre a tutto schermo e la fotocamera funziona in modo più fluido.
        </p>
      </div>

      <ol className="list-decimal list-inside text-sm text-slate-800 space-y-1.5 leading-relaxed">
        <li>Tocca il tasto Condividi (il quadrato con la freccia in alto).</li>
        <li>Tocca Mostra altro, se non vedi subito la voce.</li>
        <li>Scegli Aggiungi alla schermata Home, poi Aggiungi.</li>
      </ol>

      <p className="text-sm font-medium text-slate-800 leading-relaxed">
        Da ora in poi apri l&apos;app dalla sua icona.
      </p>

      <div className="pt-1">
        <button
          type="button"
          onClick={handleDismiss}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm cursor-pointer"
        >
          Ho capito
        </button>
      </div>
    </section>
  );
};

export default InstallHint;
