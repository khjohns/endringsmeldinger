import {
  varselEtterKravet,
  varseloppslag,
  varselpunkt,
  type KjentVarsel,
  type VarselMedSted,
} from '../format/varselendringer.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  type ValgbartIVederlaget,
  valgtVederlagsvarsel,
  varsleneSomKanVelgesEtter,
} from '../spor/vederlag/kommando.ts';
import {
  avvis,
  type Avvisning,
  type Kravpost,
  type Kravpostvarsel,
  type VarselIPaaberopelsen,
} from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Kommando, Varselvalg } from './kommando.ts';
import { norskDato } from '../frosset/brevdeler.ts';
import { registrertDato } from '../format/leser.ts';
import { varselkilden } from '../spor/forhold/format.ts';
import {
  brevene,
  varseletIBrevet,
  varsleneEtterDato,
  varsleneISaken,
} from '../spor/forhold/utledning.ts';
import { brukteVarsler } from '../utledning/varslene.ts';
import { iDetRettedeDokumentet, varseletIDokumentet } from '../utledning/dokumentene.ts';

/**
 * Varselet totalentreprenøren viser til, eller avvisningen (VS-U146 punkt 9 og 10). Et varsel en tidligere
 * versjon bygger på, beholder ID-en og datoen og følger det rettede dokumentet (OV-U150 punkt 2, VS-U177): datoen
 * endres bare etter VS-U146 punkt 11. `nyId` gir ID-en til et varsel som ikke er brukt etter punkt 32.2 før.
 */
export function valgtVarsel(
  valg: Exclude<Varselvalg, 'paaberopelsen'>,
  u: Utledning,
  nyId: () => string
): VarselIPaaberopelsen | Avvisning {
  const iBrevet = 'dokument' in valg ? null : varseletIBrevet(u, valg.varsel);
  const id = iBrevet?.id ?? valg.varsel;
  const brukt = [...varsleneISaken(u).values()]
    .map((k) => k.varsel)
    .find((v) => v.id === id || v.henvisning.element === id);
  const dokument =
    'dokument' in valg ? u.dokumentene.find((d) => d.id === valg.dokument) : undefined;
  if (
    brukt &&
    'dokument' in valg &&
    (!('dokument' in brukt.henvisning) || !varseletIDokumentet(brukt, dokument))
  )
    return IKKE_I_DOKUMENTET;
  if (brukt)
    return 'dokument' in valg && valg.dato !== brukt.henvisning.dato
      ? avvis(
          'VARSELDATOEN_KAN_IKKE_ENDRES',
          `Datoen for varselet er allerede oppgitt som ${norskDato(brukt.henvisning.dato)}. Oppgi den samme datoen her.`
        )
      : iDetRettedeDokumentet(u, brukt);
  if (iBrevet) {
    const { id: egen, ...henvisning } = iBrevet;
    return { id: egen ?? nyId(), hjemmel: '32.2', henvisning };
  }
  if (!('dokument' in valg))
    return avvis(
      'UKJENT_VARSEL',
      'Påberopelsen viser til noe som ikke er et varsel eller et krav fra totalentreprenøren i et tidligere brev i saken.'
    );
  const punktet = dokument && varselpunkt(dokument, valg.varsel);
  if (!dokument || !punktet) return IKKE_I_DOKUMENTET;
  if (dokument.rettetAv !== null)
    return avvis('REGISTRERINGEN_ER_RETTET', 'Dokumentet er rettet. Vis til det siste.');
  const etter322 = punktet.hjemmel === '32.2';
  return {
    id: etter322 ? valg.varsel : nyId(),
    hjemmel: '32.2',
    henvisning: {
      dokument: valg.dokument,
      ...(etter322 ? {} : { element: valg.varsel }),
      dato: valg.dato,
    },
  };
}

const IKKE_I_DOKUMENTET = avvis(
  'UKJENT_VARSEL',
  'Påberopelsen viser til noe som ikke er et varsel fra totalentreprenøren i et dokument i saken.'
);

export const harVarselet = (varslene: readonly VarselIPaaberopelsen[], v: VarselIPaaberopelsen) =>
  varslene.some((x) => x.id === v.id || varselkilden(x) === varselkilden(v));

