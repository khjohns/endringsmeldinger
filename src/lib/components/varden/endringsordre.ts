/**
 * Skjemaet for endringsordren (BF-06, #3000): utfyllingen, kommandoen kjernen tar
 * (`utstede_endringsordre`, #2999) og KOE-sakene slik skjemaet har lest dem. Byggherren legger
 * til hele KOE-saker (EO-U49 punkt 5), og serveren prøver dem igjen med versjonene skjemaet leste
 * (EO-U25).
 */

import type { LestKoeSak, Utstedelse } from '#kjerne/kommandoer/endringsordre.ts';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { AvslagIKommandoen, PostIKommandoen } from '#kjerne/kommandoer/poster.ts';
import type { Oppgjoersform } from '#kjerne/typer.ts';
import {
  dager,
  kroner,
  sakensKode,
  spoerOmPaalegget,
  type KravfristISkjemaet,
  type KravISkjemaet,
  type SakIProsjektet,
} from '#lib/kjernesak/endringsordre.ts';
import { beloepet } from './kommandoer';
import { ENDRINGSORDREN, SAKSLISTE } from './tekster';

/**
 * En KOE-sak byggherren har lagt til, med journalen og versjonen skjemaet leste, og kravene
 * byggherren tar stilling til (EO-U49 punkt 69). `bestrider` er EO-saken den bestrider utsagn i.
 */
export type KoeISkjemaet = SakIProsjektet & {
  kravene: KravISkjemaet[];
  bestrider?: SakIProsjektet;
};

/** En KOE-sak i velgeren. */
export type Kandidat = Pick<SakIProsjektet, 'sakId' | 'tittel' | 'sakskode'>;

/**
 * En post i utfyllingen (EO-U49 punkt 21–23). `kravene` er nøklene til kravene posten svarer på,
 * i samme spor, og for vederlaget enten kravposter eller produktivitetsposter (`saerskilt`).
 */
export type Postutkast =
  | {
      id: string;
      spor: 'vederlag';
      kravene: string[];
      form: Oppgjoersform | null;
      /** Justerte enhetspriser etter punkt 34.3.2 (EO-U43), for enhetspriser. */
      justert: boolean | null;
      beloep: string;
      overslag: string;
    }
  | { id: string; spor: 'frist'; kravene: string[]; dager: Record<string, string> };

/** Postene og avslagene i utfyllingen. Et krav står i høyst én post eller i `avslag`. */
export interface Postvalg {
  poster: Postutkast[];
  /** Nøklene til kravene byggherren avslår (punkt 69 og 70). */
  avslag: string[];
}

/** Nøkkelen til kravet slik den kan stå i en ID og et anker (`#` skiller produktivitetsposten). */
export const idFor = (noekkel: string) => noekkel.replace(/[^\w-]/g, '_');

export const alleKravene = (sakene: readonly KoeISkjemaet[]) => sakene.flatMap((s) => s.kravene);

/** Posten med kravet, eller `undefined`. */
export const postenMed = (v: Postvalg, noekkel: string) =>
  v.poster.find((p) => p.kravene.includes(noekkel));

/** Kravene som verken inngår i en post eller er avslått (punkt 69). */
export const utenValg = (sakene: readonly KoeISkjemaet[], v: Postvalg) =>
  alleKravene(sakene).filter((k) => !postenMed(v, k.noekkel) && !v.avslag.includes(k.noekkel));

/** Nummeret posten står med, som «V1» eller «F2», etter rekkefølgen i sporet. */
export function postnummer(v: Postvalg, post: Postutkast): string {
  const i = v.poster.filter((p) => p.spor === post.spor).findIndex((p) => p.id === post.id);
  return `${post.spor === 'vederlag' ? 'V' : 'F'}${i + 1}`;
}

const tomPost = (k: KravISkjemaet, id: string): Postutkast =>
  k.spor === 'vederlag'
    ? {
        id,
        spor: 'vederlag',
        kravene: [k.noekkel],
        form: k.oppgjoersform,
        justert: k.oppgjoersform === 'enhetspriser' ? k.justert : null,
        beloep: '',
        overslag: '',
      }
    : {
        id,
        spor: 'frist',
        kravene: [k.noekkel],
        // En post med dagene i enigheten gjengir den (EO-U49 punkt 25, EO-U52), og en frist det ikke er
        // krevd noe for, har dagene som står (EO-U84).
        dager: Object.fromEntries(
          k.frister.map((f) => {
            const dager = k.enighet?.[f.noekkel] ?? (f.krevd === null ? f.staar : undefined);
            return [f.noekkel, dager?.toString() ?? ''];
          })
        ),
      };

