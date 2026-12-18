/**
 * Postene og avslagene i endringsordren (EO-U49 punkt 21–24 og 69–70, EO-U43, GFK-U37, GFK-U38,
 * #2999 del 2). Utstedelsen (`endringsordre.ts`) prøver dem mot kravene i sakene endringsordren
 * omfatter, og kjernen avgjør om en post om fristen gjengir en enighet (EO-U49 punkt 21 og 25).
 */

import { beloep, UgyldigBeloep } from '../regler/beloep.ts';
import { enighetenOmDagene, fristnoekkel } from '../spor/frist/utledning.ts';
import { innholdIVederlaget } from '../spor/vederlag/format.ts';
import {
  avvis,
  type Avvisning,
  type Oppgjoersform,
  type Endringsordrepost,
  type Postfrist,
  type Utsagn,
} from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import type { Kontekst } from './skriving.ts';

/** En post slik klienten sender den: uten ID, og uten `gjengir`, som kjernen avgjør. */
export type PostIKommandoen =
  | Omit<Extract<Endringsordrepost, { spor: 'vederlag' }>, 'id' | 'art'>
  | (Omit<Extract<Endringsordrepost, { spor: 'frist' }>, 'id' | 'art' | 'gjengir' | 'frister'> & {
      frister: (Omit<Postfrist, 'navn'> & { navn?: string })[];
    });

export type AvslagIKommandoen = Omit<Extract<Utsagn, { art: 'avslag' }>, 'id' | 'art'>;

/** Et krav eller en kravpost byggherren må ta stilling til i en sak (punkt 69). */
export interface Kravet {
  spor: 'vederlag' | 'frist';
  /** Kravposten i vederlaget, eller kravet i fristen og for produktivitetsposten. */
  gjelder: string;
  saerskilt?: 'produktivitet';
  /** Kravpostens betegnelse i vederlaget. */
  betegnelse?: string;
}

const noekkel = (gjelder: string, saerskilt?: 'produktivitet') =>
  saerskilt ? `${gjelder}#${saerskilt}` : gjelder;

export const kravetsNoekkel = (k: Pick<Kravet, 'gjelder' | 'saerskilt'>): string =>
  noekkel(k.gjelder, k.saerskilt);

/**
 * Kravene og kravpostene i saken byggherren må ta stilling til (punkt 69): fristkravet, og
 * kravpostene og produktivitetsposten i vederlagskravet, når kravet ikke er trukket. Et krav om
 * rigg og drift avvises, fordi løsningen ennå ikke svarer på det (MM-U2, arbeidsvalget 18.12 i
 * #2999).
 */
export function kraveneISaken(u: Utledning, omtalt: string): Kravet[] | Avvisning {
  const kravene: Kravet[] = [];
  const v = u.spor.vederlag;
  if (!v.trukket && v.gjeldendeKrav) {
    const innhold = innholdIVederlaget(v.gjeldendeKrav);
    if (innhold.saerskilt.rigg_og_drift)
      return avvis(
        'IKKE_I_FOERSTE_VERSJON',
        `Vederlagskravet i ${omtalt} har en post om rigg og drift, og en endringsordre kan ennå ikke svare på den.`
      );
    for (const p of innhold.kravposter)
      kravene.push({ spor: 'vederlag', gjelder: p.id, betegnelse: p.betegnelse });
    if (innhold.saerskilt.produktivitet)
      kravene.push({ spor: 'vederlag', gjelder: v.gjeldendeKrav.id, saerskilt: 'produktivitet' });
  }
  const f = u.spor.frist;
  if (!f.trukket && f.gjeldendeKrav) kravene.push({ spor: 'frist', gjelder: f.gjeldendeKrav.id });
  return kravene;
}

/** En sak endringsordren omfatter, med det postene prøves mot. */
export interface SakenForPostene {
  u: Utledning;
  omtalt: string;
  kravene: Kravet[];
}

export type Postene =
  | { poster: Endringsordrepost[]; avslag: Extract<Utsagn, { art: 'avslag' }>[] }
  | { feil: 'UGYLDIG_FORM' | 'REGELBRUDD'; avvisning: Avvisning };

const formfeil = (melding: string): Postene => ({
  feil: 'UGYLDIG_FORM',
  avvisning: avvis('UGYLDIG_FORM', melding),
});
const brudd = (avvisning: Avvisning): Postene => ({ feil: 'REGELBRUDD', avvisning });

