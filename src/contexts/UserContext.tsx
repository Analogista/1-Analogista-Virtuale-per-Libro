/* © 2027 Max Pisani - PACommunication. Tutti i diritti riservati. */
import React, { createContext, useState, useContext, ReactNode, useEffect, useMemo } from 'react';
import { UserData, UserContextType } from '../types';

const initialUserData: UserData = {
  nome: '',
  eta: '',
  genere: '',
  problema: '',
  sensibilita: 75,
  testInduttore: { manoDestra: '', manoSinistra: '' },
  induttoreResult: '',
  testNome: { nomeVero: '', nomeFalso: '' },
  puntiDistonici: {
    famiglia: '',
    famigliaAcquisita: '',
    sentimentali: '',
    sessuali: '',
    autorealizzazione: '',
  },
  puntoDistonicoFinale: '',
  sigilli: {
    colpa: '',
    abbandono: '',
    disistima: '',
    giudizio: '',
  },
  sigilloFinale: '',
  timeLine: {
    etaEventoCausa: '',
  },
  testimoneChiave: '',
  giornoEvento: '',
  giustificatoTorto: '',
  avreiDovutoGiustificare: '',
  votoRisoluzioneProblema: 'non misurato',
  indaginiPassato: {},
  completedTests: {},
  aiSummary: '',
  hasContactedMax: false,
  liveChatHistory: [],
};

export interface ExtendedUserContextType extends UserContextType {
  resetUserData: () => void;
}

export const UserContext = createContext<ExtendedUserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [userData, setUserData] = useState<UserData>(() => {
    try {
      const savedData = localStorage.getItem('userData');
      if (savedData) {
        const parsedData = JSON.parse(savedData);
        const parsedSens =
          typeof parsedData.sensibilita === 'number' && Number.isFinite(parsedData.sensibilita)
            ? Math.max(0, Math.min(100, parsedData.sensibilita))
            : initialUserData.sensibilita;
        return {
          ...initialUserData,
          ...parsedData,
          sensibilita: parsedSens,
          puntiDistonici: {
            ...initialUserData.puntiDistonici,
            ...(parsedData.puntiDistonici || {}),
          },
          sigilli: {
            ...initialUserData.sigilli,
            ...(parsedData.sigilli || {}),
          },
          indaginiPassato:
            parsedData.indaginiPassato && typeof parsedData.indaginiPassato === 'object'
              ? parsedData.indaginiPassato
              : {},
          votoRisoluzioneProblema:
            parsedData.votoRisoluzioneProblema !== undefined
              ? parsedData.votoRisoluzioneProblema
              : 'non misurato',
        };
      }
    } catch (error) {
      console.error("Failed to parse userData from localStorage", error);
    }
    return initialUserData;
  });

  const [isAudioEnabled, setAudioEnabled] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('userData', JSON.stringify(userData));
    } catch (error) {
      console.error("Failed to save userData to localStorage", error);
    }
  }, [userData]);

  const resetUserData = () => {
    setUserData(initialUserData);
    localStorage.removeItem('userData');
    setAudioEnabled(false);
  };

  const contextValue = useMemo(() => ({ 
    userData, 
    setUserData, 
    resetUserData,
    isAudioEnabled,
    setAudioEnabled
  }), [userData, isAudioEnabled]);

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): ExtendedUserContextType => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};