/** Én post per kravpost, og per sak for fristen, når saken legges til (U-19 i BF-06). */
export const medSaken = (v: Postvalg, sak: KoeISkjemaet, nyId: () => string): Postvalg => ({
  ...v,
  poster: [...v.poster, ...sak.kravene.map((k) => tomPost(k, nyId()))],
});

const utenTommePoster = (poster: Postutkast[]) => poster.filter((p) => p.kravene.length > 0);

/** Postene og avslagene uten kravene i saken som fjernes. En post uten krav igjen fjernes. */
export function utenSaken(v: Postvalg, sak: KoeISkjemaet): Postvalg {
  const ut = new Set(sak.kravene.map((k) => k.noekkel));
  return {
    poster: utenTommePoster(
      v.poster.map((p) => ({ ...p, kravene: p.kravene.filter((n) => !ut.has(n)) }))
    ),
    avslag: v.avslag.filter((n) => !ut.has(n)),
  };
}

/**
 * Kravet inngår i posten (punkt 23 og 69). Det tas ut av posten eller avslaget det sto i, og en
 * post som da står uten krav, fjernes (#samling i skissen).
 */
export function inngaarI(v: Postvalg, postId: string, noekkel: string): Postvalg {
  return {
    poster: utenTommePoster(
      v.poster.map((p) =>
        p.id === postId
          ? { ...p, kravene: p.kravene.includes(noekkel) ? p.kravene : [...p.kravene, noekkel] }
          : { ...p, kravene: p.kravene.filter((n) => n !== noekkel) }
      )
    ),
    avslag: v.avslag.filter((n) => n !== noekkel),
  };
}

/** Kravet tas ut av posten og står uten post (#opplosning i skissen). Posten står. */
export const tattUt = (v: Postvalg, postId: string, noekkel: string): Postvalg => ({
  ...v,
  poster: v.poster.map((p) =>
    p.id === postId ? { ...p, kravene: p.kravene.filter((n) => n !== noekkel) } : p
  ),
});

/** Byggherren avslår kravet (punkt 69 og 70). Det tas ut av posten det sto i. */
export const avslaatt = (v: Postvalg, noekkel: string): Postvalg => ({
  poster: utenTommePoster(
    v.poster.map((p) => ({ ...p, kravene: p.kravene.filter((n) => n !== noekkel) }))
  ),
  avslag: v.avslag.includes(noekkel) ? v.avslag : [...v.avslag, noekkel],
});

/** Kravet får en egen post, tom til byggherren fyller den ut. */
export const egenPost = (v: Postvalg, krav: KravISkjemaet, id: string): Postvalg => {
  const uten = avslaatt(v, krav.noekkel);
  return {
    poster: [...uten.poster, tomPost(krav, id)],
    avslag: v.avslag.filter((n) => n !== krav.noekkel),
  };
};

/** Kravene i posten, i rekkefølgen sakene står i. */
export const kraveneI = (post: Postutkast, sakene: readonly KoeISkjemaet[]) =>
  alleKravene(sakene).filter((k) => post.kravene.includes(k.noekkel));

/**
 * Fristene i en post om fristen: fristene i kravene den svarer på, hver én gang. Dagene som står, er
 * summen for kravene, og `krevd` er `null` bare når ingen av dem krever noe for fristen.
 */
export function fristeneI(post: Postutkast, sakene: readonly KoeISkjemaet[]): KravfristISkjemaet[] {
  const frister = new Map<string, KravfristISkjemaet>();
  for (const k of kraveneI(post, sakene))
    if (k.spor === 'frist')
      for (const f of k.frister) {
        const foer = frister.get(f.noekkel);
        const staar = (foer?.staar ?? 0) + (f.staar ?? 0);
        frister.set(f.noekkel, {
          ...(foer ?? f),
          krevd: foer?.krevd ?? f.krevd,
          ...(staar ? { staar } : {}),
          ...(foer?.staarIFlere || f.staarIFlere || (foer?.staar && f.staar)
            ? { staarIFlere: true as const }
            : {}),
        });
      }
  return [...frister.values()];
}

/** Dagene skjemaet fyller ut for en frist det ikke er krevd noe for (EO-U84). */
const ferdigUtfylt = (f: KravfristISkjemaet): string =>
  f.krevd === null ? (f.staar?.toString() ?? '') : '';

/**
 * Valget etter en endring av hvilke krav postene svarer på. En frist byggherren ikke har skrevet noe for,
 * får dagene som står i de nye kravene, og er tom når et av dem krever noe for fristen.
 */
