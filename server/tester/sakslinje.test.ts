/**
 * Linja i sakslisten (#1022), regnet av en journal i minnet som er
 * skrevet med kjernens kommandoer (`forhaandsvis` og `vurder`). Hjelperne i
 * `kjerne/tester/` er utenfor grensen for serveren (`arkitektur.test.ts`). Lesingen
 * fra basen og prosjektgrensen prøves i `saksliste.test.ts`.
 *
 * Kildene for forventningene: svarene fra oppdragsgiver 20.10 i #1022
 * (https://github.com/khjohns/endringsmeldinger/issues/1022#issuecomment-6290027563),
 * ført som MM-U28 (krav, svar og enighet; summene) og MM-U29 (det som foreligger), og
 * MM-U22 for de fire saksbetegnelsene. MM-U37–MM-U40 har opphevet MM-U28 og MM-U29, og
 * testene gjelder den gamle oversikten til den fjernes i #1545. Eksempelet i svar 2
 * er forløp A i bevis-sakene: forholdet avslått, vederlaget vurdert subsidiært og godtatt.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  forhaandsvis,
  frysBrev,
  forhaandsvistBrev,
  utledJournal,
  vurder,
} from '../../kjerne/kommandoer/skriving.ts';
import { regnUtSvar } from '../../kjerne/frosset/utregning.ts';
import { type Svarvurdering } from '../../kjerne/frosset/byggeklosser.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import type { Journalrad, Part, Spor } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import type { Sakslinje } from '../../kjerne/utledning/visning.ts';
import { sakslinje } from '../saksliste.ts';
import { PAABEROPELSE } from './testbase.ts';

type Steg = (sak: Sak) => void;

/** Saken i minnet, skrevet med kjernens kommandoer og den låste teksten (LV-U2). */
class Sak {
  readonly sakId = randomUUID();
  private klokke = Date.UTC(2026, 9, 1, 8, 0, 0);
  readonly journal: Journalrad[] = [
    {
      event_id: randomUUID(),
      sak_id: this.sakId,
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
    const naa = new Date((this.klokke += 60_000));
    const kontekst = {
      sakId: this.sakId,
      aktoerId: part.toLowerCase(),
      part,
      teamId: `team-${part.toLowerCase()}`,
      sakskode: { kode: 'koe' as const, loepenummer: 17 },
      kontraktsforkortelse: 'K201',
      kontraktsfrister: [],
      tidspunkt: () => naa,
      nyId: randomUUID,
    };
    const vist = forhaandsvis(kommando, kontekst, this.journal, KJERNE);
    expect(vist.godtatt, JSON.stringify(vist)).toBe(true);
    const medTekst = vist.godtatt ? { ...kommando, ...forhaandsvistBrev(vist.hendelser[0]!) } : {};
    const utfall = vurder(medTekst, kontekst, this.journal, KJERNE, new Map());
    expect(utfall.godtatt, JSON.stringify(utfall)).toBe(true);
    if (utfall.godtatt) this.journal.push(...utfall.hendelser);
  }

  /** Byggherrens svar på gjeldende krav i sporet, regnet ut som klienten gjør (B-13). */
  svar(spor: Spor, vurderinger: Record<string, unknown>) {
    const u = utledJournal(this.journal, KJERNE);
    const krav = u.spor[spor].gjeldendeKrav!;
    // Testene skriver kravpostens betegnelse i `gjelder`; kommandoen har kravpostens `id`.
    const kravposter = vurderinger.kravposter as { gjelder: string }[] | undefined;
    const v = {
      ...vurderinger,
      ...(kravposter && {
        kravposter: kravposter.map((p) => ({
          ...p,
          gjelder: kravposterI(krav).find((k) => k.betegnelse === p.gjelder)?.id ?? p.gjelder,
        })),
      }),
    } as Svarvurdering;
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

  /** Et brev sendt utenfor appen, registrert som korrespondanse av `part` (OV-U4). */
  registrer(data: Record<string, unknown>, part: Part = 'TE'): void {
    const rad: Journalrad = {
      ...this.journal[0]!,
      aktor_id: part.toLowerCase(),
      aktor_rolle: part,
      event_id: randomUUID(),
      event_type: 'dokument_registrert',
      versjon: this.journal.at(-1)!.versjon + 1,
      tidsstempel: new Date((this.klokke += 60_000)).toISOString(),
      format: 1,
      // Registrert korrespondanse har typen (LV-U42, D1 A i #1497).
      // En retting som sier at et brev ikke hører til saken, er ikke korrespondanse.
      data:
        'ikke_i_saken' in data
          ? data
          : {
              beskrivelse: 'Brevet ble sendt utenfor løsningen.',
              ...('korrespondansetype' in data
                ? {}
                : { korrespondansetype: 'brev' as const, sendemaate: 'post' as const }),
              ...data,
            },
    };
    frysBrev(rad, this.journal, KJERNE);
    this.journal.push(rad);
  }

  gjeldendeSvar(spor: Spor): string {
    return utledJournal(this.journal, KJERNE).spor[spor].gjeldendeSvar!.id;
  }

  linje(): Sakslinje {
    return sakslinje(
      {
        sakId: this.sakId,
        sakstype: 'krav_om_endringsordre',
        opprettet: this.journal[0]!.tidsstempel,
        sakskode: null,
        journal: this.journal,
      },
      KJERNE
    );
  }
}

const UTDYPNING = 'Kravet gjelder den endrede fundamenteringen.';
const krav: Steg = (sak) => {
  sak.send('TE', PAABEROPELSE);
  sak.send('TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 }],
    },
    utdypning: UTDYPNING,
  });
  sak.send('TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
    utdypning: UTDYPNING,
  });
};
const FRIST_I_ORDEN = {
  frist_varsel_ok: true,
  spesifisert_krav_ok: true,
  vilkar_oppfylt: true,
  frister: [{ dager: 20 }],
};
/** Brevet D4 i forløp A i bevis-sakene: forholdet avslått, vederlaget delvis godkjent. */
const forloepA: Steg = (sak) => {
  krav(sak);
  sak.send('BH', {
    type: 'brev',
    svar: [
      sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      sak.svar('vederlag', {
        kravposter: [
          { gjelder: 'P1', vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true },
        ],
      }),
      sak.svar('frist', FRIST_I_ORDEN),
    ],
  });
};
const fullGodkjenning: Steg = (sak) => {
  krav(sak);
  sak.send('BH', {
    type: 'brev',
    svar: [
      sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
      sak.svar('vederlag', {
        kravposter: [
          { gjelder: 'P1', vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true },
        ],
      }),
      sak.svar('frist', FRIST_I_ORDEN),
    ],
  });
};
const aksept =
  (spor: Spor): Steg =>
  (sak) =>
    sak.send('TE', {
      type: 'aksept',
      spor,
      svar: sak.gjeldendeSvar(spor),
      regelversjon: KJERNE.regler.versjon,
    });
