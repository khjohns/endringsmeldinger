/**
 * TEs krav om justering av vederlaget i Varden (BF-14, økt 3 i #1663): valgene i skjemaet,
 * kommandoen kjernen tar imot (`vederlagsinnhold` i `kjerne/spor/vederlag/format.ts`) og det som
 * mangler før brevet kan vises. Kjernen setter `id` og betegnelsen på en ny kravpost (KA-U53),
 * avgjør om kravet er varselet for en post (VS-U49) og lager brevet.
 */

import { innholdIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Krav, Kravpost, Oppgjoersform } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';
import type { Varselet } from '#lib/kjernesak/vederlagskrav.ts';
import { lesKroner, visKroner } from '#lib/utils/belop.ts';
import { vedleggskart } from './nysak';
import { beloepet, definert } from './kommandoer';
import {
  korrespondansefeilene,
  registreringen,
  tomKorrespondanse,
  type Korrespondansevalg,
} from './korrespondansen';
import { utgangspunktet, type Eldrekrav } from '#lib/kjernesak/eldrekrav.ts';
import { KRAVSKJEMA, KUNNSKAPSDATO } from './tekster';
import type { Mangel } from './mangler';
import type { Varslingsvalg } from './vederlagsvarsel';

/**
 * Det TE oppgir om varselet for en kravpost som kravet ellers er varselet for (VS-U50, D-19):
 * `kravet` er normalsvaret, `saken` et varsel i saken etter samme bestemmelse, `dokument` et
 * dokument sendt utenfor løsningen som legges til i saken (VS-U51, VS-U53), og `samme` det samme
 * dokumentet som for kravposten `som` (VS-U52, oppdragsgiver 11.11). `ingen` er «Ingen av dem.
 * Dette kravet er varselet» når skjemaet spør hvilket av varslene uten kravpost posten gjelder
 * (U-7 i BF-37, VS-U87 punkt 23).
 */
export interface Varselvalg extends Korrespondansevalg {
  art: 'kravet' | 'saken' | 'dokument' | 'samme' | 'ingen';
  varsel: string | null;
  som: string | null;
}

/** Én kravpost i skjemaet. Tekstfeltene står som TE skrev dem, og beløpene leses med `lesKroner`. */
export interface Kravpostvalg {
  /** Nøkkelen i skjemaet: `id` for en post fra forrige versjon, ellers `ny-<n>`. */
  noekkel: string;
  /** Kravpostens `id` og betegnelse fra en tidligere versjon (KA-U56, KA-U75). */
  id: string | null;
  betegnelse: string | null;
  beskrivelse: string;
  form: Oppgjoersform | null;
  beloep: string;
  /** Justerte enhetspriser etter § 34.3.2, for enhetspriser (KA-U68). */
  justert: boolean | null;
  anslag: string;
  overslag: string;
  pns: string;
  /** TE trekker posten fra forrige versjon (KA-U56). */
  trukket: boolean;
  varsel: Varselvalg;
}

export interface Kravvalg {
  poster: Kravpostvalg[];
  /** Kravet etter § 34.1.3 annet ledd, eller `null` uten posten. */
  saerskilt: Saerskiltvalg | null;
  /** TE trekker den særskilte vederlagsjusteringen fra forrige versjon (KA-U83). */
  trekkerSaerskilt?: boolean;
  /** Forbeholdet i kravet (LV-U74). */
  forbehold: string;
  /** Teller for nøklene til nye poster. */
  nye: number;
  /** «Bare varsle, uten krav» (U-1 i BF-37). Varslene står når TE bytter til kravet og tilbake. */
  hva?: 'krav' | 'varsel';
  varsling?: Varslingsvalg;
}

/**
 * Den særskilte vederlagsjusteringen: én post med én oppgjørsform, med beløpet, anslaget og
 * overslaget som tekst som i en kravpost (OV-U106, OV-U107). `klarOver` er datoen TE ble klar over
 * at utgiftene ville påløpe, når kravet gir varselet (U-1 i BF-48).
 */
export type Saerskiltvalg = Pick<Kravpostvalg, 'form' | 'beloep' | 'anslag' | 'overslag'> & {
  klarOver?: string;
};

