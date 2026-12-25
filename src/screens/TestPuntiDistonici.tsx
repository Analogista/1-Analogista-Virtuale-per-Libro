/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import CameraView from '../components/CameraView';
import { AdvancedVoiceService, SessionGuard } from '../services/AdvancedVoiceService';
import InfoBox from '../components/InfoBox';
import VideoAccordion from '../components/VideoAccordion';
import TestControls from '../components/TestControls';

interface ScreenProps {
  setPage: (page: number | string) => void;
}

const puntiMapping = {
  famiglia: "famiglia d'origine",
  famigliaAcquisita: "famiglia acquisita",
  sentimentali: "relazioni sentimentali e affettive",
  sessuali: "relazioni passionali e sessuali",
  autorealizzazione: "autorealizzazione, hobby e lavoro"
};
const puntiVoiceMapping: Record<keyof typeof puntiMapping, string> = {
  famiglia: "la famiglia d'origine",
  famigliaAcquisita: "la famiglia acquisita",
  sentimentali: "le relazioni sentimentali e affettive",
  sessuali: "le relazioni passionali e sessuali",
  autorealizzazione: "l'autorealizzazione, gli hobby e il lavoro"
};
type PuntoKey = keyof typeof puntiMapping;

const TestPuntiDistonici: React.FC<ScreenProps> = ({ setPage }) => {
  const navigate = useNavigate();
  const { userData, setUserData } = useUser();
  const [status, setStatus] = useState<'IDLE' | 'CALIBRATING' | 'TESTING' | 'SELECTING' | 'SUCCESS'>('IDLE');
  const [message, setMessage] = useState('Premi "Inizia Calibrazione" per avviare il test dei punti distonici.');
  const [nonApplicabili, setNonApplicabili] = useState<Record<PuntoKey, boolean>>({
    famiglia: userData.puntiDistonici?.famiglia === 'NON_APPLICABILE',
    famigliaAcquisita: userData.puntiDistonici?.famigliaAcquisita === 'NON_APPLICABILE',
    sentimentali: userData.puntiDistonici?.sentimentali === 'NON_APPLICABILE',
    sessuali: userData.puntiDistonici?.sessuali === 'NON_APPLICABILE',
    autorealizzazione: userData.puntiDistonici?.autorealizzazione === 'NON_APPLICABILE',
  });
  const [results, setResults] = useState<Partial<Record<PuntoKey, string>>>(userData.puntiDistonici || {});
  const [selectedPunto, setSelectedPunto] = useState<string>(userData.puntoDistonicoFinale || '');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCalibrated, setIsCalibrated] = useState(false);

  const cameraRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const voiceService = useMemo(() => new AdvancedVoiceService(), []);
  const guardRef = useRef<SessionGuard | null>(null);

  useEffect(() => {
    const unsubscribeCancel = voiceService.onCancel(() => {
      guardRef.current?.markCancelled();
    });
    return () => {
      unsubscribeCancel();
      guardRef.current?.cancel();
      voiceService.cancel();
    };
  }, [voiceService]);

  const handleCameraReady = () => {
    if (videoRef.current) {
      voiceService.initializeDetector(videoRef.current);
      setIsCameraReady(true);
    }
  };

  const startCalibration = async () => {
    setStatus('CALIBRATING');
    setMessage("Rimani immobile per la calibrazione...");
    const startEpoch = voiceService.getEpoch();
    try {
      await voiceService.speak("Stessa posizione: in piedi, braccia lungo il corpo. Dopo il conto alla rovescia inizieremo il test dei punti distonici.");
    } catch { /* ignore */ }
    if (voiceService.getEpoch() !== startEpoch) return;
    if (cameraRef.current) {
      cameraRef.current.startCalibration();
    }
  };

  const handleCalibrated = () => {
    setIsCalibrated(true);
    startTest();
  };

  const applicableKeys = (Object.keys(puntiMapping) as PuntoKey[]).filter(k => !nonApplicabili[k]);

  const toggleAreaApplicability = (key: PuntoKey) => {
    if (status !== 'IDLE') return;
    setNonApplicabili(prev => {
      const next = { ...prev, [key]: !prev[key] };
      setResults(curr => ({
        ...curr,
        [key]: next[key] ? 'NON_APPLICABILE' : ''
      }));
      return next;
    });
  };

  const handleRepeat = () => {
    guardRef.current?.cancel();
    voiceService.cancel();
    setStatus('IDLE');
    setIsCalibrated(false);
    setMessage('Premi "Inizia Calibrazione" per ricominciare il test.');
    const initialResults: Partial<Record<PuntoKey, string>> = {};
    (Object.keys(puntiMapping) as PuntoKey[]).forEach(k => {
      if (nonApplicabili[k]) initialResults[k] = 'NON_APPLICABILE';
    });
    setResults(initialResults);
    setSelectedPunto('');
  };

  const handleExit = () => {
    if (window.confirm("Sei sicuro di voler uscire? La voce e il test verranno interrotti.")) {
        guardRef.current?.cancel();
        voiceService.cancel();
        setPage(0);
    }
  };

  const completeTest = async (finalPunto: string, finalMessage: string) => {
    setSelectedPunto(finalPunto);
    setMessage(finalMessage);
    setStatus('SUCCESS');
    setUserData(prev => ({
      ...prev,
      puntoDistonicoFinale: finalPunto,
      completedTests: { ...prev.completedTests, puntiDistonici: true }
    }));
    if (guardRef.current?.isCancelled()) return;
    try {
      await voiceService.speak(`${finalMessage}. Test completato con successo. Puoi visualizzare l'esito finale.`);
    } catch { /* ignore */ }
  };

  const startTest = async () => {
    if (applicableKeys.length === 0) {
      setStatus('IDLE');
      setIsCalibrated(false);
      setMessage('Seleziona almeno un\'area applicabile prima di avviare il test.');
      return;
    }

    setStatus('TESTING');
    const currentPuntiDistonici: Record<string, string> = {};
    (Object.keys(puntiMapping) as PuntoKey[]).forEach(k => {
      currentPuntiDistonici[k] = nonApplicabili[k] ? 'NON_APPLICABILE' : '';
    });
    setResults(currentPuntiDistonici);
    const nome = userData.nome ? userData.nome : 'Amico';
    const problemaTrimmed = (userData.problema || '').trim();

    guardRef.current?.cancel();
    const guard = new SessionGuard(() => voiceService.cancel());
    guardRef.current = guard;
    try {
      const openingPrompt = problemaTrimmed
        ? `Caro inconscio di ${nome}, in relazione al problema dichiarato (${problemaTrimmed}), su quali dei seguenti punti distonici ritieni di dover agire?`
        : applicableKeys.length === 5
          ? `Caro inconscio di ${nome}, adesso verifichiamo le 5 aree fondamentali della tua vita per individuare eventuali punti distonici.`
          : `Caro inconscio di ${nome}, adesso verifichiamo le ${applicableKeys.length} aree applicabili della tua vita per individuare eventuali punti distonici.`;
      await voiceService.speak(openingPrompt);
      if (guard.isCancelled()) return;

      for (const punto of Object.keys(puntiMapping) as PuntoKey[]) {
        if (nonApplicabili[punto]) {
          currentPuntiDistonici[punto] = 'NON_APPLICABILE';
          continue;
        }
        setMessage(`Indagine in corso: ${puntiMapping[punto]}...`);
        const text = `Caro inconscio, sei soddisfatto di come ${nome} sta gestendo ${puntiVoiceMapping[punto]}? Sì o No? Attendo risposta.`;
        const res = await voiceService.askQuestionWithSingleRetry(text);
        if (guard.isCancelled()) return;

        setResults(prev => ({ ...prev, [punto]: res.response || 'NON_RILEVATO' }));
        currentPuntiDistonici[punto] = res.response || 'NON_RILEVATO';
        if (!await guard.delay(1200)) return;
      }

      setUserData(prev => ({
        ...prev,
        puntiDistonici: currentPuntiDistonici as any
      }));

      // In analogic disciplines, 'NO' means dissatisfaction / distonic point
      const nonSoddisfatti = applicableKeys.filter(k => currentPuntiDistonici[k] === 'NO');
      const hasMissingApplicable = applicableKeys.some(k => currentPuntiDistonici[k] !== 'SI' && currentPuntiDistonici[k] !== 'NO');

      if (nonSoddisfatti.length === 0) {
        if (hasMissingApplicable) {
          setSelectedPunto('');
          setMessage('Alcune aree applicabili non sono state rilevate. Puoi ripetere il test per completare tutte le risposte.');
          setStatus('SUCCESS');
          setUserData(prev => ({
            ...prev,
            puntoDistonicoFinale: '',
            completedTests: { ...prev.completedTests, puntiDistonici: false }
          }));
        } else {
          await completeTest(
            'Nessun punto distonico',
            applicableKeys.length === 5
              ? 'Ottimo! Nessun punto distonico rilevato: tutte e 5 le aree risultano in equilibrio.'
              : 'Ottimo! Nessun punto distonico rilevato nelle aree applicabili.'
          );
        }
      } else if (nonSoddisfatti.length === 1) {
        const unicoPunto = puntiMapping[nonSoddisfatti[0]];
        await completeTest(unicoPunto, `Punto distonico identificato: ${unicoPunto}.`);
      } else {
        // More than 1 distonic point: ask unconscious which one is priority
        setStatus('SELECTING');
        setMessage('Sono emersi più punti distonici. Identifichiamo quello prioritario...');
        await voiceService.speak("Sono emerse più aree distoniche. Ora determiniamo quale desideri risolvere prima.");
        if (guard.isCancelled()) return;

        let identifiedPunto = '';
        for (const punto of nonSoddisfatti) {
          const nomeArea = puntiMapping[punto];
          setMessage(`Vuoi risolvere subito: ${nomeArea}?`);
          const priorityRes = await voiceService.askQuestionWithSingleRetry(`Vuoi risolvere ${nomeArea}? Sì o no, attendo risposta.`);
          if (guard.isCancelled()) return;
          if (priorityRes.response === 'SI') {
            identifiedPunto = nomeArea;
            break;
          }
        }

        if (!identifiedPunto) {
          const noPriorityMsg = "Non c'è una priorità chiara tra i punti distonici emersi. Ti invito a riprovare in un altro giorno.";
          setSelectedPunto('');
          setMessage(noPriorityMsg);
          setStatus('SUCCESS');
          setUserData(prev => ({
            ...prev,
            puntoDistonicoFinale: '',
            completedTests: { ...prev.completedTests, puntiDistonici: true }
          }));
          try {
            await voiceService.speak(noPriorityMsg);
          } catch { /* ignore */ }
          return;
        }

        await completeTest(identifiedPunto, `Punto distonico prioritario: ${identifiedPunto}.`);
      }
    } catch (error) {
      console.error(error);
      if (!guard.isCancelled()) setMessage("Test interrotto. Clicca su Riprova per ricominciare.");
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-6 pb-24 relative border border-slate-100">
      {/* Header Test */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-orange-100 text-orange-800 mb-1">
            Test Standalone
          </span>
          <h2 className="text-2xl font-serif font-black text-gray-900">Test Punti Distonici</h2>
          <h3 className="text-sm font-medium text-gray-600">Le 5 aree: famiglia d'origine, famiglia acquisita (matrimonio/convivenza), relazioni sentimentali e affettive, relazioni passionali e sessuali, autorealizzazione, hobby e lavoro</h3>
        </div>
        <button
          onClick={handleExit}
          data-keep-voice="true"
          className="text-xs uppercase tracking-widest font-bold text-gray-500 hover:text-blue-600 border border-gray-200 px-3 py-1.5 rounded-lg transition"
        >
          &larr; Torna alla Home
        </button>
      </div>

      <VideoAccordion videoId="JKC5t2boVK4" title="🎥 Video: Cosa sono i Punti Distonici?" />

      <InfoBox>
        <p>
          Posizionati in piedi di fronte alla webcam con il busto centrato. Il test indaga in ordine le 5 aree fondamentali della vita: <strong>famiglia d'origine</strong>; <strong>famiglia acquisita</strong> (matrimonio o convivenza: partner, eventuali figli, suoceri e altri parenti acquisiti); <strong>relazioni sentimentali e affettive</strong>; <strong>relazioni passionali e sessuali</strong>; <strong>autorealizzazione, hobby e lavoro</strong>. Se un'area non riguarda la tua situazione attuale (es. famiglia acquisita assente), puoi contrassegnarla come <strong>Non applicabile</strong> prima di iniziare.
        </p>
      </InfoBox>

      {(userData.problema || '').trim() && (
        <div className="my-3">
          <p className="inline-block text-xs font-bold text-cyan-900 bg-cyan-50 border border-cyan-200 rounded-lg px-3 py-1.5">
            Problema dichiarato: {(userData.problema || '').trim()}
          </p>
        </div>
      )}

      {/* Selezione aree non applicabili (prima dell'avvio) */}
      <div className="my-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Aree incluse nel test ({applicableKeys.length} su 5 applicabili)
          </p>
          <span className="text-[11px] text-slate-500">
            Tocca un'area per marcarla come «Non applicabile»
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(puntiMapping) as PuntoKey[]).map(key => {
            const isExcluded = nonApplicabili[key];
            return (
              <button
                key={key}
                type="button"
                disabled={status !== 'IDLE'}
                onClick={() => toggleAreaApplicability(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  isExcluded
                    ? 'bg-slate-200 border-slate-300 text-slate-600 line-through'
                    : 'bg-white border-orange-300 text-slate-800 hover:bg-orange-50'
                } ${status !== 'IDLE' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {isExcluded ? `Non applicabile: ${puntiMapping[key]}` : `✓ ${puntiMapping[key]}`}
              </button>
            );
          })}
        </div>
        {applicableKeys.length === 0 && (
          <p className="text-xs font-semibold text-red-700">
            Seleziona almeno un'area applicabile per poter avviare il test.
          </p>
        )}
      </div>

      {/* Camera View */}
      <div className="my-6">
        <CameraView
          ref={cameraRef}
          videoRef={videoRef}
          onReady={handleCameraReady}
          onCalibrated={handleCalibrated}
          sensitivity={userData.sensibilita ?? 75}
          showCalibrationButton={false}
        />
      </div>

      {/* Status Controls */}
      <div className="my-6 flex justify-center">
        {status === 'IDLE' && !isCalibrated && (
          <button
            onClick={startCalibration}
            disabled={!isCameraReady || applicableKeys.length === 0}
            className="w-full sm:w-auto bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-3.5 px-8 rounded-xl shadow-lg transition duration-300 disabled:bg-gray-400 uppercase tracking-widest text-sm"
          >
            Inizia Calibrazione e Test
          </button>
        )}
        {status === 'CALIBRATING' && (
          <div className="flex items-center space-x-2 bg-cyan-50 border border-cyan-200 px-5 py-3 rounded-xl">
            <span className="w-2.5 h-2.5 bg-cyan-600 rounded-full animate-ping"></span>
            <span className="text-cyan-800 font-bold uppercase tracking-widest text-xs">Calibrazione in corso...</span>
          </div>
        )}
        {(status === 'TESTING' || status === 'SELECTING') && (
          <div className="flex items-center space-x-3 bg-blue-50 border border-blue-200 px-5 py-3 rounded-xl">
            <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-blue-800 font-bold text-sm">
              {status === 'TESTING' ? 'Test delle 5 aree in corso...' : 'Scelta dell\'area prioritaria...'}
            </span>
          </div>
        )}
      </div>

      {/* Message and Real-time indicators */}
      <div className="text-center p-5 bg-slate-50 rounded-xl border border-slate-200 min-h-[90px] flex flex-col justify-center">
        <p className={`font-semibold text-base ${status === 'SUCCESS' ? 'text-emerald-700' : 'text-slate-800'}`}>
          {message}
        </p>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {(Object.keys(puntiMapping) as PuntoKey[]).map(key => {
            const val = nonApplicabili[key] ? 'NON_APPLICABILE' : results[key];
            const isDistonic = val === 'NO';
            const isArmonico = val === 'SI';
            const isNA = val === 'NON_APPLICABILE';
            return (
              <div
                key={key}
                className={`p-2.5 rounded-lg border flex justify-between items-center transition ${
                  isDistonic
                    ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                    : isArmonico
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : isNA
                    ? 'bg-slate-100 border-slate-200 text-slate-500'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
              >
                <span className="capitalize">
                  {puntiMapping[key]}
                  {key === 'famigliaAcquisita' ? ' (partner, figli, suoceri)' : ''}
                </span>
                <span className="font-bold text-xs uppercase px-2 py-0.5 rounded">
                  {val === 'SI'
                    ? '✓ Soddisfatto'
                    : val === 'NO'
                    ? '⚠️ Distonia'
                    : val === 'NON_APPLICABILE'
                    ? 'Non applicabile'
                    : '-'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Final Standalone Outcome Card */}
      {status === 'SUCCESS' && (
        <div className="mt-6 p-6 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-300 text-slate-800 shadow-md animate-fadeIn">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl">🎯</span>
            <div>
              <h4 className="font-serif font-black text-xl text-emerald-950">Esito Test Punti Distonici</h4>
              <p className="text-xs text-emerald-800 font-medium">Analisi indipendente completata e salvata nel tuo profilo.</p>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-xl p-4 border border-emerald-200 my-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-1">Punto Distonico Prioritario:</p>
            <p className="text-lg font-serif font-bold text-emerald-900">
              {selectedPunto || 'Nessun punto distonico prioritario identificato'}
            </p>
            <p className="text-xs text-slate-600 mt-1">
              {selectedPunto === 'Nessun punto distonico'
                ? 'Tutte le aree applicabili analizzate risultano in equilibrio analogico.'
                : selectedPunto
                ? `L'inconscio segnala che i blocchi emotivi attuali si riflettono principalmente su: ${selectedPunto}.`
                : 'Nessun punto distonico prioritario identificato. Puoi ripetere il test in un altro momento.'}
            </p>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={handleRepeat}
              className="flex-1 bg-white hover:bg-slate-100 text-slate-700 font-bold py-3.5 px-4 rounded-xl border border-slate-300 transition duration-300 shadow-sm text-sm"
            >
              🔄 Riprova Test
            </button>
            <button
              onClick={() => setPage(0)}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-md transition duration-300 text-sm"
            >
              🏠 Torna ai Test
            </button>
            <button
              onClick={() => navigate('/risultati')}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-md transition duration-300 text-sm"
            >
              📊 Vedi Risultati Completi
            </button>
          </div>
        </div>
      )}

      <TestControls
        onRepeat={handleRepeat}
        onExit={handleExit}
        showControls={status === 'TESTING' || status === 'SELECTING'}
      />
    </div>
  );
};

export default TestPuntiDistonici;
