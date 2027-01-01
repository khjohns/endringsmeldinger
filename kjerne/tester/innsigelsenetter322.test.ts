/**
 * Byggherrens innsigelse mot varselet etter punkt 32.2: hva de mener om varselet, i hvilke kategorier
 * de kan gjøre den, og sammen med hvilke svar (VS-U146 punkt 12 og 14, VS-U166 og VS-U167).
 */

import { describe, expect, it } from 'vitest';
import { KATEGORIER, type Hovedkategori, type Underkategori } from '../format/koder.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { forholdsskjema } from '../spor/forhold/kommando.ts';
import { MENER_OM_VARSELET, type MenerOmVarselet, type Part } from '../typer.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, KLAR_OVER, MOTTATT, PAABEROPELSE, sak, svar, tilbud } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Kategori = [Hovedkategori, Underkategori];

const KATEGORIENE = Object.entries(KATEGORIER).flatMap(([h, under]) =>
  under.map((u): Kategori => [h as Hovedkategori, u])
);
const PAALEGG: Kategori = ['endring', 'irregulaer_endring'];
const MYNDIGHET: Kategori = ['endring', 'lovendring_gjenstand'];
const SVIKT: Kategori = ['svikt', 'medvirkning'];
/** GR-U18: pålegget er byggherrens eget. */
const BYGGHERRENS_EGNE = [
  'irregulaer_endring',
  'valg_av_loesning',
  'samordning',
  'svar_paa_varsel',
];

function paaberopt([hovedkategori, underkategori]: Kategori): Sak {
  const s = sak();
  const datoen =
    underkategori === 'endringsordre'
      ? { endringsordre: 'EO-3' }
      : hovedkategori === 'endring'
        ? MOTTATT
        : KLAR_OVER;
  s.send('TE', { ...PAABEROPELSE, innhold: { hovedkategori, underkategori, ...datoen } });
  return s;
}

const omForholdet = (s: Sak, vurderinger: Data) =>
  svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, vurderinger);

function svaret(s: Sak, vurderinger: Data): [Part, Data] {
  const forrige = s.u().spor.forhold.gjeldendeSvar;
  return forrige
    ? ['BH', { type: 'revisjon', erstatter: forrige.id, svar: omForholdet(s, vurderinger) }]
    : ['BH', { type: 'brev', svar: [omForholdet(s, vurderinger)] }];
}

const innsigelse = (resultat: string, mener?: MenerOmVarselet): Data => ({
  resultat,
  grunnlag_varslet_i_tide: false,
  ...(mener ? { mener_om_varselet: mener } : {}),
});

const omVarselet = (s: Sak) =>
  s.u().spor.forhold.gjeldendeSvar!.standpunkter.find((p) => p.art === 'rettidighet');

describe('innsigelsen etter punkt 32.2 (VS-U167)', () => {
  it.each(KATEGORIENE.flatMap((k) => MENER_OM_VARSELET.map((m) => [...k, m] as const)))(
    'kan gjøres i %s/%s når byggherren mener «%s»',
    (h, u, mener) => {
      const s = paaberopt([h, u]);
      s.send(...svaret(s, innsigelse('godkjent', mener)));
      expect(omVarselet(s)).toMatchObject({ iTide: false, mener });
      expect(s.u()).toMatchObject({ forholdAvklart: false, endringsordre: null });
    }
  );

  it('er at varselet kom for sent når svaret ikke sier noe annet', () => {
    const s = paaberopt(PAALEGG);
    s.send(...svaret(s, innsigelse('avslaatt')));
    expect(omVarselet(s)).toMatchObject({ iTide: false, mener: 'for_sent' });
  });

  it('gjør svaret på vederlaget i samme brev subsidiært når forholdet er svikt', () => {
    const s = paaberopt(SVIKT);
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(125000),
      utdypning: 'Pelingen.',
    });
    s.send(...svaret(s, innsigelse('godkjent', 'mangler')));
    expect(s.u().spor.vederlag.subsidiaer).toEqual(['prekludert']);
  });
});

