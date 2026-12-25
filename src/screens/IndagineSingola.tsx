/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../contexts/UserContext';
import CameraView from '../components/CameraView';
import { AdvancedVoiceService, SessionGuard } from '../services/AdvancedVoiceService';
import InfoBox from '../components/InfoBox';
import TestControls from '../components/TestControls';
import {
  runWitnessAndTortoInvestigation,
  getTortoReactionText,
  getTortoCoherenceText,
} from '../utils/witnessInvestigation';
import { isValidSigillo, sigilliMapping } from './TestSigilliVincoli';
import type { PastEventRecord, SigilloPastInvestigation, UserData } from '../types';

const seasons = {
  Primavera: ['Marzo', 'Aprile', 'Maggio'],
  Estate: ['Giugno', 'Luglio', 'Agosto'],
  Autunno: ['Settembre', 'Ottobre', 'Novembre'],
  Inverno: ['Dicembre', 'Gennaio', 'Febbraio'],
} as const;
type SeasonKey = keyof typeof seasons;
type SigilloKey = keyof typeof sigilliMapping;

const daysInMonth: Record<string, number> = {
  Gennaio: 31,
  Febbraio: 28,
  Marzo: 31,
  Aprile: 30,
  Maggio: 31,
  Giugno: 30,
  Luglio: 31,
  Agosto: 31,
  Settembre: 30,
  Ottobre: 31,
  Novembre: 30,
  Dicembre: 31,
};

interface ScreenProps {
  setPage: (page: number | string) => void;
}

type Status = 'IDLE' | 'CALIBRATING' | 'TESTING' | 'SUCCESS' | 'ERROR';

interface EmergedSigilloOption {
  key: SigilloKey;
  label: string;
  isPriority: boolean;
}

function getSigilloKeyByLabel(label: string): SigilloKey | null {
  const entries = Object.entries(sigilliMapping) as [SigilloKey, string][];
  const found = entries.find(([, val]) => val === label);
  return found ? found[0] : null;
}

function formatDateDisplay(dateStr?: string): string {
  if (!dateStr) return 'Non specificata';
  if (dateStr === 'non emersa') {
    return 'Data non emersa: annota ciò che hai e prosegui';
  }
  if (Object.prototype.hasOwnProperty.call(seasons, dateStr)) {
    return `${dateStr} — Data non emersa: annota ciò che hai e prosegui`;
  }
  return dateStr;
}

function buildLegacyFallbackEvents(userData: UserData): PastEventRecord[] {
  const hasLegacyAge = Boolean(userData.timeLine?.etaEventoCausa);
  const hasLegacyDate = Boolean(userData.giornoEvento);
  const hasLegacyWitness = Boolean(userData.testimoneChiave);
  if (!hasLegacyAge && !hasLegacyDate && !hasLegacyWitness) {
    return [];
  }
  return [
    {
      eventNumber: 1,
      etaEventoCausa: userData.timeLine?.etaEventoCausa || '',
      timeLine: userData.timeLine || { etaEventoCausa: '' },
      giornoEvento: userData.giornoEvento || '',
      testimoneChiave: userData.testimoneChiave || '',
      giustificatoTorto: userData.giustificatoTorto || '',
      avreiDovutoGiustificare: userData.avreiDovutoGiustificare || '',
      votoRisoluzione: userData.votoRisoluzioneProblema ?? 'non misurato',
      completedAtIso: '',
    },
  ];
}