export const tomtSaerskiltvalg = (): Saerskiltvalg => ({
  form: null,
  beloep: '',
  anslag: '',
  overslag: '',
});

export const tomtVarselvalg = (): Varselvalg => ({
  ...tomKorrespondanse(),
  art: 'kravet',
  varsel: null,
  som: null,
});

const tekst = (n: number | undefined) => (n === undefined ? '' : visKroner(n));

/** En ny, tom kravpost. */
export function nyKravpost(v: Kravvalg): Kravpostvalg {
  v.nye += 1;
  return {
    noekkel: `ny-${v.nye}`,
    id: null,
    betegnelse: null,
    beskrivelse: '',
    form: null,
    beloep: '',
    justert: null,
    anslag: '',
    overslag: '',
    pns: '',
    trukket: false,
    varsel: tomtVarselvalg(),
  };
}

/** Kravposten fra en tidligere versjon slik den sto, så TE kan endre den (KA-U56, KA-U75). */
export const fraKravpost = (p: Kravpost): Kravpostvalg => ({
  noekkel: p.id,
  id: p.id,
  betegnelse: p.betegnelse,
  beskrivelse: p.beskrivelse,
  form: p.oppgjoersform,
  beloep: tekst(p.beloep),
  justert: p.oppgjoersform === 'enhetspriser' ? (p.justert ?? false) : null,
  anslag: tekst(p.anslag),
  overslag: tekst(p.kostnadsoverslag),
  pns: p.pns ?? '',
  trukket: false,
  // Varselet en tidligere versjon viste til, står i den versjonen (VS-U54).
  varsel: tomtVarselvalg(),
});

/**
 * Skjemaet når det åpnes: alle kravpostene i gjeldende krav og den særskilte
 * vederlagsjusteringen, så ingen post forsvinner av at TE lar den stå (KA-U56, D-4), eller én
 * tom kravpost i det første kravet. Et krav sendt før det siste i sporet tar utgangspunkt i den
 * siste kravversjonen det prøves mot (OV-U118).
 */
export function startvalg(u: Utledning, eldre: Eldrekrav | null = null): Kravvalg {
  const krav = utgangspunktet(u, 'vederlag', eldre);
  const v: Kravvalg = { poster: [], saerskilt: null, forbehold: '', nye: 0 };
  if (!krav) {
    v.poster.push(nyKravpost(v));
    return v;
  }
  v.poster = kravposterI(krav).map(fraKravpost);
  const post = innholdIVederlaget(krav).saerskilt.produktivitet;
  if (post)
    v.saerskilt = {
      form: post.oppgjoersform,
      beloep: tekst(post.beloep),
      anslag: tekst(post.anslag),
      overslag: tekst(post.kostnadsoverslag),
    };
  return v;
}

/**
 * Kravpostene i tidligere versjoner som ikke står i gjeldende krav, så TE kan ta dem med igjen
 * med samme betegnelse (KA-U75, D-18). Den siste versjonen posten sto i, gjelder.
 */
export function trukneKravposter(u: Utledning): Kravpost[] {
  const gjeldende = new Set(
    (u.spor.vederlag.gjeldendeKrav ? kravposterI(u.spor.vederlag.gjeldendeKrav) : []).map(
      (p) => p.id
    )
  );
  return sistePerPost(u.spor.vederlag.krav).filter((p) => !gjeldende.has(p.id));
}

/** Kravpostene i kravversjonene, hver som den sto i den siste versjonen den er med i. */
function sistePerPost(krav: readonly Krav[]): Kravpost[] {
  const sist = new Map<string, Kravpost>();
  for (const k of krav) for (const p of kravposterI(k)) sist.set(p.id, p);
  return [...sist.values()];
}

/**
 * Kravpostene i sporet en kravpost i et krav sendt før det siste kan være den samme som (OV-U119),
 * som de sto sist, uten postene i utgangspunktet, som skjemaet har eller trekker.
 */
export function kravposteneISporet(eldre: Eldrekrav): Kravpost[] {
  const iUtgangspunktet = new Set(
    (eldre.utgangspunkt ? kravposterI(eldre.utgangspunkt) : []).map((p) => p.id)
  );
  return sistePerPost([...eldre.tidligere, ...eldre.andre]).filter(
    (p) => !iUtgangspunktet.has(p.id)
  );
}

