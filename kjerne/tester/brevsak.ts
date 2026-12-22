/**
 * Saken i minnet for testene av brevene og kommandoene : `sak()` sender hver kommando gjennom
 * `vurder` og fryser brevet slik klienten gjør, og konstantene er kommandoene og tekstene
 * testene bygger på. Bevis-sakene kjøres med `kjoerer.ts` i en bane fra `bane.ts`.
 */

import { AssertionError } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { brevmerking } from '../format/brevet.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { erRegistrert } from '../format/leser.ts';
import type { Sporsbrevtekst } from '../frosset/brevdeler.ts';
import { BREVTEKSTEN_I_FRISTEN } from '../spor/frist/tekst.ts';
import { BREVTEKSTEN_I_VEDERLAGET } from '../spor/vederlag/tekst.ts';
import {
  type Kontekst,
  Skrivefeil,
  type Utfall,
  forhaandsvis,
  forhaandsvistBrev,
  frysBrev,
  laastTekst,
  utledJournal,
  vurder,
} from '../kommandoer/skriving.ts';
import { P1, medKravpostIder, mellomlager } from './klient.ts';
import type {
  Blankettramme,
  Avsnitt,
  Brevhode,
  Journalrad,
  Krav,
  Opplysning,
  Part,
  Sakskode,
} from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';

export type Data = Record<string, unknown>;

export const SAK = 'SAK-20261002-001';
export const TITTEL = 'Endret fundamentering';
/** Sakens kode i brevene (LV-U44, S3 i #1497). */
export const KOE_17 = { kode: 'koe', loepenummer: 17 } as const;
export const I_SAKEN = `i sak KOE-17 («${TITTEL}»)`;
/** Navnet på forholdet i påberopelsen, som er sakstittelen (LV-U43). */
export const NAVNET = `«${TITTEL}» i sak KOE-17`;
/** Statusen når kravene er avgjort etter OV-U3, med teksten i OV-U99 punkt 6 (svar S1 15.11 i #2017). */
export const AVGJORT =
  'Partene er enige om hvert krav som er sendt i løsningen, eller kravet er trukket';
export const KR = (n: string) => `${n.replace(' ', '\u00a0')}\u00a0kr eks. mva.`;
/** Beløpet i byggherrens svar, der merverdiavgiften står i innledningen (LV-U34). */
export const kr = (n: string) => `${n.replace(' ', '\u00a0')}\u00a0kr`;

/**
 * En sak i minnet der hver kommando går gjennom `vurder`, én dag etter den forrige.
 * Klienten sender den låste teksten fra forhåndsvisningen (A1), med mindre
 * kommandoen alt har en.
 */
/**
 * KA-U74: dagene vurderes per frist. Sakene i testene har én frist, så dagene og dagene byggherren
 * måtte forstå skrives på toppen av vurderingene og flyttes til vurderingen for den fristen.
 */
export function medFristen(v: Data): Data {
  if (!('dager' in v) && !('dager_maatte_forstaa' in v)) return v;
  const { dager, dager_maatte_forstaa: maatteForstaa, ...resten } = v;
  return { ...resten, frister: [{ dager, dager_maatte_forstaa: maatteForstaa }] };
}

/** Resultatet klienten regnet ut for den ene fristen, som raden for den i utregningen. */
export function medFristrad(r: Data | undefined, krav: Krav | null): Data | undefined {
  // VS-U96 punkt 32: svaret på varselet etter § 33.4 har ingen utregning.
  if (!r || 'frister' in r || !krav || !Object.keys(r).length) return r;
  return { frister: [{ gjelder: innholdIFristen(krav).frister[0]!.id, ...r }] };
}

