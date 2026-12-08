/**
 * Réglages de confort, propres à chaque appareil (jamais synchronisés) et mémorisés en local.
 * Ils s'appliquent à la page via des attributs data-* sur <html>, que theme.css exploite.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { load, save } from '../storage/persist';

export type ThemeChoice = 'auto' | 'light' | 'dark';
export type Felt = 'sapin' | 'ardoise' | 'nuit' | 'bordeaux' | 'bois';
export type BackPattern = 'lignes' | 'losanges' | 'points' | 'chevrons';

export interface Settings {
  readonly theme: ThemeChoice;
  readonly felt: Felt;
  readonly back: BackPattern;
  /** Cartes « 4 couleurs » : ♠ noir, ♥ rouge, ♦ bleu, ♣ vert. */
  readonly fourColors: boolean;
  readonly sound: boolean;
  /** Volume des sons, de 0 à 1. */
  readonly volume: number;
  readonly vibration: boolean;
  /** Notifications « C'est ton tour » (titre de l'onglet + notification système si autorisée). */
  readonly notifications: boolean;
  readonly reducedMotion: boolean;
  /** Masquer les réactions de l'adversaire. */
  readonly muteReactions: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  felt: 'sapin',
  back: 'lignes',
  fourColors: false,
  sound: true,
  volume: 0.6,
  vibration: true,
  notifications: true,
  reducedMotion: false,
  muteReactions: false,
};

export const FELTS: readonly { readonly id: Felt; readonly label: string }[] = [
  { id: 'sapin', label: 'Vert sapin' },
  { id: 'ardoise', label: 'Gris ardoise' },
  { id: 'nuit', label: 'Bleu nuit' },
  { id: 'bordeaux', label: 'Bordeaux' },
  { id: 'bois', label: 'Bois clair' },
];

export const BACKS: readonly { readonly id: BackPattern; readonly label: string }[] = [
  { id: 'lignes', label: 'Lignes' },
  { id: 'losanges', label: 'Losanges' },
  { id: 'points', label: 'Points' },
  { id: 'chevrons', label: 'Chevrons' },
];

const KEY = 'settings';

function isSettings(data: unknown): data is Partial<Settings> {
  return typeof data === 'object' && data !== null;
}

/** Réglages enregistrés, complétés par les valeurs par défaut (nouvelles options comprises). */
export function loadSettings(): Settings {
  const saved = load(KEY, isSettings);
  const merged = { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
  const volume = typeof merged.volume === 'number' ? Math.min(1, Math.max(0, merged.volume)) : DEFAULT_SETTINGS.volume;
  return { ...merged, volume };
}

function systemPrefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Applique les réglages visuels à la page. */
function applyToDocument(s: Settings): void {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'auto' && systemPrefersDark());
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.felt = s.felt;
  root.dataset.back = s.back;
  root.dataset.fourColors = String(s.fourColors);
  root.dataset.reducedMotion = String(s.reducedMotion);
  // Couleur de la barre du navigateur sur mobile.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#16181c' : '#21503f');
}

interface SettingsUi {
  readonly settings: Settings;
  readonly update: (patch: Partial<Settings>) => void;
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
}

const SettingsContext = createContext<SettingsUi>({
  settings: DEFAULT_SETTINGS,
  update: () => {},
  isOpen: false,
  open: () => {},
  close: () => {},
});

export const useSettings = (): SettingsUi => useContext(SettingsContext);

export function SettingsProvider({ children, panel }: { children: ReactNode; panel: (onClose: () => void) => ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [isOpen, setOpen] = useState(false);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      save(KEY, next, null);
      return next;
    });
  }, []);

  useEffect(() => applyToDocument(settings), [settings]);

  // Thème automatique : suivre le changement de préférence du système.
  useEffect(() => {
    if (settings.theme !== 'auto' || typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyToDocument(settings);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings]);

  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ settings, update, isOpen, open, close }), [settings, update, isOpen, open, close]);
  return (
    <SettingsContext.Provider value={value}>
      {children}
      {isOpen && panel(close)}
    </SettingsContext.Provider>
  );
}
