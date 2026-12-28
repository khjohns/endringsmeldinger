/** Kravet og svaret (BF-44). Kjernen gir stillingen nå og det byggherren svarte
 * på hver post. Tabellen og unntakene står slik de ble sendt (MM-U79, #3631).
 */
import { medMellomrom, tekstenILeddene } from '#kjerne/innganger/blankett.ts';
import { beloep, tilTall, type Oere } from '#kjerne/regler/beloep.ts';
import {
  standpunkteneMedVilkaar,
  type Standpunktsvilkaar,
  erKravetSelv,
  kravposterI,
  krevdSamlet,
  stedetForVarselet,
} from '#kjerne/spor/vederlag/format.ts';
import {
  hovedleddet,
  posteneIOversikten,
  postenISvaret,
  staarIOppgjoersformen,
} from '#kjerne/spor/vederlag/tekst.ts';
import { tilstandenIVederlaget } from '#kjerne/spor/vederlag/utledning.ts';
import { grunnerFraForholdet } from '#kjerne/spor/forhold/frysing.ts';
import type {
  Blankettcelle,
  Kravpost,
  Oppgjoersform,
  Standpunkt,
  Vederlagsvarselhjemmel,
} from '#kjerne/typer.ts';
import { alleKravene, slikDenVises } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { varsleneForVederlagskravet } from '#kjerne/utledning/varslene.ts';
import { omOppgjoersformen, svaretPaaGjeldende, type Brevet } from './lesing';
import { medForbehold, varselbrevVedSvaret, type Svarlaget, type Innsigelsen } from './svarlagene';

type Tilstand = ReturnType<typeof tilstandenIVederlaget>[number];
export type Standpunktliste = Pick<Svarlaget, 'standpunkter' | 'grunner'>;
export interface Posten extends Pick<Tilstand, 'tilstand' | 'besvart'> {
  post: string;
  navn: string;
  oppgjoersform?: Oppgjoersform;
  krevd: number | null;
  godkjent: number | null;
  kravpost: Kravpost;
  innsigelser: 'beregningsregel'[];
  utenHovedinnsigelsen: boolean;
  staarIgjen?: string;
  unntak: string[];
  forklaring?: string;
}
export interface KravetOgSvaret {
  kravbrev: Brevet;
  svarbrev: Brevet | null;
  krevd: number | null;
  godkjent: number | null;
  poster: Posten[];
  trukket: Kravpost[];
  liste: Standpunktliste;
  vilkaar: Innsigelsen[];
  merknader: { standpunkt: Standpunkt; post: Posten }[];
  tabell: string[][] | null;
  postradene: string[];
  forbehold: boolean;
}

const somTall = (oere: Oere | null) => (oere === null ? null : tilTall(oere));

/** Fotnotene ved den enkelte posten i den sendte blanketten (#3631). */
function unntakene(brev: Brevet | null, post: string) {
  return (brev?.avsnitt ?? [])
    .flatMap(({ oppbygning: o }) =>
      o?.art === 'blankett'
        ? o.ruter.flatMap((r) =>
            r.art === 'post' && r.rad.noekkel === post
              ? (r.rad.ruter ?? []).flatMap((f) =>
                  f.art === 'felt' ? [tekstenILeddene(f.tekst)] : []
                )
              : []
          )
        : []
    )
    .filter((t) => t.startsWith('*'));
}

/** Nummer og navn står sammen i kortet. Behold vilkåret og merket fra brevet. */
function oversiktenI({ avsnitt }: Brevet): Pick<KravetOgSvaret, 'tabell' | 'postradene'> | null {
  for (const { oppbygning } of avsnitt ?? []) {
    if (oppbygning?.art !== 'blankett') continue;
    const t = oppbygning.ruter.find((x) => x.art === 'tabell' && x.gjelder === 'kravpost');
    if (t?.art !== 'tabell') continue;
    const raden = (celler: readonly Blankettcelle[]) => {
      const [nummer, navn, ...resten] = celler.map(
        (c) => tekstenILeddene(c.tekst) + (c.merke ?? '')
      );
      return [medMellomrom(nummer, navn), ...resten];
    };
    return {
      tabell: [
        t.kolonner.slice(1).map((k) => k.overskrift),
        ...t.rader.map((x) => raden(x.celler)),
        ...(t.sum ? [raden(t.sum)] : []),
      ],
      postradene: t.rader.map((x) => x.noekkel),
    };
  }
  return null;
}

/** Henvisningene til NS 8407 i parentes, som kortet utelater (oppdragsgiver 03.12, #2584). */
const UTEN_HENVISNING = / \((?:NS[\s\u00a0]8407[\s\u00a0])?punkt[\s\u00a0][^)]*\)/g;