export function sak(
  sakstittel = TITTEL,
  sakskode?: Sakskode,
  forkortelse: string | null = 'K201',
  brevhode?: Brevhode
) {
  // Driften kan endre kontraktsforkortelsen etter at saken har brev (`koe_drift.sett_kontraktsparter`).
  let kontraktsforkortelse = forkortelse;
  const journal: Journalrad[] = [
    {
      event_id: randomUUID(),
      sak_id: SAK,
      event_type: 'sak_opprettet',
      versjon: 1,
      tidsstempel: '2026-10-01T08:00:00.000Z',
      aktor_id: 'te',
      aktor_rolle: 'TE',
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: 1,
      data: { sakstittel, sakstype: 'krav_om_endringsordre' },
    },
  ];
  let dag = 2;
  const kontekst = (part: Part): Kontekst => {
    const tid = new Date(`2026-10-${String(dag).padStart(2, '0')}T10:00:00Z`);
    return {
      sakId: SAK,
      aktoerId: part.toLowerCase(),
      part,
      teamId: null,
      sakskode: sakskode ?? KOE_17,
      kontraktsforkortelse,
      brevhode,
      kontraktsfrister: [],
      tidspunkt: () => tid,
      nyId: randomUUID,
    };
  };
  /**
   * Som skjemaet i klienten: en kravpost med betegnelsen til en kravpost i den gjeldende
   * kravversjonen får dens `id`, og ellers er den ny og sendes uten betegnelse (arbeidsvalget 07.11 i domenetabellen).
   */
  const medIder = (kommando: Data): Data => {
    const innhold = kommando.innhold as Data | undefined;
    if (kommando.type === 'brev' || kommando.type === 'revisjon') {
      const krav = utledJournal(journal, KJERNE).spor.vederlag.gjeldendeKrav;
      const fristkravet = utledJournal(journal, KJERNE).spor.frist.gjeldendeKrav;
      const medId = (s: Data) =>
        s.spor === 'vederlag'
          ? { ...s, vurderinger: medKravpostIder(s.vurderinger, krav) }
          : s.spor === 'frist'
            ? {
                ...s,
                vurderinger: medFristen(s.vurderinger as Data),
                resultat: medFristrad(s.resultat as Data, fristkravet),
              }
            : s;
      const svar = kommando.svar as Data[] | Data | undefined;
      return structuredClone({
        ...kommando,
        ...(svar ? { svar: Array.isArray(svar) ? svar.map(medId) : medId(svar) } : {}),
      });
    }
    if (kommando.type !== 'krav' || kommando.spor !== 'vederlag' || !innhold?.kravposter)
      return structuredClone(kommando);
    const forrige = utledJournal(journal, KJERNE).spor.vederlag.gjeldendeKrav;
    const ider = new Map(forrige ? kravposterI(forrige).map((p) => [p.betegnelse, p.id]) : []);
    const kravposter = (innhold.kravposter as Data[]).map(({ betegnelse, ...p }) =>
      p.id === undefined && ider.has(betegnelse as string)
        ? { id: ider.get(betegnelse as string), ...p }
        : p
    );
    return structuredClone({ ...kommando, innhold: { ...innhold, kravposter } });
  };
  const prov = (part: Part, kommando: Data, kjerne = KJERNE): Utfall => {
    const k = medIder(kommando);
    try {
      const vedlegg = mellomlager(k);
      const vist = forhaandsvis(structuredClone(k), kontekst(part), journal, kjerne, vedlegg);
      const brev = vist.godtatt ? forhaandsvistBrev(vist.hendelser.at(-1)!) : null;
      return vurder({ ...brev, ...k }, kontekst(part), journal, kjerne, vedlegg);
    } catch (feil) {
      // 7.1.2 i designnotatet: kjernen skal forstå det den selv skriver.
      if (feil instanceof Skrivefeil) throw new AssertionError({ message: feil.message });
      throw feil;
    }
  };
  /** `sammeDag`: det neste brevet sendes samme dag (OV-U104). */
  const send = (part: Part, kommando: Data, sammeDag = false, kjerne = KJERNE): Journalrad => {
    const utfall = prov(part, kommando, kjerne);
    if (!utfall.godtatt)
      expect.fail(`Forutsetning: kommandoen ble avvist: ${JSON.stringify(utfall.avvisning)}`);
    if (!sammeDag) dag++;
    journal.push(...utfall.hendelser);
    return utfall.hendelser.at(-1)!;
  };
  const visRad = (part: Part, kommando: Data, kjerne = KJERNE): Journalrad | null => {
    try {
      const vist = forhaandsvis(
        medIder(kommando),
        kontekst(part),
        journal,
        kjerne,
        mellomlager(kommando)
      );
      return vist.godtatt ? vist.hendelser.at(-1)! : null;
    } catch (feil) {
      if (feil instanceof Skrivefeil) throw new AssertionError({ message: feil.message });
      throw feil;
    }
  };
  /** Den låste teksten forhåndsvisningen gir, eller `null` når den avvises (A1). */
  const vis = (part: Part, kommando: Data, kjerne = KJERNE): string[] | null => {
    const rad = visRad(part, kommando, kjerne);
    return rad ? laastTekst(rad) : null;
  };
  /** Avvisningen kommandoen får, eller `null` når den godtas. */
  const avvisning = (part: Part, kommando: Data, kjerne = KJERNE) => {
    const u = prov(part, kommando, kjerne);
    return u.godtatt ? null : u.avvisning;
  };
  const avvist = (part: Part, kommando: Data, kjerne = KJERNE) =>
    avvisning(part, kommando, kjerne)?.regel ?? null;
  /** En rad skrevet utenfor kommandoene, som registrert korrespondanse; svarene fryses. */
  const rad = (part: Part, data: Data): Journalrad => {
    const r: Journalrad = {
      event_id: randomUUID(),
      sak_id: SAK,
      event_type: 'dokument_registrert',
      versjon: journal.at(-1)!.versjon + 1,
      tidsstempel: `2026-10-${String(dag++).padStart(2, '0')}T10:00:00.000Z`,
      aktor_id: part.toLowerCase(),
      aktor_rolle: part,
      aktor_team_id: null,
      refererer_til_event_id: null,
      format: 1,
      // Et brev fra løsningen, skrevet her uten teksten, har nummeret og merkingen skrivingen
      // gir (LV-U44, LV-U53).
      data:
        erRegistrert((data.opplysninger as Opplysning[] | undefined) ?? []) || 'brevnummer' in data
          ? data
          : medNummer(data),
    };
    frysBrev(r, journal, KJERNE);
    journal.push(r);
    return r;
  };
  const nesteNummer = () =>
    Math.max(0, ...journal.map((h) => (h.data.brevnummer as number | undefined) ?? 0)) + 1;
  const medNummer = (data: Data): Data => {
    const brevnummer = nesteNummer();
    return kontraktsforkortelse
      ? {
          ...data,
          brevnummer,
          merking: brevmerking(kontraktsforkortelse, sakskode ?? KOE_17, brevnummer),
        }
      : { ...data, brevnummer };
  };
  const endreForkortelse = (ny: string) => {
    kontraktsforkortelse = ny;
  };
  const u = () => utledJournal(journal, KJERNE);
  const krav = (spor: 'forhold' | 'vederlag' | 'frist') => gjeldendeKrav(u(), spor).id;
  return {
    journal,
    kontekst,
    send,
    vis,
    visRad,
    avvisning,
    avvist,
    rad,
    u,
    krav,
    endreForkortelse,
  };
}