/**
 * Varselvalget som gjelder posten: valget selv, eller valget i posten med samme dokument. Har
 * saken varsler etter samme bestemmelse som ingen kravpost viser til (`vs.velges`), gjelder et av
 * dem eller `ingen`, og et enkelt varsel er forhåndsvalgt (U-7 i BF-37, D-5).
 */
export function gjeldendeVarselvalg(
  v: Kravvalg,
  p: Kravpostvalg,
  vs: Varselet | null = null
): Varselvalg {
  const velges = vs?.art === 'kravet' ? (vs.velges ?? []) : [];
  if (velges.length) {
    if (p.varsel.art === 'ingen') return p.varsel;
    if (p.varsel.art === 'saken' && velges.some((x) => x.id === p.varsel.varsel)) return p.varsel;
    return { ...tomtVarselvalg(), art: 'saken', varsel: velges.length === 1 ? velges[0].id : null };
  }
  if (p.varsel.art === 'ingen') return tomtVarselvalg();
  if (p.varsel.art !== 'samme') return p.varsel;
  // Bare en post som er med i kravet, kan ha dokumentet (VS-U53).
  const kilde = postene(v).find((q) => q.noekkel === p.varsel.som);
  return kilde && kilde.varsel.art === 'dokument' ? kilde.varsel : tomtVarselvalg();
}

/** Postene som er med i kravet, i rekkefølgen i skjemaet. */
export const postene = (v: Kravvalg) => v.poster.filter((p) => !p.trukket);

/**
 * Kommandoen for kravet. `varslene` er varselet hver post trenger, i rekkefølgen i
 * `postene(v)`, fra kjernen. Varselvalget sendes bare for en post kravet ellers er varselet for
 * (VS-U50), og datoen i posten etter § 34.1.3 bare når kravet gir det særskilte varselet
 * (`saerskiltVarsler`, VS-U86 punkt 12, D-2 i BF-48).
 */
export function vederlagskravet(
  v: Kravvalg,
  varslene: readonly (Varselet | null)[],
  saerskiltVarsler = false
) {
  const kravposter = postene(v).map((p, i) => {
    const valg = gjeldendeVarselvalg(v, p, varslene[i]);
    // VS-U87 punkt 23: valget sendes som varselet posten viser til. «Kravet er varselet» er
    // standardvalget i skjemaet og sendes bare når skjemaet spør om det (U-7 i BF-37, #2010).
    const gitt =
      varslene[i]?.art !== 'kravet' || valg.art === 'kravet' || valg.art === 'ingen'
        ? undefined
        : valg.art === 'saken'
          ? (valg.varsel ?? undefined)
          : registreringen(valg);
    const varsel =
      varslene[i]?.art === 'kravet' && valg.art === 'ingen'
        ? ({ art: 'kravet' } as const)
        : gitt === undefined
          ? undefined
          : ({ art: 'gitt', varsel: gitt } as const);
    return definert({
      id: p.id ?? undefined,
      beskrivelse: p.beskrivelse.trim(),
      pns: p.pns.trim() || undefined,
      oppgjoersform: p.form ?? undefined,
      ...beloepene(p),
      justert: p.form === 'enhetspriser' ? (p.justert ?? undefined) : undefined,
      varsel,
    });
  });
  const trekker = v.poster.filter((p) => p.trukket && p.id).map((p) => p.id!);
  const s = v.saerskilt;
  const klarOver = (saerskiltVarsler && v.saerskilt?.klarOver) || undefined;
  const forbehold = v.forbehold.trim();
  return {
    type: 'krav' as const,
    spor: 'vederlag' as const,
    innhold: definert({
      kravposter: kravposter.length ? kravposter : undefined,
      saerskilt: s
        ? {
            produktivitet: definert({
              oppgjoersform: s.form ?? undefined,
              ...beloepene(s),
              klar_over_utgiftene: klarOver,
            }),
          }
        : undefined,
      trekker: trekker.length ? trekker : undefined,
      trekker_saerskilt: v.trekkerSaerskilt && !v.saerskilt ? ['produktivitet'] : undefined,
    }),
    ...(forbehold ? { forbehold } : {}),
  };
}

