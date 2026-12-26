/**
 * Betegnelsen per spor fra den faste lista i MM-U30 (#1043), regnet av en journal i minnet
 * som er skrevet med kjernens kommandoer. Kilden for forventningene er lista og
 * rekkefølgen i MM-U30: hvert spor har høyst én betegnelse, den første som foreligger, og
 * ingen når ingenting er sendt i sporet. Forløp A er brevet D4 i bevis-sakene: forholdet
 * avslått, vederlaget vurdert subsidiært.
 */

import { avsluttetAvTe } from '../utledning/predikater.ts';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { forhaandsvis, forhaandsvistBrev, utledJournal, vurder } from '../kommandoer/skriving.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { type Svarvurdering } from '../frosset/byggeklosser.ts';
import { enighetensVirkning, harVarsel } from '../utledning/predikater.ts';
import {
  BETEGNELSER,
  betegnelse,
  ingenVarselEllerKrav,
  kravetStaar,
  nesteKravErDetFoerste,
  saksbetegnelse,
  varseletStaar,
  varsleneISporet,
  visning,
} from '../utledning/visning.ts';
import { fasteBeloepIKravet, fasteBeloepISvaret } from '../spor/vederlag/format.ts';
import { SPOR, type Journalrad, type Part, type Spor } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { medKravpostIder, medP1IkkeAkseptert, mellomlager, P1 } from './klient.ts';
import { SOM_BREV, varselpunktet } from './brevet.ts';

class Sak {
  private klokke = Date.UTC(2026, 9, 1, 8, 0, 0);
  readonly journal: Journalrad[] = [
    {
      event_id: randomUUID(),
      sak_id: 'sak',
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: new Date(this.klokke).toISOString(),
      aktor_id: 'te',
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: 1,
      data: { sakstittel: 'Skiva', sakstype: 'krav_om_endringsordre' },
    },
  ];

  send(part: Part, kommando: Record<string, unknown>): void {
    const naa = new Date((this.klokke += 86_400_000));
    const kontekst = {
      sakId: 'sak',
      aktoerId: part.toLowerCase(),
      part,
      teamId: null,
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => naa,
      nyId: randomUUID,
    };
    const vist = forhaandsvis(kommando, kontekst, this.journal, KJERNE, mellomlager(kommando));
    expect(vist.godtatt, JSON.stringify(vist)).toBe(true);
    const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser[0]!) : null;
    const medBrev = { ...kommando, ...brev };
    const utfall = vurder(medBrev, kontekst, this.journal, KJERNE, mellomlager(kommando));
    expect(utfall.godtatt, JSON.stringify(utfall)).toBe(true);
    if (utfall.godtatt) this.journal.push(...utfall.hendelser);
  }

  /** Byggherrens svar på gjeldende krav i sporet, regnet ut som klienten gjør (B-13). */
  svar(spor: Spor, vurderinger: Record<string, unknown>) {
    const u = utledJournal(this.journal, KJERNE);
    const krav = u.spor[spor].gjeldendeKrav!;
    const v = medKravpostIder(vurderinger, krav) as unknown as Svarvurdering;
    return {
      spor,
      gjelder: krav.id,
      regelversjon: KJERNE.regler.versjon,
      vurderinger: v,
      resultat: regnUtSvar(
        spor,
        v,
        { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
        KJERNE.regler
      ),
      // KA-U47: begrunnelsen står i punktet om forholdet.
      ...(spor === 'forhold'
        ? { utdypninger: { forhold: 'Byggherrens begrunnelse.' } }
        : { utdypning: 'Byggherrens begrunnelse.' }),
    };
  }

  betegnelser() {
    const u = utledJournal(this.journal, KJERNE);
    return Object.fromEntries(SPOR.map((s) => [s, betegnelse(u, s)]));
  }
}

type Steg = (sak: Sak) => void;