/** Det gjeldende kravet i sporet. Mangler det, feiler testen med en assertion. */
export const gjeldendeKrav = (
  u: ReturnType<typeof utledJournal>,
  spor: 'forhold' | 'vederlag' | 'frist'
) => {
  const krav = u.spor[spor].gjeldendeKrav;
  expect(krav, `Forutsetning: TE har et gjeldende krav i ${spor}`).not.toBeNull();
  return krav!;
};

/** Dagen etter siste rad i journalen: dagen neste rad skrives, i `sak` én dag per rad. */
export const dagenEtterSisteRad = (s: { journal: Journalrad[] }) => {
  const d = new Date(s.journal.at(-1)!.tidsstempel);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Sporene et samlet brev får blankettform fra. */
const MED_BLANKETT: Pick<Sporsbrevtekst, 'blankett'>[] = [
  BREVTEKSTEN_I_VEDERLAGET,
  BREVTEKSTEN_I_FRISTEN,
];

/**
 * Kjører `lag` med vederlaget og fristen i den ordinære formen. Formen står i lagrede brev, men
 * kjernen skriver den ikke lenger. Hjelperen fjernes med den ordinære teksten (#3164).
 */
export function iOrdinaerForm<T>(lag: () => T): T {
  const foer = MED_BLANKETT.map((spor) => spor.blankett);
  for (const spor of MED_BLANKETT) delete spor.blankett;
  try {
    return lag();
  } finally {
    MED_BLANKETT.forEach((spor, i) => (spor.blankett = foer[i]));
  }
}

export const tekst = (rad: Journalrad): Avsnitt[] => {
  expect(rad.data.brevtekst, 'brevet fra appen har brevtekst (LV-U2)').toBeDefined();
  return rad.data.brevtekst as Avsnitt[];
};
export const laast = (rad: Journalrad) => tekst(rad).map((a) => a.laast);

export const BESKRIVELSE = 'Byggherren har pålagt en annen fundamentering.';

/** Vederlagskravet med én kravpost med fast sum, P1 (OV-U115 punkt 19), og eventuelt postene utenfor. */
/** `id` for P1 i den gjeldende vederlagskravversjonen, for et krav som trekker den (KA-U56). */
export const p1I = (s: { u: () => Utledning }): string =>
  kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;

export const tilbud = (beloep?: number, rest: Data = {}): Data => ({
  ...(beloep === undefined
    ? {}
    : {
        kravposter: [
          { betegnelse: 'P1', beskrivelse: 'Ny fundamentering', oppgjoersform: 'tilbud', beloep },
        ],
      }),
  ...rest,
});

/**
 * VS-U26: datoen varslingsplikten løper fra, som TE oppgir i påberopelsen. Setningen er den samme
 * i det første brevet og i en ny versjon (LV-U57, LV-U56).
 */
export const MOTTATT = { paalegg_mottatt: '2026-09-25' };
export const KLAR_OVER = { klar_over_forholdet: '2026-09-25' };
export const MOTTATT_TEKST = 'Pålegget ble mottatt 25. september 2026.';
/** Datoen i et felt i blanketten: ledeteksten og datoen, uten punktum. */
export const MOTTATT_I_BLANKETTEN = 'Pålegget ble mottatt 25. september 2026';
export const KLAR_OVER_I_BLANKETTEN =
  'Totalentreprenøren ble klar over forholdet 25. september 2026';
export const KLAR_OVER_TEKST = 'Totalentreprenøren ble klar over forholdet 25. september 2026.';

export const PAABEROPELSE = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
    ...MOTTATT,
  },
  utdypning: BESKRIVELSE,
};

