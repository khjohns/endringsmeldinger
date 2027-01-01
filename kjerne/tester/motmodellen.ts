/**
 * Forløpene modellen i Lean har skrevet ut, prøvd mot den ekte kjernen (#3498, avgjort 26.12). Hvert
 * brev er her bare det det sier om forholdet, for utfallet av forholdet avhenger ikke av
 * vederlaget og fristen. Hvert steg sendes gjennom kommandoen.
 *
 * Er kjernen og modellen uenige, gjelder vedtaket.
 */

import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import {
  harKrevdTilbud,
  svarenePaaKravpostene,
  kravposterI,
  utregningIVederlaget,
  venterPaaTilbud,
} from '../spor/vederlag/format.ts';
import { besvarteKravposter } from '../spor/vederlag/utledning.ts';
import { tilstandenIVederlaget } from '../utledning/visning.ts';
import type { Formutfall, GodtattOppgjoer, Kravpost, Utsagn } from '../typer.ts';
import { registrertDato } from '../format/leser.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { brevene } from '../spor/forhold/utledning.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { FULLT, godta, svarVederlag } from './omleggingsforloep.ts';
import { SOM_BREV } from './brevet.ts';
import { parallelleForloep } from './parallelleForloep.ts';
import {
  type Data,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  laast,
} from './brevsak.ts';

const MAPPE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../docs/vedlegg/vernet-2026-12-25/modell/resultater'
);

/**
 * Et brev har nummeret i modellen. 0 er påberopelsen selv, og `null` et brev som ikke er sendt i saken av
 * totalentreprenøren. Et dokument har datoen når brevet oppgir den: den samme dagen, eller en før.
 */
type Sted = { brev: number | null } | { dokument: number; dato?: 'samme' | 'foer' };
interface Varsel {
  punkt: string;
  sted: Sted;
  /** Nummeret til det varselet gjelder. */
  gjelder?: number;
}
type OmForholdet =
  | 'trekker'
  | 'godtarAvslaget'
  | { paaberoper: { grunn: string; dato: number; varsler: { sted: Sted }[] }; nr?: number }
  | { hvis: { svar: string }[]; ellers: 'godkjent' | 'avslaatt' | 'frafalt' }
  | { korrigererDatoen: number; annen?: boolean }
  /** Byttet av varselet i et kort brev. `punkt` er bestemmelsen varselet er etter. */
  | { viserTil: { foer: Varsel; naa: Varsel }[] }
  /** Et brev om vederlaget eller fristen, som en senere påberopelse viser til. */
  | { varselbrev: number };
interface Linje {
  sett: string;
  nr: number;
  etter: number | null;
  arv?: unknown;
  hendelse: {
    brev?: {
      nr: number;
      dato: number;
      fra: 'TE' | 'BH';
      datoer: { nr: number; dato: number }[];
      forholdet?: OmForholdet | null;
    } & Record<string, unknown>;
    ordre?: unknown;
  };
  avvist: boolean;
  utfall?: Utfall;
}
interface Utfall {
  forholdetStaar: boolean;
  forholdetAvklart: boolean;
  avsluttet: boolean;
}
/** Kjeden av det brevene sier om forholdet, og utfallet etter det siste, eller `null` når det avvises. */
interface Kjede {
  kilde: string;
  steg: OmForholdet[];
  utfall: Utfall | null;
}

const ANNET = ['vederlaget', 'fristen', 'varsler', 'omVarsler', 'spoer', 'svarerPaa', 'datoer'];
const harInnhold = (v: unknown) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

type Brev = NonNullable<Linje['hendelse']['brev']>;
/** Sendte brev og daterte dokumenter fram til en linje, med det brevene sier om forholdet. */
interface Forloep {
  steg: OmForholdet[];
  dato: number | null;
  brevene: number[];
}

/** Stegene uten brevene om vederlaget og fristen som ingen påberopelse viser til. */
const utenResten = (steg: OmForholdet[]): OmForholdet[] => {
  const stedene = (om: OmForholdet): Sted[] => {
    if (typeof om === 'string') return [];
    if ('paaberoper' in om) return om.paaberoper.varsler.map((v) => v.sted);
    return 'viserTil' in om ? om.viserTil.flatMap((v) => [v.foer.sted, v.naa.sted]) : [];
  };
  const viserTil = new Set(
    steg.flatMap(stedene).flatMap((sted) => ('brev' in sted ? (sted.brev ?? []) : []))
  );
  return steg.filter(
    (om) => typeof om === 'string' || !('varselbrev' in om) || viserTil.has(om.varselbrev)
  );
};

/**
 * De unike kjedene i fila. En kjede som gir flere utfall, avhenger av noe annet enn forholdet. Et
 * forløp følges til endringsordren som stenger saken, for kjeden har ikke med endringsordren.
 */
function kjedene(fil: string): Kjede[] {
  const raa = readFileSync(join(MAPPE, fil));
  const linjer = (fil.endsWith('.gz') ? gunzipSync(raa) : raa)
    .toString('utf8')
    .trimEnd()
    .split('\n');
  const foer = new Map<string, Forloep>();
  const unike = new Map<string, Kjede>();
  const flertydige = new Set<string>();
  for (const linje of linjer) {
    const l = JSON.parse(linje) as Linje;
    if (l.etter === null && l.arv) continue;
    const forrige: Forloep | undefined =
      l.etter === null ? { steg: [], dato: null, brevene: [] } : foer.get(`${l.sett}/${l.etter}`);
    if (!forrige) continue;
    const { brev, ordre } = l.hendelse;
    if (ordre && !l.avvist) continue;
    const om = brev?.forholdet;
    // Et brev som avvises, kan være avvist for noe annet det sier.
    if (l.avvist && (!om || ANNET.some((n) => harInnhold(brev![n])))) continue;
    const fraTe = brev?.fra === 'TE';
    const alle = om
      ? [...forrige.steg, medEgetSted(om, brev!, forrige)]
      : fraTe
        ? [...forrige.steg, { varselbrev: brev.nr }]
        : forrige.steg;
    if (!l.avvist)
      foer.set(`${l.sett}/${l.nr}`, {
        steg: alle,
        dato: datoenEtter(om, forrige.dato),
        brevene: fraTe ? [...forrige.brevene, brev.nr] : forrige.brevene,
      });
    if (!om) continue;
    const ny = utenResten(alle);
    const utfall = l.avvist
      ? null
      : {
          forholdetStaar: l.utfall!.forholdetStaar,
          forholdetAvklart: l.utfall!.forholdetAvklart,
          avsluttet: l.utfall!.avsluttet,
        };
    const noekkel = JSON.stringify(ny, (felt, v: unknown) => (felt === 'nr' ? undefined : v));
    const kjent = unike.get(noekkel);
    if (kjent && JSON.stringify(kjent.utfall) !== JSON.stringify(utfall)) flertydige.add(noekkel);
    unike.set(noekkel, { kilde: `${l.sett}/${l.nr}`, steg: ny, utfall });
  }
  for (const f of flertydige) unike.delete(f);
  return [...unike.values()];
}

/** Datoen i påberopelsen som gjelder etter `om`, eller `null` når saken ikke har noen. */
function datoenEtter(om: OmForholdet | null | undefined, foer: number | null): number | null {
  if (!om || om === 'godtarAvslaget') return foer;
  if (om === 'trekker') return null;
  if ('paaberoper' in om) return om.paaberoper.dato;
  return 'korrigererDatoen' in om ? om.korrigererDatoen : foer;
}

/**
 * Varselet er brevet selv, eller noe annet. Av datoen betyr det bare noe om den er en annen enn den
 * som gjelder fra før (`foer`): 0 er den samme, og 1 en annen. En korrigering sier det i `annen`.
 */
function medEgetSted(om: OmForholdet, brev: Brev, { dato: foer, brevene }: Forloep): OmForholdet {
  if (typeof om === 'string') return om;
  if ('korrigererDatoen' in om) return { ...om, annen: om.korrigererDatoen !== foer };
  const eget = (s: Sted): Sted => {
    if ('brev' in s)
      return { brev: s.brev === brev.nr ? 0 : brevene.includes(s.brev!) ? s.brev : null };
    const oppgitt = brev.datoer.find((d) => d.nr === s.dokument);
    return oppgitt ? { ...s, dato: oppgitt.dato === brev.dato ? 'samme' : 'foer' } : s;
  };
  if ('viserTil' in om)
    return {
      viserTil: om.viserTil.map(({ foer, naa }) => ({
        foer: { punkt: foer.punkt, sted: eget(foer.sted) },
        naa: { punkt: naa.punkt, sted: eget(naa.sted) },
      })),
    };
  if (!('paaberoper' in om)) return om;
  const { grunn, varsler } = om.paaberoper;
  const dato = foer === null || foer === om.paaberoper.dato ? 0 : 1;
  return {
    paaberoper: { grunn, dato, varsler: varsler.map((v) => ({ sted: eget(v.sted) })) },
    nr: brev.nr,
  };
}

const KATEGORI: Record<string, [string, string]> = {
  paaleggFraByggherren: ['endring', 'irregulaer_endring'],
  paaleggFraMyndighet: ['endring', 'lovendring_gjenstand'],
  lovEllerGebyr: ['endring', 'gebyrer_og_avgifter'],
  samordning: ['endring', 'samordning'],
  sviktEllerAnnet: ['svikt', 'medvirkning'],
};

type Sak = ReturnType<typeof sak>;

const annenDag = (dato: string | undefined) =>
  dato === '2026-10-01' ? '2026-09-30' : '2026-10-01';

type Dokumentpunkt = { varsel_id: string; hjemmel: string; gjelder?: string };
const grunnen = (gjelder: number | undefined) => `Grunn ${gjelder ?? 0}`;
/** Et dokument varsler om alt modellen kan vise til det for. */
const PUNKTENE = [
  { spor: 'forhold', hjemmel: '32.2' },
  { spor: 'vederlag', hjemmel: '34.1.2' },
  ...['34.1.3', '34.3.3', '34.4'].flatMap((hjemmel) =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ spor: 'vederlag', hjemmel, gjelder: grunnen(n) }))
  ),
];
interface Vederlagsvarslene {
  /** ID-en til varselet etter bestemmelsen og det det gjelder. */
  varsler: Map<string, string>;
  /** Kravet eller et varsel i brevet, når brevet ikke har varselet det vises til. */
  annet?: string;
}

/** Varslene i brevene og dokumentene forløpet har så langt, etter nummeret i modellen. */
interface Varslene {
  brev: Map<number, string>;
  dokument: Map<
    number,
    { dokument: string; varsel: string; dato: string; punktene: Dokumentpunkt[] }
  >;
  /** Brevet i vederlaget, etter nummeret, med varslene i det. */
  vederlag: Map<number, Vederlagsvarslene>;
  kravpostvarsler?: Map<string, Map<string, string>>;
  oppgitteDatoer?: Map<number, string>;
}

