import { isRed, onCard, rankWithArticle, theCard } from './deck';
import type { Card, Rank, RuleError, RuleErrorCode, RuleId } from './types';

/** Contexte facultatif pour personnaliser un message (carte jouée, carte visée). */
export interface ErrorContext {
  readonly card?: Card | null;
  readonly onto?: Card | null;
}

const RULE_OF: Readonly<Record<RuleErrorCode, RuleId>> = {
  GAME_OVER: 'victoire',
  NOT_YOUR_TURN: 'fin-de-tour',
  INVALID_ACTION: 'coups-sources',
  EMPTY_SOURCE: 'coups-sources',
  SAME_PILE: 'coups-maison',
  FOUNDATION_NEEDS_ACE: 'coups-fondations',
  FOUNDATION_MISMATCH: 'coups-fondations',
  FOUNDATION_FULL: 'coups-fondations',
  HOUSE_MISMATCH: 'coups-maison',
  LOAD_DISABLED: 'coups-charger',
  LOAD_EMPTY: 'coups-charger',
  LOAD_MISMATCH: 'coups-charger',
  ALREADY_DRAWN: 'fin-de-tour',
  TALON_EMPTY: 'fin-de-tour',
  NO_DRAWN_CARD: 'fin-de-tour',
  CANNOT_PASS: 'fin-de-tour',
  FOUNDATION_FIRST: 'priorite-fondations',
  CRAPETTE_FIRST: 'priorite-crapette',
  CALL_DISABLED: 'crapette',
  CALL_BLOCKED: 'crapette',
  UNDO_DISABLED: 'annulation',
  NOTHING_TO_UNDO: 'annulation',
  HINTS_DISABLED: 'indices',
};

function houseMismatch(onto: Card | null | undefined): string {
  if (!onto) return 'Dans la maison, on descend en alternant rouge et noir.';
  if (onto.rank === 1) return 'Dans la maison, on ne peut rien poser sur un As.';
  const wanted = `${rankWithArticle((onto.rank - 1) as Rank)} ${isRed(onto.suit) ? 'noir' : 'rouge'}`;
  const where = onCard(onto);
  return `${where.charAt(0).toUpperCase()}${where.slice(1)}, il faut ${wanted} : dans la maison, on descend en alternant rouge et noir.`;
}

function foundationMismatch(onto: Card | null | undefined): string {
  if (!onto) return 'Sur une fondation, on monte dans la même enseigne, de l’As au Roi.';
  const next = { ...onto, rank: (onto.rank + 1) as Rank };
  return `Sur cette fondation, il faut ${theCard(next)} : on monte dans la même enseigne, de l’As au Roi.`;
}

function message(code: RuleErrorCode, ctx: ErrorContext): string {
  switch (code) {
    case 'GAME_OVER':
      return 'La partie est terminée.';
    case 'NOT_YOUR_TURN':
      return 'Ce n’est pas ton tour.';
    case 'INVALID_ACTION':
      return 'Ce coup n’existe pas.';
    case 'EMPTY_SOURCE':
      return 'Il n’y a pas de carte à jouer à cet endroit.';
    case 'SAME_PILE':
      return 'La carte est déjà sur cette colonne.';
    case 'FOUNDATION_NEEDS_ACE':
      return 'Une fondation vide ne peut recevoir qu’un As.';
    case 'FOUNDATION_MISMATCH':
      return foundationMismatch(ctx.onto);
    case 'FOUNDATION_FULL':
      return 'Cette fondation est complète : elle s’arrête au Roi.';
    case 'HOUSE_MISMATCH':
      return houseMismatch(ctx.onto);
    case 'LOAD_DISABLED':
      return 'Charger l’adversaire est désactivé dans les règles de cette partie.';
    case 'LOAD_EMPTY':
      return 'Cette pile adverse est vide : on ne peut pas la charger.';
    case 'LOAD_MISMATCH':
      return ctx.onto
        ? `Pour charger l’adversaire ${onCard(ctx.onto)}, il faut la même enseigne et une valeur juste au-dessus ou juste au-dessous.`
        : 'Pour charger l’adversaire, il faut la même enseigne et une valeur juste au-dessus ou juste au-dessous.';
    case 'ALREADY_DRAWN':
      return 'Tu as déjà retourné une carte du talon : joue-la ou pose-la sur ta défausse.';
    case 'TALON_EMPTY':
      return 'Ton talon et ta défausse sont vides : il n’y a plus rien à retourner, tu peux passer.';
    case 'NO_DRAWN_CARD':
      return 'Retourne d’abord une carte de ton talon.';
    case 'CANNOT_PASS':
      return 'Tu ne peux passer que lorsque ton talon et ta défausse sont vides.';
    case 'FOUNDATION_FIRST':
      return 'Une carte peut aller sur une fondation : elle doit être jouée en premier.';
    case 'CRAPETTE_FIRST':
      return 'La carte de ta crapette peut être jouée : elle passe avant le talon.';
    case 'CALL_DISABLED':
      return 'En mode assisté, les fautes sont refusées automatiquement : pas besoin de crier « Crapette ! ».';
    case 'CALL_BLOCKED':
      return 'Tu as crié « Crapette ! » à tort : plus d’appel possible jusqu’à la fin du tour.';
    case 'UNDO_DISABLED':
      return 'L’annulation est désactivée dans les règles de cette partie.';
    case 'NOTHING_TO_UNDO':
      return 'Rien à annuler : une carte a été révélée ou ton tour vient de commencer.';
    case 'HINTS_DISABLED':
      return 'Les indices sont désactivés dans les règles de cette partie.';
  }
}

export function ruleError(code: RuleErrorCode, ctx: ErrorContext = {}): RuleError {
  return { code, message: message(code, ctx), ruleId: RULE_OF[code] };
}
