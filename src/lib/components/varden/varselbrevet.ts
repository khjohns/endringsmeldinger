/**
 * Det korte brevet der totalentreprenøren bytter varselet eller retter datoen for det, og merket ved svaret
 * etterpå (VS-U146 punkt 11). Kjernen sier hvilke varsler som finnes, og om svaret er merket
 * (`varselendringer`).
 */

import { punktnavnIDokument, varseletNaa } from '#kjerne/innganger/varselvalget.ts';
import type {
  Dokument,
  Svar,
  VarselIPaaberopelsen,
  Kravspor,
  Kravvarselhjemmel,
} from '#kjerne/typer.ts';
import type { VarselMedSted } from '#kjerne/format/varselendringer.ts';
import { iDetRettedeDokumentet } from '#kjerne/utledning/dokumentene.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  alleKravene,
  avsluttetAvTe,
  varsleneEtterDato,
  varsleneSomKanVelges,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { fristvarslerHenvisningenKanVelge } from '#lib/kjernesak/kravene.ts';
import type { Henvisningsbrevvalg } from './kommandoer';
import {
  kjentKravvarsel,
  svaretGjelderEtAnnetVarsel,
  svaretGjelderVarselet,
  varsleneByttetKanVelge,
  varsleneHenvisningenKanVelge,
  type ValgbartIVederlaget,
} from '#lib/kjernesak/vederlagskrav.ts';
import { brevet, brevetMedDatoen, dagenSendt, dokumentene, stedet, type Brevref } from './lesing';
import { VARSELBREVET, type DetGamle, type Varselref } from './tekster';

const varselref = (
  u: Utledning,
  id: string,
  dato: string,
  punktnavn?: string | null
): Varselref => ({
  dato,
  brev: brevetMedDatoen(brevet(u, id)!, dato, punktnavn),
});
const refTil = (u: Utledning, { id, henvisning: h }: VarselMedSted): Varselref =>
  varselref(
    u,
    stedet(h),
    h.dato,
    'dokument' in h ? punktnavnIDokument(u, h.dokument, h.element ?? id) : null
  );

/** Et varsel i byttet, med samme punkt som brevet får. */
const refTilValget = (
  u: Utledning,
  { sted, dato, valg }: Pick<ValgbartIVederlaget, 'sted' | 'dato'> & { valg: { varsel: string } }
): Varselref =>
  varselref(
    u,
    stedet(sted),
    dato,
    'dokument' in sted ? punktnavnIDokument(u, sted.dokument, valg.varsel) : null
  );

/**
 * Varselet `id` i handlingen, med datoen totalentreprenøren sist oppga, og påberopelsen eller kravet som
 * bygger på det. `hjemmel` er `null` for varselet etter punkt 32.2.
 */
export function varseletIBrevet(
  u: Utledning,
  id: string
): {
  varselet: Varselref;
  paaberopelsen: Varselref;
  hjemmel: Kravvarselhjemmel | null;
  gjelder: string | null;
} | null {
  const iKravet = kjentKravvarsel(u, id);
  if (iKravet) {
    const kravet = brevet(u, iKravet.kravbrevet)!;
    return {
      varselet: varselref(u, iKravet.sted, iKravet.dato, iKravet.punktnavn),
      paaberopelsen: { brev: kravet, dato: dagenSendt(kravet) },
      hjemmel: iKravet.hjemmel,
      gjelder: iKravet.gjelder,
    };
  }
  const kjent = varseletNaa(u, id);
  if (!kjent) return null;
  const paaberopelsen = brevet(u, kjent.paaberopelsen)!;
  return {
    varselet: refTil(u, kjent.varsel),
    paaberopelsen: { brev: paaberopelsen, dato: dagenSendt(paaberopelsen) },
    hjemmel: null,
    gjelder: null,
  };
}

/** Den gjeldende påberopelsen, eller kravet det korte brevet gjelder. */
export function paaberopelsen(
  u: Utledning,
  spor: 'forhold' | Kravspor = 'forhold'
): Varselref | null {
  const b = brevet(u, u.spor[spor].gjeldendeKrav?.dokument ?? '');
  return b && { brev: b, dato: dagenSendt(b) };
}