/** OV-U5: kravet registrerer varselet, så brevet med det ligger ved (arbeidsvalget i #909). */
/** Et ordinært brev, som en kjerne før format 5 også kan skrive. Følger etter `PAABEROPELSE`. */
/** Vedleggene etter underskriften i en blankett (BL-16). */
export const vedlagt = (rad: Journalrad): string[] | undefined =>
  (rad.data.blankettramme as Blankettramme | undefined)?.vedlegg?.verdier;

export const TREKKET = { type: 'trekk', spor: 'forhold' };

/** Et ordinært brev med tekst fra parten. `gjelder` settes i testen. */
export const INNLEGGET = { type: 'innlegg', tittel: 'Framdriften', utdypning: 'Arbeidet pågår.' };

export const VARSELBREVET = '7f1c2d3e-0000-4000-8000-000000003304';
/** Et vedlegg ved kravet om fristforlengelse (#1823). */
export const PLAN = '7f1c2d3e-0000-4000-8000-000000003361';

export const FRISTKRAV = {
  type: 'krav',
  spor: 'frist',
  innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
  varsel: { sendt: '2026-09-28', ...SOM_BREV, dokumentasjon: [VARSELBREVET] },
  utdypning: 'Pelingen tar fire uker lenger.',
};
/** V12 i brevform C og #2857: innledningen i vederlagskravet, med «eks. mva.» én gang i brevet. */
export const VEDERLAGSKRAVET = `Totalentreprenøren krever justering av vederlaget ${I_SAKEN}. Beløpene i brevet er eks. mva.`;
/** Kravet når varselet etter § 33.4 står i et tidligere brev (eksempel 4), og når kravet er varselet (VS-U15, eksempel 10). */
export const KREVER_FRIST =
  'Totalentreprenøren krever følgende fristforlengelse (punkt\u00a033.6.1).';
export const VARSLER_OG_KREVER_FRIST =
  'Totalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4. Totalentreprenøren krever fristforlengelse etter punkt\u00a033.6.1.';
