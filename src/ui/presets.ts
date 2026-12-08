import type { PresetId } from '../engine';

/** Préréglages proposés à la création d'une partie. */
export const PRESET_INFO: readonly { readonly id: PresetId; readonly title: string; readonly text: string }[] = [
  { id: 'debutant', title: 'Débutant', text: 'Les coups fautifs sont refusés, annulation possible.' },
  { id: 'classique', title: 'Classique', text: 'Les fautes sont permises : à l’adversaire de crier « Crapette ! ».' },
  { id: 'strict', title: 'Strict', text: 'Comme Classique, sans annulation.' },
];