const UTDYPNING = 'Kravet gjelder den endrede fundamenteringen.';
const paaberopelse: Steg = (sak) =>
  sak.send('TE', {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      paalegg_mottatt: '2026-10-01',
    },
    utdypning: UTDYPNING,
  });
const vederlagskrav: Steg = (sak) =>
  sak.send('TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 }],
    },
    utdypning: UTDYPNING,
  });
const fristkrav: Steg = (sak) =>
  sak.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
    utdypning: UTDYPNING,
  });
const krav: Steg = (sak) => [paaberopelse, vederlagskrav, fristkrav].forEach((s) => s(sak));
const varselIFristen: Steg = (sak) =>
  sak.send('TE', {
    type: 'registrert_brev',
    ...SOM_BREV,
    innhold: [varselpunktet({ hjemmel: '33.4' })],
    sendt: '2026-10-01',
    dokumentasjon: [randomUUID()],
  });
const foresporsel: Steg = (sak) =>
  sak.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
const forloepA: Steg = (sak) => {
  krav(sak);
  sak.send('BH', {
    type: 'brev',
    svar: [
      sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      sak.svar('vederlag', {
        ...P1({ vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true }),
      }),
      sak.svar('frist', {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: 20 }],
      }),
    ],
  });
};
const frafall: Steg = (sak) =>
  sak.send('BH', {
    type: 'brev',
    svar: [sak.svar('forhold', { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: true })],
  });
