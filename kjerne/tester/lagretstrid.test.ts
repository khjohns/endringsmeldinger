/**
 * En lagret rad som strider mot brevene før den, gjør saken ikke forstått (MM-U43 punkt 6). Kommandoene
 * avviser slike brev, så testene legger raden inn i journalen utenom dem.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Journalrad, Part } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  INNLEGGET,
  inngaarIEndringsordre,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  VEDERLAG_DELVIS,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const grunnene = (s: Sak) => s.u().begrensninger.map((b) => b.grunn);

/** Raden kommandoen skriver nå, uten at den blir stående i journalen. */
function raden(s: Sak, part: Part, kommando: Data): Journalrad {
  const rad = s.send(part, kommando);
  s.journal.pop();
  return rad;
}
/** Legger raden sist i journalen, med eventuelle endringer i det brevet sier. */
const leggInn = (s: Sak, rad: Journalrad, data: Data = {}) =>
  s.journal.push({
    ...rad,
    versjon: s.journal.at(-1)!.versjon + 1,
    data: { ...rad.data, ...data },
  });

const delvis = (s: Sak) => svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS);
const aksepten = (id: string): Data => ({
  type: 'aksept',
  spor: 'vederlag',
  svar: id,
  regelversjon: KJERNE.regler.versjon,
});

function besvart(): { s: Sak; svaret: string } {
  const s = sakMedKrav();
  s.send('BH', { type: 'brev', svar: [delvis(s)] });
  return { s, svaret: s.u().spor.vederlag.gjeldendeSvar!.id };
}

describe('et brev etter at saken inngår i en endringsordre (EO-U49 punkt 12)', () => {
  it.each<[string, Part, (s: Sak, svaret: string) => Data, string]>([
    [
      'et krav',
      'TE',
      () => ({ type: 'krav', spor: 'vederlag', innhold: tilbud(130000) }),
      'en kravversjon',
    ],
    [
      'et svar',
      'BH',
      (s, svaret) => ({ type: 'revisjon', erstatter: svaret, svar: delvis(s) }),
      'et svar',
    ],
    ['en aksept', 'TE', (_, svaret) => aksepten(svaret), 'aksept'],
    ['et trekk', 'TE', () => ({ type: 'trekk', spor: 'vederlag' }), 'trekk'],
  ])('%s gjør saken ikke forstått', (_, part, kommando, hva) => {
    const { s, svaret } = besvart();
    const rad = raden(s, part, kommando(s, svaret));
    const uten = [...s.journal];
    leggInn(s, rad);
    expect(grunnene(s), 'kontroll: uten endringsordren').toEqual([]);
    s.journal.splice(0, s.journal.length, ...uten);
    inngaarIEndringsordre(s);
    expect(grunnene(s), 'kontroll: uten brevet').toEqual([]);
    leggInn(s, rad);
    expect(grunnene(s)).toContain(
      `${hva} etter at saken inngår i en endringsordre byggherren har sendt (EO-U49 punkt 12)`
    );
  });
});

describe('en aksept av et svar som er revidert etterpå (VS-U146 punkt 12)', () => {
  it.each([true, false])('gjør saken ikke forstått, godtatt før: %s', (godtatt) => {
    const { s, svaret } = besvart();
    const rad = raden(s, 'TE', aksepten(svaret));
    if (godtatt) s.send('TE', aksepten(svaret));
    s.send('BH', { type: 'revisjon', erstatter: svaret, svar: delvis(s) });
    expect(grunnene(s), 'kontroll: uten aksepten av det eldre svaret').toEqual([]);
    s.rad('TE', { utsagn: rad.data.utsagn });
    expect(grunnene(s)).toContain('en aksept av et eldre svar (VS-U146 punkt 12)');
  });
});

