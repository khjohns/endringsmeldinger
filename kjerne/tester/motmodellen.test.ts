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
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, PAABEROPELSE, sak, svar } from './brevsak.ts';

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
    const ny = utenResten(alle);
    if (!om) continue;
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
    unike.set(noekkel, { steg: ny, utfall });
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

/** Varslene i brevene og dokumentene forløpet har så langt, etter nummeret i modellen. */
interface Varslene {
  brev: Map<number, string>;
  dokument: Map<number, { dokument: string; varsel: string; dato: string }>;
}

const dagenEtter = (s: Sak): string => {
  const dag = new Date(s.journal.at(-1)!.tidsstempel);
  dag.setUTCDate(dag.getUTCDate() + 1);
  return dag.toISOString().slice(0, 10);
};

/** Varselet slik kommandoen viser til det. Et dokument legges til når et brev viser til det første gang. */
function varselvalget(s: Sak, { brev, dokument }: Varslene, sted: Sted): Data | string {
  if ('brev' in sted)
    return sted.brev === 0 ? 'paaberopelsen' : { varsel: brev.get(sted.brev!) ?? 'ingen' };
  const dato = sted.dato && (sted.dato === 'samme' ? dagenEtter(s) : '2026-09-20');
  if (!dokument.has(sted.dokument)) {
    const rad = s.send(
      'TE',
      {
        type: 'registrert_brev',
        innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' }],
        sendt: dato ?? '2026-09-20',
        ...SOM_BREV,
        dokumentasjon: [randomUUID()],
      },
      true
    );
    const [{ varsel_id: varsel }] = rad.data.innhold as [{ varsel_id: string }];
    dokument.set(sted.dokument, { dokument: rad.event_id, varsel, dato: dato ?? '2026-09-20' });
  }
  const varselet = dokument.get(sted.dokument)!;
  return dato ? { ...varselet, dato } : { varsel: varselet.varsel };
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
  const { forhold } = s.u().spor;
  if (typeof om !== 'string' && 'varselbrev' in om)
    return ['TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] }];
  if (om === 'trekker') return ['TE', { type: 'trekk', spor: 'forhold' }];
  if (om === 'godtarAvslaget')
    return [
      'TE',
      {
        type: 'aksept',
        spor: 'forhold',
        svar: forhold.sisteSvar?.id ?? 'ingen',
        regelversjon: KJERNE.regler.versjon,
      },
    ];
  if ('paaberoper' in om) {
    const { grunn } = om.paaberoper;
    const [hovedkategori, underkategori] = KATEGORI[grunn]!;
    const siste = forhold.gjeldendeKrav ? s.u().datoopplysninger.at(-1) : undefined;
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
  const krav = forhold.gjeldendeKrav;
  const svaret = svar(
    'forhold',
    krav?.id ?? 'ingen',
    {
      resultat: om.ellers === 'frafalt' ? 'paalegg_frafalt' : om.ellers,
      ...(om.hvis.length || krav?.innhold.hovedkategori === 'endring'
        ? { grunnlag_varslet_i_tide: !om.hvis.length }
        : {}),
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
  const varslene: Varslene = { brev: new Map(), dokument: new Map() };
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

describe.each([
  ['funnene.jsonl', 27],
  ['forloepene.jsonl.gz', 1184],
])('forholdet i %s', (fil, antall) => {
  const kjeder = kjedene(fil);

  it('har kjedene som prøves', () => expect(kjeder.length).toBe(antall));

  it('gir utfallet i modellen i kjernen', () => {
    const ulike = kjeder.flatMap((kjede) => {
      const avvik = avviket(kjede);
      return avvik === null ? [] : [{ ...kjede, avvik }];
    });
    expect(ulike).toEqual([]);
  });
});
