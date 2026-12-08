/**
 * Contenu du rappel des règles : SOURCE UNIQUE pour le panneau « Règles » du jeu et pour RULES.md
 * (généré par `npm run rules:md`). Le texte s'adapte au RulesConfig de la partie en cours.
 * Les mini-démonstrations sont décrites ici sous forme de données (notation des cartes : "9S", "10H", "AS").
 */
import type { RuleId, RulesConfig } from './engine/types';

/** Identifiants des règles : ceux des messages d'erreur (RuleId) et quelques autres. */
export type ItemId = RuleId | 'materiel' | 'qui-commence' | 'mode-assiste' | 'talon-vide' | 'passer' | 'partie-nulle';

export interface DemoPile {
  readonly id: string;
  readonly label: string;
  /** Cartes de bas en haut. */
  readonly cards: readonly string[];
  /** Pile face cachée (talon) : couleur du dos. */
  readonly hidden?: 0 | 1;
  /** Seule la carte du dessus est visible (crapette). */
  readonly topOnly?: boolean;
  /** Emplacement vide marqué « A » (fondation). */
  readonly foundation?: boolean;
  /** Cartes en éventail (colonne de la maison). */
  readonly fan?: boolean;
}

export interface DemoStep {
  readonly from: string;
  readonly to: string;
  /** Coup refusé : la carte revient à sa place. */
  readonly illegal?: boolean;
  /** Petite bulle affichée pendant ce coup. */
  readonly note?: string;
}

export interface DemoSpec {
  readonly piles: readonly DemoPile[];
  readonly steps: readonly DemoStep[];
}

export interface RuleItem {
  readonly id: ItemId;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly demo?: DemoSpec;
}

export interface RuleSection {
  readonly id: string;
  readonly title: string;
  /** Afficher le plateau annoté dans cette section. */
  readonly annotatedBoard?: boolean;
  readonly items: readonly RuleItem[];
}

// ---------------------------------------------------------------------------
// Démonstrations
// ---------------------------------------------------------------------------

const DEMOS = {
  foundation: {
    piles: [
      { id: 'm1', label: 'Maison', cards: ['AS'], fan: true },
      { id: 'm2', label: 'Maison', cards: ['KH', '2S'], fan: true },
      { id: 'f', label: 'Fondation', cards: [], foundation: true },
    ],
    steps: [
      { from: 'm1', to: 'f', note: 'Un As ouvre la fondation' },
      { from: 'm2', to: 'f', note: '2♠ sur A♠ : même enseigne' },
    ],
  },
  house: {
    piles: [
      { id: 'm', label: 'Maison', cards: ['10H'], fan: true },
      { id: 'a', label: 'Carte', cards: ['9S'] },
      { id: 'b', label: 'Carte', cards: ['8S'] },
      { id: 'c', label: 'Carte', cards: ['8D'] },
    ],
    steps: [
      { from: 'a', to: 'm', note: '9♠ sur 10♥ : noir sur rouge' },
      { from: 'b', to: 'm', illegal: true, note: '8♠ sur 9♠ : même couleur, refusé' },
      { from: 'c', to: 'm', note: '8♦ sur 9♠ : rouge sur noir' },
    ],
  },
  load: {
    piles: [
      { id: 'm', label: 'Ta maison', cards: ['QC', '8H'], fan: true },
      { id: 'adv', label: 'Crapette adverse', cards: ['3C', '7H'], topOnly: true },
    ],
    steps: [{ from: 'm', to: 'adv', note: '8♥ sur 7♥ : même enseigne, valeur voisine' }],
  },
  foundationFirst: {
    piles: [
      { id: 'm1', label: 'Maison', cards: ['AD'], fan: true },
      { id: 'm2', label: 'Maison', cards: ['10H'], fan: true },
      { id: 'm3', label: 'Maison', cards: ['9S'], fan: true },
      { id: 'f', label: 'Fondation', cards: [], foundation: true },
    ],
    steps: [
      { from: 'm3', to: 'm2', illegal: true, note: 'D’abord l’As !' },
      { from: 'm1', to: 'f', note: 'L’As va sur une fondation' },
      { from: 'm3', to: 'm2', note: 'Maintenant, le 9♠ peut bouger' },
    ],
  },
  crapetteFirst: {
    piles: [
      { id: 'cr', label: 'Ta crapette', cards: ['4C', '9S'], topOnly: true },
      { id: 'm', label: 'Maison', cards: ['10H'], fan: true },
      { id: 't', label: 'Talon', cards: ['KD'], hidden: 0 },
      { id: 'r', label: 'Retournée', cards: [] },
    ],
    steps: [
      { from: 't', to: 'r', illegal: true, note: 'La crapette d’abord !' },
      { from: 'cr', to: 'm', note: 'La crapette est jouée' },
      { from: 't', to: 'r', note: 'Le talon peut être retourné' },
    ],
  },
  endTurn: {
    piles: [
      { id: 't', label: 'Talon', cards: ['2D', 'KC'], hidden: 0 },
      { id: 'r', label: 'Retournée', cards: [] },
      { id: 'd', label: 'Défausse', cards: [] },
    ],
    steps: [
      { from: 't', to: 'r', note: 'On retourne une carte' },
      { from: 'r', to: 'd', note: 'Injouable : défausse, fin du tour' },
    ],
  },
  crapetteCall: {
    piles: [
      { id: 'm1', label: 'Maison', cards: ['AC'], fan: true },
      { id: 'm2', label: 'Maison', cards: ['10H'], fan: true },
      { id: 'm3', label: 'Maison', cards: ['9S'], fan: true },
    ],
    steps: [{ from: 'm3', to: 'm2', note: 'Faute : l’As devait partir d’abord. « Crapette ! »' }],
  },
  victory: {
    piles: [
      { id: 'cr', label: 'Ta crapette', cards: ['5H'], topOnly: true },
      { id: 'm', label: 'Maison', cards: ['6S'], fan: true },
    ],
    steps: [{ from: 'cr', to: 'm', note: 'Plus aucune carte : gagné !' }],
  },
} as const satisfies Record<string, DemoSpec>;