const dagenEtter = (s: Sak): string => s.kontekst('TE').tidspunkt().toISOString().slice(0, 10);

/** Varselet slik kommandoen viser til det. Et dokument legges til når et brev viser til det første gang. */
function varselvalget(s: Sak, { brev, dokument, vederlag }: Varslene, sted: Sted): Data | string {
  if ('brev' in sted)
    return sted.brev === 0
      ? 'paaberopelsen'
      : { varsel: brev.get(sted.brev!) ?? vederlag.get(sted.brev!)?.annet ?? 'ingen' };
  const dato = sted.dato && (sted.dato === 'samme' ? dagenEtter(s) : '2026-09-20');
  if (!dokument.has(sted.dokument)) {
    const rad = s.send(
      'TE',
      {
        type: 'registrert_brev',
        innhold: PUNKTENE.map((p) => ({ ...p, avsender: 'TE', art: 'varsel' })),
        sendt:
          dato && dato > s.journal.at(-1)!.tidsstempel.slice(0, 10)
            ? s.journal.at(-1)!.tidsstempel.slice(0, 10)
            : (dato ?? '2026-09-20'),
        ...SOM_BREV,
        dokumentasjon: [randomUUID()],
      },
      true
    );
    const [{ varsel_id: varsel }] = rad.data.innhold as [{ varsel_id: string }];
    const punktene = rad.data.innhold as Dokumentpunkt[];
    dokument.set(sted.dokument, {
      dokument: rad.event_id,
      varsel,
      dato: dato ?? '2026-09-20',
      punktene,
    });
  }
  const { dokument: id, varsel } = dokument.get(sted.dokument)!;
  return dato ? { dokument: id, varsel, dato } : { varsel };
}

/** ID-en til varselet på stedet i den gjeldende påberopelsen. */
function iPaaberopelsen(s: Sak, { brev, dokument }: Varslene, sted: Sted): string {
  const u = s.u();
  const id = 'brev' in sted ? brev.get(sted.brev!) : dokument.get(sted.dokument)?.dokument;
  const stedet = 'brev' in sted ? u.elementer[id!]?.hendelse : id;
  const varslet = varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav);
  return (
    varslet.find(({ henvisning: h }) => ('dokument' in h ? h.dokument : h.hendelse) === stedet)
      ?.id ?? 'ingen'
  );
}

