/** Kravet og svaret (BF-44). Kjernen gir stillingen nå og det byggherren svarte
 * på hver post. Tabellen og unntakene står slik de ble sendt (MM-U79, #3631).
 */
import { medMellomrom, tekstenILeddene } from '#kjerne/innganger/blankett.ts';
import { tilTall, type Oere } from '#kjerne/regler/beloep.ts';
import {
  type Standpunktsvilkaar,
  erKravetSelv,
  kravposterI,
  krevdSamlet,
  stedetForVarselet,
} from '#kjerne/spor/vederlag/format.ts';
import {
  posteneIOversikten,
  postenISvaret,
  staarIOppgjoersformen,
} from '#kjerne/spor/vederlag/tekst.ts';
import type {
  Blankettcelle,
  Kravpost,
  Oppgjoersform,
  Standpunkt,
  Vederlagsvarselhjemmel,
} from '#kjerne/typer.ts';
import {
  alleKravene,
  grunnerFraForholdet,
  oversiktenISvaret,
  slikDenVises,
  tilstandenIVederlaget,
  varsleneForVederlagskravet,
} from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  brevetMedDatoen,
  medForbehold,
  meddeltISaken,
  omOppgjoersformen,
  svaretPaaGjeldende,
  type Brevet,
} from './lesing';
import { varselbrevVedSvaret, type Standpunktliste, type Innsigelsen } from './svarvilkaar';

type Tilstand = ReturnType<typeof tilstandenIVederlaget>[number];
export interface Posten extends Pick<Tilstand, 'tilstand' | 'besvart'> {
  post: string;
  navn: string;
  oppgjoersform?: Oppgjoersform;
  krevd: number | null;
  godkjent: number | null;
  beloepsresultat: NonNullable<Tilstand['besvart']>['beloepsresultat'];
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
  utenFast: number;
  ubetingetAntall: number;
  betingetAntall: number;
  vilkaarForAntallet: Innsigelsen[];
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
  const utfall = svar && oversiktenISvaret(svar, tilstander);
  const poster = posteneIOversikten(krav).map((p): Posten => {
    const { tilstand, besvart } = tilstander.find((t) => t.post.id === p.kravpost.id)!;
    const linje = utfall?.poster.find((x) => x.gjelder === p.kravpost.id);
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
      beloepsresultat: linje?.beloepsresultat ?? null,
      innsigelser: linje?.hoved.foererFram.includes('annen') ? ['beregningsregel'] : [],
      utenHovedinnsigelsen: linje?.unntatt ?? false,
      // Det som står igjen, har egen tekst i kortet (VS-U164).
      unntak: unntakene(svarbrev, p.post).filter(
        (_, i) => linje?.unntak[i]?.oppgjoer?.staar_igjen === undefined
      ),
    };
  });
  // Godkjenner byggherren det samme om innsigelsen fører fram, har beløpet ikke noe vilkår.
  const sammeBeloep = !!utfall?.poster.every(
    ({ gjelder, hoved }) =>
      !hoved.foererIkkeFram.length ||
      tilstander.find((t) => t.post.id === gjelder)?.svar?.ledd[0]?.beloep === hoved.beloep
  );
  const ut: KravetOgSvaret = {
    kravbrev,
    svarbrev,
    krevd: samlet > 0n ? tilTall(samlet) : null,
    godkjent: utfall?.godkjent ?? null,
    utenFast: utfall?.utenFast ?? 0,
    ubetingetAntall: utfall?.ubetingetAntall ?? 0,
    betingetAntall: utfall?.betingetAntall ?? 0,
    vilkaarForAntallet: utfall?.vilkaarForAntallet.map(innsigelsenFor) ?? [],
    poster,
    liste,
    vilkaar: sammeBeloep ? [] : (utfall?.vilkaar.map(innsigelsenFor) ?? []),
    merknader,
    trukket: tilstander
      .filter((t) => t.tilstand === 'trukket' && !poster.some((p) => p.kravpost.id === t.post.id))
      .map((t) => t.post),
    tabell: oversikten?.tabell ?? null,
    postradene: oversikten?.postradene ?? [],
    forbehold: !!svar && !!svarbrev && medForbehold(u, svar, svarbrev),
  };
  if (!svar || !svarbrev || !utfall) return ut;

  const grunnlag = u.svar[svar.id]?.forholdssvaret;
  const g = grunnlag && u.svar[grunnlag]?.svar;
  if (g) {
    const b = brev(g.dokument);
    if (b)
      liste.grunner = grunnerFraForholdet(g).map((grunn) => ({
        grunn,
        brev: b,
      }));
  }
  const { meddelt, perId } = meddeltISaken(u);
  const leggTil = (standpunkt: Standpunkt, vilkaar: Innsigelsen[] = []) =>
    liste.standpunkter.push({
      standpunkt,
      brev: varselbrevVedSvaret(u, perId.get(standpunkt.id), alle),
      vilkaar: vilkaar.length ? { vilkaar, heller: false } : undefined,
    });
  const punkter = utfall.standpunkter.filter(({ x }) => meddelt(x));
  for (const { x } of punkter) if (postenISvaret(x) === undefined) leggTil(x);
  for (const post of poster) {
    for (const { x, foran } of punkter) {
      if (postenISvaret(x) !== post.kravpost.id || staarIOppgjoersformen(x, svar.standpunkter))
        continue;
      if (x.art === 'beloep') {
        if (post.beloepsresultat) leggTil(x);
        continue;
      }
      if (x.art === 'rettidighet' && x.hjemmel === '34.4' && !x.iTide) {
        merknader.push({ standpunkt: x, post });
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
  (kravpost.varsler ?? []).flatMap((v) => {
    if (v.hjemmel !== '34.4') return [];
    const { dato } = v.henvisning;
    const b = alle.find((b) => b.id === stedetForVarselet(v));
    return [{ id: v.id, brev: b ? brevetMedDatoen(b, dato) : null, dato }];
  });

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
  return new Map(
    alleKravene(u, 'vederlag').flatMap((k) => {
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