const IndagineSingola: React.FC<ScreenProps> = ({ setPage }) => {
  const navigate = useNavigate();
  const { userData, setUserData } = useUser();

  const validPunto = useMemo(() => {
    const raw = (userData.puntoDistonicoFinale || '').trim();
    return raw && raw !== 'Nessun punto distonico' ? raw : '';
  }, [userData.puntoDistonicoFinale]);

  const validProblema = useMemo(() => (userData.problema || '').trim(), [userData.problema]);

  const availableSigilli = useMemo<EmergedSigilloOption[]>(() => {
    const list: EmergedSigilloOption[] = [];
    const priorityLabel = isValidSigillo(userData.sigilloFinale) ? userData.sigilloFinale : '';
    const priorityKey = priorityLabel ? getSigilloKeyByLabel(priorityLabel) : null;

    if (priorityKey && priorityLabel) {
      list.push({ key: priorityKey, label: priorityLabel, isPriority: true });
    }

    (Object.keys(sigilliMapping) as SigilloKey[]).forEach((key) => {
      if (userData.sigilli?.[key] === 'SI' && key !== priorityKey) {
        list.push({ key, label: sigilliMapping[key], isPriority: false });
      }
    });

    return list;
  }, [userData.sigilloFinale, userData.sigilli]);

  const defaultTargetKey = useMemo<string | null>(() => {
    if (availableSigilli.length > 0) return availableSigilli[0].key;
    if (validProblema) return 'problema';
    return null;
  }, [availableSigilli, validProblema]);

  const [selectedTargetKey, setSelectedTargetKey] = useState<string | null>(defaultTargetKey);

  // Mantiene allineato il target selezionato se cambia il profilo o i sigilli
  const effectiveTargetKey = useMemo(() => {
    if (selectedTargetKey === 'problema' && availableSigilli.length === 0 && validProblema) {
      return 'problema';
    }
    if (selectedTargetKey && availableSigilli.some((s) => s.key === selectedTargetKey)) {
      return selectedTargetKey;
    }
    return defaultTargetKey;
  }, [selectedTargetKey, availableSigilli, validProblema, defaultTargetKey]);

  const activeSigillo = useMemo(
    () => availableSigilli.find((s) => s.key === effectiveTargetKey) || null,
    [availableSigilli, effectiveTargetKey]
  );

  const isPrimaryTarget = useMemo(() => {
    if (!effectiveTargetKey) return false;
    if (availableSigilli.length > 0) {
      return effectiveTargetKey === availableSigilli[0].key;
    }
    return effectiveTargetKey === 'problema';
  }, [effectiveTargetKey, availableSigilli]);

  const openingMode = useMemo<
    'SIGILLO_E_PUNTO' | 'SOLO_SIGILLO' | 'SOLO_PROBLEMA' | 'PREREQUISITI_MANCANTI'
  >(() => {
    if (activeSigillo && validPunto) return 'SIGILLO_E_PUNTO';
    if (activeSigillo) return 'SOLO_SIGILLO';
    if (validProblema) return 'SOLO_PROBLEMA';
    return 'PREREQUISITI_MANCANTI';
  }, [activeSigillo, validPunto, validProblema]);

  const currentInvestigation = useMemo<SigilloPastInvestigation | null>(() => {
    if (!effectiveTargetKey) return null;
    const saved = userData.indaginiPassato?.[effectiveTargetKey];
    if (saved && Array.isArray(saved.events) && saved.events.length > 0) {
      return saved;
    }
    if (isPrimaryTarget) {
      const legacyEvents = buildLegacyFallbackEvents(userData);
      if (legacyEvents.length > 0) {
        return {
          targetKey: effectiveTargetKey,
          targetLabel: activeSigillo ? activeSigillo.label : validProblema,
          puntoDistonicoRiferimento: validPunto,
          events: legacyEvents,
          hasMoreRelatedEvents: saved?.hasMoreRelatedEvents || '',
          completed: true,
        };
      }
    }
    return saved || null;
  }, [effectiveTargetKey, userData, isPrimaryTarget, activeSigillo, validProblema, validPunto]);

  const currentEvents = useMemo(
    () => currentInvestigation?.events || [],
    [currentInvestigation]
  );

  const canContinueNextEvent = Boolean(
    currentInvestigation &&
      currentInvestigation.hasMoreRelatedEvents === 'SI' &&
      currentEvents.length > 0 &&
      currentEvents.length < 3
  );

  const [status, setStatus] = useState<Status>('IDLE');
  const [message, setMessage] = useState(
    'Premi "Inizia Calibrazione e Indagine" per avviare l\'indagine completa nel tempo.'
  );
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [pendingNextEventMode, setPendingNextEventMode] = useState<'NEXT_ANALOGOUS' | 'RESTART'>('NEXT_ANALOGOUS');
  const [restartArmed, setRestartArmed] = useState(false);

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

  const handleExit = () => {
    if (window.confirm('Sei sicuro di voler uscire? La voce e il test verranno interrotti.')) {
      guardRef.current?.cancel();
      voiceService.cancel();
      setPage(0);
    }
  };

  const startCalibrationForMode = async (mode: 'NEXT_ANALOGOUS' | 'RESTART') => {
    if (openingMode === 'PREREQUISITI_MANCANTI') return;
    setSavedNotice(null);
    setPendingNextEventMode(mode);
    setRestartArmed(mode === 'RESTART');
    setStatus('CALIBRATING');
    setMessage('Rimani immobile per la calibrazione della posizione...');
    const startEpoch = voiceService.getEpoch();
    try {
      await voiceService.speak(
        'Stessa posizione: in piedi, braccia lungo il corpo. Dopo il conto alla rovescia inizieremo l’indagine nel tempo.'
      );
    } catch {
      /* ignore */
    }
    if (voiceService.getEpoch() !== startEpoch) return;
    if (cameraRef.current) {
      cameraRef.current.startCalibration();
    }
  };

  const handleSwitchSigillo = (nextKey: SigilloKey) => {
    if (status === 'CALIBRATING' || status === 'TESTING') return;
    guardRef.current?.cancel();
    voiceService.cancel();
    setSelectedTargetKey(nextKey);
    setStatus('IDLE');
    setSavedNotice(null);
    setPendingNextEventMode('NEXT_ANALOGOUS');
    setRestartArmed(false);
    setMessage(`Pronto per indagare: ${sigilliMapping[nextKey]}. Premi "Inizia Calibrazione e Indagine".`);
  };

  const handleSaveAndPauseLater = () => {
    setSavedNotice(
      'Progresso salvato: potrai riprendere dall’evento successivo in qualsiasi momento da questa schermata.'
    );
  };

  const resetCurrentInvestigation = () => {
    guardRef.current?.cancel();
    voiceService.cancel();
    setStatus('IDLE');
    setSavedNotice(null);
    setPendingNextEventMode('RESTART');
    setRestartArmed(true);
    setMessage('Pronto a ripetere l’indagine da Evento 1. Premi "Inizia Calibrazione e Indagine".');
  };

  const calculateTimeline = (age: number) => {
    const currentAge = parseInt(userData.eta, 10) || 30;
    const PU = currentAge / 2;
    const CDS = currentAge / 4;
    const isFatto = age > PU;
    const etaFatto = isFatto ? age : undefined;
    const PT = isFatto ? age - CDS : age + CDS;
    const etaAntefatto = isFatto ? PT - CDS : age;
    const computedEtaFatto = isFatto ? etaFatto : PT + CDS;
    const CDT = Math.abs(PT - PU);
    const diagnosi = PT < PU ? 'Libertà Vincolata' : PT > PU ? 'Sogno Frustrato' : 'Equilibrio';
    return {
      etaEventoCausa: String(age),
      PU,
      CDS,
      PT,
      etaAntefatto: Math.round(etaAntefatto * 10) / 10,
      etaFatto: Math.round(computedEtaFatto * 10) / 10,
      isFatto,
      CDT: Math.round(CDT * 10) / 10,
      diagnosi,
    } as const;
  };

  const askWithStrictRepeat = async (
    questionText: string,
    guard: SessionGuard
  ): Promise<'SI' | 'NO' | 'NON_RILEVATO'> => {
    setMessage(questionText);
    const res = await voiceService.askQuestionWithSingleRetry(questionText);
    if (guard.isCancelled()) return 'NON_RILEVATO';
    return res.response || 'NON_RILEVATO';
  };

  const buildOpeningQuestion = (
    nome: string,
    eventNumber: 1 | 2 | 3,
    previousEvents: PastEventRecord[]
  ): string => {
    const prevSummary = previousEvents
      .map((ev) => (ev.etaEventoCausa ? `${ev.etaEventoCausa} anni` : ''))
      .filter(Boolean)
      .join(', ');

    if (eventNumber === 1) {
      if (validProblema) {
        return `Caro inconscio di ${nome}, quando accadde quell'evento che, se non si fosse verificato, oggi non avresti dichiarato questo problema: ${validProblema}?`;
      }
      if (openingMode === 'SIGILLO_E_PUNTO' && activeSigillo && validPunto) {
        return `Caro inconscio di ${nome}, quando accadde quell'evento che, se non si fosse verificato, oggi non sarebbe presente in te ${activeSigillo.label} che va a bloccare il punto distonico emerso (${validPunto})?`;
      }
      if (openingMode === 'SOLO_SIGILLO' && activeSigillo) {
        return `Caro inconscio di ${nome}, quando accadde quell'evento che, se non si fosse verificato, oggi non sarebbe presente in te ${activeSigillo.label}?`;
      }
      return `Caro inconscio di ${nome}, quando è accaduto l'evento che, se non fosse avvenuto, oggi non avresti: ${validProblema}?`;
    }

    const prevRef = prevSummary ? ` rispetto a quanto già emerso (${prevSummary})` : '';
    if (validProblema) {
      return `Caro inconscio di ${nome}, cerchiamo ora l'evento analogo numero ${eventNumber}${prevRef} legato al problema dichiarato: ${validProblema}. Quando accadde quest'altro evento?`;
    }
    if (openingMode === 'SIGILLO_E_PUNTO' && activeSigillo && validPunto) {
      return `Caro inconscio di ${nome}, cerchiamo ora l'evento analogo numero ${eventNumber}${prevRef} legato a ${activeSigillo.label} che va a bloccare il punto distonico emerso (${validPunto}). Quando accadde quest'altro evento?`;
    }
    if (openingMode === 'SOLO_SIGILLO' && activeSigillo) {
      return `Caro inconscio di ${nome}, cerchiamo ora l'evento analogo numero ${eventNumber}${prevRef} legato a ${activeSigillo.label}. Quando accadde quest'altro evento?`;
    }
    return `Caro inconscio di ${nome}, cerchiamo ora l'evento analogo numero ${eventNumber}${prevRef} collegato a: ${validProblema}. Quando è accaduto quest'altro evento?`;
  };

  const runInvestigation = async () => {
    if (openingMode === 'PREREQUISITI_MANCANTI' || !effectiveTargetKey) {
      setStatus('IDLE');
      return;
    }

    const currentAge = parseInt(userData.eta, 10) || 30;
    const nome = userData.nome || 'Amico';

    const baseEvents =
      pendingNextEventMode === 'RESTART' ? [] : currentEvents.slice(0, 2);
    const eventNumber = Math.min(3, baseEvents.length + 1) as 1 | 2 | 3;

    const openingQuestion = buildOpeningQuestion(nome, eventNumber, baseEvents);

    guardRef.current?.cancel();
    const guard = new SessionGuard(() => voiceService.cancel());
    guardRef.current = guard;

    setStatus('TESTING');
    try {
      // 1. Introduzione evento causa
      setMessage(openingQuestion);
      await voiceService.speak(openingQuestion);
      if (!(await guard.delay(500))) return;

      // 2. Età evento (ricerca binaria)
      let lower = 0;
      let upper = currentAge;
      while (upper - lower > 1) {
        const midpoint = Math.floor(lower + (upper - lower) / 2);
        const res = await askWithStrictRepeat(
          `L'evento è accaduto prima dei ${midpoint} anni? Sì o no, attendo risposta.`,
          guard
        );
        if (guard.isCancelled()) return;
        if (res === 'NON_RILEVATO') {
          setStatus('IDLE');
          setMessage('Ricerca interrotta.');
          return;
        }
        if (res === 'SI') {
          upper = midpoint;
        } else {
          lower = midpoint;
        }
      }
      const foundAge = lower;
      const timeline = calculateTimeline(foundAge);

      await voiceService.speak(`Ok, l'evento è accaduto a ${foundAge} anni. Ora cerchiamo la stagione.`);
      if (!(await guard.delay(500))) return;

      // 3. Ricerca della stagione
      let foundSeason: SeasonKey | null = null;
      const seasonsList = Object.keys(seasons) as SeasonKey[];
      for (const season of seasonsList) {
        const res = await askWithStrictRepeat(
          `L'evento accadde in ${season}? Sì o no, attendo risposta.`,
          guard
        );
        if (guard.isCancelled()) return;
        if (res === 'NON_RILEVATO') {
          setStatus('IDLE');
          setMessage('Ricerca interrotta.');
          return;
        }
        if (res === 'SI') {
          foundSeason = season;
          break;
        }
      }

      // 4. Ricerca del mese (solo se una stagione ha ricevuto SÌ)
      let foundMonth: string | null = null;
      if (foundSeason) {
        for (const month of seasons[foundSeason]) {
          const res = await askWithStrictRepeat(
            `L'evento accadde nel mese di ${month}? Sì o no, attendo risposta.`,
            guard
          );
          if (guard.isCancelled()) return;
          if (res === 'NON_RILEVATO') {
            setStatus('IDLE');
            setMessage('Ricerca interrotta.');
            return;
          }
          if (res === 'SI') {
            foundMonth = month;
            break;
          }
        }
      }

      // 5. Ricerca del giorno esatto
      let foundDate: string;
      let isDateEmerged = false;
      if (foundSeason && foundMonth) {
        let lowerDay = 1;
        let upperDay = daysInMonth[foundMonth];
        while (upperDay > lowerDay) {
          const midpoint = Math.floor(lowerDay + (upperDay - lowerDay) / 2);
          const res = await askWithStrictRepeat(
            `Accadde prima del giorno ${midpoint + 1} di ${foundMonth}? Sì o no, attendo risposta.`,
            guard
          );
          if (guard.isCancelled()) return;
          if (res === 'NON_RILEVATO') {
            setStatus('IDLE');
            setMessage('Ricerca interrotta.');
            return;
          }
          if (res === 'SI') {
            upperDay = midpoint;
          } else {
            lowerDay = midpoint + 1;
          }
        }
        foundDate = `${lowerDay} ${foundMonth}`;
        isDateEmerged = true;
      } else {
        foundDate = foundSeason || 'non emersa';
      }

      if (isDateEmerged) {
        await voiceService.speak(`Avevi ${foundAge} anni, il ${foundDate}. Ora cerchiamo il testimone.`);
      } else {
        setMessage('Data non emersa: annota ciò che hai e prosegui');
        await voiceService.speak(
          foundSeason
            ? `Avevi ${foundAge} anni, in ${foundSeason}. Data non emersa: annota ciò che hai e prosegui. Ora cerchiamo il testimone.`
            : `Avevi ${foundAge} anni. Data non emersa: annota ciò che hai e prosegui. Ora cerchiamo il testimone.`
        );
      }
      if (!(await guard.delay(500))) return;

      // 6. Testimone Chiave e Reazione al Torto
      const outcome = await runWitnessAndTortoInvestigation({
        voiceService,
        guard,
        age: String(foundAge),
        onStatusMessage: setMessage,
      });

      if (outcome.status === 'CANCELLED') return;
      if (outcome.status === 'INTERRUPTED') {
        setStatus('IDLE');
        setMessage(outcome.reason);
        return;
      }

      const newEventRecord: PastEventRecord =
        outcome.status === 'NOT_IDENTIFIED'
          ? {
              eventNumber,
              etaEventoCausa: String(foundAge),
              timeLine: timeline,
              giornoEvento: foundDate,
              testimoneChiave: 'non identificato',
              giustificatoTorto: '',
              avreiDovutoGiustificare: '',
              votoRisoluzione: 'non misurato',
              completedAtIso: new Date().toISOString(),
            }
          : {
              eventNumber,
              etaEventoCausa: String(foundAge),
              timeLine: timeline,
              giornoEvento: foundDate,
              testimoneChiave: outcome.witness,
              giustificatoTorto: outcome.giustificato,
              avreiDovutoGiustificare: outcome.avreiDovuto,
              votoRisoluzione: 'non misurato',
              completedAtIso: new Date().toISOString(),
            };

      const nextEvents = [...baseEvents, newEventRecord];

      // 7. Domanda all'inconscio su eventuali altri eventi legati (max 3 eventi)
      let hasMoreVal: 'SI' | 'NO' | 'NON_RILEVATO' = 'NO';
      if (nextEvents.length < 3) {
        if (!(await guard.delay(500))) return;
        hasMoreVal = await askWithStrictRepeat(
          `Caro inconscio di ${nome}, ritieni che vi siano altri eventi legati per analogia a questa stessa situazione? Sì o no, attendo risposta.`,
          guard
        );
        if (guard.isCancelled()) return;
      }

      const targetLabel = activeSigillo ? activeSigillo.label : validProblema;
      const updatedInv: SigilloPastInvestigation = {
        targetKey: effectiveTargetKey,
        targetLabel,
        puntoDistonicoRiferimento: validPunto,
        events: nextEvents,
        hasMoreRelatedEvents: hasMoreVal,
        completed: true,
      };

      setUserData((prev) => {
        const shouldSyncTopLevel = isPrimaryTarget && eventNumber === 1;
        return {
          ...prev,
          ...(shouldSyncTopLevel
            ? {
                timeLine: timeline,
                giornoEvento: foundDate,
                testimoneChiave: newEventRecord.testimoneChiave,
                giustificatoTorto: newEventRecord.giustificatoTorto,
                avreiDovutoGiustificare: newEventRecord.avreiDovutoGiustificare,
              }
            : {}),
          votoRisoluzioneProblema: 'non misurato',
          indaginiPassato: {
            ...(prev.indaginiPassato || {}),
            [effectiveTargetKey]: updatedInv,
          },
          completedTests: {
            ...prev.completedTests,
            timeLine: true,
            timeLineFromGrandeIndagine: true,
            qualeGiorno: isDateEmerged,
            qualeGiornoFromGrandeIndagine: isDateEmerged,
            testimone: true,
            testimoneFromGrandeIndagine: true,
            indagineSingola: true,
          },
        };
      });

      setPendingNextEventMode('NEXT_ANALOGOUS');
      setRestartArmed(false);
      setStatus('SUCCESS');

      if (outcome.status === 'NOT_IDENTIFIED') {
        setMessage(
          `Evento ${eventNumber} salvato (testimone non identificato). ${
            hasMoreVal === 'SI' && nextEvents.length < 3
              ? 'L’inconscio segnala altri eventi analoghi legati.'
              : 'Indagine registrata.'
          }`
        );
        if (guard.isCancelled()) return;
        await voiceService.speak('Evento salvato. Testimone non identificato.');
      } else {
        const dateSummaryLabel = isDateEmerged
          ? foundDate
          : foundSeason
            ? `${foundSeason} (data non emersa)`
            : 'non emersa';
        setMessage(
          `Evento ${eventNumber} completato! Età: ${foundAge} anni; Data: ${dateSummaryLabel}; Testimone: ${outcome.witness}; Torto: ${
            outcome.giustificato === 'SI' ? 'Giustificato' : 'Non Giustificato'
          }.`
        );
        if (guard.isCancelled()) return;
        await voiceService.speak(
          hasMoreVal === 'SI' && nextEvents.length < 3
            ? `Evento ${eventNumber} completato. Testimone: ${outcome.witness}. Sono presenti altri eventi analoghi: puoi proseguire subito oppure riprendere dopo.`
            : `Indagine completata con successo. Testimone identificato: ${outcome.witness}. Puoi consultare l'esito.`
        );
      }
    } catch (error) {
      console.error(error);
      setStatus('ERROR');
      setMessage('Indagine interrotta. Clicca su Ripeti per riprovare.');
    }
  };

  const handleCalibrated = () => {
    setStatus('TESTING');
    runInvestigation();
  };

  const otherSigilli = availableSigilli.filter((s) => s.key !== effectiveTargetKey);

  return (
    <div className="bg-white rounded-2xl shadow-xl p-4 sm:p-6 pb-24 relative border border-slate-100">
      <div className="flex justify-between items-start mb-4 gap-3">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 mb-1">
            Unico Test nel Passato • Fase 2
          </span>
          <h2 className="text-2xl font-serif font-black text-gray-900">Indietro nel Tempo</h2>
          <h3 className="text-sm font-medium text-gray-600">
            Ciclo unificato: Età → Giorno esatto → Testimone &amp; Torto (fino a 3 eventi analoghi)
          </h3>
        </div>
        <button
          onClick={handleExit}
          data-keep-voice="true"
          className="text-xs uppercase tracking-widest font-bold text-gray-500 hover:text-blue-600 border border-gray-200 px-3 py-1.5 rounded-lg transition flex-shrink-0"
        >
          &larr; Torna alla Home
        </button>
      </div>

      <InfoBox>
        <div className="space-y-1.5 text-sm leading-relaxed">
          <p>
            <strong>Obiettivo:</strong> individuare in un unico test completo età dell&apos;evento causa, giorno esatto, testimone chiave e reazione al torto, verificando se esistono altri eventi analoghi collegati (tipicamente fino a 3 eventi per sigillo).
          </p>
          <p>
            <strong>Collegamento con gli altri test:</strong> parte dal <strong>sigillo emerso</strong> e dal <strong>punto distonico</strong> rilevati in Fase 1 (oppure dal problema dichiarato), aggiornando automaticamente il quadro <strong>Risultati / Report</strong>.
          </p>
        </div>
      </InfoBox>

      {/* Riferimento attivo + eventuali altri sigilli emersi */}
      {openingMode !== 'PREREQUISITI_MANCANTI' && (
        <div className="my-3 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
              Riferimento del test
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-1.5 cursor-default">
              {validProblema && (
                <span className="inline-block text-xs font-medium text-indigo-950 bg-indigo-100/40 rounded-md px-2 py-0.5 cursor-default select-text">
                  <strong className="font-bold">Problema dichiarato:</strong> {validProblema}
                </span>
              )}
              {activeSigillo && (
                <span className="inline-block text-xs font-medium text-indigo-950 bg-indigo-100/40 rounded-md px-2 py-0.5 cursor-default select-text">
                  <strong className="font-bold">
                    {activeSigillo.isPriority ? 'Sigillo prioritario:' : 'Sigillo secondario:'}
                  </strong>{' '}
                  {activeSigillo.label}
                </span>
              )}
              {validPunto && (
                <span className="inline-block text-xs font-medium text-indigo-950 bg-indigo-100/40 rounded-md px-2 py-0.5 cursor-default select-text">
                  <strong className="font-bold">Punto distonico:</strong> {validPunto}
                </span>
              )}
            </div>
          </div>

          {availableSigilli.length > 1 && status !== 'CALIBRATING' && status !== 'TESTING' && (
            <div className="pt-2 border-t border-indigo-200/70 space-y-1.5">
              <p className="text-xs font-semibold text-indigo-900">
                Scegli quale sigillo indagare
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {availableSigilli.map((sig) => {
                  const isSelected = sig.key === effectiveTargetKey;
                  const savedCount = userData.indaginiPassato?.[sig.key]?.events?.length || 0;
                  return (
                    <button
                      key={sig.key}
                      type="button"
                      onClick={() => handleSwitchSigillo(sig.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-700'
                          : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                      }`}
                    >
                      {sig.label}
                      {sig.isPriority ? ' (Prioritario)' : ''}
                      {savedCount > 0 ? ` • ${savedCount}/3` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {openingMode !== 'PREREQUISITI_MANCANTI' && status === 'IDLE' && (
        <div className="my-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-xs font-bold text-slate-900">
            Vuoi lavorare su un altro tema?
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            Il test lavora sul problema che hai scritto in «I Tuoi Dati». Se nel tempo senti che quel tema si è attenuato, oppure vuoi lavorare su un altro, torna alla Home, apri «I Tuoi Dati» e modifica il problema (e, se vuoi, anche nome, età e genere). Poi ripeti il test: partirà dal nuovo tema. Se vuoi conservare quanto emerso finora, prima scarica il report PDF da «Risultati».
          </p>
        </div>
      )}

      {/* Caso D: Nessun sigillo, nessun punto distonico e nessun problema -> invito a fare prima i test */}
      {openingMode === 'PREREQUISITI_MANCANTI' && (
        <div className="my-5 p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3 text-slate-900">
          <h4 className="font-serif font-bold text-lg text-amber-950">
            Completa prima Punti Distonici e Sigilli (oppure inserisci un problema)
          </h4>
          <p className="text-sm text-amber-900 leading-relaxed">
            Per formulare una domanda precisa al tuo inconscio senza riferimenti vuoti, questo test utilizza il <strong>sigillo</strong> e il <strong>punto distonico</strong> emersi in Fase 1 (oppure il problema indicato nei tuoi dati).
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setPage('puntiDistonici')}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm transition"
            >
              Vai a Test Punti Distonici &rarr;
            </button>
            <button
              type="button"
              onClick={() => setPage('sigilli')}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm transition"
            >
              Vai a Test Sigilli e Vincoli &rarr;
            </button>
            <button
              type="button"
              onClick={() => setPage('chiSei')}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs sm:text-sm transition"
            >
              Vai a I Tuoi Dati &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Banner ripresa evento successivo se già presenti eventi con hasMoreRelatedEvents = SI */}
      {status === 'IDLE' && canContinueNextEvent && !restartArmed && openingMode !== 'PREREQUISITI_MANCANTI' && (
        <div className="my-4 p-4 rounded-2xl bg-blue-50 border-2 border-blue-200 space-y-2.5">
          <p className="text-sm font-bold text-blue-950">
            Indagine in corso su «{activeSigillo ? activeSigillo.label : validProblema}»: {currentEvents.length} su 3 eventi già salvati
          </p>
          <p className="text-xs text-blue-900">
            L&apos;inconscio ha segnalato ulteriori eventi analoghi collegati. Puoi riprendere subito da Evento {currentEvents.length + 1} oppure ricominciare da Evento 1.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!isCameraReady}
              onClick={() => startCalibrationForMode('NEXT_ANALOGOUS')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm disabled:bg-gray-400 transition"
            >
              Riprendi con Evento {currentEvents.length + 1} &rarr;
            </button>
            <button
              type="button"
              disabled={!isCameraReady}
              onClick={() => startCalibrationForMode('RESTART')}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs sm:text-sm disabled:bg-gray-200 transition"
            >
              Ripeti da Evento 1
            </button>
          </div>
        </div>
      )}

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

      <div className="text-center p-4 bg-slate-50 border border-slate-200 rounded-xl min-h-[90px] flex flex-col justify-center">
        <p className={`font-semibold text-base ${status === 'SUCCESS' ? 'text-emerald-700' : 'text-slate-800'}`}>
          {message}
        </p>
      </div>

      {savedNotice && (
        <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-semibold">
          ✓ {savedNotice}
        </div>
      )}

      {openingMode !== 'PREREQUISITI_MANCANTI' && (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {status !== 'CALIBRATING' && status !== 'TESTING' && (!canContinueNextEvent || restartArmed) && (
            <button
              onClick={() =>
                startCalibrationForMode(
                  restartArmed || currentEvents.length > 0 ? 'RESTART' : 'NEXT_ANALOGOUS'
                )
              }
              disabled={!isCameraReady}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-8 rounded-xl shadow-lg transition duration-300 disabled:bg-gray-400 uppercase tracking-widest text-sm"
            >
              Inizia Calibrazione e Indagine
            </button>
          )}
          {(status === 'CALIBRATING' || status === 'TESTING') && (
            <span className="text-indigo-600 font-bold animate-pulse text-base">
              Indagine in corso... Segui la voce guida.
            </span>
          )}
        </div>
      )}

      {/* Riepilogo eventi salvati (sia al termine sia per consultazione dati precedenti) */}
      {(status === 'SUCCESS' || (status === 'IDLE' && currentEvents.length > 0)) && (
        <div className="mt-6 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 border-2 border-indigo-200 text-slate-800 shadow-md animate-fadeIn space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">⏳</span>
              <div>
                <h4 className="font-serif font-black text-xl text-indigo-950">
                  Quadro Completo degli Eventi ({currentEvents.length} su max 3)
                </h4>
                <p className="text-xs text-indigo-800 font-medium">
                  Riferimento: {activeSigillo ? activeSigillo.label : validProblema}
                  {validPunto ? ` • Punto distonico: ${validPunto}` : ''}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-900">
              Voto risoluzione 0–10: {String(userData.votoRisoluzioneProblema ?? 'non misurato')}
            </span>
          </div>

          <div className="space-y-4">
            {currentEvents.map((ev) => (
              <div
                key={`ev-${ev.eventNumber}`}
                className="p-4 rounded-2xl bg-white border border-indigo-200 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-sm font-black text-indigo-950 uppercase tracking-wider">
                    Evento {ev.eventNumber}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
                    Voto risoluzione 0–10: {String(ev.votoRisoluzione || 'non misurato')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500">
                      1. Età dell&apos;Evento Causa
                    </span>
                    <p className="text-base font-bold text-indigo-900 mt-0.5">
                      {ev.etaEventoCausa ? `${ev.etaEventoCausa} anni` : 'Non rilevata'}
                    </p>
                    {ev.timeLine?.diagnosi && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        Linea del tempo: {ev.timeLine.diagnosi}
                      </p>
                    )}
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500">
                      2. Data Esatta
                    </span>
                    <p className="text-base font-bold text-indigo-900 mt-0.5">
                      {formatDateDisplay(ev.giornoEvento)}
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500">
                      3. Testimone Chiave
                    </span>
                    <p className="text-base font-bold text-indigo-900 mt-0.5">
                      {ev.testimoneChiave === 'non identificato'
                        ? 'Testimone non identificato'
                        : ev.testimoneChiave || 'Non identificato'}
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] uppercase font-bold text-slate-500">
                      4. Reazione al Torto
                    </span>
                    {ev.testimoneChiave === 'non identificato' ? (
                      <p className="text-xs text-slate-600 mt-1">
                        Domande sul torto non poste (testimone non identificato).
                      </p>
                    ) : (
                      <>
                        <p className="text-sm font-bold text-indigo-900 mt-0.5">
                          Hai giustificato:{' '}
                          {ev.giustificatoTorto === 'SI'
                            ? 'SÌ'
                            : ev.giustificatoTorto === 'NO'
                              ? 'NO'
                              : 'Non rilevato'}
                        </p>
                        <p className="text-xs font-semibold text-indigo-800 mt-0.5">
                          Avresti dovuto:{' '}
                          {ev.avreiDovutoGiustificare === 'SI'
                            ? 'SÌ'
                            : ev.avreiDovutoGiustificare === 'NO'
                              ? 'NO'
                              : 'Non rilevato'}
                        </p>
                        {(ev.giustificatoTorto === 'SI' || ev.giustificatoTorto === 'NO') && (
                          <p className="text-xs text-slate-700 mt-1">
                            {getTortoReactionText(ev.giustificatoTorto)}
                          </p>
                        )}
                        {getTortoCoherenceText(ev.giustificatoTorto, ev.avreiDovutoGiustificare) && (
                          <p className="text-xs italic text-slate-700 mt-1 font-medium">
                            {getTortoCoherenceText(
                              ev.giustificatoTorto,
                              ev.avreiDovutoGiustificare
                            )}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Esito domanda su ulteriori eventi analoghi + scelta prosegui/riprendi */}
          {canContinueNextEvent && (
            <div className="p-4 rounded-xl bg-white border-2 border-blue-300 space-y-3">
              <div>
                <h5 className="font-bold text-sm text-blue-950">
                  Altri eventi legati per analogia: SÌ (Evento {currentEvents.length + 1} di 3)
                </h5>
                <p className="text-xs text-slate-700 mt-0.5">
                  Vuoi proseguire subito con la ricerca dell&apos;evento successivo oppure salvare e riprendere in un altro momento?
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={!isCameraReady}
                  onClick={() => startCalibrationForMode('NEXT_ANALOGOUS')}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl shadow transition text-sm disabled:bg-gray-400"
                >
                  Prosegui subito con Evento {currentEvents.length + 1} &rarr;
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndPauseLater}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 px-4 rounded-xl border border-slate-300 transition text-sm"
                >
                  Salva e riprendi dopo
                </button>
              </div>
            </div>
          )}

          {/* Passaggio ad altri sigilli emersi dopo quello corrente */}
          {otherSigilli.length > 0 && (
            <div className="p-4 rounded-xl bg-white border border-purple-200 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-900">
                Altri sigilli emersi disponibili per l&apos;indagine:
              </p>
              <div className="flex flex-wrap gap-2">
                {otherSigilli.map((sig) => (
                  <button
                    key={sig.key}
                    type="button"
                    onClick={() => handleSwitchSigillo(sig.key)}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition"
                  >
                    Indaga sigillo: {sig.label} &rarr;
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={resetCurrentInvestigation}
              className="flex-1 bg-white hover:bg-slate-100 text-slate-700 font-bold py-3.5 px-4 rounded-xl border border-slate-300 transition duration-300 shadow-sm text-sm"
            >
              🔄 Ripeti da Evento 1
            </button>
            <button
              onClick={() => setPage(0)}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-md transition duration-300 text-sm"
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
        onRepeat={resetCurrentInvestigation}
        onExit={handleExit}
        showControls={status === 'TESTING'}
      />
    </div>
  );
};

export default IndagineSingola;