function kommandoen(s: Sak, om: OmForholdet, varslene: Varslene): ['TE' | 'BH', Data] {
  if (typeof om !== 'string' && 'varselbrev' in om)
    return ['TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }];
  if (om === 'trekker') return ['TE', { type: 'trekk', spor: 'forhold' }];
  if (om === 'godtarAvslaget')
    return [
      'TE',
      {
        type: 'aksept',
        spor: 'forhold',
        svar: s.u().spor.forhold.sisteSvar?.id ?? 'ingen',
        regelversjon: KJERNE.regler.versjon,
      },
    ];
  if ('paaberoper' in om) {
    const { grunn } = om.paaberoper;
    const [hovedkategori, underkategori] = KATEGORI[grunn]!;
    const u = s.u();
    const siste = u.spor.forhold.gjeldendeKrav ? u.datoopplysninger.at(-1) : undefined;
    // Uten et pålegg er det datoen totalentreprenøren ble klar over forholdet (VS-U146 punkt 17).
    const felt =
      siste?.felt ?? (grunn.startsWith('paalegg') ? 'paalegg_mottatt' : 'klar_over_forholdet');
    return [
      'TE',
      {
        ...PAABEROPELSE,
        ...(om.paaberoper.varsler.length
          ? { varsler: om.paaberoper.varsler.map((v) => varselvalget(s, varslene, v.sted)) }
          : {}),
        innhold: {
          hovedkategori,
          underkategori,
          [felt]: om.paaberoper.dato === 0 ? (siste?.dato ?? '2026-10-01') : annenDag(siste?.dato),
        },
      },
    ];
  }
  if ('viserTil' in om) {
    const [{ foer, naa }, ...flere] = om.viserTil as [(typeof om.viserTil)[number]];
    if (flere.length) throw new Error(`Byttet gjelder flere varsler: ${JSON.stringify(om)}`);
    const til = varselvalget(s, varslene, naa.sted);
    return [
      'TE',
      {
        type: 'bytte_av_varsel',
        fra: foer.punkt === 'p32_2' ? iPaaberopelsen(s, varslene, foer.sted) : 'ingen',
        til: [til === 'paaberopelsen' ? { varsel: 'ingen' } : til],
      },
    ];
  }
  if ('korrigererDatoen' in om) {
    const siste = s.u().datoopplysninger.at(-1);
    return [
      'TE',
      {
        type: 'korrigering',
        gjelder: siste?.id ?? 'ingen',
        [siste?.felt ?? 'paalegg_mottatt']: om.annen ? annenDag(siste?.dato) : siste?.dato,
      },
    ];
  }
  if (!('ellers' in om) || kanIkkeUttrykkes(om))
    throw new Error(`Steget venter: ${JSON.stringify(om)}`);
  const { forhold } = s.u().spor;
  const krav = forhold.gjeldendeKrav;
  const svaret = svar(
    'forhold',
    krav?.id ?? 'ingen',
    {
      resultat: om.ellers === 'frafalt' ? 'paalegg_frafalt' : om.ellers,
      // VS-U178. Uten et eget utfall ved for sen varsling har modellen ingen innsigelse.
      grunnlag_varslet_i_tide: om.hvis.length === 0,
    },
    {}
  );
  return forhold.gjeldendeSvar
    ? ['BH', { type: 'revisjon', erstatter: forhold.gjeldendeSvar.id, svar: svaret }]
    : ['BH', { type: 'brev', svar: [svaret] }];
}

const utfallet = (journal: Sak['journal']): Utfall => {
  const u = utledJournal(journal, KJERNE);
  expect(u.begrensninger).toEqual([]);
  const avsluttet = Boolean(avsluttetAvTe(u));
  return {
    forholdetStaar: u.spor.forhold.gjeldendeKrav !== null && !avsluttet && !u.preklusjonGodtatt,
    forholdetAvklart: u.forholdAvklart,
    avsluttet,
  };
};

/** Nummeret til brevet i modellen, når en senere påberopelse kan vise til det. */
const brevnummeret = (om: OmForholdet): number | undefined =>
  typeof om === 'string'
    ? undefined
    : 'varselbrev' in om
      ? om.varselbrev
      : 'paaberoper' in om
        ? om.nr
        : undefined;

/**
 * En godkjenning også når innsigelsen fører frem. Modellen avviser den, og kommandoen har ingen form for den:
 * svaret med en innsigelse er alltid subsidiært.
 */
const kanIkkeUttrykkes = (om: OmForholdet): boolean =>
  typeof om !== 'string' && 'ellers' in om && om.hvis.some((h) => h.svar !== 'avslaatt');

/** Hva kjernen gjør annerledes enn modellen i kjeden, eller `null`. */
function avviket({ steg, utfall }: Kjede): unknown {
  const s = sak();
  const varslene: Varslene = { brev: new Map(), dokument: new Map(), vederlag: new Map() };
  for (const [i, om] of steg.entries()) {
    if (utfall === null && i === steg.length - 1 && kanIkkeUttrykkes(om)) return null;
    const [part, kommando] = kommandoen(s, om, varslene);
    if (utfall === null && i === steg.length - 1)
      return s.avvist(part, kommando) === null ? 'tatt imot' : null;
    // Kjernen avviser en korrigering til den samme datoen, og utfallet er det samme uten den.
    if (typeof om !== 'string' && 'korrigererDatoen' in om && !om.annen) {
      const regel = s.avvist(part, kommando);
      if (regel !== 'DATOEN_ER_UENDRET') return { steg: i + 1, regel };
      continue;
    }
    try {
      const { data } = s.send(part, kommando);
      const [sendt] = [...((data.krav ?? []) as Data[]), ...((data.utsagn ?? []) as Data[])];
      const nr = brevnummeret(om);
      if (sendt && nr !== undefined) varslene.brev.set(nr, sendt.id as string);
    } catch (feil) {
      return { steg: i + 1, feil: String(feil) };
    }
  }
  const naa = utfallet(s.journal);
  return JSON.stringify(naa) === JSON.stringify(utfall) ? null : naa;
}

export function proevForholdskjedene(kjeder: Kjede[]) {
  return kjeder.map((kjede) => ({ kilde: kjede.kilde, avvik: avviket(kjede) }));
}

export function proevForholdet(fil: 'funnene.jsonl' | 'forloepene.jsonl.gz', antall: number) {
  describe(`forholdet i ${fil}`, () => {
    const kjeder = kjedene(fil);

    it('har kjedene som prøves', () => expect(kjeder.length).toBe(antall));

    it('gir utfallet i modellen i kjernen', async () => {
      const svar =
        fil === 'forloepene.jsonl.gz'
          ? await parallelleForloep<ReturnType<typeof proevForholdskjedene>[number]>(
              new URL('./forhold-arbeider.ts', import.meta.url),
              kjeder
            )
          : proevForholdskjedene(kjeder);
      expect(svar.map((s) => s.kilde)).toEqual(kjeder.map((k) => k.kilde));
      const ulike = svar.flatMap(({ avvik }, i) =>
        avvik === null ? [] : [{ ...kjeder[i], avvik }]
      );
      expect(ulike).toEqual([]);
    }, 60_000);
  });
}

// ---------- Vederlaget (#3560) ----------

/** Delene av fase 2 en rekke kan vente på, i rekkefølgen de bygges. V7 og V8 har ingen rekker. */
const DELENE = ['V1', 'V2', 'V3', 'V4a', 'V5', 'V4b', 'V6'] as const;
type Del = (typeof DELENE)[number];
/** Delene som er bygget. Rekkene for de andre telles, og prøves når delen er bygget. */
const BYGGET: ReadonlySet<Del> = new Set(['V1', 'V2', 'V3', 'V4a', 'V5', 'V4b', 'V6']);

const VEDERLAGSVARSEL: Record<string, string> = {
  p34_1_2: '34.1.2',
  p34_1_3: '34.1.3',
  p34_3_3: '34.3.3',
  p34_4: '34.4',
};
interface Kravposten {
  navn: number;
  oppgjoer: number | 'enhetspriser' | 'justerteEnhetspriser' | 'regning';
  saerskilt: boolean;
  varsler: Varsel[];
}
interface Vederlagskrav {
  krever: Kravposten[];
  trekkerKravposter: number[];
  viserTil: Varsel[];
  selvVarsel: boolean;
}
interface Postsvar {
  hvisForSent: unknown;
  mot34_1_3?: Varsel[] | null;
  hvis34_1_3?: number | null;
  mot34_3_3?: Varsel[] | null;
  godkjenner: number | string;
  hvisKravetsForm?: string | null;
  berOmTilbud: boolean;
  merknad344: Varsel[] | null;
}
interface Vederlagssvaret {
  forSent: boolean;
  svaretForSent: Sted[];
  ikkeHindret: boolean;
  poster: Postsvar[];
}
type OmVederlaget =
  | 'trekker'
  | 'godtar'
  | Vederlagskrav
  | { bytter: { navn: number; foer: Varsel; naa: Varsel }[]; viserTil: Varsel[] }
  | Vederlagssvaret;
/** Det ett brev sier om forholdet og vederlaget. */
interface Vederlagsbrev {
  nr: number;
  fra: 'TE' | 'BH';
  forholdet: OmForholdet | null;
  vederlaget: OmVederlaget | null;
  varsler: { punkt: string; gjelder: number }[];
  omVarsler: { varsel: Varsel; innsigelse: boolean }[];
  /** Datoene brevet oppgir for dokumenter, mot brevet, eller mot kravet når brevet bare viser til et varsel. */
  datoer: { nr: number; dato: 'samme' | 'foer' | 'etter'; kjent: boolean }[];
  /** Brevet i modellen oppgir datoer oversetteren ikke tar med, fordi det ikke sier noe om vederlaget. */
  datoerUtelatt: boolean;
}
interface Ledd {
  hvis: { svar: unknown; innsigelse?: { forSent?: string } | string }[];
  ellers: unknown;
  merknad344?: unknown;
  berOmTilbud?: boolean;
}
interface Vederlagsutfall {
  krav: { navn: number; oppgjoer: unknown }[] | null;
  svar: Ledd[] | null;
  godtatt: boolean;
  sammenfall: { navn: number; oppgjoer: unknown }[] | null;
  avklart: unknown[] | null;
  avsluttet: boolean;
}
interface Vederlagskjede {
  kilde: string;
  fristbrev?: Brev[];
  brev: Vederlagsbrev[];
  utfall: Vederlagsutfall | null;
  del: Del;
}

/** Delene brevet trenger ut over kravposten. `nr` er nummeret til brevet i modellen. */
function deleneI(b: Vederlagsbrev, nr: number): Del[] {
  const ut: Del[] = ['V1'];
  const v = b.vederlaget;
  if (b.varsler.length || b.datoer.length) ut.push('V2');
  // Å rette datoen for et dokument er et kort brev som bytter av varsel.
  if (b.datoer.some((d) => d.kjent)) ut.push('V6');
  if (b.omVarsler.length) ut.push('V6');
  if (!v) return ut;
  if (typeof v === 'string') return [...ut, 'V5'];
  if ('bytter' in v) return [...ut, v.bytter.length ? 'V6' : 'V2'];
  if ('krever' in v) {
    // Uten et eget varsel er kravet varselet for hver kravpost, etter bestemmelsene posten trenger.
    const selv = (k: Kravposten) => [
      ...(k.saerskilt ? ['p34_1_3'] : []),
      ...(k.oppgjoer === 'justerteEnhetspriser' ? ['p34_3_3'] : []),
      ...(k.oppgjoer === 'regning' ? ['p34_4'] : []),
    ];
    const vanlig = v.krever.every(
      (k) =>
        k.varsler.every((x) => 'brev' in x.sted && x.sted.brev === nr) &&
        k.varsler
          .map((x) => x.punkt)
          .sort()
          .join() === selv(k).join()
    );
    if (!vanlig || v.viserTil.length || v.selvVarsel) ut.push('V2');
    return ut;
  }
  if (v.forSent || v.svaretForSent.length || v.ikkeHindret) ut.push('V3');
  for (const p of v.poster) {
    if (p.hvisForSent !== null || p.mot34_1_3 != null || p.hvis34_1_3 != null) ut.push('V3');
    if (
      typeof p.godkjenner !== 'number' ||
      p.mot34_3_3 != null ||
      p.hvisKravetsForm != null ||
      p.berOmTilbud ||
      p.merknad344 !== null
    )
      ut.push(p.berOmTilbud ? 'V4b' : 'V4a');
  }
  return ut;
}

/**
 * De unike rekkene av brev om forholdet og vederlaget, til og med et brev om vederlaget. En rekke som gir
 * flere utfall, avhenger av noe annet, og er ikke med. Et forløp følges til endringsordren.
 */
function vederlagskjedene(fil: string): Vederlagskjede[] {
  const raa = readFileSync(join(MAPPE, fil));
  const tekst = (fil.endsWith('.gz') ? gunzipSync(raa) : raa).toString('utf8').trimEnd();
  interface Foer {
    brev: { brev: Vederlagsbrev; nr: number }[];
    fristbrev: Brev[];
    forholdet: Forloep;
    deler: Del[];
    /** Dokumentene brevene har oppgitt en dato for. */
    dokumenter: number[];
    dokumentdatoer: Map<number, number>;
    kravdato: number;
  }
  const foer = new Map<string, Foer>();
  const unike = new Map<string, Vederlagskjede | null>();
  for (const linje of tekst.split('\n')) {
    const l = JSON.parse(linje) as Linje;
    if (l.etter === null && l.arv) continue;
    const forrige: Foer | undefined =
      l.etter === null
        ? {
            brev: [],
            fristbrev: [],
            forholdet: { steg: [], dato: null, brevene: [] },
            deler: [],
            dokumenter: [],
            dokumentdatoer: new Map(),
            kravdato: 0,
          }
        : foer.get(`${l.sett}/${l.etter}`);
    if (!forrige) continue;
    const { brev, ordre } = l.hendelse;
    if (ordre) continue;
    const om = brev?.forholdet;
    const iVederlaget = <T>(liste: unknown, punkt: (x: T) => string): T[] =>
      ((liste ?? []) as T[]).filter((x) => punkt(x) in VEDERLAGSVARSEL);
    const vederlaget = (brev?.vederlaget ?? null) as OmVederlaget | null;
    const nyttKrav =
      vederlaget !== null && typeof vederlaget !== 'string' && 'krever' in vederlaget;
    const kravdato = nyttKrav ? brev!.dato : forrige.kravdato;
    const dagen = vederlaget !== null && !nyttKrav ? kravdato : (brev?.dato ?? 0);
    const datoer = new Map(forrige.dokumentdatoer);
    for (const { nr, dato } of brev?.datoer ?? []) datoer.set(nr, dato);
    const dokumenterIKravet =
      vederlaget && typeof vederlaget !== 'string' && 'viserTil' in vederlaget
        ? [
            ...vederlaget.viserTil,
            ...('krever' in vederlaget ? vederlaget.krever.flatMap((k) => k.varsler) : []),
          ].flatMap((v) => ('dokument' in v.sted ? [v.sted.dokument] : []))
        : [];
    const datoeneIBrevet = [...(brev?.datoer ?? [])];
    for (const nr of new Set(dokumenterIKravet)) {
      if (
        !datoeneIBrevet.some((d) => d.nr === nr) &&
        !forrige.brev.some(({ brev: b }) => b.datoer.some((d) => d.nr === nr)) &&
        datoer.has(nr)
      )
        datoeneIBrevet.push({ nr, dato: datoer.get(nr)! });
    }
    const her: Vederlagsbrev | null = brev
      ? {
          nr: brev.nr,
          fra: brev.fra,
          forholdet: om ? medEgetSted(om, brev, forrige.forholdet) : null,
          vederlaget,
          varsler: iVederlaget(brev.varsler, (x: { punkt: string; gjelder: number }) => x.punkt),
          omVarsler: iVederlaget(
            brev.omVarsler,
            (x: Vederlagsbrev['omVarsler'][number]) => x.varsel.punkt
          ),
          datoer: vederlaget
            ? datoeneIBrevet.map(({ nr, dato }) => ({
                nr,
                dato: dato === dagen ? 'samme' : dato < dagen ? 'foer' : 'etter',
                kjent: brev.datoer.some((d) => d.nr === nr) && forrige.dokumenter.includes(nr),
              }))
            : [],
          datoerUtelatt: !vederlaget && brev.datoer.length > 0,
        }
      : null;
    const omVederlaget =
      her && Boolean(her.vederlaget || her.varsler.length || her.omVarsler.length);
    const alle =
      her && (om || omVederlaget) ? [...forrige.brev, { brev: her, nr: brev!.nr }] : forrige.brev;
    // Brevet viser til et brev som bare gjelder fristen, og som ikke er med i rekken.
    const utenfor =
      her !== null &&
      viserTilI(her).some(
        ({ sted }) =>
          'brev' in sted &&
          forrige.forholdet.brevene.includes(sted.brev!) &&
          !alle.some((x) => x.nr === sted.brev)
      );
    if (utenfor) continue;
    const deler = omVederlaget ? [...forrige.deler, ...deleneI(her, brev!.nr)] : forrige.deler;
    // Et avvist brev som også svarer på et fristvarsel, trenger V6 for å prøve avvisningen.
    if (
      omVederlaget &&
      l.avvist &&
      ((brev?.omVarsler ?? []) as Vederlagsbrev['omVarsler']).some(
        (x) => !(x.varsel.punkt in VEDERLAGSVARSEL)
      )
    )
      deler.push('V6');
    if (!l.avvist)
      foer.set(`${l.sett}/${l.nr}`, {
        brev: alle,
        fristbrev:
          brev &&
          (brev.forholdet ||
            brev.fristen ||
            harInnhold(brev.varsler) ||
            harInnhold(brev.omVarsler) ||
            harInnhold(brev.svarerPaa))
            ? [...forrige.fristbrev, brev]
            : forrige.fristbrev,
        deler,
        dokumenter: [...forrige.dokumenter, ...(brev?.datoer ?? []).map((d) => d.nr)],
        dokumentdatoer: datoer,
        kravdato,
        forholdet: {
          steg: [],
          dato: datoenEtter(om, forrige.forholdet.dato),
          brevene:
            brev?.fra === 'TE'
              ? [...forrige.forholdet.brevene, brev.nr]
              : forrige.forholdet.brevene,
        },
      });
    if (!omVederlaget) continue;
    // Et brev som avvises, kan være avvist for noe annet det sier.
    if (
      l.avvist &&
      ['forholdet', 'fristen', 'spoer', 'svarerPaa'].some((n) => harInnhold(brev![n]))
    )
      continue;
    const { vederlaget: iVederlagsutfallet, avsluttet } = (l.utfall ?? {}) as unknown as {
      vederlaget: Omit<Vederlagsutfall, 'avsluttet'>;
      avsluttet: boolean;
    };
    const utfall = l.avvist ? null : { ...iVederlagsutfallet, avsluttet };
    // Brevene nummereres etter plassen i rekken, så den samme rekken i to forløp er én.
    const plassen = new Map(alle.map(({ nr }, i) => [nr, i + 1]));
    const noekkel = JSON.stringify(
      alle.map((x) => x.brev),
      (felt, v: unknown) =>
        felt === 'nr' ? undefined : felt === 'brev' ? (plassen.get(v as number) ?? v) : v
    );
    const kjent = unike.get(noekkel);
    if (kjent === undefined)
      unike.set(noekkel, {
        kilde: l.sett + '/' + l.nr,
        ...(l.avvist &&
        ((brev?.omVarsler ?? []) as Vederlagsbrev['omVarsler']).some(
          (x) => !(x.varsel.punkt in VEDERLAGSVARSEL)
        )
          ? { fristbrev: [...forrige.fristbrev, brev!] }
          : {}),
        brev: alle.map((x) => x.brev),
        utfall,
        del: [...DELENE].reverse().find((d) => deler.includes(d))!,
      });
    else if (kjent && JSON.stringify(kjent.utfall) !== JSON.stringify(utfall))
      unike.set(noekkel, null);
  }
  return [...unike.values()].filter((k) => k !== null);
}

const FORMEN = {
  enhetspriser: { oppgjoersform: 'enhetspriser' },
  justerteEnhetspriser: {
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  },
  regning: { oppgjoersform: 'regningsarbeid' },
} as const;

/** Varselet slik en kravpost eller et kort brev viser til det. */
function vistVarsel(
  s: Sak,
  b: Vederlagsbrev,
  { punkt, sted, gjelder }: Varsel,
  varslene: Varslene
) {
  const hjemmel = VEDERLAGSVARSEL[punkt]!;
  const grunn = { gjelder: grunnen(gjelder) };
  if ('brev' in sted) {
    if (
      sted.brev === b.nr &&
      !(b.vederlaget && typeof b.vederlaget !== 'string' && 'bytter' in b.vederlaget)
    )
      return { kravet: true, ...grunn };
    const brevet = varslene.vederlag.get(sted.brev!);
    const eget = brevet?.varsler.get(`${hjemmel} ${hjemmel === '34.1.2' ? 0 : gjelder}`);
    return {
      varsel: eget ?? brevet?.annet ?? varslene.brev.get(sted.brev!) ?? 'ingen',
      ...grunn,
    };
  }
  const oppgitt = b.datoer.find((d) => d.nr === sted.dokument);
  if (oppgitt) {
    const { gjeldendeKrav } = s.u().spor.vederlag;
    const dagen =
      b.vederlaget && typeof b.vederlaget !== 'string' && 'krever' in b.vederlaget
        ? dagenEtter(s)
        : gjeldendeKrav
          ? registrertDato(brevene(s.u()).find((d) => d.id === gjeldendeKrav.dokument)!)
          : dagenEtter(s);
    const dag = new Date(dagen);
    dag.setUTCDate(dag.getUTCDate() + 1);
    const dato =
      oppgitt.dato === 'samme'
        ? dagen
        : oppgitt.dato === 'foer'
          ? '2026-09-20'
          : dag.toISOString().slice(0, 10);
    varselvalget(s, varslene, { dokument: sted.dokument, dato: 'foer' });
    varslene.dokument.get(sted.dokument)!.dato = dato;
  }
  if (!varslene.dokument.has(sted.dokument) && varslene.oppgitteDatoer?.has(sted.dokument)) {
    varselvalget(s, varslene, { dokument: sted.dokument, dato: 'foer' });
    varslene.dokument.get(sted.dokument)!.dato = varslene.oppgitteDatoer.get(sted.dokument)!;
  }
  const dokumentet = varslene.dokument.get(sted.dokument);
  if (!dokumentet) return { varsel: 'ingen', ...grunn };
  const punktet = dokumentet.punktene.find(
    (p) => p.hjemmel === hjemmel && (hjemmel === '34.1.2' || p.gjelder === grunn.gjelder)
  )!;
  return {
    varsel: punktet.varsel_id,
    dokument: dokumentet.dokument,
    dato: dokumentet.dato,
    ...grunn,
  };
}

const erBrevet = ({ sted }: Varsel, nr: number) => 'brev' in sted && sted.brev === nr;

/** Varslene brevet viser til. */
const viserTilI = ({ vederlaget: v }: Vederlagsbrev): Varsel[] =>
  v === null || typeof v === 'string' || !('viserTil' in v)
    ? []
    : [...v.viserTil, ...('krever' in v ? v.krever.flatMap((k) => k.varsler) : [])];

/** Et varsel etter punkt 34.1.2 sier ikke hva det gjelder. */
const utenGrunnen = (valg: Data): Data =>
  Object.fromEntries(Object.entries(valg).filter(([felt]) => felt !== 'gjelder'));

/** Leser varslene brevet ga, så et senere brev kan vise til dem. */
function husk(varslene: Varslene, nr: number, data: Data) {
  const brevet = varslene.vederlag.get(nr) ?? { varsler: new Map<string, string>() };
  const legg = (v: Data) =>
    brevet.varsler.set(
      `${v.hjemmel as string} ${((v.gjelder ?? v.arbeid ?? 'Grunn 0') as string).slice(6)}`,
      v.id as string
    );
  for (const u of (data.utsagn ?? []) as Data[])
    if (u.art === 'varsel') {
      legg(u);
      brevet.annet ??= u.id as string;
    }
  for (const k of (data.krav ?? []) as Data[]) {
    if (k.spor !== 'vederlag') continue;
    for (const v of (k.kravposter as { varsler?: Data[] }[]).flatMap((p) => p.varsler ?? []))
      if ((v.henvisning as Data).hendelse === undefined || (v.henvisning as Data).element) continue;
      else if (
        !brevet.varsler.has(
          `${v.hjemmel as string} ${(v.gjelder as string | undefined)?.slice(6) ?? 0}`
        )
      )
        legg(v);
    brevet.annet = k.id as string;
  }
  varslene.vederlag.set(nr, brevet);
}

/** Kommandoene brevet blir, med dagens felt. En senere del legger til feltene den bygger. */
function vederlagskommandoene(
  s: Sak,
  b: Vederlagsbrev,
  ider: Map<number, string>,
  varslene: Varslene,
  variant?: 'begge' | 'retting'
): ['TE' | 'BH', Data][] {
  const ut: ['TE' | 'BH', Data][] = [];
  const v = b.vederlaget;
  varslene.oppgitteDatoer ??= new Map();
  for (const d of b.datoer)
    if (!varslene.oppgitteDatoer.has(d.nr))
      varslene.oppgitteDatoer.set(d.nr, d.dato === 'samme' ? dagenEtter(s) : '2026-09-20');
  if (b.varsler.length)
    ut.push([
      'TE',
      {
        type: 'send_varsel',
        varsler: b.varsler.map(({ punkt, gjelder }) => ({
          hjemmel: VEDERLAGSVARSEL[punkt],
          ...(punkt === 'p34_3_3' || punkt === 'p34_4' ? { arbeid: grunnen(gjelder) } : {}),
          ...(punkt === 'p34_1_3' ? { gjelder: grunnen(gjelder) } : {}),
        })),
      },
    ]);
  const u = s.u();
  const { gjeldendeKrav, gjeldendeSvar, sisteSvar } = u.spor.vederlag;
  const vist = (x: Varsel) => vistVarsel(s, b, x, varslene);
  if (v === 'trekker') ut.push(['TE', { type: 'trekk', spor: 'vederlag' }]);
  else if (v === 'godtar')
    ut.push([
      'TE',
      {
        type: 'aksept',
        spor: 'vederlag',
        svar: sisteSvar?.id ?? 'ingen',
        regelversjon: KJERNE.regler.versjon,
      },
    ]);
  else if (v && 'krever' in v)
    ut.push([
      'TE',
      vederlagskrav(
        v.krever.map((k) => ({
          ...(ider.has(k.navn) ? { id: ider.get(k.navn) } : {}),
          beskrivelse: `Kravpost ${k.navn}`,
          ...(typeof k.oppgjoer === 'number'
            ? { oppgjoersform: 'tilbud', beloep: k.oppgjoer }
            : FORMEN[k.oppgjoer]),
          ...(k.saerskilt ? { saerskilt: 'produktivitet' } : {}),
          ...(k.varsler.length
            ? { varsler: k.varsler.map((x) => ({ ...vist(x), hjemmel: VEDERLAGSVARSEL[x.punkt] })) }
            : {}),
        })),
        {
          ...(v.trekkerKravposter.length
            ? { trekker: v.trekkerKravposter.map((n) => ider.get(n) ?? 'ukjent') }
            : {}),
          ...(v.viserTil.length || v.selvVarsel
            ? {
                viser_til: [
                  ...v.viserTil.map((x) => utenGrunnen(vist(x))),
                  ...(v.selvVarsel && !v.viserTil.some((x) => erBrevet(x, b.nr))
                    ? [{ kravet: true }]
                    : []),
                ],
              }
            : {}),
        }
      ),
    ]);
  else if (v && 'bytter' in v) {
    const grupper = new Map<string, { fra: string; post: string; til: Data[] }>();
    for (const { navn, foer, naa } of v.bytter) {
      const post = ider.get(navn);
      const fra =
        varslene.kravpostvarsler?.get(post!)?.get(JSON.stringify(foer)) ??
        ((vist(foer) as Data).varsel as string);
      const gruppe = grupper.get(fra + '/' + post) ?? { fra, post: post!, til: [] };
      gruppe.til.push(vist(naa));
      grupper.set(fra + '/' + post, gruppe);
    }
    for (const { fra, post, til } of grupper.values())
      ut.push(['TE', { type: 'bytte_av_varsel', fra, poster: [post], til }]);
    if (v.viserTil.length)
      ut.push([
        'TE',
        { type: 'viser_til_varsel', til: v.viserTil.map((x) => utenGrunnen(vist(x))) },
      ]);
    for (const d of b.datoer.filter((d) => d.kjent)) {
      const dokument = varslene.dokument.get(d.nr);
      if (!dokument) continue;
      const kjente = (gjeldendeKrav ? kravposterI(gjeldendeKrav) : [])
        .flatMap((p) => p.varsler ?? [])
        .filter((v) => 'dokument' in v.henvisning && v.henvisning.dokument === dokument.dokument);
      for (const v of kjente) {
        const dato =
          d.dato === 'foer'
            ? '2026-09-20'
            : d.dato === 'samme'
              ? registrertDato(brevene(u).find((b) => b.id === gjeldendeKrav?.dokument)!)
              : dagenEtter(s);
        ut.push(['TE', { type: 'retting_av_varseldato', varsel: v.id, til: dato }]);
        if (variant === 'retting')
          for (const til of [annenDag(dato), dato])
            ut.push(['TE', { type: 'retting_av_varseldato', varsel: v.id, til }]);
      }
    }
  } else if (v && 'poster' in v) {
    const poster = gjeldendeKrav ? kravposterI(gjeldendeKrav) : [];
    const vurderingene = v.poster.map((p, i): [string, Data] => {
      const post = poster[i];
      const tall = typeof p.godkjenner === 'number' ? p.godkjenner : null;
      const kravetsForm =
        post?.oppgjoersform === 'regningsarbeid'
          ? 'regning'
          : post?.oppgjoersform === 'enhetspriser'
            ? post.justert
              ? 'justerteEnhetspriser'
              : 'enhetspriser'
            : null;
      const sammeForm =
        p.godkjenner === kravetsForm ||
        (kravetsForm === 'justerteEnhetspriser' &&
          p.godkjenner === 'enhetspriser' &&
          p.hvisKravetsForm == null &&
          !p.berOmTilbud);
      const alternativ =
        !sammeForm && tall === null && p.godkjenner !== 'formenAvslaatt'
          ? FORMEN[p.godkjenner as keyof typeof FORMEN]
          : undefined;
      const justering = p.hvisKravetsForm ?? (sammeForm ? p.godkjenner : null);
      const varselId = (x: Varsel) =>
        varslene.kravpostvarsler?.get(post?.id ?? '')?.get(JSON.stringify(x)) ?? 'ingen';
      const harOrd =
        p.hvisForSent !== null && typeof p.hvisForSent === 'object' && 'medOrd' in p.hvisForSent;

      return [
        post?.betegnelse ?? 'ukjent',
        {
          aksepterer: tall !== null || sammeForm,
          ...(p.berOmTilbud ? { krever_tilbud: true } : {}),
          ...(alternativ
            ? {
                oensket_oppgjoersform: alternativ.oppgjoersform,
                ...('justert' in alternativ ? { oensket_justert: true } : {}),
              }
            : {}),
          ...(p.hvisKravetsForm != null
            ? { hvis_kravets_form: p.hvisKravetsForm === 'regning' ? 'regning' : true }
            : {}),
          ...((kravetsForm === 'justerteEnhetspriser' ||
            (kravetsForm === 'enhetspriser' && p.berOmTilbud && p.hvisKravetsForm != null)) &&
          justering != null
            ? { godtar_justering: justering === 'justerteEnhetspriser' }
            : {}),
          ...(p.mot34_3_3 != null
            ? {
                varslet_i_tide: false,
                // Kommandoen svarer på varselet kravposten trenger, og har ikke noe felt for et annet.
                ...(post?.oppgjoersform === 'enhetspriser' ? {} : { mot_34_3_3: true }),
                mot_varslene: p.mot34_3_3.map(varselId),
              }
            : p.merknad344 != null
              ? {
                  varslet_i_tide: false,
                  ...(post?.oppgjoersform === 'regningsarbeid' ? {} : { mot_34_4: true }),
                  mot_varslene: p.merknad344.map(varselId),
                }
              : kravetsForm === 'regning' ||
                  kravetsForm === 'justerteEnhetspriser' ||
                  kravetsForm === 'enhetspriser'
                ? { varslet_i_tide: true }
                : {}),
          ...(p.mot34_1_3 != null && tall === null
            ? { saerskilt_mot_varslene: p.mot34_1_3.map(varselId) }
            : {}),
          ...(p.mot34_3_3?.length === 0 || p.merknad344?.length === 0
            ? { mener_om_varselet: 'mangler' }
            : {}),

          ...(tall === null
            ? {}
            : tall === post?.beloep
              ? { vurdering: 'godkjent' }
              : tall === 0
                ? { vurdering: 'avslaatt' }
                : { vurdering: 'delvis', godkjent_beloep: tall }),
          // VS-U178. Modellen tar stilling også for ordinære poster etter en tidligere innsigelse.
          saerskilt_varslet_i_tide: p.mot34_1_3 == null,
          // En tom liste er at varselet mangler.
          ...(p.mot34_1_3?.length === 0 ? { saerskilt_mener_om_varselet: 'mangler' } : {}),
          ...(harOrd
            ? { staar_igjen: String((p.hvisForSent as { medOrd: number }).medOrd) }
            : p.hvisForSent == null
              ? {}
              : {
                  hvis_for_sent: p.hvisForSent === 'gjelderIkke' ? 'gjelder_ikke' : p.hvisForSent,
                }),
          ...(p.hvis34_1_3 == null ? {} : { begrenset_beloep: p.hvis34_1_3 }),
        },
      ];
    });
    const svaret = gjeldendeKrav
      ? vederlagssvar(s, Object.fromEntries(vurderingene), {
          // VS-U178. Bruk modellens valg også når varselet etter 34.1.2 ellers er valgfritt.
          hovedkrav_varslet_i_tide: !v.forSent,
          ...(variant === 'begge' && v.forSent && { mener_om_varselet: 'for_sent_og_mangler' }),
        })
      : svar('vederlag', 'ingen', { kravposter: [] });
    ut.push(
      gjeldendeSvar
        ? ['BH', { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: svaret }]
        : ['BH', { type: 'brev', svar: [svaret] }]
    );
  }
  for (const { varsel, innsigelse } of b.omVarsler) {
    const valg = vist(varsel);
    const id = 'varsel' in valg ? valg.varsel : 'ingen';
    const standpunkt = svar(
      'vederlag',
      id,
      {
        varslet_i_tide: !innsigelse,
        ...(varsel.punkt === 'p34_3_3' ? { godtar_justering: true } : {}),
      },
      {},
      null
    );
    const forrige = u.spor.vederlag.svarPaaVarsler.filter((x) => x.gjelder === id).at(-1);
    ut.push([
      'BH',
      forrige
        ? { type: 'revisjon', erstatter: forrige.id, svar: standpunkt }
        : { type: 'brev', svar: [standpunkt] },
    ]);
  }
  if (!b.forholdet) return ut;
  const [part, forholdet] = kommandoen(s, b.forholdet, varslene);
  // Byggherren svarer i ett brev, og totalentreprenøren i ett for hvert krav.
  const [forste] = ut;
  return part === 'BH' && forholdet.type === 'brev' && forste?.[1].type === 'brev'
    ? [
        [
          'BH',
          { type: 'brev', svar: [...(forholdet.svar as Data[]), ...(forste[1].svar as Data[])] },
        ],
      ]
    : // Etter brevet som avslutter saken, tas det ikke imot et varsel.
      b.forholdet === 'trekker' || b.forholdet === 'godtarAvslaget'
      ? [...ut, [part, forholdet]]
      : [[part, forholdet], ...ut];
}

function formutfallet(oppgjoer: Formutfall): unknown {
  const formen =
    oppgjoer.form === 'avslaatt'
      ? 'formenAvslaatt'
      : oppgjoer.form === 'ikke_sagt'
        ? 'ikkeSagt'
        : oppgjoer.form === 'tapt'
          ? 'tapt'
          : oppgjoer.form === 'regningsarbeid'
            ? 'regning'
            : 'justert' in oppgjoer && oppgjoer.justert
              ? 'justerteEnhetspriser'
              : 'enhetspriser';
  const av =
    'begrenset_av' in oppgjoer && oppgjoer.begrenset_av
      ? { begrenset: formen, etter: oppgjoer.begrenset_av.map((h) => 'p' + h.replaceAll('.', '_')) }
      : formen;
  return oppgjoer.staar_igjen ? { staarIgjen: Number(oppgjoer.staar_igjen), av } : av;
}

const formen = (p: Kravpost) =>
  p.oppgjoersform === 'regningsarbeid'
    ? 'regning'
    : p.oppgjoersform === 'enhetspriser'
      ? p.justert
        ? 'justerteEnhetspriser'
        : 'enhetspriser'
      : p.beloep;

/** Utfallet i vederlaget i kjernen, i formen til modellen. */
function vederlagsutfallet(
  u: ReturnType<Sak['u']>,
  ider: ReadonlyMap<number, string>
): Vederlagsutfall {
  expect(u.begrensninger).toEqual([]);
  const navn = new Map([...ider].map(([n, id]) => [id, n]));
  const { gjeldendeKrav: krav, gjeldendeSvar: svar, enighet } = u.spor.vederlag;
  const poster = krav ? kravposterI(krav) : [];
  const leddene =
    svar && 'poster' in svar.utregning
      ? new Map(
          svarenePaaKravpostene(svar).map((p) => [
            p.gjelder,
            // Modellen sammenligner oppgjøret ved tap. Selve leddet prøves i proevKravpostene.
            p.ledd.map((l) =>
              l.oppgjoer?.form === 'tapt'
                ? verdien(p.godtatt)
                : l.oppgjoer
                  ? formutfallet(l.oppgjoer)
                  : l.beloep
            ),
          ])
        )
      : null;
  const enigOm = enighet
    ? poster
        .filter((p) => !svar || !venterPaaTilbud(svar, p.id))
        .map((p) => ({
          navn: navn.get(p.id)!,
          oppgjoer: leddene?.get(p.id)?.[0] ?? formen(p),
        }))
    : null;
  const godtatt = Boolean(enighet?.aksept);
  return {
    krav: krav && poster.map((p) => ({ navn: navn.get(p.id)!, oppgjoer: formen(p) })),
    svar: leddene
      ? poster.map((p) => {
          const tallene: unknown[] = leddene.get(p.id)!.slice();
          return {
            berOmTilbud: !!svar && harKrevdTilbud(svar, p.id),
            ellers: tallene.pop(),
            hvis: tallene.map((t) => ({ svar: t })),
            merknad344: svar?.standpunkter.some(
              (st) =>
                st.art === 'rettidighet' &&
                st.gjelder === p.id &&
                st.hjemmel === '34.4' &&
                !st.iTide
            ),
          };
        })
      : null,
    godtatt,
    sammenfall: enigOm,
    avklart: u.forholdAvklart ? enigOm : null,
    avsluttet: Boolean(avsluttetAvTe(u)),
  };
}

/** Bare tallene og formene i leddene, for innsigelsene er prøvd i utfallet av godtakelsen. */
const sammenliknbart = (x: Vederlagsutfall) =>
  JSON.stringify([
    x.krav?.map((k) => [k.navn, k.oppgjoer]) ?? null,
    x.svar?.map((l) => [...l.hvis.map((h) => h.svar), l.ellers]) ?? null,
    x.svar?.map((l) => Boolean(l.merknad344)) ?? null,
    x.svar?.map((l) => Boolean(l.berOmTilbud)) ?? null,
    x.godtatt,
    x.sammenfall?.map((k) => [k.navn, k.oppgjoer]) ?? null,
    (x.avklart as { navn: number; oppgjoer: unknown }[] | null)?.map((k) => [k.navn, k.oppgjoer]) ??
      null,
    x.avsluttet,
  ]);

/** Modellen avviser et krav, og det siste som er sagt om forholdet, er at innsigelsen er godtatt. */
function nyttKravEtterGodtattInnsigelse({ brev, utfall }: Vederlagskjede): boolean {
  const v = brev.at(-1)!.vederlaget;
  const forholdet = brev.flatMap((b) => b.forholdet ?? []);
  const svaret = forholdet.at(-2);
  return (
    utfall === null &&
    v !== null &&
    typeof v !== 'string' &&
    'krever' in v &&
    !v.trekkerKravposter.length &&
    forholdet.at(-1) === 'godtarAvslaget' &&
    svaret !== undefined &&
    typeof svaret !== 'string' &&
    'hvis' in svaret &&
    svaret.hvis.length > 0 &&
    svaret.ellers !== 'avslaatt'
  );
}

const harKrav = (v: OmVederlaget | null | undefined): v is Vederlagskrav =>
  !!v && typeof v === 'object' && 'krever' in v;

const viserTil = (krav: Vederlagskrav, varsel: Varsel) =>
  [...krav.viserTil, ...krav.krever.flatMap((p) => p.varsler)].some(
    (v) => JSON.stringify(v) === JSON.stringify(varsel)
  );

/** Et svar på et varsel uten innsigelse, etter en innsigelse mot et annet varsel etter samme bestemmelse. */
function ingenInnsigelseEtterEnAnnen({ brev, utfall }: Vederlagskjede): boolean {
  const siste = brev.at(-1)!;
  const harHatt = (punkt: string) =>
    brev.slice(0, -1).some(({ vederlaget: v, omVarsler }) => {
      if (omVarsler.some((x) => x.innsigelse && x.varsel.punkt === punkt)) return true;
      if (v === null || typeof v === 'string' || !('poster' in v)) return false;
      if (punkt === 'p34_1_2') return v.forSent;
      return v.poster.some(
        (p) => ({ p34_1_3: p.mot34_1_3, p34_3_3: p.mot34_3_3, p34_4: p.merknad344 })[punkt] != null
      );
    });
  const kravet = brev
    .map((b) => b.vederlaget)
    .filter((v) => v === 'trekker' || harKrav(v))
    .at(-1);
  // Bygger kravet på varselet, skal svaret stå i svaret på kravet, som i modellen.
  const kravetByggerPaa = (varsel: Varsel) => harKrav(kravet) && viserTil(kravet, varsel);
  // Modellen avviser også et svar på et varsel som ikke er sendt. Det skal kjernen også gjøre.
  const erSendt = (varsel: Varsel) =>
    brev
      .slice(0, -1)
      .some(
        ({ fra, nr, varsler, vederlaget: v }) =>
          fra === 'TE' &&
          (varsler.some(
            (x) =>
              'brev' in varsel.sted &&
              varsel.sted.brev === nr &&
              x.punkt === varsel.punkt &&
              x.gjelder === varsel.gjelder
          ) ||
            (harKrav(v) && viserTil(v, varsel)))
      );
  return (
    utfall === null &&
    siste.forholdet === null &&
    siste.vederlaget === null &&
    siste.omVarsler.length > 0 &&
    siste.omVarsler.every(
      (x) =>
        !x.innsigelse && erSendt(x.varsel) && harHatt(x.varsel.punkt) && !kravetByggerPaa(x.varsel)
    )
  );
}

/** VS-U168 og VS-U178 vilkår 2. Modellen avviser brevet, mens løsningen skal ta det imot. */
const forventetAvvik = (kjede: Vederlagskjede) =>
  nyttKravEtterGodtattInnsigelse(kjede) || ingenInnsigelseEtterEnAnnen(kjede) ? 'tatt imot' : null;

/**
 * Modellen har ett brev der løsningen har ett for varslene og ett for kravet. Den avviser et eget varsel ved siden av et
 * krav som selv er det samme varselet, og et varsel etter punkt 34.1.2 som gjelder noe bestemt.
 */
const kanIkkeUttrykkesIVederlaget = ({
  nr,
  vederlaget: v,
  varsler,
  datoer,
}: Vederlagsbrev): boolean =>
  // Modell.lean datoeneKanStemme: retting av en kjent dato må stå i et kort brev.
  // Trekk og retting er to kommandotyper i kjernen.
  (v === 'trekker' && datoer.some((d) => d.kjent)) ||
  varsler.some((x) => x.punkt === 'p34_1_2' && x.gjelder !== 0) ||
  (v !== null &&
    typeof v !== 'string' &&
    'krever' in v &&
    varsler.some(
      (x) =>
        (x.punkt === 'p34_1_2' && v.selvVarsel) ||
        [...v.viserTil, ...v.krever.flatMap((k) => k.varsler)].some(
          (y) =>
            'brev' in y.sted && y.sted.brev === nr && y.punkt === x.punkt && y.gjelder === x.gjelder
        )
    ));

/** Arbeidsvalg 6 i #3560: V7 mot ujusterte enhetspriser står i brevet uten eget ledd.
 * Modellen kan ha et gjentatt ledd for akkurat denne innsigelsen. Prøv også at standpunktet står.
 */
function utenGjentattV7(u: ReturnType<Sak['u']>, utfall: Vederlagsutfall): Vederlagsutfall {
  const { gjeldendeSvar: svar, gjeldendeKrav: krav } = u.spor.vederlag;
  if (!svar || !krav || !utfall.svar) return utfall;
  const poster = kravposterI(krav);
  return {
    ...utfall,
    svar: utfall.svar.map((l, i) => {
      if (utfall.krav?.[i]?.oppgjoer !== 'enhetspriser') return l;
      const v7 = l.hvis.findIndex(
        (h) => typeof h.innsigelse === 'object' && h.innsigelse?.forSent === 'p34_3_3'
      );
      if (
        v7 < 0 ||
        JSON.stringify(l.hvis[v7]!.svar) !== JSON.stringify(l.hvis[v7 + 1]?.svar ?? l.ellers)
      )
        return l;
      expect(svar.standpunkter).toContainEqual(
        expect.objectContaining({
          art: 'rettidighet',
          hjemmel: '34.3.3',
          gjelder: poster[i]!.id,
          iTide: false,
        })
      );
      return { ...l, hvis: l.hvis.filter((_, n) => n !== v7) };
    }),
  };
}

const verdien = (x: GodtattOppgjoer | { venter_paa: 'tilbud' }) =>
  'venter_paa' in x ? x : 'form' in x ? formutfallet(x) : 'beloep' in x ? x.beloep : null;

/** Det godtakelsen lagrer i `utfall` (FM-77), mot kravet og sammenfallet i modellen. */
function avviketIUtfallet(
  s: Sak,
  ider: ReadonlyMap<number, string>,
  { krav, svar, sammenfall, avklart }: Vederlagsutfall
): unknown {
  const aksept = ((s.journal.at(-1)!.data.utsagn ?? []) as Utsagn[]).find(
    (x) => x.art === 'aksept'
  );
  if (!aksept?.utfall || !('poster' in aksept.utfall)) return 'godtakelsen mangler utfall';
  const navn = new Map([...ider].map(([n, id]) => [id, n]));
  const { poster, betinget } = aksept.utfall;
  const rader = (felt: 'krevd' | 'godtatt') =>
    poster.map((p) => ({ navn: navn.get(p.gjelder), oppgjoer: verdien(p[felt]) }));
  const naa = JSON.stringify([rader('krevd'), rader('godtatt'), Boolean(betinget)]);
  const par = (x: { navn: number; oppgjoer: unknown }[] | null) =>
    x?.map(({ navn, oppgjoer }) => ({ navn, oppgjoer }));
  const godtatt = krav?.map((p, i) => ({
    navn: p.navn,
    oppgjoer: svar?.[i]?.berOmTilbud
      ? { venter_paa: 'tilbud' }
      : sammenfall?.find((q) => q.navn === p.navn)?.oppgjoer,
  }));
  const modellen = JSON.stringify([par(krav), godtatt, avklart === null]);
  return naa === modellen ? null : { utfall: naa, modellen };
}

/** Prøv avvisningen av et svar for seg etter punkt 33.4, med kravene og varslene fra rårekken. */
function avvikForFristvarselet(brevene: Brev[]): unknown {
  const siste = brevene.at(-1)!;
  const om = (siste.omVarsler as Vederlagsbrev['omVarsler']).find(
    (x) => !(x.varsel.punkt in VEDERLAGSVARSEL)
  );
  const sted = om?.varsel.sted;
  // Modell.lean: byggerPaa og varseletKanBesvares. Disse bestemmelsene har ingen
  // egen varselsvarkommando i kjernen. Rårekken må vise at kravet bygger på varselet.
  if (om && sted && 'brev' in sted) {
    const foer = brevene.slice(0, -1);
    const samme = (v: Varsel) =>
      v.punkt === om.varsel.punkt &&
      'brev' in v.sted &&
      v.sted.brev === sted.brev &&
      v.gjelder === om.varsel.gjelder;
    const fristkrav = foer
      .filter(
        (b) =>
          b.fristen === 'trekker' ||
          (typeof b.fristen === 'object' && b.fristen && 'krever' in b.fristen)
      )
      .at(-1);
    const fristen = fristkrav?.fristen as { krever?: { varsler: Varsel[] }[] } | undefined;
    if (om.varsel.punkt === 'p33_6_1' && fristen?.krever?.some((p) => p.varsler.some(samme)))
      return null;
    if (
      om.varsel.punkt === 'p33_6_2' &&
      fristen?.krever &&
      foer.some((b) => b.nr === sted.brev && harInnhold(b.svarerPaa))
    )
      return null;
    if (om.varsel.punkt === 'p32_2') {
      const forhold = foer
        .filter(
          (b) =>
            b.forholdet === 'trekker' ||
            b.forholdet === 'godtarAvslaget' ||
            (typeof b.forholdet === 'object' && b.forholdet && 'paaberoper' in b.forholdet)
        )
        .at(-1)?.forholdet as { paaberoper?: { varsler: Varsel[] } } | undefined;
      if (forhold?.paaberoper?.varsler.some(samme)) return null;
    }
  }
  if (!om || om.varsel.punkt !== 'p33_4' || !sted || !('brev' in sted))
    return {
      feil: 'Fristvarselet i det avviste brevet er ennå ikke oversatt.',
      punkt: om?.varsel.punkt,
    };
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const ider = new Map<number, string>();
  for (const b of brevene.slice(0, -1)) {
    const varsler = (b.varsler ?? []) as { punkt: string }[];
    const krav = b.fristen as null | {
      krever?: { navn: number; oppgjoer: number }[];
      selvVarsel?: boolean;
      trekkerKravposter?: number[];
    };
    if (b.fristen && !krav?.krever)
      return { feil: 'Svaret eller aksepten i fristen er ennå ikke oversatt.' };
    if (varsler.some((v) => v.punkt === 'p33_4')) {
      const rad = s.send(
        'TE',
        { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] },
        !!krav?.krever
      );
      ider.set(b.nr, (rad.data.utsagn as Data[])[0]!.id as string);
    }
    if (krav?.krever) {
      const harEget = ider.has(b.nr);
      const tilstand = s.u().spor.frist;
      const varselFoer = tilstand.varsler['33.4'];
      const forrige = tilstand.gjeldendeKrav ? innholdIFristen(tilstand.gjeldendeKrav).frister : [];
      const trekker = forrige
        .filter((f) => krav.trekkerKravposter?.some((n) => grunnen(n) === f.navn))
        .map((f) => f.id);
      s.send('TE', {
        type: 'krav',
        spor: 'frist',
        innhold: {
          // Brevvarslene følger med automatisk. Send også TEs uttrykkelige valg (VS-U163 nr. 2).
          ...(krav.selvVarsel ? { viser_til: [{ kravet: true }] } : {}),
          frister: krav.krever.map((p) => {
            const navn = grunnen(p.navn);
            const f = forrige.find((f) => f.navn === navn);
            return { ...(f ? { id: f.id } : {}), navn, dager: p.oppgjoer };
          }),
          ...(trekker.length ? { trekker } : {}),
        },
        utdypning: 'Fristforlengelse.',
      });
      if (!harEget && (!varselFoer || krav.selvVarsel))
        ider.set(b.nr, s.u().spor.frist.gjeldendeKrav!.id);
    }
  }
  const varsel = sted.brev === null ? undefined : ider.get(sted.brev);
  if (!varsel) return { feil: 'Varselet i rårekken er ennå ikke representert i fristen.' };
  const svaret = svar('frist', varsel, { varslet_i_tide: !om.innsigelse }, {}, null);
  const avvist = s.avvist('BH', { type: 'brev', svar: [svaret] });
  return avvist === 'KRAVET_BYGGER_PAA_VARSELET'
    ? null
    : { feil: 'Svaret på fristvarselet ga en annen avvisning.', avvist };
}

