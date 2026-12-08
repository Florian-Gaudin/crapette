import { useEffect, useRef } from 'react';
import { other } from '../engine';
import type { GameSession } from '../app/session/types';
import { useSettings } from '../app/settings';
import { notifyIfHidden, vibrate } from './notify';
import { playSound, type SoundName } from './sounds';

/**
 * Sons, vibrations et notifications d'une partie, selon les réglages du joueur :
 * carte posée, fondation, coup refusé, « Crapette ! », début de tour, victoire, défaite, réaction.
 */
export function useGameFeedback(session: GameSession): void {
  const { settings } = useSettings();
  const { view, mode } = session;
  // Le joueur « local » : soi-même en ligne et contre l'IA ; personne en particulier en partie locale.
  const me = session.addressAsYou ?? (mode === 'local' ? null : view.me);
  const latest = useRef({ settings, view, me, session });
  latest.current = { settings, view, me, session };

  const sound = (name: SoundName) => {
    const s = latest.current.settings;
    if (s.sound) playSound(name, s.volume);
  };
  const buzz = (pattern: number | number[]) => {
    if (latest.current.settings.vibration) vibrate(pattern);
  };

  // Événements de jeu.
  const events = session.events;
  useEffect(() => {
    const { me: you, view: v, settings: s } = latest.current;
    let played: SoundName | null = null;
    const prefer = (name: SoundName) => {
      // Un seul son par lot d'événements : le plus marquant l'emporte.
      const rank: SoundName[] = ['place', 'turn', 'foundation', 'refused', 'crapette', 'defeat', 'victory'];
      if (played === null || rank.indexOf(name) > rank.indexOf(played)) played = name;
    };
    for (const e of events.list) {
      switch (e.type) {
        case 'MOVED':
          prefer(e.to.zone === 'foundation' ? 'foundation' : 'place');
          break;
        case 'DRAWN':
        case 'DISCARDED':
          prefer('place');
          break;
        case 'CRAPETTE_CALLED':
          prefer(e.justified ? 'crapette' : 'refused');
          if (e.justified) buzz([60, 40, 60]);
          break;
        case 'TURN_STARTED':
          if (you === null || e.player === you) {
            prefer('turn');
            if (you !== null) {
              buzz(30);
              if (s.notifications) notifyIfHidden('À toi de jouer !', `${v.players[other(e.player)].name} a terminé son tour.`);
            }
          }
          break;
        case 'GAME_WON':
          prefer(you === null || e.winner === you ? 'victory' : 'defeat');
          if (you !== null && s.notifications) {
            notifyIfHidden(e.winner === you ? 'Tu as gagné !' : 'Partie terminée', `${v.players[e.winner].name} a vidé toutes ses cartes.`);
          }
          break;
        default:
          break;
      }
    }
    if (played) sound(played);
    // Seul le nonce déclenche l'effet.
  }, [events.nonce]);

  // Coup refusé.
  const rejection = session.rejection;
  useEffect(() => {
    if (!rejection) return;
    sound('refused');
    buzz(40);
  }, [rejection?.nonce]);

  // Réaction de l'adversaire.
  const reaction = session.reactions?.last;
  useEffect(() => {
    const { me: you, settings: s } = latest.current;
    if (!reaction || reaction.from === you || s.muteReactions) return;
    sound('reaction');
  }, [reaction?.nonce]);

  // Revanche proposée par l'adversaire.
  const theirs = session.rematchState?.theirs === true && session.rematchState.mine === false;
  useEffect(() => {
    const { me: you, view: v, settings: s } = latest.current;
    if (theirs && you !== null && s.notifications) notifyIfHidden('Revanche ?', `${v.players[other(you)].name} propose une revanche.`);
  }, [theirs]);
}
