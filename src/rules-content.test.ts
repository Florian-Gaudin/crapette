import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, parseCard as c, PRESETS, type RuleId } from './engine';
import { renderRulesMarkdown, rulesContent, sectionOf } from './rules-content';

describe('contenu des règles', () => {
  it('RULES.md est à jour (régénérer avec « npm run rules:md »)', async () => {
    await expect(renderRulesMarkdown(DEFAULT_RULES)).toMatchFileSnapshot('../RULES.md');
  });

  it('chaque règle citée par un message d’erreur existe dans le rappel', () => {
    const ids: RuleId[] = [
      'but',
      'mise-en-place',
      'coups-sources',
      'coups-fondations',
      'coups-maison',
      'coups-charger',
      'priorite-fondations',
      'priorite-crapette',
      'fin-de-tour',
      'crapette',
      'victoire',
      'annulation',
      'indices',
    ];
    const sections = rulesContent(DEFAULT_RULES);
    for (const id of ids) expect(sectionOf(sections, id), id).toBeDefined();
  });

  it('le texte s’adapte aux options', () => {
    const text = (rules = DEFAULT_RULES) => JSON.stringify(rulesContent(rules));
    expect(text()).toContain('Mode assisté');
    expect(text(PRESETS.classique)).toContain('Mode « Crapette ! »');
    expect(text(PRESETS.strict)).toContain('ne peuvent pas être annulés');
    expect(text({ ...DEFAULT_RULES, allowLoadOpponent: false })).toContain('interdit de poser des cartes chez l’adversaire');
    expect(text({ ...DEFAULT_RULES, stalemateTurns: 0 })).not.toContain('Partie nulle');
  });

  it('les cartes des démonstrations sont bien écrites', () => {
    for (const section of rulesContent(DEFAULT_RULES)) {
      for (const item of section.items) {
        if (!item.demo) continue;
        const ids = new Set(item.demo.piles.map((p) => p.id));
        for (const pile of item.demo.piles) for (const card of pile.cards) expect(() => c(card)).not.toThrow();
        for (const step of item.demo.steps) {
          expect(ids.has(step.from), `${item.id} : ${step.from}`).toBe(true);
          expect(ids.has(step.to), `${item.id} : ${step.to}`).toBe(true);
        }
      }
    }
  });
});