export function innsigelsenFor({ vilkaar, standpunkt }: Standpunktsvilkaar): Innsigelsen {
  if (vilkaar === 'avslag') return { art: 'justering', gjelder: standpunkt.gjelder };
  if (vilkaar === 'annen') return { art: 'beregningsregel', gjelder: standpunkt.gjelder };
  return {
    art: 'varsel',
    hjemmel: vilkaar,
    ...(vilkaar === '34.3.3' ? { gjelder: standpunkt.gjelder } : {}),
    mener: standpunkt.art === 'rettidighet' ? standpunkt.mener : undefined,
  };
}

/**
 * Kravet som gjelder i vederlaget og byggherrens svar på det, eller `null` uten krav. `alle` er
 * brevene i saken (`brevene(u)`).
 */
export function kravetOgSvaret(u: Utledning, alle: Brevet[]): KravetOgSvaret | null {
  const s = slikDenVises(u).spor.vederlag;
  const krav = s.gjeldendeKrav;
  if (!krav) return null;
  const brev = (id: string) => alle.find((b) => b.id === id) ?? null;
  const kravbrev = brev(krav.dokument);
  if (!kravbrev) return null;
  const samlet = krevdSamlet(krav);
  const svar = svaretPaaGjeldende(u, 'vederlag');
  const svarbrev = svar ? brev(svar.dokument) : null;
  const tilstander = tilstandenIVederlaget(u);
  const liste: Standpunktliste = { grunner: [], standpunkter: [] };
  const merknader: KravetOgSvaret['merknader'] = [];
  const oversikten = svarbrev && oversiktenI(svarbrev);
  const vilkaar =
    svar?.standpunkter.flatMap((x): Innsigelsen[] =>
      x.art === 'rettidighet' && x.hjemmel === '34.1.2' && !x.iTide
        ? [{ art: 'varsel', hjemmel: x.hjemmel, mener: x.mener }]
        : []
    ) ?? [];
  const poster = posteneIOversikten(krav).map((p): Posten => {
    const { tilstand, besvart } = tilstander.find((t) => t.post.id === p.kravpost.id)!;
    const rad = svar && besvart?.krav === krav.id ? besvart.svar : null;
    const linje = rad && hovedleddet(rad, vilkaar.length > 0);
    const staarIgjen = linje?.unntak[0]?.oppgjoer?.staar_igjen;
    return {
      post: p.post,
      navn: p.navn,
      oppgjoersform: p.oppgjoersform,
      krevd: somTall(p.krevd),
      kravpost: p.kravpost,
      besvart,
      tilstand,
      staarIgjen,
      godkjent: linje?.hoved.beloep ?? null,
      innsigelser: rad?.ledd[0]?.foererFram.includes('annen') ? ['beregningsregel'] : [],
      utenHovedinnsigelsen: linje?.unntatt ?? false,
      // Det som står igjen, har egen tekst i kortet (VS-U164).
      unntak: unntakene(svarbrev, p.post).filter(
        (_, i) => linje?.unntak[i]?.oppgjoer?.staar_igjen === undefined
      ),
    };
  });
  const tall = poster.flatMap((p) => (p.godkjent === null ? [] : [beloep(p.godkjent)!]));
  const ut: KravetOgSvaret = {
    kravbrev,
    svarbrev,
    krevd: samlet > 0n ? tilTall(samlet) : null,
    godkjent: tall.length ? tilTall(tall.reduce((a, b) => a + b, 0n)) : null,
    poster,
    liste,
    vilkaar,
    merknader,
    trukket: tilstander
      .filter((t) => t.tilstand === 'trukket' && !poster.some((p) => p.kravpost.id === t.post.id))
      .map((t) => t.post),
    tabell: oversikten?.tabell ?? null,
    postradene: oversikten?.postradene ?? [],
    forbehold: !!svar && !!svarbrev && medForbehold(u, svar, svarbrev),
  };
  if (!svar || !svarbrev) return ut;

  const grunnlag = u.svar[svar.id]?.forholdssvaret;
  const g = grunnlag && u.svar[grunnlag]?.svar;
  if (g) {
    const b = brev(g.dokument);
    if (b)
      liste.grunner = grunnerFraForholdet(g, g.beslutningsgrunnlag).map((grunn) => ({
        grunn,
        brev: b,
      }));
  }
  const leggTil = (standpunkt: Standpunkt, vilkaar: Innsigelsen[] = []) =>
    liste.standpunkter.push({
      standpunkt,
      brev:
        standpunkt.art === 'rettidighet' ? varselbrevVedSvaret(u, svar, standpunkt, alle) : null,
      vilkaar: vilkaar.length ? { vilkaar, heller: false } : undefined,
    });
  const punkter = standpunkteneMedVilkaar(svar);
  for (const { x } of punkter) if (postenISvaret(x) === undefined) leggTil(x);
  for (const post of poster) {
    for (const { x, foran } of punkter) {
      if (postenISvaret(x) !== post.kravpost.id || staarIOppgjoersformen(x, svar.standpunkter))
        continue;
      if (x.art === 'beloep') {
        if (post.besvart?.beloepsresultat) leggTil(x);
        continue;
      }
      if (x.art === 'rettidighet' && x.hjemmel === '34.4') {
        if (!x.iTide) merknader.push({ standpunkt: x, post });
        continue;
      }
      if (x.art === 'oppgjoersform' && !x.aksepterer && x.oensket)
        post.forklaring = (svarbrev.avsnitt ?? [])
          .flatMap((a) => omOppgjoersformen(a, post.post))
          .join(' ')
          .replace(UTEN_HENVISNING, '');
      // Hovedvarselet og beregningsregelen står allerede i oversikten.
      const vilkaar = foran
        .filter((i) => i.vilkaar === 'avslag' || i.vilkaar === '34.3.3')
        .map(innsigelsenFor);
      leggTil(x, vilkaar);
    }
  }
  return ut;
}