// ---------------------------------------------------------------------------
// Contenu
// ---------------------------------------------------------------------------

export function rulesContent(rules: RulesConfig): RuleSection[] {
  const sections: RuleSection[] = [
    {
      id: 'but',
      title: 'But du jeu',
      items: [
        {
          id: 'but',
          title: 'Se débarrasser de ses cartes',
          paragraphs: [
            'Être le premier à se débarrasser de toutes les cartes de sa crapette, de son talon et de sa défausse. Pour cela, on pose ses cartes sur les fondations, dans la maison, ou chez l’adversaire.',
          ],
        },
      ],
    },
    {
      id: 'mise-en-place',
      title: 'Mise en place',
      annotatedBoard: true,
      items: [
        {
          id: 'materiel',
          title: 'Matériel',
          paragraphs: [
            'Deux jeux de 52 cartes, un par joueur : dos bleu pour le joueur 1, dos terracotta pour le joueur 2. Les cartes des deux jeux se mélangent ensuite sur la table.',
          ],
        },
        {
          id: 'mise-en-place',
          title: 'Distribution',
          paragraphs: [
            'Chaque joueur forme sa crapette (13 cartes en pile, seule celle du dessus est visible), pose 4 cartes face visible qui commencent 4 colonnes de la maison, et garde les 35 cartes restantes face cachée : c’est son talon. Sa défausse est vide au départ.',
            'Les 8 colonnes de la maison sont communes aux deux joueurs. Au centre, 8 emplacements de fondations sont vides.',
          ],
        },
        {
          id: 'qui-commence',
          title: 'Qui commence ?',
          paragraphs:
            rules.firstPlayer === 'random'
              ? ['Le premier joueur est tiré au sort.']
              : [
                  'Le joueur dont la carte visible de la crapette est la plus forte commence (l’As est la plus faible, le Roi la plus forte). En cas d’égalité, on compare les cartes de la maison colonne par colonne ; si tout est égal, on tire au sort.',
                ],
        },
      ],
    },
    {
      id: 'coups',
      title: 'Coups autorisés',
      items: [
        {
          id: 'coups-sources',
          title: 'Quelles cartes jouer ?',
          paragraphs: [
            'On déplace une seule carte à la fois, toujours celle du dessus : le dessus de sa crapette, la carte retournée de son talon, ou le dessus d’une colonne de la maison.',
            'On ne joue jamais depuis sa propre défausse, ni depuis les piles de l’adversaire. Quand on joue le dessus de sa crapette, la carte suivante se retourne toute seule.',
          ],
        },
        {
          id: 'coups-fondations',
          title: 'Les fondations',
          paragraphs: [
            'Une fondation vide reçoit un As. On y monte ensuite dans la même enseigne, de l’As jusqu’au Roi (2♠ sur A♠, puis 3♠…). Les cartes des deux jeux s’y mélangent.',
          ],
          demo: DEMOS.foundation,
        },
        {
          id: 'coups-maison',
          title: 'La maison',
          paragraphs: [
            'Dans les colonnes de la maison, on descend en alternant rouge et noir : 9♠ sur 10♥, puis 8♦ sur 9♠… Une colonne vide accepte n’importe quelle carte.',
          ],
          demo: DEMOS.house,
        },
        {
          id: 'coups-charger',
          title: 'Charger l’adversaire',
          paragraphs: rules.allowLoadOpponent
            ? [
                'On peut poser une carte sur la crapette ou sur la défausse de son adversaire si elle est de la même enseigne et d’une valeur juste au-dessus ou juste au-dessous (8♥ ou 6♥ sur 7♥). Ça l’encombre… et ça nous allège !',
              ]
            : ['Dans cette partie, il est interdit de poser des cartes chez l’adversaire.'],
          ...(rules.allowLoadOpponent ? { demo: DEMOS.load } : {}),
        },
      ],
    },
    {
      id: 'priorites',
      title: 'Priorités obligatoires',
      items: [
        {
          id: 'priorite-fondations',
          title: '1. Les fondations d’abord',
          paragraphs: [
            'Tant qu’une carte jouable (dessus de sa crapette, carte retournée, dessus d’une colonne) peut aller sur une fondation, elle doit y aller avant tout autre coup — y compris retourner le talon ou défausser. C’est surtout vrai pour les As.',
          ],
          demo: DEMOS.foundationFirst,
        },
        {
          id: 'priorite-crapette',
          title: '2. La crapette avant le talon',
          paragraphs: rules.crapetteBeforeTalon
            ? [
                'Tant que la carte du dessus de sa crapette peut être jouée quelque part (fondation, maison — même une colonne vide —, ou chez l’adversaire), on doit la jouer avant de retourner son talon, de jouer la carte retournée ou de la défausser. On peut en revanche déplacer des cartes entre les colonnes de la maison.',
                'Une carte qui peut aller sur une fondation passe toujours en premier, même avant la crapette.',
              ]
            : ['Dans cette partie, la crapette n’a pas de priorité sur le talon.'],
          ...(rules.crapetteBeforeTalon ? { demo: DEMOS.crapetteFirst } : {}),
        },
        {
          id: 'mode-assiste',
          title: rules.assistedMode ? 'Mode assisté' : 'Mode « Crapette ! »',
          paragraphs: rules.assistedMode
            ? ['Dans cette partie, un coup qui ne respecte pas ces priorités est refusé, avec une explication.']
            : ['Dans cette partie, un coup fautif est accepté… mais l’adversaire peut le signaler en criant « Crapette ! ».'],
        },
      ],
    },
    {
      id: 'fin-de-tour',
      title: 'Fin de tour',
      items: [
        {
          id: 'fin-de-tour',
          title: 'Retourner le talon',
          paragraphs: [
            'Quand on a fini ses coups, on retourne la carte du dessus de son talon. Si on peut la jouer, on la joue et on en retourne une autre. Sinon (ou si on préfère ne pas la jouer), on la pose sur sa défausse : le tour est terminé.',
          ],
          demo: DEMOS.endTurn,
        },
        {
          id: 'talon-vide',
          title: 'Talon vide',
          paragraphs: ['Quand le talon est vide, la défausse est retournée d’un bloc pour former un nouveau talon, sans être mélangée.'],
        },
        {
          id: 'passer',
          title: 'Plus rien à retourner',
          paragraphs: ['Si le talon et la défausse sont vides tous les deux, on termine son tour avec le bouton « Passer ».'],
        },
      ],
    },
    {
      id: 'crapette',
      title: '« Crapette ! »',
      items: [
        {
          id: 'crapette',
          title: 'Signaler une faute',
          paragraphs: rules.assistedMode
            ? [
                'En mode assisté, les fautes sont impossibles : les coups qui ne respectent pas les priorités sont refusés. Le bouton « Crapette ! » n’apparaît donc pas.',
                'Hors mode assisté, si l’adversaire enfreint une priorité, on peut crier « Crapette ! » avant son coup suivant : son tour s’arrête immédiatement et la main passe.',
              ]
            : [
                'Si ton adversaire enfreint une priorité, appuie sur « Crapette ! » avant qu’il ne joue son coup suivant. Si la faute est confirmée, son tour s’arrête immédiatement et la main passe ; le coup fautif reste joué, et sa carte retournée éventuelle va sur sa défausse.',
                rules.unjustifiedCallPenalty === 'blockCallsThisTurn'
                  ? 'Un appel injustifié empêche de crier « Crapette ! » jusqu’à la fin du tour.'
                  : 'Un appel injustifié n’a aucun effet.',
                rules.turnEndFaultPenalty === 'skipNextTurn'
                  ? 'Une faute commise en défaussant (ou en passant) peut être signalée avant le premier coup de l’adversaire : le fautif passe alors son prochain tour.'
                  : 'Une faute commise en défaussant (ou en passant) ne peut pas être sanctionnée : le tour est de toute façon terminé.',
                'On ne peut pas crier « Crapette ! » sur sa propre faute.',
              ],
          demo: DEMOS.crapetteCall,
        },
      ],
    },
    {
      id: 'victoire',
      title: 'Victoire',
      items: [
        {
          id: 'victoire',
          title: 'Fin de la partie',
          paragraphs: ['Le premier joueur qui a vidé sa crapette, son talon et sa défausse gagne immédiatement.'],
          demo: DEMOS.victory,
        },
        ...(rules.stalemateTurns > 0
          ? [
              {
                id: 'partie-nulle' as const,
                title: 'Partie nulle',
                paragraphs: [
                  `Si ${rules.stalemateTurns} tours de suite se passent sans aucun progrès (aucune carte posée sur une fondation, aucune crapette plus petite que jamais), la partie est déclarée nulle.`,
                ],
              },
            ]
          : []),
      ],
    },
    {
      id: 'aides',
      title: 'Annulation et indices',
      items: [
        {
          id: 'annulation',
          title: 'Annuler un coup',
          paragraphs: rules.allowUndo
            ? [
                'Pendant son tour, on peut annuler ses coups un par un (bouton « Annuler » ou Ctrl+Z). On ne peut pas annuler un coup qui a révélé une carte cachée (carte de crapette retournée, carte retournée du talon), ni revenir sur le tour précédent.',
                ...(rules.assistedMode ? [] : ['Une faute pas encore signalée peut être annulée ; une fois « Crapette ! » crié, c’est trop tard.']),
              ]
            : ['Dans cette partie, les coups ne peuvent pas être annulés.'],
        },
        {
          id: 'indices',
          title: 'Indices',
          paragraphs: rules.allowHints
            ? ['Le bouton « Indice » met en valeur un coup intéressant. Le nombre d’indices utilisés est visible de l’adversaire.']
            : ['Pas d’indices dans cette partie.'],
        },
      ],
    },
  ];
  return sections;
}

