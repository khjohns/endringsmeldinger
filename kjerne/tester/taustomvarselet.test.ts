/**
 * Et svar som ikke sier noe om et varsel kravet eller påberopelsen bygger på, avvises, også når
 * byggherren har gjort innsigelsen gjeldende før (VS-U146 punkt 12). Her prøves varslene etter punkt
 * 32.2, 33.4, 33.6.1, 34.1.2 og 34.1.3, og hvor innsigelsen står i svaret som gjør den gjeldende.
 */

import { describe, expect, it } from 'vitest';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { grunnerFraForholdet, preklusjonPaaberopt } from '../spor/forhold/frysing.ts';
import { ubesvarteSpoersmaal, type Vederlagssvar } from '../regler/vederlag.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, FRISTKRAV, justert, medFristen, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { kravposterI, utregningIVederlaget } from '../spor/vederlag/format.ts';
import { vederlagssak, vederlagssvaret } from './taustsaerskilt.ts';

type Sak = ReturnType<typeof sak>;

/**
 * Varselet etter § 33.4 og kravet om fristforlengelse, og med `innsigelse` byggherrens svar på
 * varselet om at det kom for sent.
 */
function fristsak(innsigelse: boolean) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const varselet = (rad.data.utsagn as Data[])[0]!.id as string;
  if (innsigelse)
    s.send('BH', {
      type: 'brev',
      svar: [svar('frist', varselet, { varslet_i_tide: false }, {}, null)],
    });
  s.send('TE', FRISTKRAV);
  return { s, varselet };
}

/** Svaret på det gjeldende kravet om fristforlengelse. */
function fristsvaret(s: Sak, vurderinger: Data) {
  const u = s.u();
  const krav = u.spor.frist.gjeldendeKrav!;
  const v = medFristen(vurderinger);
  const r = regnUtSvar(
    'frist',
    v,
    { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  return svar('frist', krav.id, v, r as Data);
}

describe('svaret på fristen', () => {
  const utenVarselet = { spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 };
  const medInnsigelsen = {
    frist_varsel_ok: true,
    vilkar_oppfylt: true,
    spesifisert_krav_ok: false,
    dager_maatte_forstaa: 3,
    dager: 20,
  };
  const dagtallene = (s: Sak) =>
    (s.u().spor.frist.gjeldendeSvar!.utregning.frister as Data[]).map((r) =>
      (r.alternativer as Data[]).map((l) => l.dager ?? null)
    );

  it('avvises når det ikke sier noe om varselet etter punkt 33.4, og godtas når det gjentar innsigelsen', () => {
    const { s } = fristsak(true);
    const svaret = (v: Data) => ({
      type: 'brev',
      svar: [svar('frist', s.u().spor.frist.gjeldendeKrav!.id, medFristen(v), {})],
    });
    expect(s.avvisning('BH', svaret(utenVarselet))).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('frist_varsel_ok: mangler (punkt 33.4)'),
    });
    s.send('BH', {
      type: 'brev',
      svar: [fristsvaret(s, { ...utenVarselet, frist_varsel_ok: false })],
    });
    const g = s.u().spor.frist.gjeldendeSvar!;
    expect(g.beslutningsgrunnlag).not.toHaveProperty('innsigelser_lest_med');
    expect(dagtallene(s)).toEqual([[0, 20]]);
  });

  it('svar uten innsigelse etter 33.6.1 uttrykkes i det nye brevet', () => {
    const { s } = fristsak(false);
    s.send('BH', { type: 'brev', svar: [fristsvaret(s, medInnsigelsen)] });
    expect(dagtallene(s)).toEqual([[3, 20]]);
    const rad = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: fristsvaret(s, {
        frist_varsel_ok: true,
        vilkar_oppfylt: true,
        spesifisert_krav_ok: true,
        dager: 20,
      }),
    });
    expect(JSON.stringify(rad.data)).toContain(
      'ingen innsigelse mot når kravet om antall dager ble spesifisert'
    );
    expect(dagtallene(s)).toEqual([[20]]);
  });

  it('nytt krav etter punkt 33.6.1 beholder det tidligere svaret som historikk (VS-U178)', () => {
    const { s } = fristsak(false);
    s.send('BH', { type: 'brev', svar: [fristsvaret(s, medInnsigelsen)] });
    const [foerste] = tidligereSvar(s.u());
    expect(foerste.standpunkt.hjemmel).toBe('33.6.1');
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] } });
    const p = s.u();
    expect(tidligereSvar(p)).toEqual([foerste]);
    expect(foerste.svar.gjelder).not.toBe(p.spor.frist.gjeldendeKrav!.id);
  });
});