export const SAMME_STED = avvis(
  'SAMME_VARSEL',
  'Påberopelsen viser til det samme brevet eller dokumentet som varsel to ganger.'
);

/** ID-ene i en kontroll som ikke skriver noe. */
export function midlertidigeIder(): () => string {
  let n = 0;
  return () => `ny-${n++}`;
}

/** Varselet `fra` er et av dem den gjeldende påberopelsen bygger på (VS-U146 punkt 11). */
const vederlagspostene = (u: Utledning, fra: string) => {
  const krav = u.spor.vederlag.gjeldendeKrav;
  return krav ? kravposterI(krav).filter((p) => p.varsler?.some((v) => v.id === fra)) : [];
};
export const kjentVarsel = (u: Utledning, id: string) => varseloppslag(brevene(u)).kjente.get(id);

/** VS-U182. Som `kjentVarsel`, med varselet i det rettede dokumentet. Brevteksten og skjemaet leser det her. */
export function varseletNaa(u: Utledning, id: string): KjentVarsel<VarselMedSted> | undefined {
  const kjent = kjentVarsel(u, id);
  return kjent && { ...kjent, varsel: iDetRettedeDokumentet(u, kjent.varsel) };
}

export function byttet(fra: string, u: Utledning): Avvisning | null {
  return vederlagspostene(u, fra).length ||
    varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav).some((v) => v.id === fra)
    ? null
    : avvis('UKJENT_VARSEL', 'Bare et varsel for påberopelsen eller en kravpost kan byttes.');
}

/** Utgiftene varselet etter punkt 34.1.3 gjelder i byttet (FM-18). */
const utgifteneIByttet = (fra: Kravpostvarsel, post: Kravpost): Kravpost['saerskilt'] =>
  fra.hjemmel === '34.1.3' ? (fra.utgifter ?? post.saerskilt) : undefined;

/** Varslene byttet gir i stedet for `fra`, eller avvisningen (VS-U146 punkt 11 og 17). */
function varsleneIByttet(
  k: Extract<Kommando, { type: 'bytte_av_varsel' }>,
  u: Utledning,
  nyId: () => string
): VarselMedSted[] | Avvisning {
  const mulige = vederlagspostene(u, k.fra);
  const poster = k.poster ? mulige.filter((p) => k.poster!.includes(p.id)) : mulige;
  if (k.poster && poster.length !== k.poster.length)
    return avvis(
      'UKJENT_VARSEL',
      'Varselet som skal byttes, må gjelde alle kravpostene som er valgt.'
    );
  if (poster.length) {
    const krav = u.spor.vederlag.gjeldendeKrav!;
    const fra = poster[0]!.varsler!.find((v) => v.id === k.fra)!;
    const til: Kravpostvarsel[] = [];
    const brukte = brukteVarsler(u);
    for (const valg of k.til) {
      const utgifter = utgifteneIByttet(fra, poster[0]!);
      const v = valgtVederlagsvarsel({ ...valg, utgifter }, fra.hjemmel, brukte, u, nyId);
      if ('regel' in v) return v;
      if (
        til.some((x) => x.id === v.id) ||
        poster.some((p) => p.varsler?.some((x) => x.id === v.id && x.id !== k.fra))
      )
        return SAMME_STED;
      const sperren = varselEtterPaaberopelsen(v.henvisning.dato, krav.dokument, u, 'kravet');
      if (sperren) return sperren;
      til.push(utgifter ? { ...v, utgifter } : v);
    }
    return til.length === 1 && til[0]!.id === k.fra ? SAMME_STED : til;
  }
  if (k.til.some((v) => v.gjelder !== undefined))
    return avvis('UGYLDIG_KRAV', 'Påberopelsens varsel har ikke en egen kravpost.');
  const krav = u.spor.forhold.gjeldendeKrav!;
  const til: VarselIPaaberopelsen[] = [];
  const staar = varsleneEtterDato(u, krav).filter((v) => v.id !== k.fra);
  for (const valg of k.til) {
    const v = valgtVarsel(valg, u, nyId);
    if ('regel' in v) return v;
    if (v.id === k.fra)
      return avvis('SAMME_VARSEL', 'Velg et annet varsel enn det som skal byttes.');
    if (harVarselet([...staar, ...til], v)) return SAMME_STED;
    const sperren = varselEtterPaaberopelsen(v.henvisning.dato, krav.dokument, u);
    if (sperren) return sperren;
    til.push(v);
  }
  return til;
}

