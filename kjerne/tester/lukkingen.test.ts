/**
 * Lukkingen når TE godtar et svar som påberoper at forholdet er varslet for sent (#2426). Etter
 * HF-U35 punkt 10 og HF-U37 avgjør det subsidiære standpunktet til forholdet om saken lukkes:
 *
 * - Avslår byggherren forholdet subsidiært, er aksepten også en aksept av avslaget, og saken
 *   lukkes etter HF-U35 punkt 9 (HF-U37).
 * - Godkjenner byggherren forholdet subsidiært, gir aksepten enighet om preklusjonen. Enigheten om
 *   vederlag og frist får ingen virkning (GR-U34 punkt 12), men saken lukkes ikke, og den kan tas
 *   med i en endringsordre (HF-U35 punkt 10, MM-U62).
 */

import { enighetenVises } from '../utledning/slikdenvises.ts';
import { describe, expect, it } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { dokumenterI } from '../format/leser.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { kanInngaaIEo } from '../utledning/predikater.ts';
import { forlengelseneISaken } from '../spor/frist/utledning.ts';
import { avsluttetAvTe, enighetensVirkning, sakenErAapen } from '../utledning/predikater.ts';
import { varLukketFoer, forseringKanVelges, saksbetegnelse } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { finn, somForloep } from './brukerforloep.ts';
import { medKravpostIder, type Handling } from './klient.ts';
import { kjoer } from './kjoerer.ts';
import {
  type Data,
  FRIST_FULLT,
  VEDERLAG_DELVIS,
  medFristen,
  sak,
  sakMedKrav,
  svar,
  FRISTKRAV,
  INNLEGGET,
  inngaarIEndringsordre,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Sporet = 'forhold' | 'vederlag' | 'frist';

const utregnet = (s: Sak, spor: Sporet, v: Data) => {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const paaberopelse = u.spor.forhold.gjeldendeKrav;
  v = medKravpostIder(v, krav);
  return svar(
    spor,
    krav.id,
    v,
    regnUtSvar(spor, medFristen(v), { krav, paaberopelse }, KJERNE.regler)
  );
};

const godtar = (s: Sak, spor: Sporet) =>
  s.send('TE', {
    type: 'aksept',
    spor,
    svar: s.u().spor[spor].gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });

const PREKLUSJON_OG_GODKJENT = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
const PREKLUSJON_OG_AVSLAG = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };

/**
 * Byggherren svarer på alle tre sporene og godkjenner fristen fullt, så enigheten i fristen er
 * registrert (GR-U7). TE godtar svarene på vederlag og forholdet.
 */
function godtattSvar(forholdet: Data): Sak {
  const s = sakMedKrav();
  s.send('BH', {
    type: 'brev',
    svar: [
      utregnet(s, 'forhold', forholdet),
      utregnet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      utregnet(s, 'frist', FRIST_FULLT[0]),
    ],
  });
  godtar(s, 'vederlag');
  godtar(s, 'forhold');
  return s;
}