/**
 * Posten rad `r` i oversiktstabellen i svarbrevet gjelder, etter nøkkelen i brevet (svaret 16.11
 * i #1997). `r` teller radene etter kolonnene, så summen gir ingen post.
 */
export const postIRaden = (k: KravetOgSvaret, r: number): Posten | undefined =>
  k.poster.find((p) => p.post === k.postradene[r]);

/**
 * Varslene etter punkt 34.4 kravposten bygger på (VS-U146 punkt 9), med brevet eller dokumentet
 * varselet står i, og datoen det hadde da kravet ble sendt. `brev` er `null` for et varsel i en annen sak.
 */
export const varsleneFoerArbeidet = (
  { kravpost }: Pick<Posten, 'kravpost'>,
  alle: readonly Brevet[]
): { id: string; brev: Brevet | null; dato: string }[] =>
  (kravpost.varsler ?? []).flatMap((v) =>
    v.hjemmel === '34.4'
      ? [
          {
            id: v.id,
            brev: alle.find((b) => b.id === stedetForVarselet(v)) ?? null,
            dato: v.henvisning.dato,
          },
        ]
      : []
  );

/** Summen av de faste beløpene i hvert krav i vederlaget, etter brevet med kravet (U-12). */
export function kravbeloepene(u: Utledning): Map<string, number> {
  return new Map(
    alleKravene(u, 'vederlag').flatMap((k) => {
      const sum = krevdSamlet(k);
      return sum > 0n ? [[k.dokument, tilTall(sum)] as const] : [];
    })
  );
}

/**
 * Hjemlene et krav i vederlaget også er varselet etter, etter brevet med kravet (U-12). Etter punkt
 * 34.1.2 er kravet brevet kjernen leser som varselet (`varsleneForVederlagskravet`), eller det totalentreprenøren selv sier
 * (VS-U164), og brevet har punktet for varselet, som det får der varslingsplikten gjelder (VS-U3,
 * OV-U15). Etter de andre bestemmelsene bygger en kravpost på kravet selv (VS-U146 punkt 9).
 */
export function varsleneIKravene(
  u: Utledning,
  alle: Brevet[]
): Map<string, Vederlagsvarselhjemmel[]> {
  const saken = slikDenVises(u);

  return new Map(
    saken.spor.vederlag.krav.flatMap((k) => {
      const brev = alle.find((b) => b.id === k.dokument);
      if (!brev) return [];
      const selv = (v: Parameters<typeof erKravetSelv>[0]) => erKravetSelv(v, k.dokument);
      const etter3412 =
        !!brev.avsnitt?.some((a) => a.punkt === '34.1.2') &&
        varsleneForVederlagskravet(u, k).some((v) => v.id === k.id);
      const hjemler = new Set<Vederlagsvarselhjemmel>([
        ...(etter3412 ? (['34.1.2'] as const) : []),
        ...kravposterI(k).flatMap((p) => (p.varsler ?? []).filter(selv).map((v) => v.hjemmel)),
      ]);
      return hjemler.size ? [[brev.id, [...hjemler].sort()] as const] : [];
    })
  );
}