export const medDageneSomStaar = (
  foer: Postvalg,
  etter: Postvalg,
  sakene: readonly KoeISkjemaet[]
): Postvalg => ({
  ...etter,
  poster: etter.poster.map((p) => {
    const gammel = foer.poster.find((x) => x.id === p.id);
    if (p.spor !== 'frist' || !gammel || p.kravene.join() === gammel.kravene.join()) return p;
    const foerste = new Map(fristeneI(gammel, sakene).map((f) => [f.noekkel, ferdigUtfylt(f)]));
    const dager = { ...p.dager };
    const fristene = fristeneI(p, sakene);
    const iPosten = new Set(fristene.map((f) => f.noekkel));
    // Dagene skjemaet fylte ut, blir ikke liggende til et senere krav om den samme fristen.
    for (const [noekkel, utfylt] of foerste)
      if (!iPosten.has(noekkel) && dager[noekkel] === utfylt) delete dager[noekkel];
    for (const f of fristene)
      if ((dager[f.noekkel] ?? '') === (foerste.get(f.noekkel) ?? ''))
        dager[f.noekkel] = ferdigUtfylt(f);
    return { ...p, dager };
  }),
});

/** Kravene en post kan svare på: samme spor, og for vederlaget samme slags post (punkt 23). */
export function kanInngaaI(post: Postutkast, krav: KravISkjemaet, sakene: readonly KoeISkjemaet[]) {
  if (krav.spor !== post.spor) return false;
  if (krav.spor !== 'vederlag') return true;
  const foerste = kraveneI(post, sakene)[0];
  return !foerste || (foerste.spor === 'vederlag' && !!foerste.saerskilt === !!krav.saerskilt);
}

/** Dagene i feltet, eller `undefined` når feltet er tomt eller ikke er et helt tall fra 0. */
export const dagene = (tekst: string) => {
  const t = tekst.trim();
  return /^\d+$/.test(t) ? Number(t) : undefined;
};

/** Det som mangler i posten før brevet kan lages, med teksten ved feltet, eller `null`. */
export function postfeil(
  post: Postutkast,
  sakene: readonly KoeISkjemaet[],
  nummer: string
): { felt: string; tekst: string } | null {
  if (post.spor === 'vederlag') {
    if (post.form === null) return { felt: 'form', tekst: ENDRINGSORDREN.velgForm(nummer) };
    if (post.form === 'enhetspriser' && post.justert === null)
      return { felt: 'justert', tekst: ENDRINGSORDREN.velgEnhetsprisene(nummer) };
    if (post.form === 'tilbud' && beloepet(post.beloep) === undefined)
      return {
        felt: 'beloep',
        tekst: post.beloep.trim()
          ? ENDRINGSORDREN.beloepetKanIkkeLeses(nummer)
          : ENDRINGSORDREN.skrivBeloepet(nummer),
      };
    if (post.form === 'regningsarbeid' && post.overslag.trim()) {
      const overslag = beloepet(post.overslag);
      if (overslag === undefined)
        return { felt: 'overslag', tekst: ENDRINGSORDREN.overslagetKanIkkeLeses(nummer) };
      // Kjernen godtar bare et overslag over 0 kr (`VEDERLAG_I_POSTEN`).
      if (overslag <= 0) return { felt: 'overslag', tekst: ENDRINGSORDREN.overslagetOver0(nummer) };
    }
    return null;
  }
  const mangler = fristeneI(post, sakene).find(
    (f) => dagene(post.dager[f.noekkel] ?? '') === undefined
  );
  return mangler
    ? { felt: `dager-${mangler.noekkel}`, tekst: ENDRINGSORDREN.skrivDagene(nummer) }
    : null;
}

/** Det kravet krever, i kolonnen «Krevd»: hovedlinja og linja under, per frist i fristkravet. */
export function kravverdi(k: KravISkjemaet): [string, string | null][] {
  if (k.spor === 'frist')
    return k.frister.flatMap((f): [string, string | null][] =>
      f.krevd === null ? [] : [[dager(f.krevd), k.frister.length > 1 ? f.betegnelse : null]]
    );
  const form = ENDRINGSORDREN.formnavn[k.justert ? 'justerte' : k.oppgjoersform];
  if (k.oppgjoersform === 'tilbud' && k.beloep !== null) return [[kroner(k.beloep), form]];
  if (k.oppgjoersform === 'regningsarbeid' && k.overslag !== null)
    return [[form, ENDRINGSORDREN.overslagKort(kroner(k.overslag))]];
  return [[form, null]];
}

