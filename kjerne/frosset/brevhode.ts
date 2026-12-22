/**
 * Ordene rundt brevteksten, satt sammen av det frosne brevhodet (LV-U88, LV-U90, #1173). Kjernen
 * fryser dem med brevet (LV-U100), og PDF-en (`server/levering.ts`) og visningen (`Brev.svelte`)
 * gjengir det frosne. Et brev i format 2 har dem ikke, og de settes sammen her ved visningen.
 */

import { sakensKode } from '../format/brevet.ts';
import { BLANKETTENS_ORDLYD, PARTEN, stor } from './ordlyd.ts';
import type {
  Blankettramme,
  Brevhode,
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
      ...(mottaker?.navn ? [{ tekst: `v/ ${mottaker.navn}` }] : []),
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

/**
 * Ordene rundt brevteksten i brevet fra `part` med brevhodet `hode`, merkingen `merking`,
 * referansene `deresRef` og datoen skrevet ut, `dato` (LV-U100). Uten Deres ref. står ledeteksten
 * med tom verdi (LV-U91). Hilsenen og underskriften står når hodet har avsenderens navn.
 */
export function rammetekst(
  hode: Brevhode | undefined,
  part: Part,
  merking: string | null,
  deresRef: readonly string[],
  dato: string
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
    underskrift: navn ? [navn] : [],
    kopi: hode?.kopi.length
      ? {
          etikett: 'Kopi:',
          verdier: hode.kopi.map(({ navn, organisasjon }) => `${navn}, ${organisasjon}`),
        }
      : null,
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
}

/**
 * Ordene rundt en blankett (BL-14–BL-16). Underskriften har avsenderen alene, fordi brevhodet
 * verken har den som utarbeidet brevet eller stillingen til avsenderen.
 */
export function blankettramme(hode: Brevhode | undefined, g: Blankettgrunnlag): Blankettramme {
  const ORD = BLANKETTENS_ORDLYD.hode;
  const parten = (part: Part, organisasjon: string | null | undefined, navn?: string | null) => [
    organisasjon ? ORD.parten(organisasjon, part) : stor(PARTEN[part]),
    ...(navn ? [ORD.ved(navn)] : []),
  ];
  const { organisasjon, navn } = hode?.avsender ?? { organisasjon: null, navn: null };
  const avsender = organisasjon ?? stor(PARTEN[g.part]);
  const kontrakten = [g.kontraktsforkortelse, hode?.kontraktsnavn].filter((x) => !!x) as string[];
  return {
    prosjekt: hode?.prosjektnavn ?? null,
    kontrakt: kontrakten.length ? ORD.kontrakten(kontrakten) : null,
    merknad: g.medBeloep ? ORD.eksMva : null,
    sak: { etikett: ORD.sak, verdier: [`${sakensKode(g.sakskode)} ${g.sakstittel}`] },
    brev: { etikett: ORD.brev, verdier: g.merking ? [g.merking] : [] },
    dato: { etikett: ORD.dato, verdier: [g.dato] },
    fra: { etikett: ORD.fra, verdier: parten(g.part, organisasjon, navn) },
    til: {
      etikett: ORD.til,
      verdier: parten(
        g.part === 'BH' ? 'TE' : 'BH',
        hode?.mottaker.organisasjon,
        hode?.mottaker.navn
      ),
    },
    viser_til: g.viserTil,
    underskrift: {
      overskrift: ORD.underskriftFor(avsender),
      navn: navn ? [{ etikett: null, navn, stilling: null, telefon: null }] : [],
      bekreftelse: null,
    },
    vedlegg: g.vedlegg.length
      ? { etikett: ORD.vedlegg, verdier: g.vedlegg.map((v, i) => ORD.vedlegget(i + 1, v)) }
      : null,
    kopi: hode?.kopi.length
      ? { etikett: ORD.kopi, verdier: hode.kopi.map((k) => `${k.navn}, ${k.organisasjon}`) }
      : null,
    bunntekst: [
      ORD.avsenderlinje(avsender, postadresselinjer(hode)),
      ...(hode?.websak_saksnummer ? [ORD.arkivsak(hode.websak_saksnummer)] : []),
      ...(g.merking ? [g.merking] : []),
    ],
  };
}