/** Beløpet, anslaget eller overslaget oppgjørsformen tar, som i kommandoen (KA-U72, OV-U106). */
const beloepene = (p: Saerskiltvalg) => ({
  beloep: p.form === 'tilbud' ? beloepet(p.beloep) : undefined,
  anslag: p.form === 'enhetspriser' ? beloepet(p.anslag) : undefined,
  kostnadsoverslag: p.form === 'regningsarbeid' ? beloepet(p.overslag) : undefined,
});

/** Vedleggene kommandoen viser til, så kjernen kan lage brevet før sendingen (VS-U53). */
export function vedleggIKravet(v: Kravvalg, varslene: readonly (Varselet | null)[]) {
  // Bare dokumentene kommandoen viser til, som i `vederlagskravet`.
  return vedleggskart(
    postene(v).flatMap((p, i) => {
      if (varslene[i]?.art !== 'kravet') return [];
      const valg = gjeldendeVarselvalg(v, p, varslene[i]);
      return valg.art === 'dokument' ? valg.vedlegg : [];
    })
  );
}

/** Feilen i et beløpsfelt, eller `null`. `paakrevd` sier om feltet må fylles ut. */
function beloepsfeil(t: string, paakrevd: boolean, mangler: string): string | null {
  const lest = lesKroner(t);
  if ('feil' in lest) return lest.feil;
  if (lest.verdi === undefined) return paakrevd ? mangler : null;
  return lest.verdi > 0 ? null : KRAVSKJEMA.merEnnNull;
}

/**
 * Det som hindrer brevet, med skjemaets ord og ID-en til feltet etter `prefiks`. Kjernen avviser
 * det samme med feltkoder (D-1, D-19, «Ugyldig valg» i BF-14). `sendes` er datoen brevet sendes,
 * eller ble sendt for et krav lagt til, når kravet gir det særskilte varselet etter § 34.1.3, og
 * datoen TE oppgir i posten kan ikke være senere (U-6 i BF-48, VS-U83).
 */
export function manglerIKravet(
  v: Kravvalg,
  varslene: readonly (Varselet | null)[],
  prefiks: string,
  navnet: (p: Kravpostvalg) => string,
  sendes: string | null = null
): Mangel[] {
  const ut: Mangel[] = [];
  const med = postene(v);
  if (!med.length && !v.saerskilt)
    ut.push({
      felt: `${prefiks}-legg-til`,
      post: null,
      tekst: KRAVSKJEMA.ingenPoster,
      ved: KRAVSKJEMA.ingenPoster,
    });
  med.forEach((p, i) => {
    // `noekkel` er hele nøkkelen for feltet når den er bygget av `korrespondansenoekkel`.
    const legg = (felt: string, t: string | null, noekkel = `${felt}-${p.noekkel}`) => {
      if (t)
        ut.push({
          felt: `${prefiks}-${noekkel}`,
          post: p.noekkel,
          tekst: KRAVSKJEMA.iPosten(navnet(p), t),
          ved: t,
        });
    };
    legg('beskrivelse', p.beskrivelse.trim() ? null : KRAVSKJEMA.manglerBeskrivelse);
    legg('form', p.form === null ? KRAVSKJEMA.manglerForm : null);
    if (p.form === 'tilbud') legg('beloep', beloepsfeil(p.beloep, true, KRAVSKJEMA.manglerBeloep));
    if (p.form === 'enhetspriser') {
      legg('justert', p.justert === null ? KRAVSKJEMA.manglerJustert : null);
      legg('anslag', beloepsfeil(p.anslag, false, ''));
    }
    if (p.form === 'regningsarbeid') legg('overslag', beloepsfeil(p.overslag, false, ''));
    const vs = varslene[i];
    if (vs?.art !== 'kravet') return;
    const valg = gjeldendeVarselvalg(v, p, vs);
    if (vs.velges?.length) {
      legg(
        'varsel',
        valg.art === 'saken' && valg.varsel === null ? KRAVSKJEMA.manglerValget : null
      );
      return;
    }
    if (p.varsel.art === 'saken')
      legg('varsel', valg.varsel === null ? KRAVSKJEMA.manglerVarselet : null);
    // «Samme dokument» krever at den andre posten selv oppgir dokumentet, så feltene kontrolleres der.
    if (p.varsel.art === 'samme') {
      const kilde = med.findIndex((q) => q.noekkel === p.varsel.som);
      const kontrollert =
        kilde >= 0 && varslene[kilde]?.art === 'kravet' && valg.art === 'dokument';
      legg('varsel', kontrollert ? null : KRAVSKJEMA.manglerSamme);
    }
    // VS-U51, VS-U53: dokumentet med varselet for posten.
    if (p.varsel.art === 'dokument')
      for (const [noekkel, t] of korrespondansefeilene(valg, 'varsel', { post: p.noekkel }))
        legg(noekkel, t, noekkel);
  });
  if (v.saerskilt) {
    const s = v.saerskilt;
    const legg = (felt: string, t: string | null) => {
      if (t)
        ut.push({
          felt: `${prefiks}-saerskilt-${felt}`,
          post: null,
          tekst: KRAVSKJEMA.iSaerskilt(t),
          ved: t,
        });
    };
    legg('form', s.form === null ? KRAVSKJEMA.manglerForm : null);
    if (s.form === 'tilbud') legg('beloep', beloepsfeil(s.beloep, true, KRAVSKJEMA.manglerBeloep));
    if (s.form === 'enhetspriser') legg('anslag', beloepsfeil(s.anslag, false, ''));
    if (s.form === 'regningsarbeid') legg('overslag', beloepsfeil(s.overslag, false, ''));
    const klarOver = v.saerskilt.klarOver;
    if (sendes && klarOver && klarOver > sendes) {
      const t = KUNNSKAPSDATO.etterBrevet(klarOver, sendes);
      ut.push({ felt: `${prefiks}-klar-over`, post: null, tekst: t, ved: t });
    }
  }
  return ut;
}

