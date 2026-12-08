# Crapette

La **Crapette** (aussi appelée *Russian Bank*), jeu de cartes à deux joueurs, en application web :

- **en ligne** entre deux appareils, en pair-à-pair (WebRTC via PeerJS), sans aucun serveur à soi ;
- **contre l'ordinateur** (trois niveaux), sans connexion ;
- **sur le même écran** (partie locale) ;
- avec un **tutoriel** guidé et un **rappel des règles** interactif.

100 % statique : hébergé sur GitHub Pages, installable comme une application (PWA) et jouable hors ligne (sauf le jeu en ligne).

> En ligne : **https://florian-gaudin.github.io/crapette/**

## Fonctionnalités

- **Jeu en ligne** : un joueur crée une partie et partage un code de 6 caractères (lien, bouton Partager, QR code) ; l'autre la rejoint. Reconnexion automatique, reprise après rechargement de la page (hôte comme invité), indicateur de connexion.
- **Contre l'ordinateur** : niveaux facile, moyen et difficile. L'IA tourne dans un Web Worker et ne voit que ce que voit un joueur (pas de triche). Elle crie « Crapette ! » quand on commet une faute.
- **Règles configurables** : préréglages Débutant, Classique, Strict, et toutes les variantes (mode assisté ou « Crapette ! », priorités, pénalités, annulation, indices…). Voir [RULES.md](RULES.md).
- **Aides** : annulation (bouton ou `Ctrl/Cmd+Z`), indice, lien « Pourquoi ? » sur chaque coup refusé, tutoriel, rappel des règles avec mini-démonstrations animées.
- **Social** : réactions rapides (emojis et messages tout faits, pas de chat libre), revanche en un clic, score de la soirée.
- **Historique des parties** : les 200 dernières parties terminées sur l'appareil, avec statistiques (victoires, défaites, série en cours, durée moyenne) et filtre par mode.
- **Confort** : glisser-déposer et clic-clic (souris et tactile), animations légères, sons et vibrations, notification « C'est ton tour » quand l'onglet est en arrière-plan, trois styles visuels au choix (**Minuit**, sombre et épuré, par défaut ; **Salon**, feutre vert et laiton ; **Atelier**, clair et arrondi), pages claires/sombres/automatiques, 5 tapis et 5 dos de carte en option, cartes 4 couleurs, animations réduites.

## Lancer en local

Prérequis : **Node.js 22 ou plus récent** (développé avec Node 24).

```bash
npm install
npm run dev          # http://localhost:5173
```

Pour essayer sur un téléphone du même réseau : `npm run dev -- --host`, puis ouvrir l'adresse « Network » affichée.

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm test` | Tests (Vitest) : moteur, réseau, IA, tutoriel, règles |
| `npm run build` | Vérification TypeScript + build de production dans `dist/` |
| `npm run preview` | Sert le build de production (pour tester la PWA et le mode hors ligne) |
| `npm run rules:md` | Régénère `RULES.md` depuis `src/rules-content.ts` |

Le jeu en ligne a besoin d'internet, même en local : la mise en relation passe par le serveur public de PeerJS.

## Déployer sur GitHub Pages

Le workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) teste, construit et publie le site **à chaque push sur `main`**.

1. Créer le dépôt `Crapette` sur GitHub et y pousser le code sur la branche `main`.
2. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Le premier déploiement démarre au push suivant (ou via **Actions → Déploiement GitHub Pages → Run workflow**).

Le sous-chemin `/<nom-du-dépôt>/` (ici `/crapette/` : la casse du nom du dépôt compte) est calculé automatiquement par le workflow (variable `BASE_PATH`) ; il est pris en compte partout, y compris dans le manifeste de la PWA (`start_url`, `scope`). Le routage par hash (`/#/partie/ABC234`) évite les erreurs 404 de GitHub Pages.

### Utiliser son propre serveur PeerJS (facultatif)