describe('hva byggherren mener om varselet (VS-U146 punkt 14)', () => {
  it('avvises uten en innsigelse, og godtas med en', () => {
    const s = paaberopt(PAALEGG);
    const uten = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
    expect(s.avvist(...svaret(s, { ...uten, mener_om_varselet: 'mangler' }))).toBe(
      'UGYLDIG_VURDERING'
    );
    expect(s.avvist(...svaret(s, uten))).toBeNull();
    expect(s.avvist(...svaret(s, innsigelse('godkjent', 'mangler')))).toBeNull();
  });

  it('avvises når verdien er ukjent', () => {
    const s = paaberopt(PAALEGG);
    const ukjent = { ...innsigelse('godkjent'), mener_om_varselet: 'feil_form' };
    expect(s.avvist(...svaret(s, ukjent))).toBe('UGYLDIG_VURDERING');
  });
});

describe('svaret på om forholdet ble varslet i tide (VS-U146 punkt 12)', () => {
  it('må gis der punkt 32.2 krever varsel, og er ellers valgfritt', () => {
    const paalegg = paaberopt(PAALEGG);
    expect(paalegg.avvist(...svaret(paalegg, { resultat: 'godkjent' }))).toBe('UGYLDIG_VURDERING');
    const svikt = paaberopt(SVIKT);
    expect(svikt.avvist(...svaret(svikt, { resultat: 'godkjent' }))).toBeNull();
  });

  it.each([
    [PAALEGG, [{ spoersmaal: 'grunnlag_varslet_i_tide' }], []],
    [SVIKT, [], [{ spoersmaal: 'grunnlag_varslet_i_tide' }]],
  ])('stilles i skjemaet for %s', (kategori, ubesvart, valgfri) => {
    const s = paaberopt(kategori);
    const utkast = omForholdet(s, { resultat: 'godkjent' }) as Svarutkast;
    const lag = forholdsskjema(utkast, s.u(), KJERNE.regler);
    expect(lag.stilt).toContainEqual({ spoersmaal: 'grunnlag_varslet_i_tide' });
    expect(lag).toMatchObject({ ubesvart, valgfri });
  });
});

describe('frafallet av pålegget sammen med innsigelsen (VS-U167)', () => {
  it.each(KATEGORIER.endring.map((u) => [u]))('for %s følger GR-U18', (u) => {
    const s = paaberopt(['endring', u]);
    const egen = BYGGHERRENS_EGNE.includes(u);
    expect(s.avvist(...svaret(s, innsigelse('paalegg_frafalt')))).toBe(
      egen ? null : 'UGYLDIG_VURDERING'
    );
  });

  it('avklarer ikke forholdet, og kan godtas uten at saken avsluttes', () => {
    const s = paaberopt(PAALEGG);
    s.send(...svaret(s, innsigelse('paalegg_frafalt', 'mangler')));
    expect(s.u()).toMatchObject({ frafalt: false, forholdAvklart: false });
    s.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().preklusjonGodtatt).toBe(true);
    expect(avsluttetAvTe(s.u())).toBeFalsy();
  });
});

describe('nytt standpunkt etter en innsigelse i saken (VS-U178)', () => {
  it.each([
    [PAALEGG, { resultat: 'godkjent', grunnlag_varslet_i_tide: true }],
    [MYNDIGHET, { resultat: 'godkjent', grunnlag_varslet_i_tide: true }],
    [SVIKT, { resultat: 'godkjent', grunnlag_varslet_i_tide: true }],
  ])('for %s med %o', (kategori, uten) => {
    const s = paaberopt(kategori);
    s.send(...svaret(s, innsigelse('godkjent', 'mangler')));
    expect(s.avvist(...svaret(s, { resultat: 'godkjent' }))).toBe('UGYLDIG_VURDERING');
    expect(omVarselet(s)).toMatchObject({ iTide: false });
    s.send(...svaret(s, uten));
    expect(omVarselet(s)).toMatchObject({ iTide: true });
    expect(s.u().forholdAvklart).toBe(true);
  });

  it('er ikke nevnt når byggherren ikke har hatt en innsigelse', () => {
    const s = paaberopt(SVIKT);
    s.send(...svaret(s, { resultat: 'avslaatt' }));
    s.send(...svaret(s, { resultat: 'godkjent' }));
    expect(omVarselet(s)).toBeUndefined();
  });
});