/** Delen med fristene i kravet, nummer `n`, med ledeteksten over begrunnelsen (LV-U72, eksempel 4). */
export const fristforlengelse = (n: number, dager = 20, innledning = KREVER_FRIST) =>
  `${n} Fristforlengelse\n\n${innledning}\n\nFrist\tKrevd\nSluttfristen\t${dager} dager\n\nTotalentreprenørens begrunnelse`;
/** VS-U55: delen med varselet etter § 33.4 gitt i et tidligere brev. */
export const varseletGitt = (brev: string) =>
  `2 Varsel om fristforlengelse\n\nTotalentreprenøren varslet krav om fristforlengelse i ${brev} (punkt\u00a033.4).`;

/** Saken med forhold (brev 2), vederlag (brev 3, 125 000 kr) og frist (brev 4, 20 dager). */
/** VS-U34, C1 i #2056: raden kravskjemaet skriver foran fristkravet, med varselet etter § 33.4. */
export function varselradenIFristkravet(s: { journal: Journalrad[] }): Journalrad {
  const rad = s.journal.find((r) =>
    ((r.data.utsagn ?? []) as Data[]).some((u) => u.art === 'varsel' && u.hjemmel === '33.4')
  );
  expect(rad, 'varselet fra kravskjemaet står i saken som eget brev (VS-U34)').toBeDefined();
  return rad!;
}
export const varseletIFristkravet = (s: { journal: Journalrad[] }): Data =>
  (varselradenIFristkravet(s).data.utsagn as Data[]).find((u) => u.art === 'varsel')!;
export const sendtForVarseletIFristkravet = (s: { journal: Journalrad[] }): string =>
  (varselradenIFristkravet(s).data.opplysninger as Data[])[0].id as string;

export function sakMedKrav() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
  s.send('TE', FRISTKRAV);
  return s;
}

export const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
export const EO_BREV = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c7d';

/** Henvisningsraden EO-saken skriver i KOE-saken når endringsordren sendes (#2998). */
export function inngaarIEndringsordre(s: ReturnType<typeof sak>, fraSak = EO_SAK): Journalrad {
  const rad = henvisningsrad(
    {
      sakId: SAK,
      versjon: s.journal.at(-1)!.versjon,
      eventId: randomUUID(),
      tidspunkt: new Date('2026-10-20T10:00:00Z'),
      aktoerId: 'bh',
      part: 'BH',
      teamId: null,
    },
    { art: 'inngaar_i_endringsordre', fraSak, fraHendelse: EO_BREV },
    KJERNE
  );
  s.journal.push(rad);
  return rad;
}

export const BEGRUNNELSE = 'Byggherrens begrunnelse.';

/** «Ja» på § 34.2.2 og § 33.6.1 står i brevet uten å ordnes, som byggherren sa det (#341, LV-U3). */
// LV-U31 og LV-U32: setningen når byggherren godkjenner oppgjør som fast sum.
export const METODE_JA =
  'Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som ellers fremgår av svaret i dette brevet.';
/** LV-U34 og LV-U41: innledningen i svaret på vederlagskravet i brev 2. */
export const INNLEDNING_VEDERLAG =
  'Byggherren svarer på totalentreprenørens krav om justering av vederlaget i brev K201-KOE-017-02 av 3. oktober 2026. Beløpene i brevet er eks. mva.';
/** GR-U34 og GR-U43: forbeholdet i punktet «Forbehold» når forholdet i brev 1 ikke er besvart. */
export const FORBEHOLDET =
  'Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.';
/** LV-U80: overskriften på svaret på hvert krav, når brevet svarer på flere krav. */
export const DELEN = {
  forhold: 'Svar på forholdet',
  vederlag: 'Svar på kravet om vederlagsjustering',
  frist: 'Svar på kravet om fristforlengelse',
} as const;
/** LV-U80: innledningen under overskriften på svaret, når brevet svarer på flere krav. */
export const iDelen = (spor: keyof typeof DELEN, innledning: string) =>
  `${DELEN[spor]}\n\n${innledning}`;
