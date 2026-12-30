/** #3541. VS-U168, VS-U146 nr. 12, GR-U34 nr. 14, GFK-U54. */
import { expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { faltBortIAapenSak, sakslinjen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { FRIST_FULLT, FRISTKRAV, PAABEROPELSE, svar, vederlagskrav } from './brevsak.ts';
import { FAST, forhold, godta, paaberopt, tekst } from './omleggingsforloep.ts';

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

// OV-U148 spørsmål 39 og 46, VS-U146 punkt 16 og 20. Svaret på varselet gjenoppliver
// ikke kravet. GFK-U54 behandler verdien som ukjent til det er sendt et nytt krav.
it.each(['godtatt innsigelse', 'trukket påberopelse'])(
  'svar for seg på varselet etter 34.1.2 i et bortfalt krav etter %s',
  (handling) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    const id = s.krav('vederlag');
    forhold(s, innsigelse);
    const brev = {
      type: 'brev',
      svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
    };
    if (handling === 'trukket påberopelse') {
      s.send('TE', { type: 'trekk', spor: 'forhold' });
      expect(s.avvist('BH', brev)).toBe('SAK_AVSLUTTET');
      return;
    }
    godta(s, 'forhold');
    expect(s.u().bortfall[id]).toMatchObject({ spor: 'forhold', art: 'godtatt_innsigelse' });
    expect(s.avvisning('BH', brev)).toBeNull();
    s.send('BH', brev);
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.bortfalt.vederlag.svarPaaVarsler.at(-1)?.gjelder).toBe(id);
    expect(u.spor.vederlag.gjeldendeKrav).toBeNull();
    expect(faltBortIAapenSak(u, 'vederlag')).toBe(true);
  }
);
