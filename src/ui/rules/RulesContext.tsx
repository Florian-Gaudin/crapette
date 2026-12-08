import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_RULES, type RulesConfig } from '../../engine';
import { RulesPanel } from './RulesPanel';

interface RulesUi {
  /** Ouvre le rappel des règles, éventuellement sur une règle précise (lien « Pourquoi ? »). */
  readonly open: (target?: string) => void;
  readonly close: () => void;
  readonly isOpen: boolean;
  /** Règles de la partie en cours (le texte du rappel s'y adapte). */
  readonly setRules: (rules: RulesConfig | null) => void;
}

const RulesContext = createContext<RulesUi>({ open: () => {}, close: () => {}, isOpen: false, setRules: () => {} });

export const useRulesUi = (): RulesUi => useContext(RulesContext);

export function RulesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; target: string | null; nonce: number }>({ open: false, target: null, nonce: 0 });
  const [rules, setRulesState] = useState<RulesConfig>(DEFAULT_RULES);

  const open = useCallback((target?: string) => setState((s) => ({ open: true, target: target ?? null, nonce: s.nonce + 1 })), []);
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const setRules = useCallback((next: RulesConfig | null) => {
    const value = next ?? DEFAULT_RULES;
    // Les vues reçues du réseau sont de nouveaux objets : on ne change que si le contenu change.
    setRulesState((prev) => (JSON.stringify(prev) === JSON.stringify(value) ? prev : value));
  }, []);

  const value = useMemo(() => ({ open, close, isOpen: state.open, setRules }), [open, close, state.open, setRules]);
  return (
    <RulesContext.Provider value={value}>
      {children}
      {state.open && <RulesPanel rules={rules} target={state.target} nonce={state.nonce} onClose={close} />}
    </RulesContext.Provider>
  );
}