const aksept =
  (spor: Spor): Steg =>
  (sak) =>
    sak.send('TE', {
      type: 'aksept',
      spor,
      svar: utledJournal(sak.journal, KJERNE).spor[spor].gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
const trekk =
  (spor: Spor): Steg =>
  (sak) =>
    sak.send('TE', { type: 'trekk', spor });

function betegnelser(...steg: Steg[]) {
  const sak = new Sak();
  for (const s of steg) s(sak);
  return sak.betegnelser();
}

describe('betegnelsen per spor (MM-U30, #1043)', () => {
  it('lista har betegnelsene i rekkefølgen i MM-U30, med sporet uten varsel eller krav sist (OV-U125)', () => {
    expect(BETEGNELSER).toEqual([
      'trukket',
      'spesifisert_krav_etterspurt',
      'venter_paa_svar',
      'paalegg_frafalt',
      'enige',
      'byggherren_har_svart',
      'varslet',
      'ingen_varsel_eller_krav',
    ]);
  });

  it('vederlaget og fristen uten varsel eller krav har betegnelsen, og forholdet uten påberopelse har ingen (OV-U125)', () => {
    expect(betegnelser()).toEqual({
      forhold: null,
      vederlag: 'ingen_varsel_eller_krav',
      frist: 'ingen_varsel_eller_krav',
    });
    expect(betegnelser(paaberopelse)).toEqual({
      forhold: 'venter_paa_svar',
      vederlag: 'ingen_varsel_eller_krav',
      frist: 'ingen_varsel_eller_krav',
    });
  });

  it('et registrert varsel uten krav gir «Varslet»', () => {
    expect(betegnelser(paaberopelse, varselIFristen).frist).toBe('varslet');
  });

  it('en ubesvart forespørsel etter § 33.6.2 går foran varselet, og fristkravet som svarer, venter på svar', () => {
    expect(betegnelser(paaberopelse, varselIFristen, foresporsel).frist).toBe(
      'spesifisert_krav_etterspurt'
    );
    expect(betegnelser(paaberopelse, foresporsel, fristkrav).frist).toBe('venter_paa_svar');
  });

  // § 33.6.2 gjelder fristen: forespørselen gir ikke betegnelsen i forholdet og vederlaget.
  it('en ubesvart forespørsel etter § 33.6.2 gir betegnelsen bare i fristen', () => {
    const b = betegnelser(paaberopelse, varselIFristen, foresporsel);
    expect(b.frist).toBe('spesifisert_krav_etterspurt');
    expect(b.forhold).not.toBe('spesifisert_krav_etterspurt');
    expect(b.vederlag).not.toBe('spesifisert_krav_etterspurt');
  });

  it('et svar TE ikke har godtatt, gir «Byggherren har svart»; et svar som godkjenner kravet fullt ut, gir «Enige» ved sammenfall (OV-U99 punkt 6)', () => {
    expect(betegnelser(forloepA)).toEqual({
      forhold: 'byggherren_har_svart',
      vederlag: 'byggherren_har_svart',
      frist: 'enige',
    });
  });

  it('en enighet gir «Enige», også en betinget enighet om et subsidiært beløp', () => {
    expect(betegnelser(forloepA, aksept('vederlag')).vederlag).toBe('enige');
  });

  it('når TE godtar avslaget på forholdet, er forholdet «Enige», et besvart spor uten enighet fortsatt «Byggherren har svart» og et spor med enighet fortsatt «Enige» (OV-U99 punkt 6, MM-U31, svar S2 15.11 i #2017)', () => {
    expect(betegnelser(forloepA, aksept('forhold'))).toEqual({
      forhold: 'enige',
      vederlag: 'byggherren_har_svart',
      frist: 'enige',
    });
  });

  it('et krav uten svar har ingen betegnelse når avslaget på forholdet er godtatt, også med et varsel i sporet (MM-U30, MM-U31, oppdragsgiver 16.11 i #2017)', () => {
    const avslag: Steg = (sak) =>
      sak.send('BH', {
        type: 'brev',
        svar: [sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true })],
      });
    expect(betegnelser(krav, avslag).vederlag, 'kontroll').toBe('venter_paa_svar');
    expect(betegnelser(krav, avslag, aksept('forhold'))).toEqual({
      forhold: 'enige',
      vederlag: null,
      frist: null,
    });
    expect(
      betegnelser(paaberopelse, varselIFristen, fristkrav, avslag, aksept('forhold')).frist
    ).toBeNull();
  });

  it('en enighet i sporet går foran «Byggherren har svart» når avslaget på forholdet godtas etterpå', () => {
    expect(betegnelser(forloepA, aksept('vederlag'), aksept('forhold')).vederlag).toBe('enige');
  });

  it('frafall av pålegget gir betegnelsen bare i forholdet, og ubesvarte krav venter på svar', () => {
    expect(betegnelser(krav, frafall)).toEqual({
      forhold: 'paalegg_frafalt',
      vederlag: 'venter_paa_svar',
      frist: 'venter_paa_svar',
    });
  });

  it('«Trukket» går foran alt annet, og et trukket forhold trekker kravene det bærer', () => {
    expect(betegnelser(forloepA, aksept('vederlag'), trekk('vederlag')).vederlag).toBe('trukket');
    expect(betegnelser(krav, trekk('forhold'))).toEqual({
      forhold: 'trukket',
      vederlag: 'trukket',
      frist: 'trukket',
    });
  });

  it('et trukket forhold gir ingen betegnelse i et spor der ingenting er sendt (GR-U25)', () => {
    expect(betegnelser(paaberopelse, trekk('forhold'))).toEqual({
      forhold: 'trukket',
      vederlag: null,
      frist: null,
    });
  });

  it('et trukket forhold gir «Trukket» også i et spor med bare varsel (GR-U25)', () => {
    expect(betegnelser(paaberopelse, varselIFristen, trekk('forhold'))).toEqual({
      forhold: 'trukket',
      vederlag: null,
      frist: 'trukket',
    });
  });

  it('et trukket krav i en sak der avslaget på forholdet er godtatt, er «Trukket», ikke «Byggherren har svart» (MM-U30, #1140)', () => {
    expect(betegnelser(forloepA, trekk('vederlag'), aksept('forhold')).vederlag).toBe('trukket');
  });

  it('en ubesvart forespørsel etter § 33.6.2 gir ingen betegnelse etter at avslaget på forholdet er godtatt (MM-U31)', () => {
    const avslag: Steg = (sak) =>
      sak.send('BH', {
        type: 'brev',
        svar: [sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true })],
      });
    expect(betegnelser(paaberopelse, varselIFristen, foresporsel, avslag).frist, 'kontroll').toBe(
      'spesifisert_krav_etterspurt'
    );
    expect(
      betegnelser(paaberopelse, varselIFristen, foresporsel, avslag, aksept('forhold')).frist
    ).toBe('varslet');
  });

  it('en ubesvart forespørsel etter § 33.6.2 gir ingen betegnelse etter at forholdet er trukket (MM-U31, GR-U25)', () => {
    expect(betegnelser(paaberopelse, foresporsel).frist, 'kontroll').toBe(
      'spesifisert_krav_etterspurt'
    );
    expect(betegnelser(paaberopelse, foresporsel, trekk('forhold')).frist).toBeNull();
  });

  it('en sak kjernen ikke forstår, har ingen betegnelse i noe spor (MM-U2), og visningen bærer den samme', () => {
    const sak = new Sak();
    krav(sak);
    sak.journal.push({
      ...sak.journal.at(-1)!,
      event_id: randomUUID(),
      event_type: 'ukjent_hendelse',
      versjon: sak.journal.at(-1)!.versjon + 1,
      data: {},
    });
    const u = utledJournal(sak.journal, KJERNE);
    expect(u.forstaatt, 'forutsetning').toBe(false);
    expect(sak.betegnelser()).toEqual({ forhold: null, vederlag: null, frist: null });
    const kontroll = new Sak();
    krav(kontroll);
    const v = visning(utledJournal(kontroll.journal, KJERNE), KJERNE.regler);
    expect(v.spor.vederlag.betegnelse, 'kontroll').toBe('venter_paa_svar');
  });
});

