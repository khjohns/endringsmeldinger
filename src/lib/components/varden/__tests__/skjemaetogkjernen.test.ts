/**
 * Det skjemaene for svaret avgjør selv, mot det kjernen leser av samme journal (#2763). Hvert
 * antatt avvik har en test som viser hva skjemaet og kjernen gir, med kilden for hva som er riktig.
 *
 * Avvikene 1, 3 og 4b er rettet, og testene med #2763 i navnet viser at skjemaet gir det kjernen
 * gir, med en kontrollsak som skiller seg i én verdi.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { fristeneIKravetStrider } from '#kjerne/spor/frist/kommando.ts';
import { innsigelsenMotFristvarselet } from '#kjerne/tester/innsigelsestilfeller.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import {
  type Data,
  laast,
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
import { brevet, kunnskapsdatoenSvaretLesesMed, sisteKunnskapsdatoen } from '../lesing';
import { sakenNaa } from '#kjerne/utledning/rettingen.ts';
import { FORHOLDSSVAR, FRISTKRAV } from '../tekster';
import { blirEndringsordren, forholdet, svarknappen } from '../forholdssvar';
import { innsigelseneFoerSvaret } from '#lib/kjernesak/forholdssvar.ts';

type Sak = ReturnType<typeof sak>;

const lagtTil = (sendt: string) => ({ ...SOM_BREV, sendt, dokumentasjon: [randomUUID()] });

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
  /**
   * Svaret S1 lagt til, sendt 4.10, og en revisjon S2 av det, lagt til og oppgitt sendt
   * `revisjonenSendt`. Begge gjør gjeldende at varselet kom for sent.
   */
  function medToSvar(revisjonenSendt: string) {
    const { s, varsel } = medFristvarselet();
    const s1 = s.send('BH', { ...innsigelsen(varsel), ...lagtTil('2026-10-04') }).event_id;
    const forrige = s.u().spor.frist.svarPaaVarsler[0]!.id;
    const s2 = s.send('BH', {
      ...innsigelsen(varsel, forrige),
      ...lagtTil(revisjonenSendt),
    }).event_id;
    return { s, varsel, s1, s2 };
  }

  it('forutsetningen: et svar bare på varselet kan ikke gis etter et svar på kravet, så innsigelsen i et svar på kravet står aldri før et svar på varselet (VS-U96 punkt 33)', () => {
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
    expect(s.avvisning('BH', innsigelsen(varsel))?.regel).toBe('KRAVET_ER_BESVART');
  });

  /** Brevteksten om varselet i et nytt svar fra løsningen som gjentar innsigelsen. */
  function brevtekstenINyttSvar(s: Sak, varsel: string): string {
    s.send('BH', innsigelsen(varsel, s.u().spor.frist.svarPaaVarsler.at(-1)!.id));
    return laast(s.journal.at(-1)!)[1]!;
  }
  const innsigelsenI = (dato: string) =>
    `2 Varsel om fristforlengelse\n\nDette er byggherrens nye svar. Byggherrens forrige svar står i byggherrens brev av ${dato}.\n\nVarselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i brev 2 av 3. oktober 2026 kom for sent, jf. innsigelsen i byggherrens brev av ${dato}. Byggherren mener derfor at kravet om fristforlengelse er tapt.`;

  it('#2763 1: skjemaet, kjernen og brevet leser innsigelsen fra S2, som ble sendt først (3.10), ikke fra S1 (4.10)', () => {
    const { s, varsel, s2 } = medToSvar('2026-10-03');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toMatchObject({ iTide: false, dokument: s2 });
    expect(brevet(s.u(), s2)?.sendt).toBe('2026-10-03');
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument).toBe(s2);
    expect(brevtekstenINyttSvar(s, varsel)).toBe(innsigelsenI('3. oktober 2026'));
  });

  /** En revisjon av det siste svaret på varselet, lagt til og oppgitt sendt `sendt`. */
  const revisjon = (s: Sak, varsel: string, iTide: boolean, sendt: string) =>
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.svarPaaVarsler.at(-1)!.id,
      svar: svar('frist', varsel, { varslet_i_tide: iTide }, {}, null),
      ...lagtTil(sendt),
    }).event_id;

  it('#2763 1: innsigelsen gis opp i S2 (4.10), og revisjonen S3 gjentar den, oppgitt sendt 3.10: skjemaet og kjernen leser «i tide» fra S2, som ble sendt sist', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', { ...innsigelsen(varsel), ...lagtTil('2026-10-02') });
    const s2 = revisjon(s, varsel, true, '2026-10-04');
    revisjon(s, varsel, false, '2026-10-03');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toMatchObject({ iTide: true, dokument: s2 });
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))).toBeNull();
  });

  it('#2763 1, kontrollsak: med S3 oppgitt sendt 5.10 står innsigelsen igjen, med brevet for S3', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', { ...innsigelsen(varsel), ...lagtTil('2026-10-02') });
    revisjon(s, varsel, true, '2026-10-04');
    const s3 = revisjon(s, varsel, false, '2026-10-05');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toMatchObject({ iTide: false, dokument: s3 });
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument).toBe(s3);
  });

  it('#2763 1, kontrollsak: med S2 sendt samme dag som S1 leser skjemaet, kjernen og brevet samme brev', () => {
    const { s, varsel, s1 } = medToSvar('2026-10-04');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toMatchObject({ iTide: false, dokument: s1 });
    expect(brevet(s.u(), s1)?.sendt).toBe('2026-10-04');
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument).toBe(s1);
    expect(brevtekstenINyttSvar(s, varsel)).toBe(innsigelsenI('4. oktober 2026'));
  });
});

