/**
 * Det skjemaene for svaret avgjør selv, mot det kjernen leser av samme journal (#2763). Hvert
 * antatt avvik har en test som viser hva skjemaet og kjernen gir, med kilden for hva som er riktig.
 *
 * Avvikene 1, 3 og 4b er rettet, og testene med #2763 i navnet viser at skjemaet gir det kjernen
 * gir, med en kontrollsak som skiller seg i én verdi.
 */

import { describe, expect, it } from 'vitest';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { fristeneIKravetStrider } from '#kjerne/spor/frist/kommando.ts';
import { tidligereSvar } from '#kjerne/utledning/visning.ts';
import {
  type Data,
  fastSum,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
} from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { varseletSvaretPaa } from '#lib/kjernesak/vederlagskrav.ts';
import {
  fristkravet,
  manglerIFristkravet,
  nyFristpost,
  startvalg,
  type Fristkravvalg,
} from '../fristkrav';
import {
  somNyttSvar,
  tomtVarselsvar,
  valgFraSvaret,
  vederlagssvaret,
  varselsvaret,
} from '../kommandoer';
import type { SvarOmVarselet } from '../forholdssvar';
import { sisteKunnskapsdatoen } from '../lesing';
import { FRISTKRAV } from '../tekster';

type Sak = ReturnType<typeof sak>;

/** Svaret på varselet etter § 33.4 med innsigelsen, eller en revisjon av svaret `erstatter`. */
const innsigelsen = (varsel: string, erstatter?: string) =>
  erstatter
    ? {
        type: 'revisjon',
        erstatter,
        svar: svar('frist', varsel, { varslet_i_tide: false }, {}, null),
      }
    : { type: 'brev', svar: [svar('frist', varsel, { varslet_i_tide: false }, {}, null)] };

/** Forholdet i brev 1 og varselet etter § 33.4 fra løsningen i brev 2. */
function medFristvarselet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  return { s, varsel: s.u().spor.frist.varsler['33.4']!.id };
}

describe('1. innsigelsen mot varselet etter punkt 33.4 som står før et nytt svar på varselet (VS-U96 punkt 7 og 33, OV-U123)', () => {
  it('forutsetningen: et svar bare på varselet kan ikke gis når kravet bygger på det (VS-U163 punkt 2), så innsigelsen i et svar på kravet står aldri før et svar på varselet (VS-U96 punkt 33)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
      utdypning: 'Fire uker.',
    });
    const u = s.u();
    const krav = u.spor.frist.gjeldendeKrav!;
    const v = medFristen({
      frist_varsel_ok: false,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    });
    const r = regnUtSvar(
      'frist',
      v,
      { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    s.send('BH', { type: 'brev', svar: [svar('frist', krav.id, v, r as unknown as Data, null)] });
    expect(handlinger(s.u(), 'BH').filter((h) => h.includes(varsel))).toEqual([]);
    expect(s.avvisning('BH', innsigelsen(varsel))?.regel).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });
});

describe('2. standpunktet som sendes når byggherren ikke har valgt (VS-U146 punkt 12)', () => {
  it('skjemaet gjentar ikke innsigelsen av seg selv, og når byggherren gjentar den, beholder kjernen begge svarene (VS-U178)', () => {
    const { s, varsel } = medFristvarselet();
    const s1 = s.send('BH', innsigelsen(varsel)).event_id;
    const kommandoenMed = (omVarselet: SvarOmVarselet | null) =>
      varselsvaret(
        { ...tomtVarselsvar(), omVarselet },
        varseletSvaretPaa(s.u(), varsel)!,
        KJERNE.regler
      );
    const uten = kommandoenMed(null) as unknown as { svar: Data };
    expect(uten.svar.vurderinger).toEqual({});
    expect(s.avvisning('BH', uten as unknown as Data)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varselet.varslet_i_tide: mangler'),
    });
    const kommandoen = kommandoenMed('for_sent');
    expect(kommandoen).toMatchObject({
      type: 'revisjon',
      svar: { vurderinger: { varslet_i_tide: false } },
    });
    const s2 = s.send('BH', kommandoen as Data).event_id;
    expect(tidligereSvar(s.u())).toMatchObject(
      [s1, s2].map((dokument) => ({ dokument, standpunkt: { hjemmel: '33.4', iTide: false } }))
    );
  });

  it('kjernen godtar ikke et svar på varselet uten standpunkt, så det finnes ingen taus kommando å gjøre om (VS-U96 punkt 32)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', innsigelsen(varsel));
    const forrige = s.u().spor.frist.svarPaaVarsler[0]!.id;
    expect(
      s.avvisning('BH', {
        type: 'revisjon',
        erstatter: forrige,
        svar: svar('frist', varsel, {}, {}, null),
      })
    ).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varselet.varslet_i_tide: mangler'),
    });
  });
});