const alleGodkjent: Steg = (sak) => {
  krav(sak);
  sak.send('BH', {
    type: 'brev',
    svar: [
      sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
      sak.svar('vederlag', {
        ...P1({ vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true }),
      }),
      sak.svar('frist', {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: 20 }],
      }),
    ],
  });
};

function vistEtter(...steg: Steg[]) {
  const sak = new Sak();
  for (const s of steg) s(sak);
  const u = utledJournal(sak.journal, KJERNE);
  return { u, v: visning(u, KJERNE.regler) };
}

const varselIVederlaget: Steg = (sak) =>
  sak.send('TE', {
    type: 'registrert_brev',
    ...SOM_BREV,
    innhold: [varselpunktet({ hjemmel: '34.1.2' })],
    sendt: '2026-10-01',
    dokumentasjon: [randomUUID()],
  });
const varselSendtHerfra: Steg = (sak) =>
  sak.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
const dokumentasjonIVederlaget: Steg = (sak) =>
  sak.send('TE', {
    type: 'registrert_brev',
    ...SOM_BREV,
    innhold: [{ avsender: 'TE', art: 'annet', spor: 'vederlag' }],
    sendt: '2026-10-01',
    beskrivelse: 'Referat fra byggemøte',
    dokumentasjon: [randomUUID()],
  });
const vederlagetGodtatt: Steg = (sak) => {
  sak.send('BH', {
    type: 'brev',
    svar: [
      sak.svar('vederlag', {
        ...P1({ vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true }),
      }),
    ],
  });
  aksept('vederlag')(sak);
};

function utledEtter(...steg: Steg[]) {
  const sak = new Sak();
  for (const s of steg) s(sak);
  return { sak, u: utledJournal(sak.journal, KJERNE) };
}