/** VS-U165 og OV-U155. Vilkårene og rekkefølgen kommer fra Lean (Json.lean, jTrinn). */
function proevKravpostene(
  u: ReturnType<Sak['u']>,
  ider: ReadonlyMap<number, string>,
  brev: Vederlagsbrev[],
  { krav, svar, sammenfall, avklart }: Vederlagsutfall,
  begge: boolean
) {
  const tilstander = tilstandenIVederlaget(u);
  const sendt = u.spor.vederlag.gjeldendeSvar;
  const rader = sendt ? svarenePaaKravpostene(sendt) : [];
  const besvarte = sendt ? besvarteKravposter(u, sendt) : [];
  const handlinger = brev.map((b) => b.vederlaget).reverse();
  const utfylt = handlinger.find(
    (v): v is Vederlagssvaret => !!v && typeof v === 'object' && 'poster' in v
  );
  const siste = handlinger.find(
    (v): v is Vederlagskrav => !!v && typeof v === 'object' && 'krever' in v
  );
  // OV-U115 punkt 21 og OV-U144. Lean utelater de trukne postene fra kravet.
  for (const navn of siste?.trekkerKravposter ?? [])
    expect(tilstander.find((p) => p.post.id === ider.get(navn))?.tilstand).toBe('trukket');
  if (!krav && handlinger[0] === 'trekker')
    for (const { navn } of siste!.krever)
      expect(tilstander.find((p) => p.post.id === ider.get(navn))?.tilstand).toBe('trukket');

  expect(
    tilstander.filter((p) => !['trukket', 'bortfalt'].includes(p.tilstand)).map((p) => p.post.id)
  ).toEqual(krav?.map((k) => ider.get(k.navn)) ?? []);
  expect(rader.map((r) => r.gjelder)).toEqual(svar ? krav!.map((k) => ider.get(k.navn)) : []);
  for (const [i, k] of (krav ?? []).entries()) {
    const id = ider.get(k.navn)!;
    const p = tilstander.find((t) => t.post.id === id)!;
    expect(formen(p.post)).toEqual(k.oppgjoer);
    const l = svar?.[i];
    if (!l) {
      expect([p.tilstand, p.svar]).toEqual(['ubesvart', null]);
      continue;
    }
    const vilkaar = l.hvis.map(({ innsigelse: x }) =>
      x === 'annenForm'
        ? 'annen'
        : x === 'ingenJustering'
          ? 'avslag'
          : typeof x === 'object'
            ? VEDERLAGSVARSEL[x.forSent!]
            : x
    );
    const verdier = [...l.hvis.map((h) => h.svar), l.ellers];
    // #3631. Lean skriver 0 også når byggherren lot feltet stå tomt.
    const tapt = vilkaar[0] === '34.1.2' && utfylt!.poster[i]!.hvisForSent === null;
    const venter = Boolean(l.berOmTilbud) && !tapt; // OV-U154
    const rad = rader[i]!;
    expect({
      ledd: rad.ledd.map((h) => [
        h.foererIkkeFram,
        h.foererFram,
        h.oppgjoer ? formutfallet(h.oppgjoer) : h.beloep,
      ]),
      tapt: rad.tapt,
      venter: rad.venter,
      godtatt: verdien(rad.godtatt),
    }).toEqual({
      ledd: verdier.map((verdi, j) => [
        vilkaar.slice(0, j),
        vilkaar.slice(j),
        j === 0 && tapt ? 'tapt' : verdi,
      ]),
      tapt,
      venter,
      godtatt: venter ? { venter_paa: 'tilbud' } : verdier[0],
    });
    if (begge && vilkaar.includes('34.1.2'))
      expect(rad.innsigelser).toContainEqual(
        expect.objectContaining({
          hjemmel: '34.1.2',
          mener: 'for_sent_og_mangler',
        })
      );
    expect(besvarte[i]!.post.id).toBe(id);
    expect(formen(besvarte[i]!.post)).toEqual(k.oppgjoer);
    expect(besvarte[i]!.svar).toEqual(rad);
    expect(p.besvart).toEqual(besvarte[i]);
    expect(p.svar).toEqual(rad);
    // VS-U146 punkt 12. Også et tomt sammenfall kan være en godtakelse med bare tilbud.
    expect(p.tilstand).toBe(
      sammenfall === null
        ? 'besvart'
        : venter
          ? 'venter_paa_tilbud'
          : avklart === null
            ? 'betinget'
            : 'avgjort'
    );
  }
}

