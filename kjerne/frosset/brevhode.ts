/**
 * Ordene rundt brevteksten, satt sammen av det frosne brevhodet (LV-U88, LV-U90, #1173). Kjernen
 * fryser dem med brevet (LV-U100), og PDF-en (`server/levering.ts`) og visningen (`Brev.svelte`)
 * gjengir det frosne. Et brev i format 2 har dem ikke, og de settes sammen her ved visningen.
 */

import { vedleggslinje } from '../format/blanketten.ts';
import { sakensKode } from '../format/brevet.ts';
import { BLANKETTENS_ORDLYD, PARTEN, stor } from './ordlyd.ts';
import type {
  Blankettramme,
  Brevhode,
  Godkjenning,
  Hodelinje,
  Part,
  Rammetekst,
  Referansefelt,
  Sakskode,
} from '../typer.ts';

/** Hilsenen over underskriften, når brevhodet har avsenderens navn (LV-U25, #2857). */
export const HILSENEN = 'Med vennlig hilsen';

/** Avsenderen, mottakeren, Deres ref. og Vår ref. i hodet. Partens navn er dempet. */
export interface Brevhodefeltene {
  avsender: Hodelinje[];
  mottaker: Hodelinje[];
  deres: Referansefelt;
  vaar: Referansefelt;
}

/**
 * Feltene i hodet i brevet fra `part` med merkingen `merking` og referansene `deresRef`, av
 * brevhodet `hode`. Et brev eldre enn brevhodet har bare partene og referansene. Saksnummeret i
 * WebSak er byggherrens referanse, så det står under Vår ref. i et brev fra byggherren og under
 * Deres ref. i et brev fra totalentreprenøren (LV-U88, LV-U91).
 */
export function brevhodefeltene(
  hode: Pick<Brevhode, 'avsender' | 'mottaker' | 'websak_saksnummer'> | undefined,
  part: Part,
  merking: string | null,
  deresRef: readonly string[]
): Brevhodefeltene {
  const byggherren = part === 'BH';
  const fra = stor(PARTEN[part]);
  const websak = hode?.websak_saksnummer ? [hode.websak_saksnummer] : [];
  const avsender = hode?.avsender.organisasjon;
  const mottaker = hode?.mottaker;
  return {
    avsender: [{ tekst: avsender ?? fra }, ...(avsender ? [{ tekst: fra, dempet: true }] : [])],
    mottaker: [
      ...(mottaker?.organisasjon ? [{ tekst: mottaker.organisasjon }] : []),
      ...(mottaker?.navn ? [{ tekst: BLANKETTENS_ORDLYD.hode.ved(mottaker.navn) }] : []),
      { tekst: stor(PARTEN[byggherren ? 'TE' : 'BH']), dempet: true },
    ],
    deres: {
      etikett: !byggherren && websak.length ? 'Deres ref. (saksnr.):' : 'Deres ref.:',
      verdier: [...deresRef, ...(byggherren ? [] : websak)],
    },
    vaar: {
      etikett: byggherren && websak.length ? 'Vår ref. (saksnr.):' : 'Vår ref.:',
      verdier: [...(merking ? [merking] : []), ...(byggherren ? websak : [])],
    },
  };
}

/**
 * Avsenderens postadresse i bunnteksten, én linje for adressen og én for postnummeret og
 * poststedet (LV-U102, LV-U103). Det som mangler, står ikke, og et brev eldre enn format 4 har
 * ingen.
 */
export function postadresselinjer(hode: Pick<Brevhode, 'avsender'> | null | undefined): string[] {
  const a = hode?.avsender.opplysninger?.postadresse;
  if (!a) return [];
  const sted = [a.postnummer, a.poststed].filter(Boolean).join(' ');
  return [a.adresse, sted].filter((linje): linje is string => !!linje);
}

const kopimottakerne = (hode: Brevhode | undefined, etikett: string) =>
  hode?.kopi.length
    ? { etikett, verdier: hode.kopi.map((k) => `${k.navn}, ${k.organisasjon}`) }
    : null;

/** Underskriverne med navn i et godkjent svar, under ledetekstene i BL-15. */
const underskriverne = ({ utarbeidetAv, godkjentAv }: Godkjenning) =>
  [
    { etikett: BLANKETTENS_ORDLYD.hode.utarbeidetAv, ...utarbeidetAv },
    { etikett: BLANKETTENS_ORDLYD.hode.godkjentAv, ...godkjentAv },
  ].flatMap(({ etikett, navn, stilling }) => (navn ? [{ etikett, navn, stilling }] : []));