describe('#2763 2: standpunktet til varselet for en kravpost når byggherren ikke har valgt, i svaret på kravet (VS-U146 punkt 12)', () => {
  /** Kravposten P1 etter regningsarbeid, og svaret S1 som gjør gjeldende at varselet etter § 34.4 kom for sent. */
  function medInnsigelsen() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
      ],
    });
    s.send('TE', vederlagskrav([{ beskrivelse: 'Arbeid', oppgjoersform: 'regningsarbeid' }]));
    const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            kravposter: [
              {
                gjelder: post.id,
                aksepterer: true,
                varslet_i_tide: false,
                mener_om_varselet: 'for_sent',
              },
            ],
          },
          { resultat: 'godkjent', godkjent_beloep: 0 }
        ),
      ],
    });
    return { s, post };
  }
  /** Kommandoen skjemaet bygger for et nytt svar med valget om varselet, som `Vederlagssvar`. */
  const nyttSvar = (s: Sak, omVarselet?: SvarOmVarselet) => {
    const u = s.u();
    const valg = valgFraSvaret(
      u.spor.vederlag.gjeldendeSvar!,
      u.spor.vederlag.gjeldendeKrav!,
      new Set()
    );
    if (omVarselet) valg.poster.P1 = { ...valg.poster.P1!, omVarselet };
    const brev = vederlagssvaret(valg, u, KJERNE.regler, [])!;
    return somNyttSvar(brev, valg.erstatter) as unknown as { type: 'revisjon'; svar: Data };
  };
  const varseletIKommandoen = (k: { svar: Data }) =>
    ((k.svar.vurderinger as Data).kravposter as Data[])[0]!.varslet_i_tide;

  it('skjemaet gjentar ikke innsigelsen av seg selv, og kjernen avviser svaret til byggherren har tatt stilling (VS-U178)', () => {
    const { s } = medInnsigelsen();
    const uten = nyttSvar(s);
    expect(varseletIKommandoen(uten)).toBeUndefined();
    expect(s.avvisning('BH', uten)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('varslet_i_tide: mangler'),
    });
    const gjentatt = nyttSvar(s, 'for_sent');
    expect(varseletIKommandoen(gjentatt)).toBe(false);
    expect(s.avvisning('BH', gjentatt)).toBeNull();
    const utenInnsigelse = nyttSvar(s, 'ingen');
    expect(varseletIKommandoen(utenInnsigelse)).toBe(true);
    expect(s.avvisning('BH', utenInnsigelse)).toBeNull();
  });
});

