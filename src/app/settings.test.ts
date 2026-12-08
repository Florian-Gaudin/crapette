import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, migrateSettings, resolveBack } from './settings';

describe('réglages', () => {
  it('Minuit est le style par défaut', () => {
    expect(DEFAULT_SETTINGS.style).toBe('minuit');
    expect(migrateSettings(null).style).toBe('minuit');
  });

  it("d'anciens réglages gardent leurs préférences mais reprennent tapis et dos du style", () => {
    const old = { theme: 'dark', felt: 'bordeaux', back: 'chevrons', fourColors: true } as never;
    const s = migrateSettings(old);
    expect(s).toMatchObject({ v: 2, style: 'minuit', theme: 'dark', felt: 'auto', back: 'auto', fourColors: true });
  });

  it('des réglages récents sont conservés, les valeurs inconnues remplacées', () => {
    expect(migrateSettings({ ...DEFAULT_SETTINGS, style: 'salon', felt: 'bois', back: 'vagues' })).toMatchObject({ style: 'salon', felt: 'bois', back: 'vagues' });
    expect(migrateSettings({ ...DEFAULT_SETTINGS, style: 'néon' as never, felt: 'rose' as never })).toMatchObject({ style: 'minuit', felt: 'auto' });
  });

  it('le dos « selon le style » dépend du style choisi', () => {
    expect(resolveBack({ ...DEFAULT_SETTINGS, style: 'minuit' })).toBe('points');
    expect(resolveBack({ ...DEFAULT_SETTINGS, style: 'salon' })).toBe('losanges');
    expect(resolveBack({ ...DEFAULT_SETTINGS, style: 'atelier' })).toBe('vagues');
    expect(resolveBack({ ...DEFAULT_SETTINGS, style: 'atelier', back: 'lignes' })).toBe('lignes');
  });
});