/** Det posten gir, i kolonnen «Endringsordren» og i panelet. */
export function postverdi(
  p: Postutkast,
  sakene: readonly KoeISkjemaet[]
): [string, string | null][] {
  if (p.spor === 'frist') {
    const frister = fristeneI(p, sakene);
    return frister.map((f) => {
      const d = dagene(p.dager[f.noekkel] ?? '');
      return [
        d === undefined ? ENDRINGSORDREN.ikkeUtfylt : dager(d),
        frister.length > 1 ? f.betegnelse : null,
      ];
    });
  }
  if (p.form === null) return [[ENDRINGSORDREN.ikkeUtfylt, null]];
  const form =
    ENDRINGSORDREN.formnavn[p.form === 'enhetspriser' && p.justert ? 'justerte' : p.form];
  if (p.form === 'tilbud') {
    const b = beloepet(p.beloep);
    return [[b === undefined ? ENDRINGSORDREN.ikkeUtfylt : kroner(b), form]];
  }
  if (p.form === 'regningsarbeid') {
    const o = beloepet(p.overslag);
    return [[form, o === undefined ? null : ENDRINGSORDREN.overslagKort(kroner(o))]];
  }
  return [[form, null]];
}

/** Summen av postene med fast sum, eller `null` når en av dem mangler beløpet (skissen). */
export function sumFasteBeloep(v: Postvalg): number | null {
  const faste = v.poster.flatMap((p) =>
    p.spor === 'vederlag' && p.form === 'tilbud' ? [beloepet(p.beloep)] : []
  );
  if (!faste.length || faste.some((b) => b === undefined)) return null;
  return faste.reduce<number>((sum, b) => sum + (b ?? 0), 0);
}

/** Postene og avslagene slik kjernen tar dem (`PostIKommandoen`, `AvslagIKommandoen`). */
export function postkommandoene(
  v: Postvalg,
  sakene: readonly KoeISkjemaet[]
): { poster: PostIKommandoen[]; avslag: AvslagIKommandoen[] } {
  const kravet = new Map(alleKravene(sakene).map((k) => [k.noekkel, k]));
  const poster = v.poster.map((p): PostIKommandoen => {
    const kravene = kraveneI(p, sakene);
    const gjelder = kravene.map((k) => k.gjelder);
    if (p.spor === 'frist')
      return {
        spor: 'frist',
        gjelder,
        // En registrert frist har bare ID-en, og kjernen fyller inn nummeret og navnet
        // (`POSTFRIST_I_KOMMANDOEN`).
        frister: fristeneI(p, sakene).map((f) => {
          const d = dagene(p.dager[f.noekkel] ?? '') ?? 0;
          return f.frist_id !== undefined
            ? { frist_id: f.frist_id, dager: d }
            : { ...(f.nummer ? { nummer: f.nummer } : {}), navn: f.navn, dager: d };
        }),
      };
    const foerste = kravene[0];
    const saerskilt = foerste?.spor === 'vederlag' ? foerste.saerskilt : undefined;
    const form = p.form ?? 'tilbud';
    const beloep = form === 'tilbud' ? beloepet(p.beloep) : undefined;
    const overslag = form === 'regningsarbeid' ? beloepet(p.overslag) : undefined;
    return {
      spor: 'vederlag',
      gjelder,
      ...(saerskilt ? { saerskilt } : {}),
      oppgjoersform: form,
      ...(form === 'enhetspriser' && p.justert ? { justert: true as const } : {}),
      ...(beloep !== undefined ? { beloep } : {}),
      ...(overslag !== undefined ? { overslag } : {}),
    };
  });
  const avslag = v.avslag.flatMap((n): AvslagIKommandoen[] => {
    const k = kravet.get(n);
    if (!k) return [];
    return [
      {
        gjelder: k.gjelder,
        ...(k.spor === 'vederlag' && k.saerskilt ? { saerskilt: k.saerskilt } : {}),
      },
    ];
  });
  return { poster, avslag };
}

export interface EoUtfylling {
  tittel: string;
  /** Svaret på om endringsordren også pålegger en endring, når skjemaet spør (EO-U71). */
  paaleggerEndring: boolean | null;
  beskrivelse: string;
}

/** Saken slik skjemaet og brevkontrollen omtaler den: «KOE-17», eller tittelen uten kode. */
export const sakensNavn = (s: Pick<KoeISkjemaet, 'sakskode' | 'tittel'>) =>
  s.sakskode ? sakensKode(s.sakskode) : (s.tittel ?? SAKSLISTE.utenTittel);

