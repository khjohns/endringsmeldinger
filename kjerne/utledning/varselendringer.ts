import { innholdIFristen } from '../spor/frist/format.ts';
import { sendteFristvarsler } from './varslene.ts';
import { dokumenterI, registrertDato } from '../format/leser.ts';
import { datoenDetBleSendt } from './dagene.ts';
import { erKalenderdato } from '../format/skjema.ts';
import {
  erFristvarsler,
  type Dokument,
  type Krav,
  type VarselIPaaberopelsen,
  type VarselOmFristen,
} from '../typer.ts';
import type { Utledning } from './typer.ts';
import { brevene } from '../spor/forhold/utledning.ts';
import { stedet, varselkilden } from '../spor/forhold/format.ts';
import {
  type VarselMedSted,
  varselEtterKravet,
  varsleneEtter,
  varseloppslag,
} from '../format/varselendringer.ts';

/** Et kjent dokumentvarsel beholder kilde og sist oppgitte dato (OV-U150 nr. 2). */
function endretDokumentvarsel(v: VarselIPaaberopelsen | VarselOmFristen, kjent?: VarselMedSted) {
  const h = v.henvisning;
  return (
    kjent &&
    (kjent.hjemmel !== v.hjemmel ||
      !('dokument' in kjent.henvisning) ||
      !('dokument' in h) ||
      kjent.henvisning.dokument !== h.dokument ||
      kjent.henvisning.element !== h.element ||
      kjent.henvisning.dato !== h.dato)
  );
}

/** VS-U163 punkt 2: kravversjonen må vise til alle sendte varsler og beholde de oppgitte datoene. */
function avvikIFristvarslene(d: Dokument, foer: Utledning): string | null {
  function kontroller(k: Krav, til: readonly VarselOmFristen[], kort: boolean) {
    const sendt = new Map((kort ? [] : sendteFristvarsler(foer)).map((v) => [v.id, v.henvisning]));
    const oppslag = varseloppslag(brevene(foer));
    const kravdato = kort ? datoenDetBleSendt(foer, k) : registrertDato(d);
    const sett = new Set(kort ? oppslag.forFristkravet(k).map((v) => v.id) : []);
    for (const v of til) {
      const { id, henvisning: h } = v;
      if (!erKalenderdato(h.dato)) return 'varselet mangler en gyldig dato';
      if (varselEtterKravet(h.dato, kravdato)) return 'varselet er datert etter fristkravet';
      if (sett.has(id)) return 'fristkravet viser til samme varsel to ganger';
      sett.add(id);
      if ('dokument' in h) {
        const kjent = oppslag.kjente.get(id)?.varsel;
        if (id === k.id || endretDokumentvarsel(v, kjent))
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
    return sendt.size ? 'fristkravet mangler et sendt varsel etter punkt 33.4' : null;
  }
  for (const k of d.krav) {
    if (k.spor !== 'frist') continue;
    const feil = kontroller(k, innholdIFristen(k).viser_til, false);
    if (feil) return feil;
  }
  for (const x of d.utsagn) {
    if (x.art !== 'viser_til_varsel' || !erFristvarsler(x.til)) continue;
    const krav = foer.spor.frist.gjeldendeKrav;
    if (!krav || krav.id !== x.gjelder) return 'henvisningen gjelder ikke det siste fristkravet';
    return kontroller(krav, x.til, true);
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
  const oppslag = varseloppslag(brevene(foer));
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
    const kjent = oppslag.kjente.get(x.varsel);
    const henvisning = kjent?.varsel.henvisning;
    if (!kjent || !henvisning || !('dokument' in henvisning) || henvisning.dato !== x.fra)
      return `rettingen gjelder datoen ${x.fra} for varselet ${x.varsel}, som totalentreprenøren ikke har oppgitt for et dokument`;
    if (
      (kjent.varsel.hjemmel === '33.4' || kjent.varsel.hjemmel === '32.2') &&
      (!erKalenderdato(x.til) || x.til === x.fra)
    )
      return 'rettingen oppgir ikke en ny gyldig varseldato';
    const kravbrevet = brevene(foer).find((b) => b.id === kjent.paaberopelsen);
    if (!kravbrevet || varselEtterKravet(x.til, registrertDato(kravbrevet)))
      return `varselet ${x.varsel} er sendt etter kravet som bygger på det`;
  }
  for (const varsler of [...d.krav.map((k) => k.varsler ?? []), ...etterByttet]) {
    if (
      new Set(varsler.map((v) => v.id)).size < varsler.length ||
      new Set(varsler.map(varselkilden)).size < varsler.length
    )
      return 'påberopelsen viser til samme varsel to ganger';
    for (const v of varsler) {
      if ('dokument' in v.henvisning) {
        if (varselEtterKravet(v.henvisning.dato, registrertDato(d)))
          return 'varselet er datert etter påberopelsen';
        if (
          d.krav.some((k) => k.id === v.id) ||
          endretDokumentvarsel(v, oppslag.kjente.get(v.id)?.varsel)
        )
          return 'påberopelsen endrer et kjent varsel';
        continue;
      }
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
