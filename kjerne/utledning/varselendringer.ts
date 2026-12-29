import { innholdIFristen } from '../spor/frist/format.ts';
import { sendteFristvarsler } from './varslene.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import { datoenDetBleSendt } from './dagene.ts';
import type { Dokument, Krav, VarselIPaaberopelsen } from '../typer.ts';
import type { Utledning } from './typer.ts';
import { brevene } from '../spor/forhold/utledning.ts';
import { stedet } from '../spor/forhold/format.ts';
import { varsleneEtter, varseloppslag } from '../format/varselendringer.ts';

/** VS-U163 punkt 2: kravversjonen må vise til alle sendte varsler og beholde de oppgitte datoene. */
function avvikIFristvarslene(d: Dokument, foer: Utledning): string | null {
  for (const k of d.krav) {
    if (k.spor !== 'frist') continue;
    const til = innholdIFristen(k).viser_til;
    const sendt = new Map(sendteFristvarsler(foer).map((v) => [v.id, v.henvisning]));
    const { kjente } = varseloppslag(brevene(foer));
    const sett = new Set<string>();
    for (const { id, henvisning: h } of til) {
      if (h.dato > registrertDato(d)) return 'varselet er datert etter fristkravet';
      if (sett.has(id)) return 'fristkravet viser til samme varsel to ganger';
      sett.add(id);
      if ('dokument' in h) {
        const kjent = kjente.get(id)?.varsel;
        if (
          id === k.id ||
          (kjent &&
            (kjent.hjemmel !== '33.4' ||
              !('dokument' in kjent.henvisning) ||
              kjent.henvisning.dokument !== h.dokument ||
              kjent.henvisning.dato !== h.dato))
        )
          return 'fristkravet endrer et kjent varsel';
      } else {
        const kilde = id === k.id ? { hendelse: d.id, dato: registrertDato(d) } : sendt.get(id);
        if (
          !kilde ||
          !('hendelse' in kilde) ||
          kilde.hendelse !== h.hendelse ||
          kilde.dato !== h.dato
        )
          return 'fristkravet viser til feil brev eller dato for varselet';
        sendt.delete(id);
      }
    }
    if (sendt.size) return 'fristkravet mangler et sendt varsel etter punkt 33.4';
  }
  return null;
}

/**
 * Hvorfor varslene påberopelsen viser til, ikke kan leses, eller `null`: varselet er brevet selv,
 * eller et varsel eller et krav i et tidligere brev fra løsningen, med datoen det hadde (VS-U146,
 * #3524). `foer` er saken før brevet. Et varsel i et dokument prøves av `avvikIHenvisningene`.
 */
export function avvikIVarslene(d: Dokument, foer: Utledning): string | null {
  const avvik = avvikIFristvarslene(d, foer);
  if (avvik) return avvik;
  const bytter = d.utsagn.filter((x) => x.art === 'bytte_av_varsel');
  const kravene = new Map(
    brevene(foer)
      .flatMap((b) => b.krav)
      .map((k) => [k.id, k])
  );
  const etterByttet: VarselIPaaberopelsen[][] = [];
  for (const { poster, fra, til } of bytter.filter((x) => x.til.every((v) => v.hjemmel === '32.2')))
    for (const id of poster) {
      const varslene = varsleneEtter(kravene.get(id) ?? {}, brevene(foer));
      if (!varslene.some((v) => v.id === fra))
        return `byttet gjelder varselet ${fra}, som påberopelsen ${id} ikke bygger på`;
      if (til.some((v) => v.id === fra))
        return `byttet av varselet ${fra} er til det samme varselet`;
      etterByttet.push([
        ...varslene.filter((v) => v.id !== fra),
        ...til.filter((v): v is VarselIPaaberopelsen => v.hjemmel === '32.2'),
      ]);
    }
  for (const x of d.utsagn) {
    if (x.art !== 'retting_av_varseldato') continue;
    const kjent = varseloppslag(brevene(foer)).kjente.get(x.varsel);
    const henvisning = kjent?.varsel.henvisning;
    if (!kjent || !henvisning || !('dokument' in henvisning) || henvisning.dato !== x.fra)
      return `rettingen gjelder datoen ${x.fra} for varselet ${x.varsel}, som totalentreprenøren ikke har oppgitt for et dokument`;
    if (kjent.varsel.hjemmel !== '32.2') {
      const kravbrevet = brevene(foer).find((b) => b.id === kjent.paaberopelsen);
      if (!kravbrevet || x.til > registrertDato(kravbrevet))
        return `varselet ${x.varsel} er sendt etter kravet som bygger på det`;
    }
  }
  for (const varsler of [...d.krav.map((k) => k.varsler ?? []), ...etterByttet]) {
    if (
      new Set(varsler.map((v) => v.id)).size < varsler.length ||
      new Set(varsler.map(stedet)).size < varsler.length
    )
      return 'påberopelsen viser til samme varsel to ganger';
    for (const v of varsler) {
      if ('dokument' in v.henvisning) continue;
      const dato = v.henvisning.hendelse === d.id ? registrertDato(d) : datoenForVarselet(v, foer);
      if (dato === undefined)
        return `påberopelsen viser til varselet ${v.id}, som ikke står i et tidligere brev i saken`;
      if (dato !== v.henvisning.dato)
        return `påberopelsen viser til varselet ${v.id} med datoen ${v.henvisning.dato}, men varselet er sendt ${dato}`;
    }
  }
  return null;
}

/** Datoen varselet i et tidligere brev har, eller `undefined` når varselet ikke står der. */
function datoenForVarselet(v: VarselIPaaberopelsen, foer: Utledning): string | undefined {
  const varselet = elementetMedVarselet(v, foer);
  return varselet && datoenDetBleSendt(foer, varselet);
}

/**
 * Varselutsagnet, eller påberopelsen som selv er varselet, i et tidligere brev fra totalentreprenøren.
 * Med `element` er det et varsel etter en annen bestemmelse, eller et krav.
 */
export function elementetMedVarselet(
  v: VarselIPaaberopelsen,
  foer: Pick<Utledning, 'journal'>
): Pick<Krav, 'id' | 'dokument'> | undefined {
  const { henvisning } = v;
  if ('dokument' in henvisning) return undefined;
  for (const d of dokumenterI(foer.journal)) {
    if (d.id !== henvisning.hendelse) continue;
    const { element } = henvisning;
    const varselet =
      element !== undefined
        ? [...d.utsagn.filter((u) => u.art === 'varsel'), ...d.krav].find((x) => x.id === element)
        : varseletEtter322(d, v.id);
    return varselet && { id: varselet.id, dokument: d.id };
  }
  return undefined;
}

/** Varselet etter § 32.2 med ID-en i brevet: et utsagn, eller påberopelsen som selv er varselet. */
export const varseletEtter322 = (d: Dokument, id: string): { id: string } | undefined =>
  d.utsagn.find((u) => u.art === 'varsel' && u.hjemmel === '32.2' && u.id === id) ??
  d.krav.find((k) => k.varsler?.some((x) => x.id === id && stedet(x) === d.id));
