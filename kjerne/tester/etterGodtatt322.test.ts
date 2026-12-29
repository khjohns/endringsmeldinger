/** #3541. VS-U168, VS-U146 nr. 12, GR-U34 nr. 14, GFK-U54. */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, PAABEROPELSE, svar } from './brevsak.ts';
import { forhold, godta, paaberopt, tekst } from './omleggingsforloep.ts';

const innsigelse = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
const p2 = { ...PAABEROPELSE, utdypning: 'Pålegget gjelder også pelingen.' };
const fristsvar = (krav: string) => svar('frist', krav, ...FRIST_FULLT);

it.each([false, true])(
  'godtatt 32.2 feller kravet på 20 dager, også ved revisjon = %s',
  (revisjon) => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    const k1 = s.krav('frist');
    forhold(s, innsigelse);
    const brev = { type: 'brev', svar: [fristsvar(k1)] };
    if (revisjon) s.send('BH', brev);
    const kommando = revisjon
      ? { type: 'revisjon', erstatter: s.u().spor.frist.gjeldendeSvar!.id, svar: fristsvar(k1) }
      : brev;
    expect(s.avvisning('BH', kommando)).toBeNull();
    const aksept = godta(s, 'forhold');
    expect(tekst(aksept)).toMatch(/Kravet om fristforlengelse.*faller bort/);
    expect(s.u().spor.frist.gjeldendeKrav).toBeNull();
    expect(s.u().bortfall[k1]).toMatchObject({ art: 'godtatt_innsigelse' });
    const foer = structuredClone(s.journal);
    expect(s.avvisning('BH', kommando)).toMatchObject({
      regel: 'INGEN_KRAV',
      melding: expect.stringMatching(/32\.2.*falt bort/),
    });
    expect(s.journal).toEqual(foer);
    s.send('TE', FRISTKRAV);
    const k2 = s.krav('frist');
    expect(k2).not.toBe(k1);
    const sendt = s.send('BH', { type: 'brev', svar: [fristsvar(k2)] });
    expect(tekst(sendt)).toContain('forholdet gir grunnlag for kravet');
    const u = utledJournal(structuredClone(s.journal), KJERNE);
    expect(u.begrensninger).toEqual([]);
    expect(u.svar[u.spor.frist.gjeldendeSvar!.id]!.forholdssvaret).toBeNull();
    expect(u.spor.frist.subsidiaer).toEqual([]);
    expect(sakslinjen(u).frist.svar_betinget).toBe('ubesvart');
  }
);

it('ved ny påberopelse før aksept kan TE ikke godta innsigelsen mot den gamle, og K1 står', () => {
  const s = paaberopt();
  s.send('TE', FRISTKRAV);
  const k1 = s.krav('frist');
  forhold(s, innsigelse);
  const aksept = {
    type: 'aksept',
    spor: 'forhold',
    svar: s.u().spor.forhold.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  };
  expect(s.avvisning('TE', aksept)).toBeNull();
  s.send('TE', p2);
  const foer = structuredClone(s.journal);
  expect(s.avvist('TE', aksept)).toBe('IKKE_GJELDENDE_SVAR');
  expect(s.journal).toEqual(foer);
  expect(s.krav('frist')).toBe(k1);
  const sendt = s.send('BH', { type: 'brev', svar: [fristsvar(k1)] });
  expect(tekst(sendt)).toContain('forholdet gir grunnlag for kravet');
  const u = utledJournal(structuredClone(s.journal), KJERNE);
  expect(u.begrensninger).toEqual([]);
  expect(u.svar[u.spor.frist.gjeldendeSvar!.id]!.forholdssvaret).toBeNull();
  expect(u.spor.frist.subsidiaer).toEqual([]);
  expect(sakslinjen(u).frist.svar_betinget).toBe('ubesvart');
});
