# Règles de la Crapette

> Ce fichier est généré depuis `src/rules-content.ts` (`npm run rules:md`), qui alimente aussi le rappel des règles dans le jeu.
> Il décrit la configuration par défaut (préréglage Débutant) ; les variantes sont listées à la fin.

## But du jeu

### Se débarrasser de ses cartes

Être le premier à se débarrasser de toutes les cartes de sa crapette, de son talon et de sa défausse. Pour cela, on pose ses cartes sur les fondations, dans la maison, ou chez l’adversaire.

## Mise en place

### Matériel

Deux jeux de 52 cartes, un par joueur : dos bleu pour le joueur 1, dos terracotta pour le joueur 2. Les cartes des deux jeux se mélangent ensuite sur la table.

### Distribution

Chaque joueur forme sa crapette (13 cartes en pile, seule celle du dessus est visible), pose 4 cartes face visible qui commencent 4 colonnes de la maison, et garde les 35 cartes restantes face cachée : c’est son talon. Sa défausse est vide au départ.

Les 8 colonnes de la maison sont communes aux deux joueurs. Au centre, 8 emplacements de fondations sont vides.

### Qui commence ?

Le joueur dont la carte visible de la crapette est la plus forte commence (l’As est la plus faible, le Roi la plus forte). En cas d’égalité, on compare les cartes de la maison colonne par colonne ; si tout est égal, on tire au sort.

## Coups autorisés

### Quelles cartes jouer ?

On déplace une seule carte à la fois, toujours celle du dessus : le dessus de sa crapette, la carte retournée de son talon, ou le dessus d’une colonne de la maison.

On ne joue jamais depuis sa propre défausse, ni depuis les piles de l’adversaire. Quand on joue le dessus de sa crapette, la carte suivante se retourne toute seule.

### Les fondations

Une fondation vide reçoit un As. On y monte ensuite dans la même enseigne, de l’As jusqu’au Roi (2♠ sur A♠, puis 3♠…). Les cartes des deux jeux s’y mélangent.

### La maison

Dans les colonnes de la maison, on descend en alternant rouge et noir : 9♠ sur 10♥, puis 8♦ sur 9♠… Une colonne vide accepte n’importe quelle carte.

### Charger l’adversaire

On peut poser une carte sur la crapette ou sur la défausse de son adversaire si elle est de la même enseigne et d’une valeur juste au-dessus ou juste au-dessous (8♥ ou 6♥ sur 7♥). Ça l’encombre… et ça nous allège !

## Priorités obligatoires

### 1. Les fondations d’abord

Tant qu’une carte jouable (dessus de sa crapette, carte retournée, dessus d’une colonne) peut aller sur une fondation, elle doit y aller avant tout autre coup — y compris retourner le talon ou défausser. C’est surtout vrai pour les As.

### 2. La crapette avant le talon

Tant que la carte du dessus de sa crapette peut être jouée quelque part (fondation, maison — même une colonne vide —, ou chez l’adversaire), on doit la jouer avant de retourner son talon, de jouer la carte retournée ou de la défausser. On peut en revanche déplacer des cartes entre les colonnes de la maison.

Une carte qui peut aller sur une fondation passe toujours en premier, même avant la crapette.

### Mode assisté

Dans cette partie, un coup qui ne respecte pas ces priorités est refusé, avec une explication.

## Fin de tour

### Retourner le talon

Quand on a fini ses coups, on retourne la carte du dessus de son talon. Si on peut la jouer, on la joue et on en retourne une autre. Sinon (ou si on préfère ne pas la jouer), on la pose sur sa défausse : le tour est terminé.

### Talon vide

Quand le talon est vide, la défausse est retournée d’un bloc pour former un nouveau talon, sans être mélangée.

### Plus rien à retourner

Si le talon et la défausse sont vides tous les deux, on termine son tour avec le bouton « Passer ».

## « Crapette ! »

### Signaler une faute