describe('3. kunnskapsdatoen svaret leses med (VS-U86 punkt 15, U-8 og U-9 i BF-48)', () => {
  const kravet = (dato: string) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          ...fastSum('Forstyrrelser', 40000),
          saerskilt: 'produktivitet',
          varsler: [{ hjemmel: '34.1.3', kravet: true, klar_over_utgiftene: dato }],
        },
      ],
    },
  });
  const nyDato = (s: Sak, dato: string) => ({
    type: 'kunnskapsdato',
    gjelder: handlinger(s.u(), 'TE')
      .find((h) => h.startsWith('oppgi_kunnskapsdato:'))!
      .slice('oppgi_kunnskapsdato:'.length),
    klar_over_utgiftene: dato,
  });

  /** Kravet 3.10 oppgir 20.9, og totalentreprenøren oppgir 28.9 i et brev 4.10. */
  function medToDatoer() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', kravet('2026-09-20'));
    const opplysningen = nyDato(s, '2026-09-28');
    s.send('TE', opplysningen);
    return { s, varsel: opplysningen.gjelder };
  }

  /** Datoen kjernen leser svaret med. */
  function kjernensDato(s: Sak): string | null {
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            hovedkrav_varslet_i_tide: true,
            kravposter: [
              {
                gjelder: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id,
                aksepterer: true,
                vurdering: 'godkjent',
                godkjent_beloep: 40000,
                saerskilt_varslet_i_tide: false,
                saerskilt_mener_om_varselet: 'for_sent',
                begrenset_beloep: 10000,
              },
            ],
          },
          { resultat: 'delvis_godkjent', godkjent_beloep: 10000 },
          null
        ),
      ],
    });
    const u = s.u();
    const id = u.svar[u.spor.vederlag.gjeldendeSvar!.id]!.kunnskapsdato;
    return u.kunnskapsdatoer.find((o) => o.id === id)?.dato ?? null;
  }

  it('svaret leses med totalentreprenørens siste opplysning, som skjemaet viser (VS-U146 punkt 17)', () => {
    const { s, varsel } = medToDatoer();
    expect(sisteKunnskapsdatoen(s.u(), varsel)?.dato).toBe('2026-09-28');
    expect(kjernensDato(s)).toBe('2026-09-28');
  });
});