describe('et brev om noe som ikke lenger kan godtas eller besvares', () => {
  it('et svar på et krav etter at det er falt bort (OV-U144)', () => {
    const s = sakMedKrav();
    const rad = raden(s, 'BH', { type: 'brev', svar: [delvis(s)] });
    const uten = [...s.journal];
    leggInn(s, rad);
    expect(grunnene(s), 'kontroll: før trekket').toEqual([]);
    s.journal.splice(0, s.journal.length, ...uten);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(grunnene(s), 'kontroll: uten svaret').toEqual([]);
    leggInn(s, rad);
    expect(grunnene(s)).toContain('et svar på et krav etter at det er falt bort (OV-U144)');
  });

  it.each([
    ['avslaatt', []],
    ['paalegg_frafalt', ['en aksept av et frafall (GR-U9)']],
  ])('en aksept av et svar som senere er revidert, og som var %s (GR-U9)', (resultat, grunner) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const svaret = (r: string) =>
      svar('forhold', s.krav('forhold'), { resultat: r, grunnlag_varslet_i_tide: true });
    s.send('BH', { type: 'brev', svar: [svaret(resultat)] });
    const { id } = s.u().spor.forhold.gjeldendeSvar!;
    s.send('BH', { type: 'revisjon', erstatter: id, svar: svaret('godkjent') });
    s.rad('TE', {
      utsagn: [
        { id: randomUUID(), art: 'aksept', gjelder: id, regelversjon: KJERNE.regler.versjon },
      ],
    });
    expect(grunnene(s)).toEqual(grunner);
  });
});

describe('et utsagn som viser til noe det ikke kan gjelde', () => {
  const foresporselen = {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Forsinket levering av tegninger.',
  };

  it('en forespørsel etter punkt 33.6.2 etter et fristkrav er tillatt (VS-U163 punkt 4)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = raden(s, 'BH', foresporselen);
    s.send('TE', FRISTKRAV);
    expect(grunnene(s), 'kontroll: uten forespørselen').toEqual([]);
    s.rad('BH', { utsagn: rad.data.utsagn });
    expect(grunnene(s)).toEqual([]);
    expect(s.u().spor.frist.foresporsler[0].etterfoelgendeKrav).toEqual([]);
  });

  it('et innlegg viser til et brev, ikke til påberopelsen i det (MM-U47 punkt 2)', () => {
    const s = sak();
    const brevet = s.send('TE', PAABEROPELSE);
    const rad = raden(s, 'BH', { ...INNLEGGET, gjelder: brevet.event_id });
    const [utsagnet] = rad.data.utsagn as Data[];
    leggInn(s, rad);
    expect(grunnene(s), 'kontroll: til brevet').toEqual([]);
    s.journal.pop();
    leggInn(s, rad, { utsagn: [{ ...utsagnet, gjelder: s.krav('forhold') }] });
    expect(grunnene(s)).toContain('innlegg viser ikke til noe den kan gjelde før den');
  });

  it('begrunnelsen etter punkt 33.6.2 viser til en forespørsel (VS-U27)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = s.send('BH', foresporselen);
    const [{ id: element }] = brev.data.utsagn as [{ id: string }];
    const rad = raden(s, 'TE', {
      type: 'foresporselssvar',
      svarer_paa: [{ hendelse: brev.event_id, element, dato: '2026-10-03' }],
      utdypning: 'Ukjent.',
    });
    const [utsagnet] = rad.data.utsagn as Data[];
    leggInn(s, rad);
    expect(grunnene(s), 'kontroll: til forespørselen').toEqual([]);
    s.journal.pop();
    const [valgt] = utsagnet.svarer_paa as Data[];
    leggInn(s, rad, {
      utsagn: [{ ...utsagnet, svarer_paa: [{ ...valgt, element: s.krav('forhold') }] }],
    });
    expect(s.u().begrensninger).toContainEqual({
      hendelse: rad.event_id,
      grunn: 'Henvisningen må gjelde byggherrens forespørsel i saken med datoen den ble sendt.',
    });
  });
});

describe('et nytt svar gjelder den samme versjonen av kravet som svaret det erstatter', () => {
  it('avvises når det gjelder en tidligere versjon', () => {
    const s = sakMedKrav();
    const foerste = s.krav('vederlag');
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(130000) });
    s.send('BH', { type: 'brev', svar: [delvis(s)] });
    const revisjon = (gjelder: string) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: { ...delvis(s), gjelder },
    });
    expect(s.avvisning('BH', revisjon(foerste))).toEqual({
      regel: 'FEIL_SVARREFERANSE',
      melding: 'Revisjonen gjelder en annen versjon av kravet enn svaret den erstatter.',
    });
    expect(s.avvist('BH', revisjon(s.krav('vederlag')))).toBeNull();
  });
});