En mode assisté, les fautes sont impossibles : les coups qui ne respectent pas les priorités sont refusés. Le bouton « Crapette ! » n’apparaît donc pas.

Hors mode assisté, si l’adversaire enfreint une priorité, on peut crier « Crapette ! » avant son coup suivant : son tour s’arrête immédiatement et la main passe.

## Victoire

### Fin de la partie

Le premier joueur qui a vidé sa crapette, son talon et sa défausse gagne immédiatement.

### Partie nulle

Si 40 tours de suite se passent sans aucun progrès (aucune carte posée sur une fondation, aucune crapette plus petite que jamais), la partie est déclarée nulle.

## Annulation et indices

### Annuler un coup

Pendant son tour, on peut annuler ses coups un par un (bouton « Annuler » ou Ctrl+Z). On ne peut pas annuler un coup qui a révélé une carte cachée (carte de crapette retournée, carte retournée du talon), ni revenir sur le tour précédent.

### Indices

Le bouton « Indice » met en valeur un coup intéressant. Le nombre d’indices utilisés est visible de l’adversaire.

## Variantes (`RulesConfig`)

| Option | Effet |
|---|---|
| `assistedMode` | Mode assisté (refus des coups fautifs) ou mode « Crapette ! ». Activé par défaut. |
| `crapetteBeforeTalon` | Priorité 2 : la crapette avant le talon. Activée par défaut. |
| `allowLoadOpponent` | Autorise à charger la crapette et la défausse de l’adversaire. Activé par défaut. |
| `unjustifiedCallPenalty` | `none` (défaut) : aucun effet ; `blockCallsThisTurn` : plus d’appel jusqu’à la fin du tour. |
| `turnEndFaultPenalty` | `none` (défaut) : une faute en défaussant/passant n’est pas sanctionnable ; `skipNextTurn` : le fautif passe son prochain tour. |
| `firstPlayer` | `highestCrapette` (défaut) : crapette la plus forte, puis maison, puis tirage ; `random` : tirage au sort. |
| `rematchStarter` | `loser` (défaut) : le perdant commence la revanche ; `standard` : règle de départ. |
| `allowUndo` | Annulation des coups du tour en cours. Activée par défaut. |
| `allowHints` | Bouton « Indice ». Activé par défaut. |
| `stalemateTurns` | Nombre de tours sans progrès avant la partie nulle (40 par défaut, 0 = jamais). |

## Préréglages

| Préréglage | Mode | Annulation | Indices |
|---|---|---|---|
| **Débutant** (par défaut) | assisté | oui | oui |
| **Classique** | « Crapette ! » | oui | non |
| **Strict** | « Crapette ! » | non | non |

## Information visible

- Tout le monde voit : les fondations, la maison, le dessus de chaque crapette, les cartes retournées, le contenu complet des défausses (elles sont face visible) et le nombre de cartes de chaque pile.
- Personne ne voit : les talons et le dessous des crapettes (y compris les siens).

## Choix retenus (validés le 8 décembre 2026)

1. Priorité 2 : la crapette est « jouable » vers n’importe quelle destination ; les déplacements maison → maison restent permis.
2. Priorité 1 : concerne crapette, carte retournée et dessus des colonnes ; tout autre coup (y compris retourner, défausser, passer) est une faute.
3. Fenêtre d’appel : jusqu’à l’action suivante du fautif ; faute de fin de tour non sanctionnée par défaut, variante « passe son prochain tour ».
4. Appel justifié : le coup fautif reste joué, la carte retournée va à la défausse, la main passe.
5. Appel injustifié : aucune pénalité par défaut, variante « plus d’appel jusqu’à la fin du tour ».
6. Action « Passer » quand talon et défausse sont vides.
7. Partie nulle après 40 tours sans progrès (réglable, 0 = jamais).
8. Égalité pour commencer : cartes de maison comparées colonne par colonne, puis tirage seedé.
9. Préréglage Classique = « Crapette ! » + annulation, sans indices.
10. Défausses entièrement publiques (elles sont face visible).