describe('TE godtar et svar som påberoper at forholdet er varslet for sent (HF-U35, HF-U37)', () => {
  it('HF-U35 punkt 10: med forholdet godkjent subsidiært lukkes saken ikke, og den kan tas med i en endringsordre', () => {
    const s = godtattSvar(PREKLUSJON_OG_GODKJENT);
    const u = s.u();
    expect(u.spor.forhold.enighet, 'forutsetning: aksepten er registrert').not.toBeNull();
    expect(u.preklusjonGodtatt).toBe(true);
    expect(u.forholdAvvist).toBe(false);
    expect(avsluttetAvTe(u)).toBe(false);
    expect(saksbetegnelse(u)).toBeNull();
    // MM-U62 E5, HF-U37: EO-U49 punkt 8 sperrer ikke.
    expect(kanInngaaIEo(u)).toBe(true);
    // Kravene er falt bort (VS-U146 punkt 12), og et nytt avvises ikke som i en avsluttet sak.
    expect(s.avvisning('TE', FRISTKRAV)).toBeNull();
  });

  it('godtas innsigelsen etter punkt 32.2, faller kravene bort, og enigheten om vederlag og frist har ikke noe å gjelde (VS-U146 punkt 12)', () => {
    const u = godtattSvar(PREKLUSJON_OG_GODKJENT).u();
    for (const spor of ['vederlag', 'frist'] as const) {
      expect(u.spor[spor].gjeldendeKrav).toBeNull();
      expect(enighetensVirkning(u, spor)).toBeNull();
    }
    expect(forlengelseneISaken(u, new Set())).toEqual({ tattMed: [], ikkeTattMed: [] });
  });

  it('HF-U37: med forholdet avslått subsidiært er aksepten også en aksept av avslaget, og saken lukkes', () => {
    const s = godtattSvar(PREKLUSJON_OG_AVSLAG);
    const u = s.u();
    expect(u.forholdAvvist).toBe(true);
    expect(u.preklusjonGodtatt).toBe(true);
    expect(avsluttetAvTe(u)).toBe(true);
    expect(saksbetegnelse(u)).toBe('avslaget_paa_forholdet_godtatt');
    expect(kanInngaaIEo(u)).toBe(false);
    expect(u.spor.vederlag.enighet, 'enigheten faller bort med kravet').toBeNull();
    expect(enighetenVises(u, 'vederlag')).toBe('uten_virkning');
    expect(s.avvisning('TE', { type: 'trekk', spor: 'frist' })?.regel).toBe('SAK_AVSLUTTET');
  });

  it('FO-U1: etter at TE har godtatt preklusjonen av forholdet, kan TE ikke velge forsering for dagene preklusjonen avslår', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        utregnet(s, 'forhold', PREKLUSJON_OG_GODKJENT),
        utregnet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }),
      ],
    });
    expect(forseringKanVelges(s.u()), 'kontroll: før aksepten').toBe(true);
    godtar(s, 'forhold');
    expect(s.u().preklusjonGodtatt, 'forutsetning').toBe(true);
    expect(forseringKanVelges(s.u())).toBe(false);
  });

  it('kontrollsak: uten aksept av svaret på forholdet er saken åpen og enighetene virksomme etter forholdet', () => {
    const s = sakMedKrav();
    s.send('BH', {
      type: 'brev',
      svar: [
        utregnet(s, 'forhold', PREKLUSJON_OG_GODKJENT),
        utregnet(s, 'vederlag', VEDERLAG_DELVIS[0]),
      ],
    });
    godtar(s, 'vederlag');
    const u = s.u();
    expect(u.preklusjonGodtatt).toBe(false);
    expect(u.forholdAvvist).toBe(false);
    expect(enighetensVirkning(u, 'vederlag')).toBe('betinget');
  });
});

describe('Lukkingen ved et sendt brev (MM-U50, GR-U27, #2523)', () => {
  const forloep = somForloep(finn('BF-02D'));
  const forhistorie = forloep.steg.slice(0, -2);
  const aksept = forloep.steg.at(-2)!;
  const korrigering = forloep.steg.at(-1)!;
  const trekk: Handling = { handling: 'trekk', spor: 'forhold' };

  // MM-U68: etter trekket avvises korrigeringen, så brevet etter trekket er et innlegg.
  const innlegg: Handling = { handling: 'innlegg', part: 'TE', gjelder: 'D-trekk', navn: 'D5' };
  it.each([
    {
      lukking: 'godtatt avslag',
      steg: aksept,
      etter: { ...korrigering, navn: 'D5', dato: '2026-09-19' },
    },
    { lukking: 'trekk av påberopelsen', steg: { ...trekk, navn: 'D-trekk' }, etter: innlegg },
  ])('leser journalen før dokumentet ved $lukking', async ({ steg, etter }) => {
    const k = await kjoer(
      {
        ...forloep,
        steg: [...forhistorie, korrigering, steg, etter],
        kontroller: [],
      },
      minnebane()
    );
    const u = await k.utledning();
    const dokumenter = [...dokumenterI(u.journal)];
    const brevFoer = dokumenter.at(-3)!;
    const brevetSomLukket = dokumenter.at(-2)!;
    const brevEtter = dokumenter.at(-1)!;

    expect(avsluttetAvTe(u), 'forutsetning: saken er lukket').toBe(true);
    expect(varLukketFoer(u, brevFoer.id)).toBe(false);
    expect(varLukketFoer(u, brevetSomLukket.id)).toBe(false);
    expect(varLukketFoer(u, brevEtter.id)).toBe(true);
    expect(varLukketFoer(u, 'ukjent dokument')).toBe(false);
  });

  it('en sak som inngår i en endringsordre, er lukket, og byggherren kan ikke svare på nytt (EO-U49 punkt 12)', () => {
    const s = sakMedKrav();
    const godkjent = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
    s.send('BH', { type: 'brev', svar: [utregnet(s, 'forhold', godkjent)] });
    const revisjonen = () => handlinger(s.u(), 'BH').some((h) => h.startsWith('revidere:'));
    expect([sakenErAapen(s.u()), revisjonen()]).toEqual([true, true]);
    inngaarIEndringsordre(s);
    expect([sakenErAapen(s.u()), revisjonen()]).toEqual([false, false]);
    const paaberopelsen = [...dokumenterI(s.u().journal)][0]!.id;
    const innlegget = s.send('TE', { ...INNLEGGET, gjelder: paaberopelsen });
    expect(varLukketFoer(s.u(), innlegget.event_id)).toBe(true);
    expect(varLukketFoer(s.u(), paaberopelsen)).toBe(false);
  });
});