describe('vederlag og frist uten varsel eller krav fra totalentreprenøren (OV-U125, BF-51)', () => {
  it('et brev lagt til som dokumentasjon i sporet endrer ikke betegnelsen (OV-U125, OV-U4)', () => {
    const { u } = utledEtter(paaberopelse, dokumentasjonIVederlaget);
    expect(
      u.registrerteBrev.map((b) => b.spor),
      'kontroll'
    ).toEqual([['vederlag']]);
    expect(ingenVarselEllerKrav(u, 'vederlag')).toBe(true);
    expect(betegnelse(u, 'vederlag')).toBe('ingen_varsel_eller_krav');
  });

  it('et varsel sendt herfra, et varsel lagt til med datoen og et krav gir sporet et utsagn, så betegnelsen faller bort (OV-U125, OV-U5, OV-U80)', () => {
    expect(ingenVarselEllerKrav(utledEtter(paaberopelse).u, 'vederlag'), 'kontroll').toBe(true);
    expect(ingenVarselEllerKrav(utledEtter(paaberopelse, varselIVederlaget).u, 'vederlag')).toBe(
      false
    );
    expect(betegnelser(paaberopelse, varselSendtHerfra).vederlag).toBe('varslet');
    expect(betegnelser(paaberopelse, varselIVederlaget).vederlag).toBe('varslet');
    expect(betegnelser(paaberopelse, varselIFristen).frist).toBe('varslet');
    expect(betegnelser(paaberopelse, vederlagskrav).vederlag).toBe('venter_paa_svar');
    expect(betegnelser(paaberopelse, fristkrav).frist).toBe('venter_paa_svar');
  });

  it('en ubesvart forespørsel etter § 33.6.2 i et tomt fristspor går foran (OV-U125)', () => {
    expect(betegnelser(paaberopelse, foresporsel)).toMatchObject({
      vederlag: 'ingen_varsel_eller_krav',
      frist: 'spesifisert_krav_etterspurt',
    });
  });

  it('betegnelsen står når kravene er avgjort, og det første fristkravet godtas og venter på svar (OV-U125, OV-U3, D-1 og U-4 i BF-51)', () => {
    const { sak, u } = utledEtter(paaberopelse, vederlagskrav, frafall, vederlagetGodtatt);
    expect(saksbetegnelse(u), 'kontroll').toBe('kravene_avgjort');
    expect(betegnelse(u, 'vederlag')).toBe('enige');
    expect(betegnelse(u, 'frist')).toBe('ingen_varsel_eller_krav');
    fristkrav(sak);
    const etter = utledJournal(sak.journal, KJERNE);
    expect(saksbetegnelse(etter)).toBeNull();
    expect(betegnelse(etter, 'frist')).toBe('venter_paa_svar');
  });

  it('en sak lukket ved et godtatt avslag eller et trukket forhold gir ingen betegnelse i et tomt spor (OV-U125, GR-U27, GR-U25)', () => {
    const avslag: Steg = (sak) =>
      sak.send('BH', {
        type: 'brev',
        svar: [sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true })],
      });
    expect(betegnelser(paaberopelse, avslag).vederlag, 'kontroll').toBe('ingen_varsel_eller_krav');
    expect(betegnelser(paaberopelse, avslag, aksept('forhold'))).toEqual({
      forhold: 'enige',
      vederlag: null,
      frist: null,
    });
    expect(betegnelser(paaberopelse, trekk('forhold'))).toMatchObject({
      vederlag: null,
      frist: null,
    });
  });

  it('skjemaet for det første kravet leser at kravet er det første, og varslene i sporet med brevet og dagen det ble sendt (U-3 i BF-51, OV-U3, OV-U5)', () => {
    const { u: tomt } = utledEtter(paaberopelse);
    expect(nesteKravErDetFoerste(tomt, 'vederlag')).toBe(true);
    expect(varsleneISporet(tomt, 'vederlag')).toEqual([]);

    const { u } = utledEtter(paaberopelse, varselIVederlaget, varselIFristen);
    const [lagtTil] = varsleneISporet(u, 'vederlag');
    expect(lagtTil).toEqual({
      id: u.spor.vederlag.varsler['34.1.2']!.id,
      hjemmel: '34.1.2',
      dokument: u.spor.vederlag.varsler['34.1.2']!.dokument,
      sendt: '2026-10-01',
      oppgitt: true,
    });
    expect(varsleneISporet(u, 'frist').map((v) => [v.hjemmel, v.oppgitt])).toEqual([
      ['33.4', true],
    ]);
    expect(nesteKravErDetFoerste(u, 'vederlag')).toBe(true);

    const { u: herfra } = utledEtter(paaberopelse, varselSendtHerfra);
    const [sendt] = varsleneISporet(herfra, 'vederlag');
    expect(sendt).toMatchObject({ hjemmel: '34.1.2', sendt: '2026-10-03', oppgitt: false });

    const { u: medKrav } = utledEtter(paaberopelse, varselSendtHerfra, vederlagskrav);
    expect(nesteKravErDetFoerste(medKrav, 'vederlag')).toBe(false);
    expect(nesteKravErDetFoerste(medKrav, 'frist')).toBe(true);
  });

  it('varslene i vederlaget står i rekkefølgen brevene ble lagt til, også varslene etter § 34.3.3 og § 34.4 (U-3 i BF-51, VS-U48, VS-U52)', () => {
    const kravpostvarsel: Steg = (sak) =>
      sak.send('TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.4', arbeid: 'Graving ved kum 4' }],
      });
    const { u } = utledEtter(paaberopelse, kravpostvarsel, varselSendtHerfra);
    expect(varsleneISporet(u, 'vederlag').map((v) => v.hjemmel)).toEqual(['34.4', '34.1.2']);
  });
});