/**
 * Ordene rundt brevteksten i brevet fra `part` med brevhodet `hode`, merkingen `merking`,
 * referansene `deresRef` og datoen skrevet ut, `dato` (LV-U100). Uten Deres ref. står ledeteksten
 * med tom verdi (LV-U91). Hilsenen og underskriften står når hodet har avsenderens navn. Et svar
 * med `godkjenning` har begge underskriverne (GFK-U34 punkt 6).
 */
export function rammetekst(
  hode: Brevhode | undefined,
  part: Part,
  merking: string | null,
  deresRef: readonly string[],
  dato: string,
  godkjenning?: Godkjenning
): Rammetekst {
  const { avsender, mottaker, deres, vaar } = brevhodefeltene(hode, part, merking, deresRef);
  const navn = hode?.avsender.navn;
  return {
    avsender,
    mottaker,
    deres,
    vaar,
    dato: { etikett: 'Dato:', verdier: [dato] },
    prosjekt: hode?.prosjektnavn ? `Prosjekt: ${hode.prosjektnavn}` : null,
    hilsen: navn ? HILSENEN : null,
    underskrift: godkjenning
      ? [
          ...underskriverne(godkjenning).map((u) =>
            BLANKETTENS_ORDLYD.hode.underskriveren(u.etikett, u.navn, u.stilling)
          ),
          BLANKETTENS_ORDLYD.hode.elektroniskGodkjent,
        ]
      : navn
        ? [navn]
        : [],
    kopi: kopimottakerne(hode, 'Kopi:'),
  };
}

/** Det ordene rundt en blankett lages av, ved siden av brevhodet. */
export interface Blankettgrunnlag {
  part: Part;
  kontraktsforkortelse: string | null;
  sakskode: Sakskode;
  sakstittel: string;
  merking: string | null;
  /** Datoen skrevet ut. */
  dato: string;
  viserTil: Blankettramme['viser_til'];
  /** Filnavnene på vedleggene. */
  vedlegg: readonly string[];
  /** Brevet gjelder beløp, som er uten merverdiavgift. */
  medBeloep: boolean;
  godkjenning?: Godkjenning;
}

/**
 * Ordene rundt en blankett (BL-14–BL-16). Uten `godkjenning` har underskriften avsenderen alene,
 * uten stilling, fordi brevhodet ikke har den.
 */
export function blankettramme(hode: Brevhode | undefined, g: Blankettgrunnlag): Blankettramme {
  const ord = BLANKETTENS_ORDLYD.hode;
  const parten = (part: Part, organisasjon: string | null | undefined, navn?: string | null) => [
    organisasjon ? ord.parten(organisasjon, part) : stor(PARTEN[part]),
    ...(navn ? [ord.ved(navn)] : []),
  ];
  const { organisasjon, navn } = hode?.avsender ?? { organisasjon: null, navn: null };
  const avsender = organisasjon ?? stor(PARTEN[g.part]);
  const kontrakten = [g.kontraktsforkortelse, hode?.kontraktsnavn].filter((x): x is string => !!x);
  return {
    prosjekt: hode?.prosjektnavn ?? null,
    kontrakt: kontrakten.length ? ord.kontrakten(kontrakten) : null,
    merknad: g.medBeloep ? ord.eksMva : null,
    sak: { etikett: ord.sak, verdier: [`${sakensKode(g.sakskode)} ${g.sakstittel}`] },
    brev: { etikett: ord.brev, verdier: g.merking ? [g.merking] : [] },
    dato: { etikett: ord.dato, verdier: [g.dato] },
    fra: { etikett: ord.fra, verdier: parten(g.part, organisasjon, navn) },
    til: {
      etikett: ord.til,
      verdier: parten(
        g.part === 'BH' ? 'TE' : 'BH',
        hode?.mottaker.organisasjon,
        hode?.mottaker.navn
      ),
    },
    viser_til: g.viserTil,
    underskrift: {
      overskrift: ord.underskriftFor(avsender),
      navn: g.godkjenning
        ? underskriverne(g.godkjenning).map((u) => ({ ...u, telefon: null }))
        : navn
          ? [{ etikett: null, navn, stilling: null, telefon: null }]
          : [],
      bekreftelse: g.godkjenning ? ord.elektroniskGodkjent : null,
    },
    vedlegg: g.vedlegg.length
      ? { etikett: ord.vedlegg, verdier: g.vedlegg.map(vedleggslinje) }
      : null,
    kopi: kopimottakerne(hode, ord.kopi),
    bunntekst: [
      ord.avsenderlinje(avsender, postadresselinjer(hode)),
      ...(hode?.websak_saksnummer ? [ord.arkivsak(hode.websak_saksnummer)] : []),
      ...(g.merking ? [g.merking] : []),
    ],
  };
}