const trekk =
  (spor: Spor): Steg =>
  (sak) =>
    sak.send('TE', { type: 'trekk', spor });

function linje(...steg: Steg[]): Sakslinje {
  const sak = new Sak();
  for (const s of steg) s(sak);
  return sak.linje();
}

describe('resultatet for hele fristsvaret i sakslisten (svar 2 A i #1745, HF-U7, KA-U79)', () => {
  /** Et fristkrav med to frister, og byggherrens svar med dagene for hver. */
  const toFrister =
    (dager: [number, number]): Steg =>
    (sak) => {
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', {
        type: 'krav',
        spor: 'frist',
        innhold: {
          frister: [
            { navn: 'Sluttfristen', dager: 20 },
            { navn: 'Delfristen', dager: 10 },
          ],
        },
        utdypning: UTDYPNING,
      });
      sak.send('BH', {
        type: 'brev',
        svar: [
          sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
          sak.svar('frist', { ...FRIST_I_ORDEN, frister: dager.map((d) => ({ dager: d })) }),
        ],
      });
    };

  it.each([
    ['godkjent når hver frist har fått alle dagene', [20, 10], 'godkjent', 2],
    [
      'delvis godkjent når én frist har fått alle dagene og den andre ingen',
      [20, 0],
      'delvis_godkjent',
      1,
    ],
    [
      'delvis godkjent når ingen frist har fått alle dagene, men én har fått noen',
      [5, 0],
      'delvis_godkjent',
      0,
    ],
    ['avslått når ingen frist har fått dager', [0, 0], 'avslaatt', 0],
  ] as const)('%s', (_, dager, resultat, antall) => {
    const l = linje(toFrister([...dager]));
    expect(l.frist.svar).toMatchObject({ resultat, antall_godkjent: antall, subsidiaert: false });
    expect(l.frist.svar!.frister.map((f) => [f.betegnelse, f.dager])).toEqual([
      ['Sluttfristen', dager[0]],
      ['Delfristen', dager[1]],
    ]);
  });

  it('fristsvaret er subsidiært når bare én av to frister er subsidiær (MM-U9, OV-U32)', () => {
    // Dagens regler gir alle dager-standpunktene samme lag, men utledningen leser laget
    // for hvert standpunkt fra det frosne beslutningsgrunnlaget (MM-U9).
    const medBareEnSubsidiaer = (subsidiaerIndeks: 0 | 1): Sakslinje => {
      const sak = new Sak();
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', {
        type: 'krav',
        spor: 'frist',
        innhold: {
          frister: [
            { navn: 'Sluttfristen', dager: 20 },
            { navn: 'Delfristen', dager: 10 },
          ],
        },
        utdypning: UTDYPNING,
      });
      sak.send('BH', {
        type: 'brev',
        svar: [
          sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
          sak.svar('frist', {
            ...FRIST_I_ORDEN,
            vilkar_oppfylt: false,
            frister: [{ dager: 20 }, { dager: 10 }],
          }),
        ],
      });
      const svarListe = sak.journal.at(-1)!.data.svar as Record<string, unknown>[];
      const fristsvar = svarListe.find((s) => s.spor === 'frist')!;
      const dager = (fristsvar.standpunkter as { id: string; art: string }[]).filter(
        (p) => p.art === 'dager'
      );
      const prinsipalId = dager[1 - subsidiaerIndeks]!.id;
      const grunnlag = fristsvar.beslutningsgrunnlag as {
        virkninger: { standpunkt: string; lag: number }[];
      };
      const prinsipale = grunnlag.virkninger.filter((v) => v.standpunkt === prinsipalId);
      expect(prinsipale, 'forutsetning: laget står for det prinsipale standpunktet').not.toEqual(
        []
      );
      for (const v of prinsipale) v.lag = 1;
      return sak.linje();
    };

    const bareAndre = medBareEnSubsidiaer(1);
    expect(
      bareAndre.forstaatt,
      'forutsetning: journalen forstås med bare andre frist subsidiær'
    ).toBe(true);
    expect(bareAndre.frist.svar).toMatchObject({ subsidiaert: true });
    expect(bareAndre.frist.svar!.frister.map((f) => [f.betegnelse, f.subsidiaert])).toEqual([
      ['Sluttfristen', false],
      ['Delfristen', true],
    ]);

    const bareFoerste = medBareEnSubsidiaer(0);
    expect(
      bareFoerste.forstaatt,
      'forutsetning: journalen forstås med bare første frist subsidiær'
    ).toBe(true);
    expect(bareFoerste.frist.svar).toMatchObject({ subsidiaert: true });
    expect(bareFoerste.frist.svar!.frister.map((f) => [f.betegnelse, f.subsidiaert])).toEqual([
      ['Sluttfristen', true],
      ['Delfristen', false],
    ]);
  });
});