const OPPGJOERSFORMENE: Record<Oppgjoersform, string> = {
  tilbud: 'fast sum',
  enhetspriser: 'enhetspriser',
  regningsarbeid: 'regningsarbeid',
};

/** Feil i formen på en post om vederlaget (EO-U43, GFK-U37, GFK-U38, punkt 24), eller `null`. */
function feilIVederlaget(p: Extract<PostIKommandoen, { spor: 'vederlag' }>, n: string) {
  const form = OPPGJOERSFORMENE[p.oppgjoersform];
  for (const [felt, verdi] of [
    ['beloep', p.beloep],
    ['overslag', p.overslag],
  ] as const)
    if (verdi !== undefined)
      try {
        beloep(verdi);
      } catch (feil) {
        if (!(feil instanceof UgyldigBeloep)) throw feil;
        return `${n}.${felt}: ${feil.message}`;
      }
  if (p.oppgjoersform === 'tilbud' && p.beloep === undefined)
    return `${n}: en post med fast sum har et beløp`;
  if (p.justert && p.oppgjoersform !== 'enhetspriser')
    return `${n}: bare enhetspriser kan være justerte, ikke ${form}`;
  if (p.overslag !== undefined && p.oppgjoersform !== 'regningsarbeid')
    return `${n}: bare regningsarbeid har overslag, ikke ${form}`;
  if (p.fradrag && (p.oppgjoersform !== 'enhetspriser' || p.beloep !== undefined))
    return `${n}: et fradrag uten beløp gjøres opp etter enhetsprisene`;
  return null;
}

/**
 * Prøver postene og avslagene i kommandoen mot kravene i sakene (punkt 23 og 69), gir dem ID og
 * fyller inn fristene fra fristtabellen. En post om fristen for kravet i én sak med de samme dagene
 * som enigheten i saken gjengir enigheten (EO-U49 punkt 21 og 25, S1 A 18.12 i #2999).
 */