describe('sakens status og etikettene (MM-U22, MM-U23, #1136)', () => {
  it('saken har ingen samlet status mens kravene venter på svar eller svaret ikke er godtatt (MM-U22)', () => {
    expect(vistEtter(paaberopelse).v.status).toBeNull();
    expect(vistEtter(forloepA).v.status).toBeNull();
    // Kontroll: et trukket forhold er ett av de fire tilfellene i MM-U22.
    expect(vistEtter(paaberopelse, trekk('forhold')).v.status?.kode).toBe('avsluttet_trukket');
  });

  it('en virksom enighet og et avklart forhold gir verken «Oppgjort» eller «Avklart» (MM-U23)', () => {
    const { u, v } = vistEtter(alleGodkjent);
    expect(u.forholdAvklart, 'forutsetning').toBe(true);
    expect(enighetensVirkning(u, 'vederlag'), 'forutsetning').toBe('virksom');
    expect(v.spor.vederlag.betegnelse).toBe('enige');
    for (const s of SPOR) expect(v.spor[s].etiketter).not.toContain('oppgjort');
    expect(v.spor.forhold.etiketter).not.toContain('avklart');
    expect(v.spor.forhold.etiketter).toContain('enige');
  });

  it('et trukket forhold gir ikke etiketten «trukket» i et spor der ingenting er sendt (GR-U25, #1140)', () => {
    const { v } = vistEtter(paaberopelse, trekk('forhold'));
    expect(v.spor.forhold.etiketter).toContain('trukket');
    expect(v.spor.vederlag.etiketter).not.toContain('trukket');
    expect(v.spor.frist.etiketter).not.toContain('trukket');
    // Kontroll: med et varsel i fristsporet står etiketten der.
    expect(
      vistEtter(paaberopelse, varselIFristen, trekk('forhold')).v.spor.frist.etiketter
    ).toContain('trukket');
  });
});

const utledet = (...steg: Steg[]) => {
  const sak = new Sak();
  for (const s of steg) s(sak);
  return utledJournal(sak.journal, KJERNE);
};