/**
 * Varslene totalentreprenøren kan bytte til: de påberopelsen ikke bygger på, og som ikke er sendt etter den
 * (VS-U146 punkt 17).
 */
export function varsleneIByttet(u: Utledning) {
  const grensen = paaberopelsen(u)?.dato;
  return varsleneSomKanVelges(u)
    .filter((v) => !v.brukt && !!grensen && v.dato <= grensen)
    .map((v) => ({
      ...v,
      ref: refTilValget(u, v),
    }));
}

const medRef = (u: Utledning, varslene: readonly ValgbartIVederlaget[]) =>
  varslene.map((v) => ({
    ...v,
    ref: varselref(u, stedet(v.sted), v.dato),
  }));

/** Varslene `poster` kan bytte til i stedet for varselet `fra`, med brevet eller dokumentet de står i. */
export const varsleneIKravbyttet = (u: Utledning, fra: string, poster: string[]) =>
  poster.length
    ? varsleneByttetKanVelge(u, fra, poster).map((v) => ({ ...v, ref: refTilValget(u, v) }))
    : [];

/** Valgene fra kjernen og de avkryssede varslene med datoene TE vil oppgi i brevet. */
export function varsleneIHenvisningen(u: Utledning, spor: Kravspor, utkast: Henvisningsbrevvalg) {
  const valgt = (v: { valg: { varsel: string } }) => utkast.varsler.includes(v.valg.varsel);
  if (spor === 'frist') {
    const varslene = fristvarslerHenvisningenKanVelge(u).map((v) => ({
      ...v,
      dato: v.valg.dato,
      ref: varselref(u, v.valg.dokument, v.valg.dato, v.punktnavn),
      art: 'varsel' as const,
      spor,
    }));
    const valgte = varslene.filter(valgt).map((v) => {
      const dato = v.fastDato ? v.dato : (utkast.datoer?.[v.valg.varsel] ?? v.dato);
      return {
        ...v,
        dato,
        valg: { ...v.valg, dato },
        ref: dato ? varselref(u, v.valg.dokument, dato, v.punktnavn) : v.ref,
      };
    });
    return { spor, varslene, valgte };
  }
  const varslene = medRef(u, varsleneHenvisningenKanVelge(u));
  return { spor, varslene, valgte: varslene.filter(valgt) };
}

/**
 * Tittelen kjernen gir det korte brevet, med bestemmelsen for varselet `id` i stedet for punkt 32.2 i `tittel`
 * (`UTSAGNSTITTEL`).
 */
export const varselbrevtittel = (u: Utledning | null, tittel: string, id: string) =>
  tittel.replace('32.2', (u && kjentKravvarsel(u, id)?.hjemmel) ?? '32.2');

const paaberopelsenISvaret = (u: Utledning, svar: Svar) =>
  alleKravene(u, 'forhold').find((k) => k.id === svar.gjelder);

/** Varslene påberopelsen i svaret bygget på da svaret ble sendt. */
const varsleneVedSvaret = (u: Utledning, svar: Svar) =>
  varsleneEtterDato(
    { ...u, journal: u.journal.slice(0, plassenTil(u, svar)) },
    paaberopelsenISvaret(u, svar)
  );
const plassenTil = (u: Utledning, svar: Svar) => u.journal.findIndex((h) => h.id === svar.dokument);

/** Brevet med svaret på kravet som gjelder den gamle datoen når datoen for varselet `id` rettes. */
export function svaretMedDatoen(u: Utledning, spor: Kravspor, id: string): Brevref | null {
  const { gjeldendeSvar } = u.spor[spor];
  return gjeldendeSvar && svaretGjelderVarselet(u, gjeldendeSvar, id)
    ? brevet(u, gjeldendeSvar.dokument)
    : null;
}

/** Det svaret `svar` gjelder når varselet er byttet eller datoen rettet etter det, eller `null`. */
function detGamle(u: Utledning, svar: Svar): DetGamle | null {
  const endret = u.svar[svar.id]!.varselendringer;
  const byttet = endret.includes('varselet_byttet');
  if (endret.includes('varseldatoen_rettet')) return byttet ? 'begge' : 'datoen';
  return byttet ? 'varselet' : null;
}

/**
 * Hva brevet gjør med saken: utfallet, og hva svaret gjelder etterpå. `etter` er saken med brevet, eller
 * `null` når brevet ikke kan lages ennå, eller når byggherren ikke svarer på nytt.
 */