/** LV-U81, 4 A: byggherrens forbehold for hvert svar, med navnet på kravet, i et brev med flere svar. */
export const FORBEHOLD_FOR = {
  forhold: 'Forbehold for svaret på forholdet:',
  vederlag: 'Forbehold for svaret på kravet om vederlagsjustering:',
  frist: 'Forbehold for svaret på kravet om fristforlengelse:',
} as const;
/** LV-U79: navnene på innsigelsene i lagslinjen. */
export const MOT = {
  forholdet: 'innsigelsen mot forholdet',
  varselet: (hjemmel: string, post?: string) =>
    `innsigelsen mot varselet etter punkt\u00a0${hjemmel}${post ? ` for ${post}` : ''}`,
  hindringen: 'innsigelsen mot hindringen og årsaken til den',
  spesifiseringen: 'innsigelsen mot spesifiseringen etter punkt\u00a033.6.1',
  forespoerselssvaret: 'innsigelsen mot svaret på forespørselen etter punkt\u00a033.6.2',
  beregningsregelen: (post: string) => `innsigelsen mot beregningsregelen for ${post}`,
  tilbudet: (post: string) => `innsigelsen mot tilbudet for ${post}`,
} as const;
/**
 * LV-U98 punkt 2: følgen byggherren gjør gjeldende av at varselet kom for sent, med ordene
 * i arbeidsvalget 07.12 i #2737, som er kontrollert mot kontraktsteksten. «Uansett» står når en
 * innsigelse foran gjør standpunktet subsidiært (V14 i brevform C).
 */
export const FOELGEN = {
  '34.1.2': (uansett = false) =>
    `at kravet på vederlagsjustering derfor${uansett ? ' uansett' : ''} er tapt`,
  '34.1.3': (uansett = false) =>
    `at totalentreprenøren derfor${uansett ? ' uansett' : ''} har tapt retten til å påberope seg påløpte utgifter som grunnlag for krav på vederlagsjustering`,
  '34.3.3': (uansett = false) =>
    `at totalentreprenøren derfor${uansett ? ' uansett' : ''} bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til`,
} as const;
/**
 * LV-U98 punkt 3 og 4 og LV-U85 punkt 2: lagene i teksten i svaret på kravet om vederlagsjustering
 * (V13 i brevform C), med ordene i arbeidsvalget 07.12 i #2737.
 */
export const LAGENE = {
  ikkeGrunnlag: 'Byggherren mener derfor at det ikke er grunnlag for kravet om vederlagsjustering.',
  /** Etter forholdet: «subsidiære», og «videre subsidiære» etter preklusjon og avslag. */
  etterForholdet: (videre = false) =>
    `Byggherrens standpunkter nedenfor er ${videre ? 'videre ' : ''}subsidiære.`,
  /** Etter en innsigelse i sporet, for hele kravet eller for posten `til`. */
  derfor: ({
    videre = false,
    til,
    flere = !til,
  }: { videre?: boolean; til?: string; flere?: boolean } = {}) =>
    `Byggherrens ${flere ? 'standpunkter' : 'standpunkt'}${til ? ` til ${til}` : ''} nedenfor er derfor ${videre ? 'videre ' : ''}subsidiær${flere ? 'e' : 't'}.`,
} as const;
/**
 * LV-U97 punkt 1–5: punktet «Beløpene» med tabellen i byggherrens svar på vederlagskravet, med
 * overskriften «Post», «Krevd» og kolonnene for det godkjente beløpet, og radene linje for linje.
 */
export const beloepene = (n: number, kolonner: string[], ...rader: string[][]) =>
  `${n}. Beløpene\n\n${[['Post', 'Krevd', ...kolonner], ...rader].map((r) => r.join('\t')).join('\n')}`;
/** LV-U34 og LV-U41: innledningen i svaret på påberopelsen i brev 1. */
export const INNLEDNING_FORHOLDET =
  'Byggherren svarer på totalentreprenørens påberopelse av irregulær endring i brev K201-KOE-017-01 av 2. oktober 2026.';
/** LV-U35 og LV-U41: punktet om varselet etter punkt 32.2 når byggherren sier «i tide». */
export const VARSELET_I_TIDE =
  '1. Varselet etter punkt\u00a032.2\n\nByggherren gjør ikke gjeldende at totalentreprenørens varsel etter NS 8407 punkt\u00a032.2 i brev K201-KOE-017-01 av 2. oktober 2026 kom for sent.';