describe('2. standpunktet som sendes når byggherren ikke har valgt (VS-U96 punkt 9)', () => {
  it('skjemaet gjentar innsigelsen uttrykkelig, og kjernen leser innsigelsen fra samme brev etter gjentakelsen', () => {
    const { s, varsel } = medFristvarselet();
    const s1 = s.send('BH', innsigelsen(varsel)).event_id;
    const kommandoen = varselsvaret(
      tomtVarselsvar(),
      varseletSvaretPaa(s.u(), varsel)!,
      KJERNE.regler
    );
    expect(kommandoen).toMatchObject({
      type: 'revisjon',
      svar: { vurderinger: { varslet_i_tide: false } },
    });
    s.send('BH', kommandoen as Data);
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()))?.dokument).toBe(s1);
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

describe('#2763 2: standpunktet til varselet for en kravpost når byggherren ikke har valgt, i svaret på kravet (VS-U96 punkt 9 og 12)', () => {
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
            kravposter: [{ gjelder: post.id, aksepterer: true, varslet_i_tide: false }],
          },
          { resultat: 'godkjent', godkjent_beloep: 0 }
        ),
      ],
    });
    return { s, post };
  }
  /** Kommandoen skjemaet bygger for et nytt svar uten valg om varselet, som `Vederlagssvar`. */
  const ubesvart = (sendt: string | null, s: Sak) => {
    const u = s.u();
    const valg = valgFraSvaret(
      u.spor.vederlag.gjeldendeSvar!,
      u.spor.vederlag.gjeldendeKrav!,
      new Set()
    );
    valg.poster.P1 = { ...valg.poster.P1!, varsletITide: null };
    const brev = vederlagssvaret(valg, u, KJERNE.regler, [], sendt)!;
    return somNyttSvar(brev, valg.erstatter) as unknown as { type: 'revisjon'; svar: Data };
  };
  const varseletIKommandoen = (k: { svar: Data }) =>
    ((k.svar.vurderinger as Data).kravposter as Data[])[0]!.varslet_i_tide;

  it('et svar fra løsningen: skjemaet gjentar innsigelsen, og kjernen avviser det samme svaret uten standpunkt', () => {
    const { s } = medInnsigelsen();
    const kommandoen = ubesvart(null, s);
    expect(varseletIKommandoen(kommandoen)).toBe(false);
    const uten = structuredClone(kommandoen);
    delete ((uten.svar.vurderinger as Data).kravposter as Data[])[0]!.varslet_i_tide;
    expect(s.avvisning('BH', uten)).toEqual({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('svaret må gjenta innsigelsen eller gi den opp'),
    });
    expect(s.avvisning('BH', kommandoen)).toBeNull();
  });

  it('kontrollsak: et svar lagt til sier ingenting om varselet, og kjernen godtar det og leser svaret med innsigelsen (U-7 i BF-49)', () => {
    const { s } = medInnsigelsen();
    const kommandoen = { ...ubesvart('2026-10-06', s), ...lagtTil('2026-10-06') };
    expect(varseletIKommandoen(kommandoen)).toBeUndefined();
    s.send('BH', kommandoen);
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.innsigelser_lest_med).toEqual([
      expect.objectContaining({ hjemmel: '34.4' }),
    ]);
  });
});

