/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React from 'react';
import InfoBox from '../components/InfoBox';
import VideoAccordion from '../components/VideoAccordion';

interface ScreenProps {
  setPage: (page: number | string) => void;
  completedTests?: Record<string, boolean>;
}

const RicercaCause: React.FC<ScreenProps> = ({ setPage, completedTests = {} }) => {
  const items = [
    {
      id: 'indagineSingola',
      title: 'Indietro nel Tempo',
      description: 'Unico test completo: Età, Giorno esatto, Testimone e Reazione al Torto (fino a 3 eventi analoghi).',
      icon: '⏳',
      details: "Il percorso investigativo completo per trovare l'origine nel passato collegata al problema dichiarato, al sigillo e al punto distonico emersi."
    }
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-serif font-black text-slate-900">Ricerca Cause Profonde</h2>
          <p className="text-sm text-slate-600 mt-1">Strumenti investigativi per individuare l'evento causa nel tempo.</p>
        </div>
        <button
          onClick={() => setPage(0)}
          className="text-xs uppercase tracking-widest font-bold text-slate-500 hover:text-indigo-600 border border-slate-200 px-3 py-1.5 rounded-lg transition bg-white shadow-sm"
        >
          &larr; Home
        </button>
      </div>

      <VideoAccordion videoId="JKC5t2boVK4" title="🎥 Video: Come indagare le Cause Profonde" />

      <InfoBox className="bg-indigo-50 border-indigo-200 text-indigo-950">
        <p className="text-sm">
          Questa sezione è dedicata alla <strong>Fase 2 (Approfondimenti)</strong> del tuo percorso. 
          Usa questi strumenti solo dopo aver completato la <em>Fotografia Iniziale</em> o quando senti il bisogno di indagare un evento specifico emerso durante la lettura del libro.
        </p>
      </InfoBox>

      <div className="grid grid-cols-1 gap-4">
        {items.map((item) => {
          const isDone = !!completedTests[item.id];
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`w-full p-5 rounded-2xl text-left transition-all duration-300 border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group hover:shadow-lg ${
                isDone 
                  ? 'bg-emerald-50 border-emerald-200 hover:border-emerald-400' 
                  : 'bg-white border-slate-200 hover:border-indigo-400'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-sm border ${
                  isDone ? 'bg-emerald-100 border-emerald-200' : 'bg-slate-50 border-slate-100'
                } group-hover:scale-105 transition-transform`}>
                  {item.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif font-bold text-lg text-slate-900">{item.title}</h3>
                    {isDone && <span className="text-emerald-600 font-bold">✓</span>}
                  </div>
                  <p className="text-sm text-slate-700 font-medium">{item.description}</p>
                  <p className="text-xs text-slate-500 mt-1">{item.details}</p>
                </div>
              </div>
              <div className="w-full sm:w-auto flex-shrink-0">
                <span className={`inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold text-white whitespace-nowrap shadow-sm transition ${
                  isDone 
                    ? 'bg-emerald-700 group-hover:bg-emerald-800' 
                    : 'bg-indigo-600 group-hover:bg-indigo-700'
                }`}>
                  {isDone ? "Ripeti o continua l'indagine" : 'Inizia ora'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <details className="rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden">
        <summary className="min-h-[44px] px-5 py-3 flex items-center justify-between gap-2 text-sm font-bold text-slate-800 cursor-pointer select-none list-none hover:bg-slate-100/70">
          <span>Come funziona questo test</span>
          <span className="text-slate-500 text-xs" aria-hidden="true">▾</span>
        </summary>
        <ul className="px-5 pb-4 pt-2 border-t border-slate-200 list-disc list-inside space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <li>Lavora sul problema che hai scritto in «I Tuoi Dati». Se vuoi cambiarlo, torna alla Home e modificalo lì.</li>
          <li>Parte dal sigillo emerso nella Fase 1 e dal punto distonico. Se sono emersi più sigilli, puoi scegliere quale indagare.</li>
          <li>La voce ti chiede quando è accaduto l&apos;evento che, se non si fosse verificato, oggi non avresti dichiarato quel problema.</li>
          <li>Parte da metà della tua età e restringe con domande: «prima dei X anni?». Rispondi con il corpo: in avanti è SÌ, indietro è NO.</li>
          <li>Trovata l&apos;età, si cerca la stagione, il mese e il giorno. Poi il testimone e la reazione al torto. Si possono cercare fino a 3 eventi analoghi.</li>
          <li>Se hai già fatto il test, puoi continuare con l&apos;evento successivo oppure ricominciare da capo.</li>
          <li>Quanto emerge è una traccia di lavoro, non una diagnosi. Lo trovi in «Risultati» e nel report PDF.</li>
        </ul>
      </details>

      <div className="p-6 rounded-2xl bg-slate-100 border border-slate-200 text-center">
        <p className="text-sm text-slate-600 italic">
          "Ogni emozione bloccata ha una radice nel passato che attende solo di essere riconosciuta."
        </p>
      </div>
    </div>
  );
};

export default RicercaCause;