describe('svaret på forholdet', () => {
  const svaret = (s: Sak, v: Data) => ({
    type: 'brev',
    svar: [svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, v)],
  });

  it('avvises når det ikke sier noe om varselet etter punkt 32.2', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvisning('BH', svaret(s, { resultat: 'godkjent' }))).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('grunnlag_varslet_i_tide: mangler (punkt 32.2)'),
    });
  });

  /** En ny versjon av påberopelsen etter et svar som godkjenner forholdet med innsigelsen. */
  const medInnsigelsen = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }));
    s.send('TE', PAABEROPELSE);
    return s;
  };

  it('som godkjenner en ny versjon av påberopelsen og sier at varselet kom for sent, påberoper preklusjonen prinsipalt, så forholdet ikke er avklart', () => {
    const s = medInnsigelsen();
    s.send('BH', svaret(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }));
    const u = s.u();
    const g = u.spor.forhold.gjeldendeSvar!;
    expect(u.forholdAvklart).toBe(false);
    expect(preklusjonPaaberopt(g)).toBe(true);
    expect(grunnerFraForholdet(g)).toEqual(['prekludert']);
  });

  it.each(['paalegg_frafalt', 'godkjent'])(
    'med resultatet %s på en ny versjon av påberopelsen avvises når det ikke sier noe om varselet, og godtas når det sier at varselet kom i tide',
    (resultat) => {
      const s = medInnsigelsen();
      expect(s.avvist('BH', svaret(s, { resultat }))).toBe('UGYLDIG_VURDERING');
      expect(s.avvist('BH', svaret(s, { resultat, grunnlag_varslet_i_tide: true }))).toBeNull();
    }
  );
});

describe('svaret på vederlaget i regelsettet', () => {
  const svaret = (rest: Partial<Vederlagssvar>): Vederlagssvar => ({
    hovedkategori: 'svikt',
    poster: [
      {
        gjelder: 'P1',
        saerskilt: 'produktivitet',
        krevd: 100,
        vurdering: 'godkjent',
        aksepterer: true,
      },
    ],
    ...rest,
  });
  const ubesvarteVarsler = (svar: Vederlagssvar) =>
    ubesvarteSpoersmaal(svar, KJERNE.regler)
      .filter((x) => x.felt === 'varslet_i_tide' || x.felt === 'saerskilt_varslet_i_tide')
      .map((x) => (x.post === null ? '34.1.2' : '34.1.3'));

  it('må ta stilling til varselet etter punkt 34.1.2 og 34.1.3', () => {
    expect(ubesvarteVarsler(svaret({}))).toEqual(['34.1.2', '34.1.3']);
  });
});

