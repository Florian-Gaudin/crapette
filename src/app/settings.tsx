/**
 * Réglages de confort, propres à chaque appareil (jamais synchronisés) et mémorisés en local.
 * Ils s'appliquent à la page via des attributs data-* sur <html>, que theme.css exploite.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { load, save } from '../storage/persist';

export type ThemeChoice = 'auto' | 'light' | 'dark';
/** Style visuel d'ensemble : typographie, cartes, tapis, panneaux. */
export type VisualStyle = 'minuit' | 'salon' | 'atelier';
/** 'auto' : le tapis du style choisi. */
export type Felt = 'auto' | 'sapin' | 'ardoise' | 'nuit' | 'bordeaux' | 'bois';
/** 'auto' : le dos du style choisi. */
export type BackPattern = 'auto' | 'lignes' | 'losanges' | 'points' | 'chevrons' | 'vagues';
export type ResolvedBack = Exclude<BackPattern, 'auto'>;

export interface Settings {
  /** Version du format (migration des réglages enregistrés). */
  readonly v: 2;
  readonly style: VisualStyle;
  /** Thème des pages et panneaux autour du plateau. */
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
  v: 2,
  style: 'minuit',
  theme: 'auto',
  felt: 'auto',
  back: 'auto',
  fourColors: false,
  sound: true,
  volume: 0.6,
  vibration: true,
  notifications: true,
  reducedMotion: false,
  muteReactions: false,
};

export const STYLES: readonly { readonly id: VisualStyle; readonly label: string; readonly text: string }[] = [
  { id: 'minuit', label: 'Minuit', text: 'Sombre et épuré, comme une application.' },
  { id: 'salon', label: 'Salon', text: 'Feutre vert et laiton, le charme du jeu de cartes.' },
  { id: 'atelier', label: 'Atelier', text: 'Clair et chaleureux, tout en rondeur.' },
];

export const FELTS: readonly { readonly id: Felt; readonly label: string }[] = [
  { id: 'auto', label: 'Selon le style' },
  { id: 'sapin', label: 'Vert sapin' },
  { id: 'ardoise', label: 'Gris ardoise' },
  { id: 'nuit', label: 'Bleu nuit' },
  { id: 'bordeaux', label: 'Bordeaux' },
  { id: 'bois', label: 'Bois clair' },
];

export const BACKS: readonly { readonly id: BackPattern; readonly label: string }[] = [
  { id: 'auto', label: 'Selon le style' },
  { id: 'points', label: 'Points' },
  { id: 'losanges', label: 'Losanges' },
  { id: 'vagues', label: 'Vagues' },
  { id: 'lignes', label: 'Lignes' },
  { id: 'chevrons', label: 'Chevrons' },
];

/** Motif de dos propre à chaque style. */
export const STYLE_BACK: Readonly<Record<VisualStyle, ResolvedBack>> = {
  minuit: 'points',
  salon: 'losanges',
  atelier: 'vagues',
};

export const resolveBack = (s: Pick<Settings, 'back' | 'style'>): ResolvedBack => (s.back === 'auto' ? STYLE_BACK[s.style] : s.back);

const KEY = 'settings';

function isSettings(data: unknown): data is Partial<Settings> {
  return typeof data === 'object' && data !== null;
}

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/**
 * Réglages enregistrés, complétés par les valeurs par défaut et migrés.
 * Avant les styles (format 1), le tapis et le dos étaient toujours enregistrés : on les remet
 * sur « Selon le style » pour que le nouveau style par défaut s'affiche tel qu'il a été conçu.
 */
export function migrateSettings(saved: Partial<Settings> | null): Settings {
  const merged = { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
  const old = !saved || saved.v !== 2;
  return {
    ...merged,
    v: 2,
    style: oneOf(merged.style, ['minuit', 'salon', 'atelier'], 'minuit'),
    theme: oneOf(merged.theme, ['auto', 'light', 'dark'], 'auto'),
    felt: old ? 'auto' : oneOf(merged.felt, FELTS.map((f) => f.id), 'auto'),
    back: old ? 'auto' : oneOf(merged.back, BACKS.map((b) => b.id), 'auto'),
    volume: typeof merged.volume === 'number' ? Math.min(1, Math.max(0, merged.volume)) : DEFAULT_SETTINGS.volume,
  };
}

export function loadSettings(): Settings {
  return migrateSettings(load(KEY, isSettings));
}

function systemPrefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Applique les réglages visuels à la page. */
function applyToDocument(s: Settings): void {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'auto' && systemPrefersDark());
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.style = s.style;
  // Tapis : celui du style, sauf choix explicite.
  if (s.felt === 'auto') delete root.dataset.felt;
  else root.dataset.felt = s.felt;
  root.dataset.back = resolveBack(s);
  root.dataset.fourColors = String(s.fourColors);
  root.dataset.reducedMotion = String(s.reducedMotion);
  // Couleur de la barre du navigateur sur mobile.
  const bar = { minuit: '#0E1424', salon: '#1C4636', atelier: '#ECEAE1' }[s.style];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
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
