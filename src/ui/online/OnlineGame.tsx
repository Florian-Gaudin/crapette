import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useSettings } from '../../app/settings';
import { notifyIfHidden } from '../../feedback/notify';
import { playSound } from '../../feedback/sounds';
import { navigate, replaceRoute } from '../../app/router';
import { useGuestGame, useHostGame } from '../../app/session/online';
import { isHostedInAnotherTab, isTabHost } from '../../app/tabs';
import { isValidCode } from '../../network/code';
import type { HostRecord } from '../../network/host';
import { cleanName, MAX_NAME_LENGTH } from '../../network/protocol';
import { loadGuestRecord, loadHostRecord, loadPseudo, savePseudo } from '../../storage/online';
import { Board } from '../Board';
import { ConnectionBadge, guestBadge, hostBadge } from './ConnectionBadge';
import { Lobby } from './Lobby';

const goHome = () => navigate('/');

/**
 * Route #/partie/CODE. Cet onglet est l'HÔTE s'il a créé la partie (ou la reprend après un rechargement),
 * sinon l'INVITÉ. Si la partie est hébergée dans un autre onglet du même navigateur, on est l'invité.
 */
export function OnlineGame({ code }: { code: string }) {
  const [role, setRole] = useState<'pending' | 'host' | 'guest'>(() => {
    if (!loadHostRecord(code)) return 'guest';
    return isTabHost(code) ? 'host' : 'pending';
  });

  useEffect(() => {
    if (role !== 'pending') return;
    let cancelled = false;
    void isHostedInAnotherTab(code).then((elsewhere) => {
      if (!cancelled) setRole(elsewhere ? 'guest' : 'host');
    });
    return () => {
      cancelled = true;
    };
  }, [code, role]);

  if (!isValidCode(code)) {
    return <Message title="Code invalide" text="Un code de partie fait 6 caractères (lettres et chiffres)." />;
  }
  if (role === 'pending') return <Message title="Chargement…" text="" />;
  if (role === 'host') {
    return <HostLoader code={code} />;
  }
  return <GuestEntry code={code} />;
}

function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <main className="page">
      <div className="panel">
        <h1>{title}</h1>
        {text && <p>{text}</p>}
        {children}
        <button type="button" className="btn btn-primary" onClick={goHome}>
          Accueil
        </button>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------

/** Charge la sauvegarde de l'hôte une seule fois. */
function HostLoader({ code }: { code: string }) {
  const [record] = useState(() => loadHostRecord(code));
  if (!record) return <Message title="Partie introuvable" text="Cette partie n’existe plus sur cet appareil." />;
  return <HostScreen record={record} />;
}

function HostScreen({ record }: { record: HostRecord }) {
  const onCodeChanged = useCallback((next: string) => replaceRoute(`/partie/${next}`), []);
  const { snapshot, status, session, start } = useHostGame(record, onCodeChanged);
  const r = snapshot.record;
  const badge = hostBadge(status, snapshot.guestConnected, r.guest?.name ?? null);
  const { settings } = useSettings();

  // Arrivée de l'adversaire dans le lobby : son + notification si l'onglet est en arrière-plan.
  const wasConnected = useRef(snapshot.guestConnected);
  useEffect(() => {
    if (snapshot.guestConnected && !wasConnected.current && !r.game) {
      if (settings.sound) playSound('turn', settings.volume);
      if (settings.notifications) notifyIfHidden('Ton adversaire a rejoint la partie', `${r.guest?.name ?? 'Ton adversaire'} est là : lance la partie !`);
    }
    wasConnected.current = snapshot.guestConnected;
  }, [snapshot.guestConnected, r.game, r.guest?.name, settings]);

  if (!session) {
    return (
      <Lobby
        role="host"
        code={r.code}
        rules={r.rules}
        hostName={r.hostName}
        guestName={r.guest?.name ?? null}
        guestConnected={snapshot.guestConnected}
        badge={badge}
        problem={status.kind === 'failed' ? status.message : undefined}
        onStart={start}
        onLeave={goHome}
      />
    );
  }
  return <Board session={session} onExit={goHome} status={<ConnectionBadge {...badge} />} />;
}

// ---------------------------------------------------------------------------

/** Invité : il faut un pseudo avant de se connecter (pré-rempli s'il est connu). */
function GuestEntry({ code }: { code: string }) {
  const [name, setName] = useState<string | null>(() => loadGuestRecord(code)?.name ?? loadPseudo());
  const [draft, setDraft] = useState('');

  if (name) return <GuestScreen code={code} name={name} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const pseudo = cleanName(draft, 'Invité');
    savePseudo(pseudo);
    setName(pseudo);
  };
  return (
    <main className="page">
      <form className="panel setup" onSubmit={submit}>
        <h1>Rejoindre la partie {code}</h1>
        <fieldset>
          <label className="field">
            <span>Ton pseudo</span>
            <input value={draft} maxLength={MAX_NAME_LENGTH} onChange={(e) => setDraft(e.target.value)} placeholder="Ex. Marie" autoFocus required />
          </label>
        </fieldset>
        <div className="setup-actions">
          <button type="button" className="btn" onClick={goHome}>
            Accueil
          </button>
          <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
            Rejoindre
          </button>
        </div>
      </form>
    </main>
  );
}

function GuestScreen({ code, name }: { code: string; name: string }) {
  const { snapshot, status, session } = useGuestGame(code, name);
  const badge = guestBadge(status, snapshot.connected);

  if (snapshot.phase === 'refused') {
    return <Message title="Impossible de rejoindre" text={snapshot.refusal ?? 'La connexion a été refusée.'} />;
  }
  if (session) return <Board session={session} onExit={goHome} status={<ConnectionBadge {...badge} />} />;
  if (snapshot.phase === 'lobby' && snapshot.host) {
    return (
      <Lobby
        role="guest"
        code={code}
        rules={snapshot.host.rules}
        hostName={snapshot.host.name}
        guestName={name}
        guestConnected={snapshot.connected}
        badge={badge}
        problem={status.kind === 'failed' ? status.message : undefined}
        onLeave={goHome}
      />
    );
  }
  const detail = status.kind === 'reconnecting' || status.kind === 'failed' ? status.message : 'Mise en relation avec l’hôte…';
  return (
    <Message title={`Connexion à la partie ${code}`} text="">
      <p className="waiting">
        <span className="spinner" aria-hidden="true" /> {detail}
      </p>
    </Message>
  );
}