export function virkningeneAvBrevet(
  utfallet: string,
  etter: Utledning | null,
  handlinger: readonly string[]
): string[] {
  const svar = etter?.spor.forhold.sisteSvar;
  const gammelt = etter && svar ? detGamle(etter, svar) : null;
  if (!etter || !svar || !gammelt) return [utfallet];
  const kanGodtas = handlinger.includes('godta:forhold');
  return [utfallet, VARSELBREVET.svaretGjelder(brevet(etter, svar.dokument)!, gammelt, kanGodtas)];
}

/** Brevet med svaret som gjelder det gamle varselet når varselet byttes for `poster` i vederlagskravet. */
export function svaretOmDetGamleIKravet(
  u: Utledning,
  til: readonly Pick<ValgbartIVederlaget, 'valg'>[],
  poster: readonly string[]
): Brevref | null {
  const { gjeldendeSvar } = u.spor.vederlag;
  return gjeldendeSvar &&
    (til.length ? til.map((v) => v.valg.varsel) : [null]).some((id) =>
      svaretGjelderEtAnnetVarsel(u, gjeldendeSvar, id, poster)
    )
    ? brevet(u, gjeldendeSvar.dokument)
    : null;
}

/** Byggherren kan ikke svare på nytt: saken er avsluttet eller inngår i en endringsordre (VS-U146 punkt 20). */
export const erLukket = (u: Utledning): boolean =>
  avsluttetAvTe(u) || u.inngaarIEndringsordre !== null;

export interface Varselendringen {
  /** Brevet med svaret. */
  svaret: string;
  gammelt: DetGamle;
  /** Se `erLukket`. */
  lukket: boolean;
  byttet: { fra: Varselref[]; til: Varselref[]; i: Brevref } | null;
  rettet: { datoer: { fra: string; til: string }[]; i: Brevref } | null;
}

/** Det totalentreprenøren har endret i varselet etter byggherrens siste svar, eller `null`. */
export function varselendringen(u: Utledning): Varselendringen | null {
  const svar = u.spor.forhold.sisteSvar;
  const gammelt = svar ? detGamle(u, svar) : null;
  if (!svar || !gammelt) return null;
  const krav = paaberopelsenISvaret(u, svar);
  const foer = varsleneVedSvaret(u, svar);
  const naa = varsleneEtterDato(u, krav);
  const etter = dokumentene({ journal: u.journal.slice(plassenTil(u, svar) + 1) });
  const sisteBrev = (gjelder: (x: Dokument['utsagn'][number]) => boolean) =>
    brevet(u, etter.findLast((d) => d.utsagn.some(gjelder))!.id)!;
  /** Brevet som byttet ut varselet `fra`, eller det siste byttet. */
  const byttebrevet = (fra?: string) =>
    sisteBrev(
      (x) =>
        x.art === 'bytte_av_varsel' &&
        x.poster.includes(svar.gjelder) &&
        (fra === undefined || x.fra === fra)
    );
  const ikkeI = (andre: readonly VarselIPaaberopelsen[]) => (v: VarselIPaaberopelsen) =>
    !andre.some((x) => x.id === v.id);
  const rettede = foer.flatMap((v) => {
    const ny = naa.find((x) => x.id === v.id)?.henvisning.dato;
    return ny && ny !== v.henvisning.dato ? [{ id: v.id, fra: v.henvisning.dato, til: ny }] : [];
  });
  return {
    svaret: svar.dokument,
    gammelt,
    lukket: erLukket(u),
    byttet:
      gammelt !== 'datoen'
        ? {
            fra: foer
              .filter(ikkeI(naa))
              .map((v) => refTil(u, iDetRettedeDokumentet(u, v, byttebrevet(v.id).id))),
            til: naa.filter(ikkeI(foer)).map((v) => refTil(u, v)),
            i: byttebrevet(),
          }
        : null,
    rettet: rettede.length
      ? {
          datoer: rettede.map(({ fra, til }) => ({ fra, til })),
          i: sisteBrev(
            (x) => x.art === 'retting_av_varseldato' && rettede.some((r) => r.id === x.varsel)
          ),
        }
      : null,
  };
}