describe('linja i sakslisten (#1022)', () => {
  it('svar 2: med avslått forhold er fristsvaret subsidiært, som vederlaget (OV-U32, svar 2 A i #1745)', () => {
    expect(linje(forloepA).frist.svar).toMatchObject({
      resultat: 'godkjent',
      antall_godkjent: 1,
      subsidiaert: true,
    });
  });

  it('svaret og enigheten på et krav med to kravposter: summen av kravpostene, og enigheten sier hvilken kravpost som ikke har fast beløp (KA-U57 (c), KA-U72, OV-U73, svar 6 A i #1663)', () => {
    const l = linje((sak) => {
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            { beskrivelse: 'Fundamentering', oppgjoersform: 'tilbud', beloep: 100000 },
            { beskrivelse: 'Pumping', oppgjoersform: 'tilbud', beloep: 40000 },
          ],
        },
        utdypning: UTDYPNING,
      });
      sak.send('BH', {
        type: 'brev',
        svar: [
          sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
          sak.svar('vederlag', {
            kravposter: [
              { gjelder: 'P1', vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true },
              { gjelder: 'P2', aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
            ],
          }),
        ],
      });
    }, aksept('vederlag'));
    expect(l.vederlag.svar).toEqual({
      resultat: 'delvis_godkjent',
      beloep: 100000,
      antall_uten_fast_beloep: 1,
      subsidiaert: false,
    });
    expect(l.vederlag.enighet).toMatchObject({ beloep: 100000, uten_fast_beloep: ['P2'] });
  });

  it('et krav og et svar uten fast beløp har ingen sum, og antallet kravposter uten fast beløp (KA-U61, KA-U72, arbeidsvalget 12.11 i #1779)', () => {
    const l = linje((sak) => {
      sak.send('TE', PAABEROPELSE);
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
      sak.send('BH', {
        type: 'brev',
        svar: [
          sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
          sak.svar('vederlag', {
            kravposter: [
              { gjelder: 'P1', aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
              { gjelder: 'P2', aksepterer: true },
            ],
          }),
        ],
      });
    });
    expect(l.vederlag.krav).toEqual({ beloep: 100000, antall_uten_fast_beloep: 1 });
    expect(l.vederlag.svar).toMatchObject({ beloep: null, antall_uten_fast_beloep: 2 });
  });

  it('krav uten svar venter på byggherrens svar i alle tre sporene (MM-U29)', () => {
    const l = linje(krav);
    expect(l).toMatchObject({
      forstaatt: true,
      saksbetegnelse: null,
      hovedkategori: 'endring',
      underkategori: 'irregulaer_endring',
      forhold: { svar: null, venter_paa_svar: true, svar_ikke_godtatt: false },
      vederlag: {
        krav: { beloep: 100000, antall_uten_fast_beloep: 0 },
        svar: null,
        enighet: null,
        venter_paa_svar: true,
        svar_ikke_godtatt: false,
      },
      frist: {
        krav: { frister: [{ betegnelse: 'Sluttfristen', dager: 20 }] },
        svar: null,
        enighet: null,
        venter_paa_svar: true,
      },
    });
  });

  it('svar 2: et subsidiært beløp er merket, og svaret står uten enighet (MM-U28, MM-U29)', () => {
    const l = linje(forloepA);
    expect(l.forhold).toMatchObject({
      svar: { resultat: 'avslaatt' },
      venter_paa_svar: false,
      svar_ikke_godtatt: true,
    });
    expect(l.vederlag).toMatchObject({
      svar: { beloep: 60000, subsidiaert: true },
      enighet: null,
      venter_paa_svar: false,
      svar_ikke_godtatt: true,
    });
  });

  it('svar 2: enigheten om det subsidiære beløpet er betinget av ansvaret (MM-U28, «Subsidiært» 22.10 i #1052)', () => {
    const l = linje(forloepA, aksept('vederlag'));
    expect(l.vederlag).toMatchObject({
      krav: { beloep: 100000 },
      svar: { beloep: 60000, subsidiaert: true },
      enighet: { beloep: 60000, virkning: 'betinget' },
      svar_ikke_godtatt: false,
    });
    expect(l.saksbetegnelse).toBeNull();
  });

  it('et svar som godkjenner kravet fullt ut, gir enighet ved sammenfall og står ikke som ikke godtatt, i alle tre sporene', () => {
    const l = linje(fullGodkjenning);
    for (const spor of ['forhold', 'vederlag', 'frist'] as const) {
      expect(l[spor].svar, spor).not.toBeNull();
      expect(l[spor].svar_ikke_godtatt, spor).toBe(false);
      expect(l[spor].venter_paa_svar, spor).toBe(false);
    }
    expect(l.vederlag.enighet).toEqual({
      beloep: 100000,
      uten_fast_beloep: [],
      virkning: 'virksom',
    });
    expect(l.frist.enighet).toEqual({
      frister: [{ betegnelse: 'Sluttfristen', dager: 20 }],
      virkning: 'virksom',
    });
    expect(l.saksbetegnelse).toBe('kravene_avgjort');
  });

  it.each([
    ['avslaget_paa_forholdet_godtatt', [forloepA, aksept('forhold')]],
    ['paaberopelsen_trukket', [krav, trekk('forhold')]],
  ])('saken har betegnelsen %s (MM-U22)', (betegnelse, steg) => {
    expect(linje(...steg).saksbetegnelse).toBe(betegnelse);
  });

  it('trukne krav og krav i en avsluttet sak står på linja, men kravet står ikke, så nøkkeltallene i Varden ikke teller det (svar 2 fra oppdragsgiver 20.10 i #1029)', () => {
    const staar = linje(krav);
    const vederlagTrukket = linje(krav, trekk('vederlag'));
    const paaberopelsenTrukket = linje(krav, trekk('forhold'));
    const avslagGodtatt = linje(forloepA, aksept('forhold'));
    for (const l of [vederlagTrukket, paaberopelsenTrukket, avslagGodtatt])
      expect(l.vederlag.krav).toEqual({ beloep: 100000, antall_uten_fast_beloep: 0 });
    expect(vederlagTrukket.vederlag.betegnelse).toBe('trukket');
    expect(staar.vederlag.kravet_staar).toBe(true);
    for (const l of [vederlagTrukket, paaberopelsenTrukket, avslagGodtatt])
      expect(l.vederlag.kravet_staar).toBe(false);
    expect(vederlagTrukket.frist.kravet_staar).toBe(true);
  });

  it('TE har avsluttet saken når påberopelsen er trukket eller avslaget på forholdet er godtatt, ikke når bare et krav er trukket (MM-U38, GR-U5, GR-U27)', () => {
    expect(linje(krav, trekk('forhold')).avsluttet_av_te).toBe(true);
    expect(linje(forloepA, aksept('forhold')).avsluttet_av_te).toBe(true);
    expect(linje(krav, trekk('vederlag')).avsluttet_av_te, 'kontrollsak: kravet trukket').toBe(
      false
    );
    expect(linje(krav).avsluttet_av_te, 'kontrollsak: kravet står').toBe(false);
  });

  it('#1050, #1067: når TE godtar avslaget av forholdet alene, venter vederlag og frist ikke på svar (SK-01)', () => {
    const avslag: Steg = (sak) =>
      sak.send('BH', {
        type: 'brev',
        svar: [sak.svar('forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true })],
      });
    expect(linje(krav, avslag).vederlag.venter_paa_svar, 'kontroll: før aksepten').toBe(true);
    const l = linje(krav, avslag, aksept('forhold'));
    expect(l.saksbetegnelse).toBe('avslaget_paa_forholdet_godtatt');
    for (const spor of ['vederlag', 'frist'] as const) {
      expect(l[spor].venter_paa_svar, spor).toBe(false);
      // OV-U99 punkt 6, MM-U31: et krav uten svar har ingen betegnelse når saken har sin.
      expect(l[spor].betegnelse, spor).toBeNull();
    }
  });

  it('#1218: med posten etter § 34.1.3 annet ledd er kravet og svaret summen av postene, og svaret er subsidiært når posten er det (OV-U23, OV-U31, OV-U33)', () => {
    const medPost: Steg = (sak) => {
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100000 }],
          saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
        },
        utdypning: UTDYPNING,
      });
      sak.send('BH', {
        type: 'brev',
        svar: [
          sak.svar('forhold', { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
          sak.svar('vederlag', {
            kravposter: [
              { gjelder: 'P1', vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true },
            ],
            produktivitet_aksepterer: true,
            produktivitet_vurdering: 'delvis',
            produktivitet_godkjent_beloep: 30000,
            produktivitet_varslet_i_tide: false,
            produktivitet_begrenset_beloep: 10000,
          }),
        ],
      });
    };
    const l = linje(medPost);
    expect(l.vederlag.krav).toEqual({ beloep: 140000, antall_uten_fast_beloep: 0 });
    expect(l.vederlag.svar).toEqual({
      resultat: 'delvis_godkjent',
      beloep: 130000,
      antall_uten_fast_beloep: 0,
      subsidiaert: true,
    });
  });

  it('#1052: det subsidiære svaret står på linja også når kravet eller påberopelsen er trukket, og kravet står da ikke (svar 3 fra oppdragsgiver 22.10)', () => {
    expect(linje(forloepA).vederlag.kravet_staar, 'kontroll').toBe(true);
    for (const l of [linje(forloepA, trekk('vederlag')), linje(forloepA, trekk('forhold'))]) {
      expect(l.vederlag.svar).toMatchObject({ beloep: 60000, subsidiaert: true });
      expect(l.vederlag.kravet_staar).toBe(false);
    }
  });

  it('#1050: når TE godtar avslaget av forholdet i forløp A, står det subsidiære svaret i vederlaget ikke som ikke godtatt (SK-01)', () => {
    const l = linje(forloepA, aksept('forhold'));
    expect(l.vederlag).toMatchObject({
      svar: { beloep: 60000, subsidiaert: true },
      svar_ikke_godtatt: false,
    });
    expect(l.frist.svar_ikke_godtatt).toBe(false);
  });

  it('#1050: et frafall står ikke som svar ikke godtatt, mens ubesvarte krav i vederlag og frist venter på svar (GR-U9, arbeidsvalget 20.10)', () => {
    const frafall: Steg = (sak) =>
      sak.send('BH', {
        type: 'brev',
        svar: [sak.svar('forhold', { resultat: 'paalegg_frafalt', grunnlag_varslet_i_tide: true })],
      });
    const l = linje(krav, frafall);
    expect(l.forhold).toMatchObject({
      svar: { resultat: 'paalegg_frafalt' },
      venter_paa_svar: false,
      svar_ikke_godtatt: false,
    });
    expect(l.vederlag.venter_paa_svar).toBe(true);
    expect(l.frist.venter_paa_svar).toBe(true);
    const nyVersjon = linje(krav, frafall, (sak) =>
      sak.send('TE', {
        ...PAABEROPELSE,
        innhold: { ...PAABEROPELSE.innhold },
      })
    );
    expect(nyVersjon.forhold, 'GR-U23').toMatchObject({
      venter_paa_svar: true,
      svar_ikke_godtatt: false,
    });
  });

  it('enigheten er uten virkning når TE har trukket påberopelsen (svar 3 fra oppdragsgiver 20.10 i #1029)', () => {
    const l = linje(forloepA, aksept('vederlag'), trekk('forhold'));
    expect(l.vederlag.enighet).toEqual({
      beloep: 60000,
      uten_fast_beloep: [],
      virkning: 'uten_virkning',
    });
  });

  it('en opprettelse kjernen ikke forstår, gir ingen tittel i sakslisten, som i saken (MM-U2, #2079)', () => {
    const sak = new Sak();
    expect(sak.linje().sakstittel, 'kontrollsak').toBe('Skiva');
    sak.journal[0]!.format = 99;
    const l = sak.linje();
    expect(l.forstaatt).toBe(false);
    expect(l.sakstittel).toBeNull();
  });

  // Et krav lagt til med kravskjemaet har virkning og er ikke et slikt brev (OV-U80, OV-U98).
  it('en sak med et brev lagt til som dokumentasjon har brev utenfor appen, som tillegget i OV-U10', () => {
    expect(linje(fullGodkjenning).brev_utenfor_appen).toBe(false);
    const l = linje((sak) => sak.registrer(brevSomDokumentasjon('2026-09-30')));
    expect(l.forstaatt).toBe(true);
    expect(l.brev_utenfor_appen).toBe(true);
  });

  it('siste brev er brevet med den seneste datoen, med avsenderen og dagen det ble sendt herfra (#1450)', () => {
    const sak = new Sak();
    expect(sak.linje().siste_brev, 'en sak uten brev').toBeNull();
    forloepA(sak);
    expect(sak.linje().siste_brev).toEqual({ avsender: 'BH', dato: '2026-10-01' });
    aksept('vederlag')(sak);
    expect(sak.linje().siste_brev).toEqual({ avsender: 'TE', dato: '2026-10-01' });
  });

  const brevSomDokumentasjon = (sendt: string) => ({
    beskrivelse: 'Brev om fundamenteringen',
    opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: sendt }],
    dokumentasjon: [
      { vedlegg_id: randomUUID(), filnavn: 'brev.pdf', innhold_sha256: 'a'.repeat(64) },
    ],
  });

  it('et registrert brev har datoen parten oppga at det ble sendt, ikke registreringsdagen (oppdragsgiver 03.11 i #1450, OV-U80)', () => {
    const sak = new Sak();
    krav(sak);
    sak.registrer(brevSomDokumentasjon('2026-10-01'), 'BH');
    expect(sak.linje().siste_brev, 'kontrollsak: sendt samme dag som kravet').toEqual({
      avsender: 'BH',
      dato: '2026-10-01',
    });
    const eldre = new Sak();
    krav(eldre);
    eldre.registrer(brevSomDokumentasjon('2026-09-15'), 'BH');
    expect(eldre.linje().forstaatt, 'forutsetning').toBe(true);
    // Brevet ble registrert etter kravet, men sendt før det, så kravet er sakens siste brev.
    expect(eldre.linje().siste_brev).toEqual({ avsender: 'TE', dato: '2026-10-01' });
  });

  it('et brev motparten la til, står med avsenderen parten oppga, ikke med parten som la det til (OV-U79, kravet 03.11 i #807, #2069)', () => {
    const sak = new Sak();
    krav(sak);
    sak.registrer({ ...brevSomDokumentasjon('2026-10-01'), avsender: 'BH' }, 'TE');
    expect(sak.linje().forstaatt, 'forutsetning').toBe(true);
    expect(sak.linje().siste_brev).toEqual({ avsender: 'BH', dato: '2026-10-01' });
    const kontroll = new Sak();
    krav(kontroll);
    kontroll.registrer(brevSomDokumentasjon('2026-10-01'), 'TE');
    expect(kontroll.linje().siste_brev, 'kontrollsak: uten oppgitt avsender').toEqual({
      avsender: 'TE',
      dato: '2026-10-01',
    });
  });

  it('en registrering som en retting sier ikke hører til saken, og rettingen selv, er ikke sakens siste brev (OV-U17, OV-U18)', () => {
    const sak = new Sak();
    krav(sak);
    sak.registrer(brevSomDokumentasjon('2026-09-15'), 'BH');
    const forste = sak.journal.at(-1)!;
    sak.registrer({ ...brevSomDokumentasjon('2026-10-01'), retter: forste.event_id }, 'BH');
    const registrert = sak.journal.at(-1)!;
    expect(sak.linje().siste_brev, 'kontrollsak: registreringen er siste brev').toEqual({
      avsender: 'BH',
      dato: '2026-10-01',
    });
    sak.registrer({ retter: registrert.event_id, ikke_i_saken: true }, 'BH');
    expect(sak.linje().forstaatt, 'forutsetning').toBe(true);
    expect(sak.linje().siste_brev).toEqual({ avsender: 'TE', dato: '2026-10-01' });
  });

  it('en retting av en registrering er brevet med datoen rettingen oppgir, og registreringen den retter, er ikke med (OV-U17)', () => {
    const sak = new Sak();
    krav(sak);
    sak.registrer(brevSomDokumentasjon('2026-09-15'), 'BH');
    const registrert = sak.journal.at(-1)!;
    expect(sak.linje().siste_brev, 'kontrollsak: kravet er sakens siste brev').toEqual({
      avsender: 'TE',
      dato: '2026-10-01',
    });
    sak.registrer({ ...brevSomDokumentasjon('2026-10-15'), retter: registrert.event_id }, 'BH');
    expect(sak.linje().forstaatt, 'forutsetning').toBe(true);
    expect(sak.linje().siste_brev).toEqual({ avsender: 'BH', dato: '2026-10-15' });
  });

  it('en sak kjernen ikke forstår, har ikke noe siste brev, fordi det ukjente kan være et brev (MM-U2)', () => {
    const sak = new Sak();
    krav(sak);
    expect(sak.linje().siste_brev, 'kontrollsak').not.toBeNull();
    const siste = sak.journal.at(-1)!;
    sak.journal.push({
      ...siste,
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      event_type: 'ukjent_hendelse',
      data: {},
    });
    expect(sak.linje().siste_brev).toBeNull();
  });

  it('en sak kjernen ikke forstår, står i lista med betegnelsen og uten krav, svar og enighet (MM-U2, MM-U22)', () => {
    const sak = new Sak();
    krav(sak);
    const journal = sak.journal;
    const siste = journal.at(-1)!;
    journal.push({
      ...siste,
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      event_type: 'ukjent_hendelse',
      data: {},
    });
    const l = sak.linje();
    expect(l).toMatchObject({
      forstaatt: false,
      saksbetegnelse: 'ikke_forstaatt',
      vederlag: { krav: null, svar: null, enighet: null, venter_paa_svar: false },
    });
  });

  it('en sak kjernen ikke forstår, har brev utenfor appen når et brev er registrert (OV-U21, MM-U2)', () => {
    const sak = new Sak();
    krav(sak);
    sak.registrer({
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-09-30' }],
      utsagn: [{ id: randomUUID(), art: 'varsel', hjemmel: '33.4' }],
    });
    expect(sak.linje().brev_utenfor_appen, 'kontrollsak: varselet i en forstått sak').toBe(false);
    const siste = sak.journal.at(-1)!;
    sak.journal.push({
      ...siste,
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      event_type: 'ukjent_hendelse',
      data: {},
    });
    const l = sak.linje();
    expect(l.forstaatt, 'forutsetning').toBe(false);
    expect(l.brev_utenfor_appen).toBe(true);
  });

  it('varselet etter punkt 34.4 som står alene, gir har_varsel i vederlaget (VS-U48)', () => {
    const l = linje((sak) => {
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', {
        type: 'send_varsel',
        varsler: [{ hjemmel: '34.4', arbeid: 'Graving ved kum 4' }],
      });
    });
    expect(l.vederlag).toMatchObject({ har_varsel: true, krav: null });
    expect(l.frist.har_varsel, 'kontrollsak: sporet uten varsel').toBe(false);
  });

  it('har_varsel følger utsagnene når betegnelsen er en annen: etter en forespørsel etter punkt 33.6.2 og når sporet er trukket (MM-U37, MM-U30)', () => {
    const varsel: Steg = (sak) => {
      sak.send('TE', PAABEROPELSE);
      sak.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    };
    const varslet = linje(varsel);
    expect(varslet.frist).toMatchObject({
      betegnelse: 'varslet',
      har_varsel: true,
      varselet_staar: true,
      krav: null,
    });
    expect(varslet.vederlag.har_varsel, 'kontrollsak: sporet uten varsel').toBe(false);

    const etterspurt = linje(varsel, (sak) =>
      sak.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' })
    );
    expect(etterspurt.frist).toMatchObject({
      betegnelse: 'spesifisert_krav_etterspurt',
      har_varsel: true,
      kravet_staar: false,
      varselet_staar: true,
    });

    // Et varsel uten krav kan ikke trekkes alene (INGEN_KRAV), men med påberopelsen.
    const trukket = linje(varsel, trekk('forhold'));
    expect(trukket.saksbetegnelse).toBe('paaberopelsen_trukket');
    expect(trukket.frist).toMatchObject({
      betegnelse: 'trukket',
      har_varsel: true,
      varselet_staar: false,
    });

    const utenVarsel = linje(krav);
    expect(utenVarsel.frist.har_varsel, 'kontrollsak: krav uten varsel').toBe(false);
    expect(utenVarsel.frist.varselet_staar, 'et krav er ikke et varsel uten krav').toBe(false);
  });

  it('varselet står ikke når saken ellers har et varsel som står, men kjernen ikke forstår den (MM-U38, MM-U2)', () => {
    const sak = new Sak();
    sak.send('TE', PAABEROPELSE);
    sak.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    expect(sak.linje().frist.varselet_staar, 'kontrollsak: forstått').toBe(true);
    const siste = sak.journal.at(-1)!;
    sak.journal.push({
      ...siste,
      event_id: randomUUID(),
      versjon: siste.versjon + 1,
      event_type: 'ukjent_hendelse',
      data: {},
    });
    const l = sak.linje();
    expect(l.forstaatt, 'forutsetning').toBe(false);
    expect(l.frist.varselet_staar).toBe(false);
    expect(l.avsluttet_av_te).toBe(false);
  });
});