describe('3. kunnskapsdatoen svaret lagt til leses med (VS-U86 punkt 15, U-8 og U-9 i BF-48)', () => {
  const kravet = (dato: string) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      saerskilt: {
        produktivitet: { oppgjoersform: 'tilbud', beloep: 40000, klar_over_utgiftene: dato },
      },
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
    s.send('TE', nyDato(s, '2026-09-28'));
    return s;
  }

  /** Datoen kjernen leser svaret lagt til med, sendt `sendt`. */
  function kjernensDato(s: Sak, sendt: string): string | null {
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          s.krav('vederlag'),
          {
            produktivitet_aksepterer: true,
            produktivitet_vurdering: 'godkjent',
            produktivitet_varslet_i_tide: false,
            produktivitet_begrenset_beloep: 10000,
          },
          { resultat: 'delvis_godkjent', godkjent_beloep: 10000 },
          null
        ),
      ],
      ...lagtTil(sendt),
    });
    const u = s.u();
    const id = u.svar[u.spor.vederlag.gjeldendeSvar!.id]!.kunnskapsdato;
    return u.kunnskapsdatoer.find((o) => o.id === id)?.dato ?? null;
  }

  it('#2763 3: for et svar sendt 3.10 viser skjemaet 20.9, opplysningen kjernen leser svaret med (MM-U71)', () => {
    const s = medToDatoer();
    expect(kunnskapsdatoenSvaretLesesMed(s.u(), '2026-10-03')?.dato).toBe('2026-09-20');
    expect(kjernensDato(s, '2026-10-03')).toBe('2026-09-20');
  });

  it('#2763 3, kontrollsak: for et svar sendt 4.10, dagen datoen ble oppgitt, viser skjemaet 28.9, som kjernen leser', () => {
    const s = medToDatoer();
    expect(kunnskapsdatoenSvaretLesesMed(s.u(), '2026-10-04')?.dato).toBe('2026-09-28');
    expect(kjernensDato(s, '2026-10-04')).toBe('2026-09-28');
  });

  it('et svar fra løsningen leses med totalentreprenørens siste opplysning', () => {
    const s = medToDatoer();
    expect(kunnskapsdatoenSvaretLesesMed(s.u(), null)).toEqual(sisteKunnskapsdatoen(s.u()));
    expect(kunnskapsdatoenSvaretLesesMed(s.u(), null)?.dato).toBe('2026-09-28');
  });
});

describe('4. fristene som kan stå i et fristkrav (VS-U88 punkt 12)', () => {
  /** Et fristkrav med to frister som ikke er registrert, med navnene `navnene`. */
  const valgene = (navnene: string[]): Fristkravvalg => ({
    bygger: null,
    hva: 'krav',
    utenfor: null,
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
      fristeneIKravetStrider(fristkravet(v) as { innhold: Data }, sakenNaa(s.u()))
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

describe('#2763, samme regel: teksten i valget for forholdet følger endringsordren kjernen leser (GR-U12, VS-U119)', () => {
  /** Byggherrens svar lagt til 2.10 med innsigelsen etter § 32.2, så en ny versjon av påberopelsen. */
  function medInnsigelsen() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      ...lagtTil('2026-10-02'),
      svar: [
        svar(
          'forhold',
          s.u().spor.forhold.gjeldendeKrav!.id,
          { resultat: 'godkjent', grunnlag_varslet_i_tide: false },
          {},
          null
        ),
      ],
    });
    s.send('TE', PAABEROPELSE);
    return s;
  }

  /** Teksten i valget «godkjent», og om kjernen avviser svaret lagt til 4.10 som endringsordre. */
  function prov(s: Sak, varselet: Data, forSent: boolean | null) {
    const u = s.u();
    const krav = u.spor.forhold.gjeldendeKrav!;
    const foer = innsigelseneFoerSvaret(u, '2026-10-04');
    const eo = blirEndringsordren(
      { resultat: 'godkjent', forSent },
      krav,
      KJERNE.regler,
      foer,
      true
    );
    const svaret = {
      type: 'brev',
      ...lagtTil('2026-10-04'),
      endringsordre: true,
      svar: [svar('forhold', krav.id, { resultat: 'godkjent', ...varselet }, {}, null)],
    };
    return {
      innsigelserFoer: foer.forhold.length,
      valget: svarknappen('godkjent', forholdet(krav, KJERNE.regler), eo).merke ?? null,
      kjernen: s.avvist('BH', svaret),
    };
  }

  it('et svar lagt til som godkjenner og ikke sier noe om varselet mens innsigelsen står: valget er ikke en endringsordre, og kjernen avviser endringsordren (VS-U96 punkt 9, OV-U6)', () => {
    expect(prov(medInnsigelsen(), {}, null)).toEqual({
      innsigelserFoer: 1,
      valget: null,
      kjernen: 'UGYLDIG_VURDERING',
    });
  });

  it('kontrollsak: svaret sier at varselet kom i tide, så valget er en endringsordre, og kjernen godtar den', () => {
    expect(prov(medInnsigelsen(), { grunnlag_varslet_i_tide: true }, false)).toEqual({
      innsigelserFoer: 1,
      valget: FORHOLDSSVAR.endringsordreMerke,
      kjernen: null,
    });
  });
});