/** Hva kjernen gjør annerledes enn modellen i rekken, eller `null`. */
function avviketIVederlaget(
  { kilde, brev, utfall, fristbrev, del }: Vederlagskjede,
  observer?: (tekst: string, ledd: string) => void,
  variant?: 'begge' | 'retting',
  s = sak()
): unknown {
  if (fristbrev) {
    try {
      return avvikForFristvarselet(fristbrev);
    } catch (feil) {
      return { feil: String(feil) };
    }
  }
  // Her vokser journalen bare ved send. Flere spørsmål om samme brev trenger én
  // gjenlesing. Neste brev går fortsatt gjennom både forhåndsvisning og vurdering.
  const les = s.u;
  let sisteRad: (typeof s.journal)[number] | undefined;
  let lest: ReturnType<Sak['u']> | undefined;
  s = {
    ...s,
    u: () => {
      if (!lest || sisteRad !== s.journal.at(-1)) {
        lest = les();
        sisteRad = s.journal.at(-1);
      }
      return lest;
    },
  };
  const ider = new Map<number, string>();
  const varslene: Varslene = { brev: new Map(), dokument: new Map(), vederlag: new Map() };
  for (const [i, b] of brev.entries()) {
    const siste = i === brev.length - 1;
    const om = b.forholdet;
    // Kjernen avviser en korrigering til den samme datoen, og utfallet er det samme uten den.
    const uendret = om && typeof om !== 'string' && 'korrigererDatoen' in om && !om.annen;
    let sisteKommando: Data | undefined;
    try {
      const kommandoer = vederlagskommandoene(
        s,
        uendret ? { ...b, forholdet: null } : b,
        ider,
        varslene,
        variant
      );
      for (const [nr, [part, kommando]] of kommandoer.entries()) {
        sisteKommando = kommando;
        if (utfall === null && siste && s.avvist(part, kommando) !== null) return null;
        if (
          kommando.type === 'krav' &&
          kommando.spor === 'vederlag' &&
          viserTilI(b).some(
            (v) =>
              'brev' in v.sted &&
              brev
                .slice(0, i)
                .some(
                  (f) =>
                    erBrevet(v, f.nr) &&
                    f.fra === 'TE' &&
                    !f.varsler.length &&
                    f.vederlaget === null &&
                    f.forholdet === 'godtarAvslaget'
                )
          ) &&
          s.avvist(part, kommando) === 'UKJENT_VARSEL'
        ) {
          // VS-U146 punkt 9: brevet må ha varslet eller vært et krav. Modellen tillater også en ren godtakelse.
          return null;
        }
        const rad = s.send(part, kommando, del === 'V6' && nr < kommandoer.length - 1);
        const { data } = rad;
        if (
          observer &&
          part === 'BH' &&
          Array.isArray(data.svar) &&
          data.svar.some((x: Data) => x.spor === 'vederlag')
        ) {
          const svaret = s.u().spor.vederlag.gjeldendeSvar;
          if (svaret && 'poster' in svaret.utregning) {
            const rader = utregningIVederlaget(svaret.utregning).poster.map((p) => p.ledd);
            observer(laast(rad).join('\n'), JSON.stringify(rader));
          }
        }
        if (observer && kommando.type === 'aksept' && kommando.spor === 'vederlag') {
          const utfall = (data.utsagn as Data[]).find((x) => x.art === 'aksept')?.utfall;
          if (utfall)
            observer(
              laast(rad).join('\n'),
              JSON.stringify(utfall, (felt, verdi) =>
                felt === 'gjelder'
                  ? undefined
                  : felt === 'mot_varslene' && Array.isArray(verdi)
                    ? verdi.length
                    : verdi
              )
            );
        }
        husk(varslene, b.nr, data);
        if (om && kommando.spor === 'forhold' && kommando.type === 'krav')
          varslene.brev.set(b.nr, (data.krav as Data[])[0]!.id as string);
      }
    } catch (feil) {
      return { brev: i + 1, feil: String(feil).slice(0, 300), kommando: sisteKommando };
    }
    const v = b.vederlaget;
    if (v && typeof v !== 'string' && 'krever' in v) {
      const krav = s.u().spor.vederlag.gjeldendeKrav;
      if (!krav) continue;
      varslene.kravpostvarsler = new Map();
      kravposterI(krav).forEach((p, n) => {
        const modellpost = v.krever[n]!;
        ider.set(modellpost.navn, p.id);
        varslene.kravpostvarsler!.set(
          p.id,
          new Map(
            modellpost.varsler.map((x, i) => [JSON.stringify(x), p.varsler?.[i]?.id ?? 'ingen'])
          )
        );
      });
    }
  }
  if (utfall === null) {
    const siste = brev.at(-1)!;
    return siste.datoerUtelatt || kanIkkeUttrykkesIVederlaget(siste) ? null : 'tatt imot';
  }
  if (brev.at(-1)!.vederlaget === 'godtar') {
    const lagret = avviketIUtfallet(s, ider, utfall);
    if (lagret) return lagret;
  }
  const u = s.u();
  const naa = sammenliknbart(vederlagsutfallet(u, ider));
  const forventet = utenGjentattV7(u, utfall);
  const modellen = sammenliknbart(forventet);
  try {
    proevKravpostene(u, ider, brev, forventet, variant === 'begge');
  } catch (feil) {
    throw new Error(`Avvik i kravpostene i ${kilde}`, { cause: feil });
  }
  return naa === modellen ? null : { naa, modellen };
}

