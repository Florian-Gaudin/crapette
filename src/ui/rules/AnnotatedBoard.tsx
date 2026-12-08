import { useState, type ReactNode } from 'react';
import { parseCard } from '../../engine';
import { Card } from '../Card';
import { EmptySlot } from '../Pile';

type Zone = 'adversaire' | 'maison' | 'fondations' | 'crapette' | 'talon' | 'retournee' | 'defausse';

const ZONES: Readonly<Record<Zone, { readonly label: string; readonly text: string }>> = {
  crapette: {
    label: 'Crapette',
    text: 'Ta crapette : 13 cartes au départ, seule celle du dessus est visible. C’est elle qu’il faut vider en priorité.',
  },
  talon: { label: 'Talon', text: 'Ton talon : tes cartes face cachée. En fin de tour, tu en retournes une.' },
  retournee: {
    label: 'Carte retournée',
    text: 'La carte retournée de ton talon : joue-la si tu peux ; sinon, pose-la sur ta défausse, ce qui termine ton tour.',
  },
  defausse: {
    label: 'Défausse',
    text: 'Ta défausse : les cartes du talon que tu n’as pas jouées. Elle redevient ton talon quand celui-ci est vide. On ne joue jamais depuis sa défausse.',
  },
  maison: { label: 'Maison', text: 'La maison : 8 colonnes communes aux deux joueurs. On y descend en alternant rouge et noir.' },
  fondations: { label: 'Fondations', text: 'Les fondations : 8 piles communes, de l’As au Roi dans la même enseigne.' },
  adversaire: {
    label: 'Adversaire',
    text: 'Le jeu de ton adversaire : tu peux charger sa crapette et sa défausse avec une carte de même enseigne et de valeur voisine.',
  },
};

const card = (s: string) => <Card card={parseCard(s)} />;

function ZoneButton({ id, active, onSelect, className, children }: { id: Zone; active: boolean; onSelect: (z: Zone) => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" className={`annot-zone${active ? ' is-active' : ''}${className ? ` ${className}` : ''}`} onClick={() => onSelect(id)} aria-pressed={active}>
      <span className="annot-label">{ZONES[id].label}</span>
      <span className="annot-cards">{children}</span>
    </button>
  );
}

/** Plateau schématique dont chaque zone, cliquable, explique son rôle. */
export function AnnotatedBoard() {
  const [zone, setZone] = useState<Zone>('crapette');

  return (
    <div className="annot">
      <div className="annot-board">
        <ZoneButton id="adversaire" active={zone === 'adversaire'} onSelect={setZone} className="annot-top">
          <Card card={parseCard('7H@1')} />
          <Card card={null} back={1} />
          <EmptySlot />
        </ZoneButton>
        <div className="annot-center">
          <ZoneButton id="maison" active={zone === 'maison'} onSelect={setZone}>
            <span className="annot-fan">
              {card('KS')}
              {card('QH')}
            </span>
            <span className="annot-fan">{card('9D@1')}</span>
          </ZoneButton>
          <ZoneButton id="fondations" active={zone === 'fondations'} onSelect={setZone}>
            {card('AC')}
            <EmptySlot icon="A" />
          </ZoneButton>
        </div>
        <div className="annot-bottom">
          <ZoneButton id="crapette" active={zone === 'crapette'} onSelect={setZone}>{card('5S')}</ZoneButton>
          <ZoneButton id="talon" active={zone === 'talon'} onSelect={setZone}>
            <Card card={null} back={0} />
          </ZoneButton>
          <ZoneButton id="retournee" active={zone === 'retournee'} onSelect={setZone}>{card('JD')}</ZoneButton>
          <ZoneButton id="defausse" active={zone === 'defausse'} onSelect={setZone}>{card('3C')}</ZoneButton>
        </div>
      </div>
      <p className="annot-text" aria-live="polite">
        <strong>{ZONES[zone].label} :</strong> {ZONES[zone].text.replace(/^[^:]+ : /, '')}
      </p>
    </div>
  );
}
