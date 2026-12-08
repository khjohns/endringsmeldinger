/**
 * Det skjemaene for svaret avgjør selv, mot det kjernen leser av samme journal (#2763). Hvert
 * antatt avvik har en test som viser hva skjemaet og kjernen gir, med kilden for hva som er riktig.
 *
 * Testene med #2763 og et nummer i navnet er reproduksjoner etter `.claude/rules/tester.md`: de
 * fastslår dagens utfall eksakt, og kontrollsaken skiller seg bare i én verdi. Når avviket er
 * rettet, gjøres de om til ordinære tester av riktig utfall.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { innsigelsenMotFristvarselet } from '#kjerne/spor/frist/kommando.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { type Data, laast, medFristen, PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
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
import { tomtVarselsvar, varselsvaret } from '../kommandoer';
import { brevet, sisteKunnskapsdatoen } from '../lesing';
import { sakenNaa } from '#kjerne/utledning/rettingen.ts';
import { FRISTKRAV } from '../tekster';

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
    `1. Varselet om fristforlengelse (punkt\u00a033.4)\n\nByggherren gjør gjeldende at varselet kom for sent, jf. innsigelsen i byggherrens brev av ${dato}.`;

  it('#2763 1: skjemaet viser innsigelsen i brevet for S1 (4.10), men kjernen og brevet leser den fra S2, som ble sendt først (3.10)', () => {
    const { s, varsel, s1, s2 } = medToSvar('2026-10-03');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toEqual({ iTide: false, dokument: s1 });
    expect(brevet(s.u(), s1)?.sendt).toBe('2026-10-04');
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()), varsel)?.dokument).toBe(s2);
    expect(brevtekstenINyttSvar(s, varsel)).toBe(innsigelsenI('3. oktober 2026'));
  });

  it('#2763 1, kontrollsak: med S2 sendt samme dag som S1 leser skjemaet, kjernen og brevet samme brev', () => {
    const { s, varsel, s1 } = medToSvar('2026-10-04');
    expect(varseletSvaretPaa(s.u(), varsel)?.foer).toEqual({ iTide: false, dokument: s1 });
    expect(brevet(s.u(), s1)?.sendt).toBe('2026-10-04');
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()), varsel)?.dokument).toBe(s1);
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
    expect(innsigelsenMotFristvarselet(sakenNaa(s.u()), varsel)?.dokument).toBe(s1);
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

  it('#2763 3: skjemaet viser 28.9 for et svar sendt 3.10, men kjernen leser svaret med 20.9', () => {
    const s = medToDatoer();
    expect(sisteKunnskapsdatoen(s.u())?.dato).toBe('2026-09-28');
    expect(kjernensDato(s, '2026-10-03')).toBe('2026-09-20');
  });

  it('#2763 3, kontrollsak: for et svar sendt 4.10, dagen datoen ble oppgitt, viser skjemaet det kjernen leser', () => {
    const s = medToDatoer();
    expect(sisteKunnskapsdatoen(s.u())?.dato).toBe('2026-09-28');
    expect(kjernensDato(s, '2026-10-04')).toBe('2026-09-28');
  });
});

describe('4. fristene som kan stå i et fristkrav (VS-U88 punkt 12)', () => {
  /** Et fristkrav med to frister som ikke er registrert, med navnene `navnene`. */
  const valgene = (navnene: string[]): Fristkravvalg => ({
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

  it('#2763 4b: fristen fra forrige versjon får nytt navn, og en ny frist får det gamle: skjemaet slipper den gjennom, og kjernen avviser kravet uten feltmarkering', () => {
    const { s, v } = nyVersjon('Sluttfristen');
    v.frister[0]!.navn = 'Delfristen';
    expect({
      skjemaet: manglerIFristkravet(v, 'fk', (p) => p.navn),
      kjernen: s.avvisning('TE', fristkravet(v) as Data),
    }).toEqual({
      skjemaet: [],
      kjernen: {
        regel: 'FRISTENE',
        melding: 'Kravversjonen har fristen 7 Sluttfristen to ganger.',
      },
    });
  });

  it('#2763 4b, kontrollsak: med et tredje navn i den nye fristen godtar både skjemaet og kjernen kravet', () => {
    const { s, v } = nyVersjon('Milepælen');
    v.frister[0]!.navn = 'Delfristen';
    expect({
      skjemaet: manglerIFristkravet(v, 'fk', (p) => p.navn),
      kjernen: s.avvisning('TE', fristkravet(v) as Data),
    }).toEqual({ skjemaet: [], kjernen: null });
  });

  it('kontrollsak: med ulike navn godtar både skjemaet og kjernen kravet', () => {
    expect(prov(valgene(['Sluttfristen', 'Delfristen']))).toEqual({ skjemaet: [], kjernen: null });
  });
});