export function proevVederlaget(delnummer: number) {
  describe.each([
    ['funnene.jsonl', { V1: 13, V2: 11, V3: 8, V4a: 8, V4b: 4, V5: 12, V6: 5 }],
    ['forloepene.jsonl.gz', { V1: 638, V2: 335, V3: 425, V4a: 3791, V4b: 1255, V5: 1108, V6: 196 }],
  ])('vederlaget i %s', (fil, antall) => {
    const kjeder = vederlagskjedene(fil);

    if (delnummer === 0 && fil === 'forloepene.jsonl.gz') {
      function etterForloep(kilde: string) {
        const kjede = kjeder.find((k) => k.kilde === kilde)!;
        const s = sak();
        expect(avviketIVederlaget(kjede, undefined, 'begge', s), kilde).toBeNull();
        return s;
      }

      it('et dokumentvarsel rettes og rettes tilbake etter svaret (VS-U146 punkt 11, MM-U79)', () => {
        const s = etterForloep('tilfeldig-46/1827');
        const foer = tilstandenIVederlaget(s.u());
        const varsel = foer[0]!.post.varsler![0]!;
        expect(varsel.henvisning).toMatchObject({
          dokument: expect.any(String),
          dato: '2026-09-20',
        });
        expect(foer.map((p) => p.besvart!.beloepsresultat)).toEqual([
          'delvis_godkjent',
          'avslaatt',
          null,
        ]);
        expect(foer[0]!.svar).toMatchObject({
          godtatt: { beloep: 62 },
          innsigelser: [{ hjemmel: '34.1.3', alleVarslene: [varsel.id] }],
        });
        for (const til of ['2026-09-19', '2026-09-20']) {
          s.send('TE', { type: 'retting_av_varseldato', varsel: varsel.id, til });
          const naa = tilstandenIVederlaget(s.u());
          expect(naa[0]!.post.varsler![0]!.henvisning.dato).toBe(til);
          expect(naa.map((p) => p.besvart)).toEqual(foer.map((p) => p.besvart));
          expect(naa.map((p) => p.svar)).toEqual(foer.map((p) => p.svar));
        }
      });

      it('godtakelsen avgjør også den tapte posten med krav om tilbud (OV-U154, #3560 svar 8 A)', () => {
        const s = etterForloep('tilfeldig-38/1492');
        expect(godta(s).data.utsagn).toMatchObject([
          {
            utfall: {
              poster: [
                { godtatt: { form: 'tapt' } },
                { godtatt: { form: 'regningsarbeid' } },
                { godtatt: { form: 'enhetspriser' } },
              ],
            },
          },
        ]);
        expect(tilstandenIVederlaget(s.u())).toMatchObject([
          { tilstand: 'avgjort', svar: { tapt: true, venter: false, godtatt: { form: 'tapt' } } },
          { tilstand: 'avgjort', svar: { godtatt: { form: 'regningsarbeid' } } },
          { tilstand: 'avgjort', svar: { godtatt: { form: 'enhetspriser' } } },
        ]);
      });

      it('ved gjenbruk står de besvarte beløpene på den gamle versjonen (OV-U115 punkt 21, MM-U79)', () => {
        const s = etterForloep('tilfeldig-88/3486');
        expect(tilstandenIVederlaget(s.u())).toMatchObject([
          { post: { beloep: 320 }, besvart: null, svar: null },
          {
            post: { beloep: 200 },
            besvart: { post: { beloep: 300 }, svar: { godtatt: { beloep: 218 } } },
            svar: null,
          },
          {
            post: { oppgjoersform: 'regningsarbeid' },
            besvart: { post: { beloep: 40 }, svar: { godtatt: { beloep: 40 } } },
            svar: null,
          },
        ]);
      });

      it('omgjøring etter bytte bevarer det sendte svaret (VS-U146 punkt 11–12, MM-U79)', () => {
        const s = etterForloep('funn-9-a/104');
        const svar = s.u().spor.vederlag.gjeldendeSvar!;
        const [p] = tilstandenIVederlaget(s.u());
        expect(p!.post.varsler).toMatchObject([{ gjelder: 'Grunn 3' }]);
        expect(p!.besvart!.post.varsler).toMatchObject([{ gjelder: 'Grunn 1' }]);
        svarVederlag(
          s,
          { P1: { ...FULLT, saerskilt_varslet_i_tide: true } },
          { hovedkrav_varslet_i_tide: true }
        );
        const u = s.u();
        expect(tilstandenIVederlaget(u)).toMatchObject([
          {
            tilstand: 'avgjort',
            besvart: { post: { varsler: [{ gjelder: 'Grunn 3' }] } },
            svar: { godtatt: { beloep: 100 }, innsigelser: [] },
          },
        ]);
        const tidligere = u.spor.vederlag.svar.find((x) => x.id === svar.id)!;
        expect(besvarteKravposter(u, tidligere)).toEqual([p!.besvart]);
      });

      it('begge innsigelser gir samme tap etter punkt 34.1.2 (VS-U146 punkt 14)', () => {
        const utvalg = kjeder
          .filter(
            (k) =>
              k.utfall &&
              !k.fristbrev &&
              k.brev.some(
                (b) =>
                  typeof b.vederlaget === 'object' &&
                  b.vederlaget &&
                  'forSent' in b.vederlaget &&
                  b.vederlaget.forSent
              )
          )
          .slice(0, 12);
        expect(utvalg.length).toBeGreaterThan(0);
        for (const kjede of utvalg)
          expect(avviketIVederlaget(kjede, undefined, 'begge'), kjede.kilde).toBeNull();
      });
      it('bytte med kjent dokumentdato beholder utfallet (OV-U150, VS-U146 punkt 11)', () => {
        const utvalg = kjeder
          .filter(
            (k) =>
              k.utfall &&
              !k.fristbrev &&
              k.brev.some(
                (b) =>
                  b.datoer.some((d) => d.kjent) &&
                  b.vederlaget &&
                  typeof b.vederlaget === 'object' &&
                  'bytter' in b.vederlaget
              )
          )
          .slice(0, 12);
        expect(utvalg.length).toBeGreaterThan(0);
        for (const kjede of utvalg)
          expect(avviketIVederlaget(kjede, undefined, 'retting'), kjede.kilde).toBeNull();
      });
    }
    if (delnummer === 0)
      it('har rekkene for hver del, også dem som venter', () =>
        expect(
          Object.fromEntries(DELENE.map((d) => [d, kjeder.filter((k) => k.del === d).length]))
        ).toEqual(antall));

    it.each([...BYGGET])(
      'gir utfallet i modellen i kjernen for %s',
      (del) => {
        const ulike = kjeder
          .filter((k) => k.del === del)
          .filter((_, i) => i % 4 === delnummer)
          .flatMap((kjede) => {
            const avvik = avviketIVederlaget(kjede);
            return avvik === forventetAvvik(kjede) ? [] : [{ ...kjede, avvik }];
          });
        if (del === 'V6' && ulike.length)
          console.log(
            'V6_AVVIK',
            JSON.stringify(
              ulike.map((k) => ({ kilde: k.kilde, avvik: 'avvik' in k ? k.avvik : null }))
            )
          );
        expect(ulike).toEqual([]);
      },
      180_000
    );
  });
}

