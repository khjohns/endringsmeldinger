/**
 * Forløpene modellen i Lean har skrevet ut, prøvd mot den ekte kjernen (#3498, avgjort 26.12). Hvert
 * brev er her bare det det sier om forholdet, for utfallet av forholdet avhenger ikke av
 * vederlaget og fristen. Hvert steg sendes gjennom kommandoen.
 *
 * Er kjernen og modellen uenige, gjelder vedtaket. Det kjernen ennå ikke kan, sier `venter`.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, PAABEROPELSE, sak, svar } from './brevsak.ts';

const MAPPE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../docs/vedlegg/vernet-2026-12-25/modell/resultater'
);

type Sted = { brev: number } | { dokument: number };
type OmForholdet =
  | 'trekker'
  | 'godtarAvslaget'
  | { paaberoper: { grunn: string; dato: number; varsler: { sted: Sted }[] } }
  | { hvis: { svar: string }[]; ellers: 'godkjent' | 'avslaatt' | 'frafalt' }
  | { korrigererDatoen: number; annen?: boolean }
  | { viserTil: unknown[] };
interface Linje {
  sett: string;
  nr: number;
  etter: number | null;
  arv?: unknown;
  hendelse: {
    brev?: { nr: number; forholdet?: OmForholdet | null } & Record<string, unknown>;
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
  const foer = new Map<string, { steg: OmForholdet[]; dato: number | null }>();
  const unike = new Map<string, Kjede>();
  const flertydige = new Set<string>();
  for (const linje of linjer) {
    const l = JSON.parse(linje) as Linje;
    if (l.etter === null && l.arv) continue;
    const forrige = l.etter === null ? { steg: [], dato: null } : foer.get(`${l.sett}/${l.etter}`);
    if (!forrige) continue;
    const { brev, ordre } = l.hendelse;
    if (ordre && !l.avvist) continue;
    const om = brev?.forholdet;
    // Et brev som avvises, kan være avvist for noe annet det sier.
    if (l.avvist && (!om || ANNET.some((n) => harInnhold(brev![n])))) continue;
    const ny = om ? [...forrige.steg, medEgetSted(om, brev!.nr, forrige.dato)] : forrige.steg;
    if (!l.avvist) foer.set(`${l.sett}/${l.nr}`, { steg: ny, dato: datoenEtter(om, forrige.dato) });
    if (!om) continue;
    const utfall = l.avvist
      ? null
      : {
          forholdetStaar: l.utfall!.forholdetStaar,
          forholdetAvklart: l.utfall!.forholdetAvklart,
          avsluttet: l.utfall!.avsluttet,
        };
    const noekkel = JSON.stringify(ny);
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
function medEgetSted(om: OmForholdet, nr: number, foer: number | null): OmForholdet {
  if (typeof om === 'string') return om;
  if ('korrigererDatoen' in om) return { ...om, annen: om.korrigererDatoen !== foer };
  if (!('paaberoper' in om)) return om;
  const { grunn, varsler } = om.paaberoper;
  const dato = foer === null || foer === om.paaberoper.dato ? 0 : 1;
  const eget = (s: Sted) => ('brev' in s && s.brev === nr ? { brev: 0 } : s);
  return { paaberoper: { grunn, dato, varsler: varsler.map((v) => ({ sted: eget(v.sted) })) } };
}

const KATEGORI: Record<string, [string, string]> = {
  paaleggFraByggherren: ['endring', 'irregulaer_endring'],
  paaleggFraMyndighet: ['endring', 'lovendring_gjenstand'],
  lovEllerGebyr: ['endring', 'gebyrer_og_avgifter'],
  samordning: ['endring', 'samordning'],
  sviktEllerAnnet: ['svikt', 'medvirkning'],
};

/** Det kjernen ennå ikke kan, i rekkefølgen det bygges. */
const IKKE_BYGGET = [
  'varselet i et dokument eller et annet brev (B5 i #3552)',
  'et annet varsel (B6 i #3552)',
] as const;

/** Hvorfor kjeden venter, eller `null`: det siste den trenger. */
function venter({ steg }: Kjede): string | null {
  const [varselet, byttet] = IKKE_BYGGET;
  const trenger = new Set<string>();
  for (const om of steg) {
    if (typeof om === 'string') continue;
    if ('viserTil' in om) trenger.add(byttet);
    else if ('paaberoper' in om) {
      if (om.paaberoper.varsler.some((v) => !('brev' in v.sted && v.sted.brev === 0)))
        trenger.add(varselet);
    }
  }
  return IKKE_BYGGET.filter((x) => trenger.has(x)).at(-1) ?? null;
}

type Sak = ReturnType<typeof sak>;

const annenDag = (dato: string | undefined) =>
  dato === '2026-10-01' ? '2026-09-30' : '2026-10-01';

function kommandoen(s: Sak, om: OmForholdet): ['TE' | 'BH', Data] {
  const { forhold } = s.u().spor;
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
        innhold: {
          hovedkategori,
          underkategori,
          [felt]: om.paaberoper.dato === 0 ? (siste?.dato ?? '2026-10-01') : annenDag(siste?.dato),
        },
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
  if (!('ellers' in om) || om.hvis.some((h) => h.svar !== 'avslaatt'))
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

/** Hva kjernen gjør annerledes enn modellen i kjeden, eller `null`. */
function avviket({ steg, utfall }: Kjede): unknown {
  const s = sak();
  for (const [i, om] of steg.entries()) {
    const [part, kommando] = kommandoen(s, om);
    if (utfall === null && i === steg.length - 1)
      return s.avvist(part, kommando) === null ? 'tatt imot' : null;
    // Kjernen avviser en korrigering til den samme datoen, og utfallet er det samme uten den.
    if (typeof om !== 'string' && 'korrigererDatoen' in om && !om.annen) {
      const regel = s.avvist(part, kommando);
      if (regel !== 'DATOEN_ER_UENDRET') return { steg: i + 1, regel };
      continue;
    }
    try {
      s.send(part, kommando);
    } catch (feil) {
      return { steg: i + 1, feil: String(feil) };
    }
  }
  const naa = utfallet(s.journal);
  return JSON.stringify(naa) === JSON.stringify(utfall) ? null : naa;
}

describe.each([
  [
    'funnene.jsonl',
    {
      klar: 22,
      'varselet i et dokument eller et annet brev (B5 i #3552)': 5,
    },
  ],
  [
    'forloepene.jsonl.gz',
    {
      klar: 899,
      'varselet i et dokument eller et annet brev (B5 i #3552)': 103,
      'et annet varsel (B6 i #3552)': 180,
    },
  ],
])('forholdet i %s', (fil, antall) => {
  const kjeder = kjedene(fil);
  const klare = kjeder.filter((k) => venter(k) === null);

  it('har kjedene som prøves og venter', () => {
    const grunnene = new Map<string, number>();
    for (const k of kjeder) {
      const grunn = venter(k) ?? 'klar';
      grunnene.set(grunn, (grunnene.get(grunn) ?? 0) + 1);
    }
    expect(Object.fromEntries(grunnene)).toEqual(antall);
  });

  it('gir utfallet i modellen i kjernen', () => {
    const ulike = klare.flatMap((kjede) => {
      const avvik = avviket(kjede);
      return avvik === null ? [] : [{ ...kjede, avvik }];
    });
    expect(ulike).toEqual([]);
  });
});