const saken = (k: KravISkjemaet, sakene: readonly KoeISkjemaet[]) => {
  const s = sakene.find((x) => x.sakId === k.sakId);
  return s ? sakensNavn(s) : SAKSLISTE.utenTittel;
};

/** Kravet i en celle: «KOE-18 P1», «KOE-18 Fristforlengelse». */
export function kravnavn(k: KravISkjemaet, sakene: readonly KoeISkjemaet[]): string {
  const sak = saken(k, sakene);
  if (k.spor === 'frist') return `${sak} ${ENDRINGSORDREN.fristen}`;
  return `${sak} ${k.betegnelse}`;
}

/** Kravet med beskrivelsen av kravposten, som i den lukkede raden: «KOE-18 P1 · Riving». */
export function kravtittel(k: KravISkjemaet, sakene: readonly KoeISkjemaet[]): string {
  const navn = kravnavn(k, sakene);
  return k.spor === 'vederlag' && k.beskrivelse ? `${navn} · ${k.beskrivelse}` : navn;
}

/** Kravet inne i en setning: «kravposten P1 i KOE-18». */
export function kravomtale(k: KravISkjemaet, sakene: readonly KoeISkjemaet[]): string {
  const sak = saken(k, sakene);
  if (k.spor === 'frist') return ENDRINGSORDREN.omFristkravet(sak);
  return ENDRINGSORDREN.omKravposten(k.betegnelse, sak);
}

/** Kommandoen kjernen tar, uten brevet byggherren kontrollerer. */
export function kommandoen(
  u: EoUtfylling,
  sakene: readonly KoeISkjemaet[],
  v: Postvalg
): Utstedelse {
  const { poster, avslag } = postkommandoene(v, sakene);
  return {
    type: 'utstede_endringsordre',
    sakstittel: u.tittel.trim(),
    omfatter: sakene.map((s) => s.sakId),
    beskrivelse: u.beskrivelse,
    ...(u.paaleggerEndring !== null && spoerOmPaalegget(sakene)
      ? { paalegger_endring: u.paaleggerEndring }
      : {}),
    ...(poster.length ? { poster } : {}),
    ...(avslag.length ? { avslag } : {}),
  };
}

/** Sakene slik `utstedelse` i kjernen tar dem. */
export const omfattet = (sakene: readonly KoeISkjemaet[]): Map<string, LestKoeSak> =>
  new Map(sakene.map((s) => [s.sakId, { journal: s.journal, sakskode: s.sakskode }]));

/** EO-sakene KOE-sakene bestrider utsagn i, slik `utstedelse` i kjernen tar dem. */
export const bestridteEndringsordrer = (sakene: readonly KoeISkjemaet[]): Map<string, LestKoeSak> =>
  new Map(
    sakene.flatMap(({ bestrider: eo }) =>
      eo ? [[eo.sakId, { journal: eo.journal, sakskode: eo.sakskode }]] : []
    )
  );

/** Versjonen skjemaet leste av hver sak, som serveren prøver (EO-U25). */
export const versjonene = (sakene: readonly KoeISkjemaet[]) =>
  sakene.map((s) => ({ sak_id: s.sakId, versjon: s.versjon }));

/** Forsøket som sendes, og sendes uendret igjen etter et usikkert utfall (#418). */
export interface Utstedelsesforsoek {
  sakId: string;
  kommando: Utstedelse & ForhaandsvistBrev;
  versjoner: { sak_id: string; versjon: number }[];
}

export type SendEndringsordre = (f: Utstedelsesforsoek) => Promise<{ sakId: string }>;

/**
 * Første felt i posten eller kravet med overskriften `tittelId`, som «Endre» åpner (system.md,
 * «En post i panelet åpner posten og flytter fokus til første felt»). Et valgt svar i en
 * gruppe radioknapper får fokus foran det første. Uten felt får overskriften fokus.
 */
export function foersteFeltUnder(tittelId: string): HTMLElement | null {
  const tittel = document.getElementById(tittelId);
  const felt = tittel
    ?.closest('li')
    ?.querySelector<HTMLInputElement>(
      'input:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled), select:not(:disabled)'
    );
  if (felt?.type === 'radio' && felt.name) {
    const valgt = felt
      .closest('fieldset')
      ?.querySelector<HTMLInputElement>(`input[name="${CSS.escape(felt.name)}"]:checked`);
    return valgt ?? felt;
  }
  return felt ?? tittel;
}