/** De faste beløpene og anslagene eller overslaget i posten, i øre, så summen ikke får avrundingsfeil. */
function iOere(p: Saerskiltvalg): { faste: number; anslag: number } {
  const oere = (t: string) => Math.round((beloepet(t) ?? 0) * 100);
  if (p.form === 'tilbud') return { faste: oere(p.beloep), anslag: 0 };
  if (p.form === 'enhetspriser') return { faste: 0, anslag: oere(p.anslag) };
  if (p.form === 'regningsarbeid') return { faste: 0, anslag: oere(p.overslag) };
  return { faste: 0, anslag: 0 };
}

/** Det TE krever: summen av de faste beløpene og av anslagene og overslagene, som ikke er krevd. */
export function summene(v: Kravvalg): { faste: number; iKravpostene: number; anslag: number } {
  let faste = 0;
  let anslag = 0;
  for (const p of postene(v)) {
    const s = iOere(p);
    faste += s.faste;
    anslag += s.anslag;
  }
  const s = v.saerskilt ? iOere(v.saerskilt) : { faste: 0, anslag: 0 };
  return {
    faste: (faste + s.faste) / 100,
    iKravpostene: faste / 100,
    anslag: (anslag + s.anslag) / 100,
  };
}

/** Fordelingen på PNS, med de faste beløpene og anslagene per kode (U-3 i BF-14). */
export function fordelingenPaaPns(v: Kravvalg): { pns: string; faste: number; anslag: number }[] {
  const per = new Map<string, { faste: number; anslag: number }>();
  for (const p of postene(v)) {
    const pns = p.pns.trim();
    if (!pns) continue;
    const r = per.get(pns) ?? { faste: 0, anslag: 0 };
    const s = iOere(p);
    per.set(pns, { faste: r.faste + s.faste, anslag: r.anslag + s.anslag });
  }
  return [...per]
    .sort(([a], [b]) => a.localeCompare(b, 'nb', { numeric: true }))
    .map(([pns, r]) => ({ pns, faste: r.faste / 100, anslag: r.anslag / 100 }));
}

/** Grensen for veiledningen om fordeling på PNS ved fakturering (Del II punkt 184, U-3 i BF-14). */
export const PNS_GRENSE = 300_000;