Par défaut, la mise en relation utilise le serveur public gratuit de PeerJS. Pour en utiliser un autre (par exemple un [PeerServer](https://github.com/peers/peerjs-server) à soi), définir ces variables **au moment du build** (dans un fichier `.env.local`, ou dans l'étape « Build » du workflow) :

| Variable | Exemple | Rôle |
|---|---|---|
| `VITE_PEER_HOST` | `peer.exemple.fr` | Hôte du serveur PeerJS |
| `VITE_PEER_PORT` | `443` | Port (443 par défaut) |
| `VITE_PEER_PATH` | `/` | Chemin du serveur |
| `VITE_PEER_SECURE` | `true` | `false` pour un serveur sans HTTPS |
| `VITE_PEER_KEY` | `peerjs` | Clé d'API, si le serveur en demande une |
| `VITE_ICE_SERVERS` | `[{"urls":"stun:stun.exemple.fr:3478"}]` | Serveurs STUN/TURN (JSON) |

Ajouter un serveur **TURN** dans `VITE_ICE_SERVERS` permet de jouer depuis les réseaux qui bloquent les connexions directes (voir les limites ci-dessous).

## Architecture

```
src/
  engine/        Moteur de jeu PUR (ni React, ni réseau) : règles, réducteur, vue par joueur
  ai/            IA (3 niveaux), évaluation, indice ; s'exécute dans un Web Worker
  network/       Protocole versionné, logique hôte/invité, adaptateur PeerJS
  app/           Sessions de jeu (locale, en ligne, IA), routeur, réglages, PWA
  ui/            Composants React : plateau, cartes (SVG), lobby, règles, tutoriel, réglages
  feedback/      Sons (Web Audio), vibrations, notifications
  storage/       Sauvegardes localStorage (expiration après 7 jours)
  rules-content.ts   Texte des règles : source du panneau « Règles » et de RULES.md
```

Principes :

- **Le moteur est pur et déterministe** : `applyAction(état, action)` renvoie un nouvel état ; le mélange est seedé, une partie se rejoue à l'identique.
- **L'hôte fait autorité** : il détient l'état complet, valide chaque action avec le moteur et envoie à l'invité sa **vue** (cartes cachées retirées). L'invité n'envoie que des intentions.
- **Les règles ne lisent que l'information visible** : l'hôte, l'invité, l'indice et l'IA valident les coups avec exactement le même code.
- **Le plateau ne connaît pas le mode de jeu** : il reçoit une « session » (vue, joueur qui agit, envoi d'actions), fournie par la partie locale, le réseau ou l'IA.

## Sons, images et polices

- **Sons** : générés à la volée avec la Web Audio API (oscillateurs et bruit filtré). Aucun fichier audio, donc aucune licence tierce.
- **Cartes, icônes et dos de carte** : dessinés en SVG pour ce projet ; aucune image protégée, aucun design de jeu existant reproduit.
- **Polices** : Inter, Space Grotesk, Fraunces et Outfit, sous licence SIL Open Font License 1.1, embarquées via les paquets @fontsource (servies par le site lui-même, disponibles hors ligne).

## Limites connues

- **L'hôte détient l'état complet de la partie.** Un joueur techniquement averti pourrait voir les cartes cachées depuis la console de son navigateur. C'est acceptable pour une partie entre amis. (L'invité, lui, ne reçoit jamais les cartes cachées.)
- **Connexion directe uniquement (STUN publics).** Sur certains réseaux restrictifs (réseaux d'entreprise, certains partages de connexion 4G), la connexion entre les deux appareils peut échouer : le jeu affiche alors un message et propose de changer de réseau. Un serveur TURN (voir plus haut) lèverait cette limite.
- **Dépendance au serveur de signalisation public de PeerJS** : gratuit, sans garantie de disponibilité. Il ne stocke rien et ne voit pas passer les données de jeu. Il peut être remplacé par son propre serveur (voir plus haut).
- **La partie en ligne vit dans le navigateur de l'hôte.** Si l'hôte ferme l'onglet, la partie est en pause ; elle reprend quand il rouvre le lien (même navigateur), à condition de revenir dans les 7 jours.
- **Notifications système** : sur iPhone/iPad, elles ne sont disponibles que si le jeu est installé sur l'écran d'accueil (iOS 16.4 et plus). Ailleurs, si elles sont refusées, seul le titre de l'onglet clignote.
- **Orientation** : une fois installée, l'application s'ouvre en mode paysage (le navigateur reste utilisable en portrait).
- **Sauvegardes locales** : elles sont propres au navigateur (vider les données du site efface les parties et le score de la soirée).
- `npm audit` signale des alertes modérées dans des dépendances de **développement** de Workbox (génération du service worker au build) ; elles ne sont pas incluses dans le site publié.

## Tests

`npm test` lance environ 140 tests, dont :

- distribution (104 cartes, aucune perdue ou dupliquée), chaque coup légal et illégal, priorités obligatoires, « Crapette ! » justifié et injustifié, recyclage du talon, victoire, partie nulle, annulation ;
- aucune carte cachée ne fuit dans la vue d'un joueur ni sur le réseau ;
- l'invariant « 104 cartes » vérifié à chaque action sur des parties complètes ;
- protocole, reconnexion, refus d'un troisième appareil, score et réactions (avec un faux réseau en mémoire) ;
- 100 parties IA contre IA : aucun coup illégal, toutes se terminent ; l'indice est toujours légal ;
- le tutoriel se joue jusqu'au bout en suivant ses propres conseils ;
- `RULES.md` reste synchronisé avec le texte affiché dans le jeu.