/** Brevet uten numre og datoer på brevene det viser til, som ellers skiller like brev. */
const utenHenvisninger = (tekst: string) =>
  tekst
    .replace(/brev\s+\S*\d+(?= av )/gi, 'brev N')
    .replace(/\d+\.\s(?:september|oktober|november|desember)\s\d{4}/g, 'DATO');

/**
 * Alle funn, og ett forløp for hvert utfall i modellen (V8). Av de 278 kombinasjonene av ledd og
 * godtakelser i alle 7809 rekkene mangler utvalget én.
 */
export function utvalgetAvVederlagsbrev() {
  const funn = vederlagskjedene('funnene.jsonl');
  const kombinasjoner = new Map<string, Vederlagskjede>();
  for (const kjede of vederlagskjedene('forloepene.jsonl.gz')) {
    const noekkel = JSON.stringify(kjede.utfall);
    if (!kombinasjoner.has(noekkel)) kombinasjoner.set(noekkel, kjede);
  }
  return [...funn, ...kombinasjoner.values()];
}

export function proevVederlagsbrevene(kjeder: Vederlagskjede[]) {
  return kjeder.map((kjede) => {
    const brev: [string, string][] = [];
    const resultat = avviketIVederlaget(kjede, (tekst, ledd) =>
      brev.push([utenHenvisninger(tekst), ledd])
    );
    return { kilde: kjede.kilde, brev, resultat, forventet: forventetAvvik(kjede) };
  });
}