/** VS-U146 punkt 17: varselet er ikke sendt en senere dag enn påberopelsen i `brevet`, som bygger på det. */
function varselEtterPaaberopelsen(
  dato: string,
  brevet: string,
  u: Utledning,
  hva = 'påberopelsen'
): Avvisning | null {
  const sendt = registrertDato(brevene(u).find((d) => d.id === brevet)!);
  return varselEtterKravet(dato, sendt)
    ? avvis(
        'VARSEL_ETTER_KRAVET',
        `Varselet må være sendt senest samme dag som ${hva}, ${norskDato(sendt)}.`
      )
    : null;
}

export function kontrollerByttet(
  k: Extract<Kommando, { type: 'bytte_av_varsel' }>,
  u: Utledning
): Avvisning | null {
  const til = varsleneIByttet(k, u, midlertidigeIder());
  return 'regel' in til ? til : null;
}

/**
 * Varslene kravposten kan bytte til fra `fra`, hvert for seg (VS-U146 punkt 11 og 17). `poster` er kravpostene byttet
 * gjelder, eller alle som bygger på varselet.
 */
export function varsleneByttetKanVelge(
  u: Utledning,
  fra: string,
  poster?: string[]
): ValgbartIVederlaget[] {
  const [post] = vederlagspostene(u, fra).filter((p) => !poster || poster.includes(p.id));
  const varselet = post?.varsler?.find((v) => v.id === fra);
  return post && varselet
    ? varsleneSomKanVelgesEtter(u, varselet.hjemmel, utgifteneIByttet(varselet, post)).filter(
        ({ valg }) =>
          kontrollerByttet(
            { type: 'bytte_av_varsel', fra, til: [valg], ...(poster ? { poster } : {}) },
            u
          ) === null
      )
    : [];
}

/**
 * Datoen for varselet kan rettes: totalentreprenøren har oppgitt den for et dokument. Det gjelder også i en
 * avsluttet eller stengt sak (VS-U146 punkt 7, 11 og 20).
 */
export function rettingen(varsel: string, u: Utledning): Avvisning | null {
  const kjent = kjentVarsel(u, varsel);
  if (!kjent)
    return avvis(
      'UKJENT_VARSEL',
      'Datoen kan bare rettes for et varsel påberopelsen eller et krav viser til.'
    );
  return 'dokument' in kjent.varsel.henvisning
    ? null
    : avvis(
        'VARSELDATOEN_KAN_IKKE_ENDRES',
        'Varselet står i et brev i saken, og datoen er dagen brevet ble sendt.'
      );
}

export function kontrollerRettingen(
  k: Extract<Kommando, { type: 'retting_av_varseldato' }>,
  u: Utledning
): Avvisning | null {
  const { varsel, paaberopelsen } = kjentVarsel(u, k.varsel)!;
  return varsel.henvisning.dato === k.til
    ? avvis(
        'DATOEN_ER_UENDRET',
        `Totalentreprenøren har alt oppgitt at varselet ble sendt ${norskDato(k.til)}. Rettingen må oppgi en annen dato.`
      )
    : varselEtterPaaberopelsen(
        k.til,
        paaberopelsen,
        u,
        varsel.hjemmel === '32.2' ? 'påberopelsen' : 'kravet'
      );
}

/** Utsagnet i det korte brevet, uten ID-en. Kommandoen er kontrollert. */
export function varselendringen(
  k: Extract<Kommando, { type: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  u: Utledning,
  nyId: () => string
): Record<string, unknown> {
  if (k.type === 'bytte_av_varsel') {
    const til = varsleneIByttet(k, u, nyId);
    if ('regel' in til) throw new Error(til.melding);
    return {
      art: k.type,
      poster: vederlagspostene(u, k.fra).length
        ? vederlagspostene(u, k.fra)
            .filter((p) => !k.poster || k.poster.includes(p.id))
            .map((p) => p.id)
        : [u.spor.forhold.gjeldendeKrav!.id],
      fra: k.fra,
      til,
    };
  }
  const { varsel } = kjentVarsel(u, k.varsel)!;
  return { art: k.type, varsel: k.varsel, fra: varsel.henvisning.dato, til: k.til };
}
