/**
 * Sons courts et discrets, synthétisés avec la Web Audio API : aucun fichier audio, donc
 * aucune question de droits. Les navigateurs interdisent le son avant une première interaction :
 * le contexte audio n'est créé qu'après le premier clic, toucher ou appui sur une touche.
 */

export type SoundName = 'place' | 'foundation' | 'refused' | 'crapette' | 'turn' | 'victory' | 'defeat' | 'reaction';

let ctx: AudioContext | null = null;
let unlocked = false;

/** À appeler une fois au démarrage : le son sera permis après la première interaction. */
export function installAudioUnlock(): void {
  const unlock = () => {
    unlocked = true;
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      ctx = null;
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

interface Note {
  readonly freq: number;
  /** Début, en secondes après le déclenchement. */
  readonly at: number;
  readonly dur: number;
  readonly type?: OscillatorType;
  readonly gain?: number;
  /** Fréquence d'arrivée (glissando). */
  readonly to?: number;
}

function tone(audio: AudioContext, out: AudioNode, n: Note): void {
  const t0 = audio.currentTime + n.at;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = n.type ?? 'sine';
  osc.frequency.setValueAtTime(n.freq, t0);
  if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.dur);
  // Attaque très courte puis décroissance : un son doux, sans clic.
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(n.gain ?? 0.3, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
  osc.connect(g).connect(out);
  osc.start(t0);
  osc.stop(t0 + n.dur + 0.02);
}

/** Petit bruit filtré : le « tac » d'une carte posée. */
function click(audio: AudioContext, out: AudioNode, gain: number): void {
  const length = Math.floor(audio.sampleRate * 0.05);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  filter.Q.value = 0.9;
  const g = audio.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(out);
  src.start();
}

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;

/** Joue un son (sans effet si le son est coupé ou si l'utilisateur n'a pas encore interagi). */
export function playSound(name: SoundName, volume: number): void {
  if (!unlocked || !ctx || volume <= 0) return;
  const audio = ctx;
  const out = audio.createGain();
  out.gain.value = volume;
  out.connect(audio.destination);
  switch (name) {
    case 'place':
      click(audio, out, 0.9);
      break;
    case 'foundation':
      click(audio, out, 0.6);
      tone(audio, out, { freq: E5, at: 0, dur: 0.12, gain: 0.18 });
      tone(audio, out, { freq: G5 * 1.5, at: 0.06, dur: 0.2, gain: 0.14 });
      break;
    case 'refused':
      tone(audio, out, { freq: 180, at: 0, dur: 0.16, type: 'square', gain: 0.06, to: 130 });
      break;
    case 'crapette':
      tone(audio, out, { freq: C5, at: 0, dur: 0.12, type: 'triangle', gain: 0.25 });
      tone(audio, out, { freq: E5, at: 0.09, dur: 0.12, type: 'triangle', gain: 0.25 });
      tone(audio, out, { freq: G5, at: 0.18, dur: 0.25, type: 'triangle', gain: 0.25 });
      break;
    case 'turn':
      tone(audio, out, { freq: 880, at: 0, dur: 0.22, gain: 0.12 });
      break;
    case 'victory':
      [C5, E5, G5, C6].forEach((f, i) => tone(audio, out, { freq: f, at: i * 0.11, dur: i === 3 ? 0.5 : 0.16, type: 'triangle', gain: 0.22 }));
      break;
    case 'defeat':
      [G5, 622.25, C5].forEach((f, i) => tone(audio, out, { freq: f, at: i * 0.18, dur: i === 2 ? 0.5 : 0.22, gain: 0.16 }));
      break;
    case 'reaction':
      tone(audio, out, { freq: 1200, at: 0, dur: 0.08, gain: 0.08, to: 1500 });
      break;
  }
}