describe('det sakslisten leser av kjernen (#1779)', () => {
  it('kravet står til det er trukket eller TE har avsluttet saken (svar 2 fra oppdragsgiver 20.10 i #1029)', () => {
    const u = utledet(forloepA);
    expect([kravetStaar(u, 'vederlag'), kravetStaar(u, 'frist'), avsluttetAvTe(u)]).toEqual([
      true,
      true,
      false,
    ]);
    expect(kravetStaar(utledet(forloepA, trekk('vederlag')), 'vederlag')).toBe(false);
    expect(kravetStaar(utledet(forloepA, trekk('vederlag')), 'frist')).toBe(true);
  });

  it('når TE godtar avslaget på forholdet eller trekker påberopelsen, er saken avsluttet og ingen krav står (GR-U27, GR-U5)', () => {
    for (const u of [utledet(forloepA, aksept('forhold')), utledet(krav, trekk('forhold'))]) {
      expect(avsluttetAvTe(u)).toBe(true);
      expect(kravetStaar(u, 'vederlag')).toBe(false);
    }
  });

  it('et varsel løsningen kjenner, står uavhengig av betegnelsen (OV-U5, MM-U37)', () => {
    const u = utledet(paaberopelse, varselIFristen, foresporsel);
    expect(betegnelse(u, 'frist')).toBe('spesifisert_krav_etterspurt');
    expect([harVarsel(u, 'frist'), harVarsel(u, 'vederlag')]).toEqual([true, false]);
  });

  it('et varsel uten krav står til TE har avsluttet saken, og et krav er ikke et varsel uten krav (MM-U38)', () => {
    const varslet = utledet(paaberopelse, varselIFristen, foresporsel);
    expect([varseletStaar(varslet, 'frist'), varseletStaar(varslet, 'vederlag')]).toEqual([
      true,
      false,
    ]);
    expect(varseletStaar(utledet(paaberopelse, varselIFristen, trekk('forhold')), 'frist')).toBe(
      false
    );
    const medKrav = utledet(paaberopelse, varselIFristen, fristkrav);
    expect(harVarsel(medKrav, 'frist'), 'forutsetning').toBe(true);
    expect(varseletStaar(medKrav, 'frist'), 'kravet står').toBe(false);
  });

  it('kravet og svaret har summen av de faste beløpene og antallet kravposter uten fast beløp (OV-U31, KA-U61, KA-U72, arbeidsvalget 12.11 i #1779)', () => {
    const blandet: Steg = (sak) =>
      sak.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            { beskrivelse: 'Fundamentering', oppgjoersform: 'tilbud', beloep: 100000 },
            { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
          ],
        },
        utdypning: UTDYPNING,
      });
    const svar =
      (vurderinger: Record<string, unknown>): Steg =>
      (sak) =>
        sak.send('BH', { type: 'brev', svar: [sak.svar('vederlag', vurderinger)] });
    const delvis = utledet(
      paaberopelse,
      blandet,
      svar({
        kravposter: [
          { gjelder: 'P1', vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true },
          { gjelder: 'P2', aksepterer: true },
        ],
      })
    ).spor.vederlag;
    expect(fasteBeloepIKravet(delvis.gjeldendeKrav!)).toEqual({
      sum: 10000000n,
      utenFastBeloep: 1,
    });
    expect(fasteBeloepISvaret(delvis.gjeldendeSvar!)).toEqual({ sum: 6000000n, utenFastBeloep: 1 });
    const regel: Steg = (sak) =>
      sak.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: { kravposter: [{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }] },
        utdypning: UTDYPNING,
      });
    const ikkeAkseptert = utledet(
      paaberopelse,
      vederlagskrav,
      svar(medP1IkkeAkseptert({ kravposter: [] }, 'regningsarbeid'))
    ).spor.vederlag;
    expect(fasteBeloepISvaret(ikkeAkseptert.gjeldendeSvar!)).toEqual({
      sum: null,
      utenFastBeloep: 1,
    });
    expect(fasteBeloepIKravet(utledet(paaberopelse, regel).spor.vederlag.gjeldendeKrav!)).toEqual({
      sum: null,
      utenFastBeloep: 1,
    });
  });

  it('svaret har det byggherren godkjenner om ingen påberopelse fører fram, også når forholdet er avslått (OV-U31, OV-U33)', () => {
    const u = utledet(forloepA).spor.vederlag;
    expect(fasteBeloepISvaret(u.gjeldendeSvar!)).toEqual({ sum: 6000000n, utenFastBeloep: 0 });
  });
});