export function postene(
  poster: readonly PostIKommandoen[],
  avslag: readonly AvslagIKommandoen[],
  sakene: readonly SakenForPostene[],
  kontekst: Pick<Kontekst, 'kontraktsfrister' | 'nyId'>
): Postene {
  const kravene = new Map<string, { kravet: Kravet; sak: SakenForPostene }>();
  for (const sak of sakene)
    for (const kravet of sak.kravene) kravene.set(kravetsNoekkel(kravet), { kravet, sak });

  for (const [i, p] of poster.entries()) {
    const n = `$.poster[${i}]`;
    if (!p.gjelder.length && !p.omtale?.trim())
      return formfeil(`${n}.omtale: en post uten krav sier hva den gjelder`);
    if (p.spor === 'vederlag') {
      const feil = feilIVederlaget(p, n);
      if (feil) return formfeil(feil);
      if (p.fradrag && p.gjelder.length)
        return brudd(
          avvis(
            'FRADRAG_MED_KRAV',
            'Et fradrag uten beløp gjelder ingen kravpost (GFK-U38). Gi kravposten en egen post.'
          )
        );
    } else {
      const sett = new Set(p.frister.map(fristnoekkel));
      if (sett.size !== p.frister.length)
        return formfeil(`${n}.frister: samme frist står to ganger`);
      const ukjent = p.frister.find(
        (f) =>
          f.frist_id !== undefined &&
          !kontekst.kontraktsfrister.some((x) => x.fristId === f.frist_id)
      );
      if (ukjent)
        return brudd(
          avvis(
            'FRIST_IKKE_REGISTRERT',
            `Fristen ${ukjent.frist_id} er ikke registrert for prosjektet. Angi nummeret og navnet kontrakten gir den i stedet.`
          )
        );
      if (p.frister.some((f) => f.frist_id === undefined && !f.navn?.trim()))
        return formfeil(`${n}.frister: en frist som ikke er registrert, har et navn`);
    }
  }

  // Punkt 23 og 69: hvert krav inngår i én post eller avslås, og en post gjelder sitt spor.
  const valgt = new Map<string, string>();
  const velg = (
    gjelder: string,
    saerskilt: 'produktivitet' | undefined,
    spor: string,
    hvor: string
  ) => {
    const k = noekkel(gjelder, saerskilt);
    const funnet = kravene.get(k);
    if (!funnet)
      return brudd(
        avvis(
          'KRAVET_ER_IKKE_I_SAKENE',
          `${hvor} gjelder ${saerskilt ? 'en produktivitetspost' : 'et krav'} som ikke er et gjeldende krav i sakene endringsordren omfatter.`
        )
      );
    if (spor !== funnet.kravet.spor)
      return brudd(
        avvis(
          'FEIL_SPOR_FOR_POSTEN',
          `${hvor} gjelder ${funnet.kravet.spor === 'frist' ? 'fristkravet' : 'en kravpost om vederlag'} i ${funnet.sak.omtalt}. Et fristkrav inngår bare i en post om fristen, og en kravpost om vederlag bare i en post om vederlag.`
        )
      );
    const foer = valgt.get(k);
    if (foer)
      return brudd(
        avvis(
          'INNGAAR_I_FLERE_POSTER',
          `${hvor} gjelder et krav i ${funnet.sak.omtalt} som alt står i ${foer}. Et krav inngår i én post eller avslås.`
        )
      );
    valgt.set(k, hvor);
    return null;
  };
  for (const [i, p] of poster.entries())
    for (const g of p.gjelder) {
      const feil = velg(
        g,
        p.spor === 'vederlag' ? p.saerskilt : undefined,
        p.spor,
        `Endringsordrepost ${i + 1}`
      );
      if (feil) return feil;
    }
  for (const [i, a] of avslag.entries()) {
    const k = kravene.get(noekkel(a.gjelder, a.saerskilt));
    const feil = velg(a.gjelder, a.saerskilt, k?.kravet.spor ?? '', `Avslag ${i + 1}`);
    if (feil) return feil;
  }
  const mangler = [...kravene].filter(([k]) => !valgt.has(k));
  if (mangler.length)
    return brudd(
      avvis(
        'KRAV_UTEN_VALG',
        `Velg en post eller avslå for hvert krav uten post: ${mangler
          .map(([, { kravet, sak }]) =>
            kravet.spor === 'frist'
              ? `fristkravet i ${sak.omtalt}`
              : kravet.saerskilt
                ? `den særskilte vederlagsjusteringen i ${sak.omtalt}`
                : `kravposten «${kravet.betegnelse}» i ${sak.omtalt}`
          )
          .join(', ')}.`
      )
    );

  const lagret: Endringsordrepost[] = poster.map((p) => {
    const id = kontekst.nyId();
    if (p.spor === 'vederlag') return { id, art: 'post', ...p, gjelder: [...p.gjelder] };
    const frister: Postfrist[] = p.frister.map((f) => {
      const r = kontekst.kontraktsfrister.find((x) => x.fristId === f.frist_id);
      return r
        ? {
            frist_id: r.fristId,
            ...(r.nummer ? { nummer: r.nummer } : {}),
            navn: r.navn,
            dager: f.dager,
          }
        : { ...(f.nummer ? { nummer: f.nummer } : {}), navn: f.navn!.trim(), dager: f.dager };
    });
    const gjengir = gjengirEnigheten(p.gjelder, frister, kravene);
    return {
      id,
      art: 'post',
      spor: 'frist',
      gjelder: [...p.gjelder],
      ...(p.omtale ? { omtale: p.omtale } : {}),
      frister,
      ...(gjengir ? { gjengir } : {}),
    };
  });
  return {
    poster: lagret,
    avslag: avslag.map((a) => ({ id: kontekst.nyId(), art: 'avslag', ...a })),
  };
}

/**
 * Hendelsen som holder enigheten posten gjengir, eller `null`: posten gjelder fristkravet i én
 * sak, og dagene per frist er de samme som i enigheten (S1 A 18.12 i #2999). En samlet post for
 * flere saker er et tilbud.
 */
function gjengirEnigheten(
  gjelder: readonly string[],
  frister: readonly Postfrist[],
  kravene: ReadonlyMap<string, { sak: SakenForPostene }>
): string | null {
  if (gjelder.length !== 1) return null;
  const sak = kravene.get(gjelder[0])?.sak;
  const enighet = sak ? enighetenOmDagene(sak.u) : null;
  if (!enighet) return null;
  const dager = new Map(frister.filter((f) => f.dager > 0).map((f) => [fristnoekkel(f), f.dager]));
  if (dager.size !== enighet.dager.size) return null;
  for (const [k, d] of enighet.dager) if (dager.get(k) !== d) return null;
  return enighet.holder;
}