/** LV-U72: innledningen i svaret på fristkravet i brev 3. */
export const INNLEDNING_FRIST =
  'Byggherren svarer på totalentreprenørens krav om fristforlengelse i brev K201-KOE-017-03 av 4. oktober 2026.';
/** LV-U72: punktet om varselet etter § 33.4 når byggherren sier «i tide», nummer `n`. */
export const VARSELET_33_4_I_TIDE = (n: number) =>
  `${n}. Varselet om fristforlengelse (punkt\u00a033.4)\n\nByggherren gjør ikke gjeldende at varselet om fristforlengelse etter NS 8407 punkt\u00a033.4 i totalentreprenørens brev av 28. september 2026 kom for sent.`;
/** KA-U81: punktet om hindringen når byggherren legger den til grunn, nummer `n`. */
export const HINDRET = (n: number) =>
  `${n}. Hindringen\n\nByggherren legger til grunn at fremdriften er hindret, og at hindringen skyldes forholdet (punkt\u00a033.1).`;
export const SPESIFISERING_JA =
  'Byggherren gjør ikke gjeldende at kravet om fristforlengelse ble spesifisert for sent (punkt\u00a033.6.1).';

export const svar = (
  spor: string,
  gjelder: string,
  vurderinger: Data,
  resultat: Data = {},
  utdypning: string | null = BEGRUNNELSE
) => ({
  spor,
  gjelder,
  regelversjon: KJERNE.regler.versjon,
  vurderinger,
  resultat,
  // KA-U46 punkt 1 og KA-U47: begrunnelsen for et svar på forholdet står i punktet om forholdet.
  ...(utdypning === null
    ? {}
    : spor === 'forhold'
      ? { utdypninger: { forhold: utdypning } }
      : { utdypning }),
});

/** Et vederlagskrav med kravpostene `kravposter` og begrunnelsen (LV-U78). */
export const vederlagskrav = (kravposter: Data[], rest: Data = {}) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter, ...rest },
  utdypning: 'Totalentreprenørens begrunnelse for kravet.',
});
/** En kravpost med enhetspriser som skal justeres (§ 34.3.2). */
export const justert = (beskrivelse: string) => ({
  beskrivelse,
  oppgjoersform: 'enhetspriser',
  justert: true,
});
/** En kravpost med tilbud om fast sum (§ 34.2.2). */
export const fastSum = (beskrivelse: string, beloep: number) => ({
  beskrivelse,
  oppgjoersform: 'tilbud',
  beloep,
});

/** Svaret på vederlagskravet med vurderingene per kravpost og resultatet fra regelen. */
export function vederlagssvar(
  s: ReturnType<typeof sak>,
  kravposter: Record<string, Data>,
  resten: Data = {},
  forbehold: string | null = BEGRUNNELSE
) {
  const u = s.u();
  const k = u.spor.vederlag.gjeldendeKrav!;
  const v = {
    ...resten,
    kravposter: kravposterI(k).map((p) => ({ gjelder: p.id, ...kravposter[p.betegnelse] })),
  };
  let resultat: Data = {};
  try {
    const r = regnUtSvar(
      'vederlag',
      v,
      { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    resultat = { resultat: r.resultat, godkjent_beloep: r.godkjent_beloep };
    if ('subsidiaert_godkjent_beloep' in r)
      resultat.subsidiaert_godkjent_beloep = r.subsidiaert_godkjent_beloep;
    if ('poster' in r) resultat.poster = r.poster;
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
  }
  return svar('vederlag', k.id, v, resultat, forbehold);
}

export const VEDERLAG_DELVIS = [
  P1({ vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true }),
  { resultat: 'delvis_godkjent', godkjent_beloep: 100000 },
] as const;

export const FRIST_FULLT = [
  { frist_varsel_ok: true, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 },
  { resultat: 'godkjent', godkjent_dager: 20 },
] as const;

export function utenFelt(k: Data, felt: string): Data {
  return Object.fromEntries(Object.entries(k).filter(([n]) => n !== felt));
}

export function esc(t: string): string {
  return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
