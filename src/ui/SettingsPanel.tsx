import { useEffect, useState } from 'react';
import { parseCard } from '../engine';
import { BACKS, FELTS, STYLES, useSettings, type ThemeChoice } from '../app/settings';
import { notificationsSupported, requestNotificationPermission } from '../feedback/notify';
import { playSound } from '../feedback/sounds';
import { cleanName, MAX_NAME_LENGTH } from '../network/protocol';
import { loadPseudo, savePseudo } from '../storage/online';
import { Card } from './Card';

const THEMES: readonly { readonly id: ThemeChoice; readonly label: string }[] = [
  { id: 'auto', label: 'Automatique' },
  { id: 'light', label: 'Clair' },
  { id: 'dark', label: 'Sombre' },
];

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="setting-toggle">
      <span>
        {label}
        {hint && <small className="muted">{hint}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function notificationStatus(): string {
  if (!notificationsSupported()) return 'Les notifications système ne sont pas disponibles sur ce navigateur : seul le titre de l’onglet clignotera.';
  if (Notification.permission === 'granted') return 'Notifications système autorisées.';
  if (Notification.permission === 'denied') return 'Notifications refusées dans le navigateur : seul le titre de l’onglet clignotera.';
  return 'Le titre de l’onglet clignote quand c’est ton tour. Active pour aussi recevoir une notification.';
}

/** Panneau Réglages (⚙️) : préférences locales à cet appareil, jamais partagées avec l'adversaire. */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { settings, update } = useSettings();
  const [pseudo, setPseudo] = useState(() => loadPseudo() ?? '');
  const [notifText, setNotifText] = useState(notificationStatus);
  const canVibrate = typeof navigator.vibrate === 'function';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const savePseudoNow = () => {
    if (pseudo.trim()) savePseudo(cleanName(pseudo, 'Joueur'));
  };

  const toggleNotifications = async (on: boolean) => {
    update({ notifications: on });
    if (on) await requestNotificationPermission();
    setNotifText(notificationStatus());
  };

  return (
    <aside className="rules-panel settings-panel" aria-label="Réglages">
      <header className="rules-header">
        <h2>Réglages</h2>
        <button type="button" className="btn btn-ghost rules-close" onClick={onClose} aria-label="Fermer les réglages" autoFocus>
          ×
        </button>
      </header>
      <div className="rules-body">
        <p className="muted settings-note">Ces réglages ne concernent que cet appareil : ton adversaire garde les siens.</p>

        <section className="settings-section">
          <h3>Pseudo</h3>
          <input
            className="settings-input"
            value={pseudo}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setPseudo(e.target.value)}
            onBlur={savePseudoNow}
            onKeyDown={(e) => e.key === 'Enter' && savePseudoNow()}
            placeholder="Ton pseudo pour les parties en ligne"
            aria-label="Pseudo"
          />
        </section>

        <section className="settings-section">
          <h3>Style</h3>
          <div className="styles" role="radiogroup" aria-label="Style visuel">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={settings.style === s.id}
                className={`style-choice${settings.style === s.id ? ' is-active' : ''}`}
                data-style={s.id}
                onClick={() => update({ style: s.id })}
              >
                <span className="style-preview" aria-hidden="true">
                  <Card card={parseCard('KH')} look={s.id} />
                  <Card card={parseCard('AS')} look={s.id} />
                </span>
                <span className="style-text">
                  <strong>{s.label}</strong>
                  <small>{s.text}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3>Apparence</h3>
          <h4>Pages et panneaux</h4>
          <div className="segmented" role="radiogroup" aria-label="Thème">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={settings.theme === t.id} className={settings.theme === t.id ? 'is-active' : ''} onClick={() => update({ theme: t.id })}>
                {t.label}
              </button>
            ))}
          </div>

          <h4>Tapis</h4>
          <div className="swatches" role="radiogroup" aria-label="Tapis">
            {FELTS.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={settings.felt === f.id} className={`felt-swatch${settings.felt === f.id ? ' is-active' : ''}`} data-felt={f.id === 'auto' ? undefined : f.id} data-style={f.id === 'auto' ? settings.style : undefined} onClick={() => update({ felt: f.id })}>
                <span>{f.label}</span>
              </button>
            ))}
          </div>

          <h4>Dos de carte</h4>
          <div className="backs" role="radiogroup" aria-label="Dos de carte">
            {BACKS.map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={settings.back === b.id} className={`back-choice${settings.back === b.id ? ' is-active' : ''}`} onClick={() => update({ back: b.id })}>
                <Card card={null} back={0} motif={b.id} />
                <Card card={null} back={1} motif={b.id} />
                <span>{b.label}</span>
              </button>
            ))}
          </div>

          <Toggle checked={settings.fourColors} onChange={(v) => update({ fourColors: v })} label="Cartes 4 couleurs" hint="♠ noir, ♥ rouge, ♦ bleu, ♣ vert : plus facile à distinguer." />
          <div className="four-colors-preview" aria-hidden="true">
            {['10S', '10H', '10D', '10C'].map((s) => (
              <Card key={s} card={parseCard(s)} />
            ))}
          </div>
          <Toggle checked={settings.reducedMotion} onChange={(v) => update({ reducedMotion: v })} label="Animations réduites" />
        </section>

        <section className="settings-section">
          <h3>Sons et vibrations</h3>
          <Toggle checked={settings.sound} onChange={(v) => update({ sound: v })} label="Sons" />
          <label className="setting-range">
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              disabled={!settings.sound}
              onChange={(e) => update({ volume: Number(e.target.value) / 100 })}
              onPointerUp={() => playSound('foundation', settings.volume)}
            />
            <button type="button" className="btn btn-small" disabled={!settings.sound} onClick={() => playSound('crapette', settings.volume)}>
              Tester
            </button>
          </label>
          <Toggle
            checked={settings.vibration && canVibrate}
            onChange={(v) => update({ vibration: v })}
            label="Vibrations"
            hint={canVibrate ? 'Coup refusé, « Crapette ! », début de ton tour.' : 'Non disponibles sur cet appareil.'}
          />
        </section>

        <section className="settings-section">
          <h3>Notifications</h3>
          <Toggle checked={settings.notifications} onChange={(v) => void toggleNotifications(v)} label="« C’est ton tour »" hint={notifText} />
        </section>

        <section className="settings-section">
          <h3>Réactions</h3>
          <Toggle checked={settings.muteReactions} onChange={(v) => update({ muteReactions: v })} label="Masquer les réactions de l’adversaire" />
        </section>
      </div>
    </aside>
  );
}