describe('4. fristene som kan stå i et fristkrav (VS-U88 punkt 12)', () => {
  /** Et fristkrav med to frister som ikke er registrert, med navnene `navnene`. */
  const valgene = (navnene: string[]): Fristkravvalg => ({
    bygger: null,
    hva: 'krav',
    bokstav: 'a',
    frister: navnene.map((navn) => ({
      ...nyFristpost(),
      frist: 'annen',
      nummer: '7',
      navn,
      dager: '10',
    })),
    begrunnelse: 'Fire uker.',
    grunnB: '',
    forbehold: '',
  });
  const prov = (v: Fristkravvalg) => {
    const { s } = medFristvarselet();
    return {
      skjemaet: manglerIFristkravet(v, 'fk', (p) => p.navn),
      kjernen: s.avvisning('TE', fristkravet(v) as Data),
    };
  };

  const markert = (m: ReturnType<typeof manglerIFristkravet>, v: Fristkravvalg) =>
    m.map((x) => [v.frister.findIndex((p) => p.noekkel === x.post), x.felt, x.ved]);

  it('to frister som ikke er registrert, med samme nummer og navn: skjemaet markerer navnet i den siste, og kjernen avviser kravet', () => {
    const v = valgene(['Sluttfristen', ' Sluttfristen ']);
    const { skjemaet, kjernen } = prov(v);
    expect(markert(skjemaet, v)).toEqual([
      [1, `fk-navn-${v.frister[1]!.noekkel}`, FRISTKRAV.sammeNavn],
    ]);
    expect(kjernen).toEqual({
      regel: 'FRISTENE',
      melding: 'Kravversjonen har fristen 7 Sluttfristen to ganger.',
    });
  });

  /** Valgene for en ny kravversjon etter et krav med «7 Sluttfristen», og en ny rad med `navn`. */
  function nyVersjon(navn: string) {
    const { s } = medFristvarselet();
    s.send('TE', fristkravet(valgene(['Sluttfristen'])) as Data);
    const v = { ...startvalg(s.u()), begrunnelse: 'Fire uker.' };
    v.frister.push({ ...nyFristpost(), frist: 'annen', nummer: '7', navn, dager: '5' });
    return { s, v };
  }

  it('en ny frist med samme nummer og navn som fristen totalentreprenøren trekker: skjemaet markerer navnet i den nye, og kjernen avviser kravet', () => {
    const { s, v } = nyVersjon('Sluttfristen');
    v.frister[0]!.trukket = true;
    expect(
      markert(
        manglerIFristkravet(v, 'fk', (p) => p.navn),
        v
      )
    ).toEqual([[1, `fk-navn-${v.frister[1]!.noekkel}`, FRISTKRAV.sammeNavn]]);
    expect(s.avvisning('TE', fristkravet(v) as Data)).toEqual({
      regel: 'FRISTENE',
      melding: 'Kravversjonen både tar med og trekker fristen 7 Sluttfristen.',
    });
  });

  /** Skjemaet med kjernens avvisning av fristene, som `Fristkrav` gir det. */
  const medKjernen = (s: Sak, v: Fristkravvalg) =>
    manglerIFristkravet(
      v,
      'fk',
      (p) => p.navn,
      null,
      fristeneIKravetStrider(fristkravet(v) as { innhold: Data }, s.u())
    );

  it('#2763 4b: fristen fra forrige versjon får nytt navn, og en ny frist får det gamle: skjemaet markerer navnet i den nye, og kjernen avviser kravet (KA-U79)', () => {
    const { s, v } = nyVersjon('Sluttfristen');
    v.frister[0]!.navn = 'Delfristen';
    expect(markert(medKjernen(s, v), v)).toEqual([
      [1, `fk-navn-${v.frister[1]!.noekkel}`, FRISTKRAV.harStaattFoer],
    ]);
    expect(s.avvisning('TE', fristkravet(v) as Data)).toEqual({
      regel: 'FRISTENE',
      melding: 'Kravversjonen har fristen 7 Sluttfristen to ganger.',
    });
  });

  it('#2763 4b, kontrollsak: med et tredje navn i den nye fristen godtar både skjemaet og kjernen kravet', () => {
    const { s, v } = nyVersjon('Milepælen');
    v.frister[0]!.navn = 'Delfristen';
    expect({
      skjemaet: medKjernen(s, v),
      kjernen: s.avvisning('TE', fristkravet(v) as Data),
    }).toEqual({ skjemaet: [], kjernen: null });
  });

  it('en avvisning skjemaet alt har markert, gir ikke en mangel til i raden', () => {
    const { s, v } = nyVersjon('Sluttfristen');
    v.frister[0]!.trukket = true;
    expect(markert(medKjernen(s, v), v)).toEqual([
      [1, `fk-navn-${v.frister[1]!.noekkel}`, FRISTKRAV.sammeNavn],
    ]);
  });

  it('en mangel i et annet felt i raden tar ikke bort markeringen av navnet', () => {
    const { s, v } = nyVersjon('Sluttfristen');
    v.frister[0]!.navn = 'Delfristen';
    v.frister[1]!.dager = '';
    expect(markert(medKjernen(s, v), v)).toEqual([
      [1, `fk-dager-${v.frister[1]!.noekkel}`, FRISTKRAV.manglerDager],
      [1, `fk-navn-${v.frister[1]!.noekkel}`, FRISTKRAV.harStaattFoer],
    ]);
  });

  it('fristen fra forrige versjon er utelatt uten å trekkes: skjemaet viser kjernens avvisning ved fristene, og kjernen avviser kravet (KA-U76)', () => {
    const { s, v } = nyVersjon('Delfristen');
    v.frister.splice(0, 1);
    expect(s.avvisning('TE', fristkravet(v) as Data)).toEqual({
      regel: 'FRISTENE',
      melding: 'Kravversjonen mangler 7 Sluttfristen uten at den er trukket.',
    });
    expect(medKjernen(s, v).map((m) => [m.felt, m.tekst])).toEqual([
      ['fk-legg-til', FRISTKRAV.fristeneStrider('mangler 7 Sluttfristen uten at den er trukket')],
    ]);
  });

  it('kontrollsak: med ulike navn godtar både skjemaet og kjernen kravet', () => {
    expect(prov(valgene(['Sluttfristen', 'Delfristen']))).toEqual({ skjemaet: [], kjernen: null });
  });
});