describe('svaret på vederlaget når byggherren har en innsigelse mot det særskilte varselet', () => {
  const beloepene = (s: Sak) =>
    Object.fromEntries(
      utregningIVederlaget(s.u().spor.vederlag.gjeldendeSvar!.utregning).poster.map((p) => [
        kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find((k) => k.id === p.gjelder)
          ?.saerskilt ?? 'kravposten',
        p.ledd.map((l) => l.beloep ?? null),
      ])
    );

  /** VS-U178 vilkår 2: etter innsigelsen må også den vanlige kravposten ha et svar. */
  const medSvaret = { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true };

  it('avvises når bare den vanlige kravposten mangler et svar om varselet etter punkt 34.1.3 (VS-U178)', () => {
    const s = vederlagssak(true);
    const saerskilt = { saerskilt_varslet_i_tide: true };
    expect(s.avvist('BH', vederlagssvaret(s, saerskilt))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', vederlagssvaret(s, saerskilt, medSvaret)), 'kontrollsak').toBeNull();
  });

  it('står med beløpet etter begrensningen prinsipalt', () => {
    const s = vederlagssak(true);
    s.send(
      'BH',
      vederlagssvaret(
        s,
        {
          saerskilt_varslet_i_tide: false,
          begrenset_beloep: 10000,
        },
        medSvaret
      )
    );
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag).not.toHaveProperty(
      'innsigelser_lest_med'
    );
    expect(beloepene(s)).toEqual({ kravposten: [125000], produktivitet: [10000, 20000] });
  });

  it('avvises når det ikke sier noe om varselet, men oppgir beløpet etter begrensningen, og godtas når det gjentar innsigelsen', () => {
    const s = vederlagssak(true);
    expect(s.avvist('BH', vederlagssvaret(s, { begrenset_beloep: 10000 }, medSvaret))).toBe(
      'UGYLDIG_VURDERING'
    );
    expect(
      s.avvist(
        'BH',
        vederlagssvaret(
          s,
          {
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: 10000,
          },
          medSvaret
        )
      ),
      'kontrollsak'
    ).toBeNull();
  });

  it('avvises når det ikke sier noe om varselet etter punkt 34.1.3, og godtas når det sier at varselet kom i tide', () => {
    const s = vederlagssak(true);
    expect(s.avvist('BH', vederlagssvaret(s, {}, medSvaret))).toBe('UGYLDIG_VURDERING');
    expect(
      s.avvist('BH', vederlagssvaret(s, { saerskilt_varslet_i_tide: true }, medSvaret)),
      'kontrollsak'
    ).toBeNull();
  });

  describe('forutsetningen i utkastet (#2825)', () => {
    const forSent = { saerskilt_varslet_i_tide: false, begrenset_beloep: 10000 };
    const utkastet = (
      s: Sak,
      varslene: Data,
      kravposten: Data = { aksepterer: true, vurdering: 'godkjent' }
    ) =>
      vederlagsutkastet(
        vederlagssvaret(s, varslene, kravposten).svar[0] as Svarutkast & { spor: 'vederlag' },
        s.u(),
        KJERNE.regler
      ).standpunkter;
    const forutsetningene = (lagene: ReturnType<typeof utkastet>, saerskilt: boolean, s: Sak) => {
      const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find(
        (p) => Boolean(p.saerskilt) === saerskilt
      )!;
      return lagene.find((l) => l.art === 'beloep' && l.gjelder === post.id)?.forutsetninger;
    };

    it('i utkastet gjelder beløpet for den særskilte posten hvis innsigelsen ikke fører frem, og beløpet for kravposten ikke', () => {
      const s = vederlagssak(true);
      const lagene = utkastet(s, forSent);
      expect(forutsetningene(lagene, true, s)).toEqual([{ innsigelse: '34.1.3' }]);
      expect(forutsetningene(lagene, false, s)).toEqual([]);
    });

    it('i utkastet med begge innsigelsene gjelder beløpet for kravposten bare den etter punkt 34.1.2', () => {
      const s = vederlagssak(true, true);
      const lagene = utkastet(s, { ...forSent, hovedkrav_varslet_i_tide: false });
      expect(forutsetningene(lagene, true, s)).toEqual([
        { innsigelse: '34.1.2' },
        { innsigelse: '34.1.3' },
      ]);
      expect(forutsetningene(lagene, false, s)).toEqual([{ innsigelse: '34.1.2' }]);
    });

    it('i utkastet rammer innsigelsen ikke justeringen for kravposten i laget etter den', () => {
      const s = vederlagssak(true, false, justert('Ny fundamentering'));
      const lagene = utkastet(s, forSent, {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
        vurdering: 'godkjent',
      });
      expect(lagene.find((l) => l.art === 'justering')).toMatchObject({
        besvart: true,
        iBrevet: true,
        forutsetninger: [{ innsigelse: '34.3.3' }],
      });
      expect(forutsetningene(lagene, true, s)).toEqual([{ innsigelse: '34.1.3' }]);
    });

    it('kontrollsak: uten innsigelse har utkastet ingen forutsetning for den særskilte posten', () => {
      const s = vederlagssak(false);
      const lagene = utkastet(s, {
        saerskilt_varslet_i_tide: true,
      });
      expect(forutsetningene(lagene, true, s)).toEqual([]);
    });
  });
});