/** Section contenant une règle donnée (pour le lien « Pourquoi ? »). */
export function sectionOf(sections: readonly RuleSection[], itemId: string): RuleSection | undefined {
  return sections.find((s) => s.id === itemId || s.items.some((i) => i.id === itemId));
}

// ---------------------------------------------------------------------------
// RULES.md
// ---------------------------------------------------------------------------

const OPTIONS: readonly (readonly [keyof RulesConfig, string])[] = [
  ['assistedMode', 'Mode assisté (refus des coups fautifs) ou mode « Crapette ! ». Activé par défaut.'],
  ['crapetteBeforeTalon', 'Priorité 2 : la crapette avant le talon. Activée par défaut.'],
  ['allowLoadOpponent', 'Autorise à charger la crapette et la défausse de l’adversaire. Activé par défaut.'],
  ['unjustifiedCallPenalty', '`none` (défaut) : aucun effet ; `blockCallsThisTurn` : plus d’appel jusqu’à la fin du tour.'],
  ['turnEndFaultPenalty', '`none` (défaut) : une faute en défaussant/passant n’est pas sanctionnable ; `skipNextTurn` : le fautif passe son prochain tour.'],
  ['firstPlayer', '`highestCrapette` (défaut) : crapette la plus forte, puis maison, puis tirage ; `random` : tirage au sort.'],
  ['rematchStarter', '`loser` (défaut) : le perdant commence la revanche ; `standard` : règle de départ.'],
  ['allowUndo', 'Annulation des coups du tour en cours. Activée par défaut.'],
  ['allowHints', 'Bouton « Indice ». Activé par défaut.'],
  ['stalemateTurns', 'Nombre de tours sans progrès avant la partie nulle (40 par défaut, 0 = jamais).'],
];

const DECISIONS = [
  'Priorité 2 : la crapette est « jouable » vers n’importe quelle destination ; les déplacements maison → maison restent permis.',
  'Priorité 1 : concerne crapette, carte retournée et dessus des colonnes ; tout autre coup (y compris retourner, défausser, passer) est une faute.',
  'Fenêtre d’appel : jusqu’à l’action suivante du fautif ; faute de fin de tour non sanctionnée par défaut, variante « passe son prochain tour ».',
  'Appel justifié : le coup fautif reste joué, la carte retournée va à la défausse, la main passe.',
  'Appel injustifié : aucune pénalité par défaut, variante « plus d’appel jusqu’à la fin du tour ».',
  'Action « Passer » quand talon et défausse sont vides.',
  'Partie nulle après 40 tours sans progrès (réglable, 0 = jamais).',
  'Égalité pour commencer : cartes de maison comparées colonne par colonne, puis tirage seedé.',
  'Préréglage Classique = « Crapette ! » + annulation, sans indices.',
  'Défausses entièrement publiques (elles sont face visible).',
];

/** RULES.md, généré pour la configuration par défaut. */
export function renderRulesMarkdown(rules: RulesConfig): string {
  const out: string[] = [
    '# Règles de la Crapette',
    '',
    '> Ce fichier est généré depuis `src/rules-content.ts` (`npm run rules:md`), qui alimente aussi le rappel des règles dans le jeu.',
    '> Il décrit la configuration par défaut (préréglage Débutant) ; les variantes sont listées à la fin.',
    '',
  ];
  for (const section of rulesContent(rules)) {
    out.push(`## ${section.title}`, '');
    for (const item of section.items) {
      out.push(`### ${item.title}`, '');
      for (const p of item.paragraphs) out.push(p, '');
    }
  }
  out.push('## Variantes (`RulesConfig`)', '', '| Option | Effet |', '|---|---|');
  for (const [key, text] of OPTIONS) out.push(`| \`${key}\` | ${text} |`);
  out.push(
    '',
    '## Préréglages',
    '',
    '| Préréglage | Mode | Annulation | Indices |',
    '|---|---|---|---|',
    '| **Débutant** (par défaut) | assisté | oui | oui |',
    '| **Classique** | « Crapette ! » | oui | non |',
    '| **Strict** | « Crapette ! » | non | non |',
    '',
    '## Information visible',
    '',
    '- Tout le monde voit : les fondations, la maison, le dessus de chaque crapette, les cartes retournées, le contenu complet des défausses (elles sont face visible) et le nombre de cartes de chaque pile.',
    '- Personne ne voit : les talons et le dessous des crapettes (y compris les siens).',
    '',
    '## Choix retenus (validés le 8 décembre 2026)',
    '',
    ...DECISIONS.map((d, i) => `${i + 1}. ${d}`),
    '',
  );
  return out.join('\n');
}
