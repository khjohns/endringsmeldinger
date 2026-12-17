/**
 * Sakslisten i Varden (#1450, prototypen `saksliste-v2.html`, MM-U37–MM-U39). Raden
 * viser bare det totalentreprenøren har krevd, og nøkkeltallene summerer kravene. Byggherrens
 * svar, enigheten og betegnelsen per spor står på siden for saken.
 */
import type { Sakslinje } from '#kjerne/utledning/visning.ts';
import {
  HOVEDKATEGORI_FRA_KATALOGEN,
  tilKatalogen,
  UNDERKATEGORI_FRA_KATALOGEN,
} from '#kjerne/format/koder.ts';
import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import { kalenderdag } from '#kjerne/format/leser.ts';
import { KRAV_OM_ENDRINGSORDRE, type Sakskode } from '#kjerne/typer.ts';
import { sakensKode } from '#lib/kjernesak/endringsordre.ts';
import { beloep, NULL_OERE, tilTall } from '#kjerne/regler/beloep.ts';
import { getKontraktsforholdLabel } from '#lib/constants/categories.ts';
import { FORHOLDENE, type Utfylling } from './nysak';
import { FORHOLDET, SAKSLISTE } from './tekster';

/** Sakstypene i panelet etter KT-U9. Forsering står ikke der ennå (svaret på M4). */
export type Fane = 'koe' | 'eo';
export const FANENE: Fane[] = ['koe', 'eo'];

/**
 * Sakstypen i `sak_metadata` (`koe.sakstype`). EO-saken finnes ikke ennå (#1423).
 */
const SAKSTYPE: Record<string, Fane> = { [KRAV_OM_ENDRINGSORDRE]: 'koe', endringsordre: 'eo' };

export const fanen = (linje: Sakslinje): Fane | null => SAKSTYPE[linje.sakstype] ?? null;

/** Sakens kode fra linja, eller `null` før sakens første brev fra løsningen (LV-U47). */
export const sakskodeI = (linje: Pick<Sakslinje, 'kode' | 'loepenummer'>): Sakskode | null =>
  linje.kode !== null && linje.loepenummer !== null
    ? { kode: linje.kode, loepenummer: linje.loepenummer }
    : null;

/** Dokumentkoden til endringsordren som omfatter saken, etter KOE-sakens ID (EO-U13, EO-U14). */
export type Endringsordrer = Record<string, string>;

/**
 * Koden til EO-saken hver KOE-sak inngår i, slått opp i EO-linja i samme liste. Linja fra serveren
 * har EO-sakens ID (`inngaar_i_endringsordre`). En EO-sak lista ikke har, eller som ikke har kode
 * ennå, gir ikke noe merke.
 */
export function endringsordrerI(
  saker: readonly (Sakslinje & { inngaar_i_endringsordre: string | null })[]
): Endringsordrer {
  const koder = new Map(
    saker.flatMap((s) => {
      const kode = sakskodeI(s);
      return kode?.kode === 'eo' ? [[s.sak_id, sakensKode(kode)] as const] : [];
    })
  );
  return Object.fromEntries(
    saker.flatMap((s) => {
      const kode = s.inngaar_i_endringsordre && koder.get(s.inngaar_i_endringsordre);
      return kode ? [[s.sak_id, kode]] : [];
    })
  );
}

/** Merket under tittelen når TE har avsluttet saken. */
export function saksmerke(linje: Sakslinje): string | null {
  if (linje.saksbetegnelse === 'paaberopelsen_trukket') return SAKSLISTE.paaberopelsenTrukket;
  if (linje.saksbetegnelse === 'avslaget_paa_forholdet_godtatt') return SAKSLISTE.avslagetGodtatt;
  return null;
}

const FORHOLD = new Map(FORHOLDENE.flatMap((g) => g.forhold).map((f) => [f.kode, f]));

/** Forholdet under tittelen på TEs utkast til påberopelse, som for en sak (#1508). */
export function utkastetsForhold(utkast: Utfylling): string | null {
  const f = FORHOLD.get(utkast.forhold.kode);
  return f ? SAKSLISTE.forholdMedPunkt(f.navn, f.punkt) : null;
}

/**
 * Forholdet under tittelen med navnet og henvisningen fra skjemaet for ny sak, som
 * «Irregulær endring · pkt. 32.1» (OV-U78, D-1 i BF-05, arbeidsvalg 03.11 i #1450). Et forhold
 * skjemaet ikke har, viser hovedkategorien.
 */
export function forholdet(linje: Sakslinje): string | null {
  if (!linje.forstaatt || !linje.hovedkategori) return null;
  const f = FORHOLD.get(String(tilKatalogen(UNDERKATEGORI_FRA_KATALOGEN, linje.underkategori)));
  if (f) return SAKSLISTE.forholdMedPunkt(f.navn, f.punkt);
  return (
    getKontraktsforholdLabel(
      String(tilKatalogen(HOVEDKATEGORI_FRA_KATALOGEN, linje.hovedkategori))
    ) || null
  );
}

export type Krevd = {
  tekst: string;
  /** Et beløp eller antall dager, som står i mono og høyrestilt. */
  tall: boolean;
  /** Ikke med i summene: kravet eller varselet står ikke, eller saken inngår i en endringsordre. */
  dempet: boolean;
  /** Antallet kravposter uten fast beløp ved summen, som i «Tilknyttede krav» (#1779). */
  utenFast: string | null;
  /** «trukket» når kravet i sporet er trukket og saken ellers ikke er avsluttet av TE. */
  merknad: string | null;
};

/**
 * Det TE har krevd i sporet: beløpet eller dagene, «Ingen poster med fast beløp», «Varslet» eller
 * «Ikke krevd» (MM-U37). Summen står med antallet kravposter uten fast beløp, i samme form som
 * «Tilknyttede krav» (arbeidsvalget 12.11 i #1779). «Varslet» leses av `har_varsel` fra serveren, ikke av
 * betegnelsen, som er en annen når byggherren har bedt om spesifisert krav eller sporet er
 * trukket (MM-U30). En sak kjernen ikke forstår, har ingen celle, så tallene ikke leses som
 * riktige (MM-U2).
 */
export function krevd(
  linje: Sakslinje,
  spor: 'vederlag' | 'frist',
  iEndringsordre: boolean
): Krevd | null {
  if (!linje.forstaatt) return null;
  const l = linje[spor];
  const dempet = iEndringsordre || !l.kravet_staar;
  const trukket = l.betegnelse === 'trukket';
  const merknad = trukket && !linje.avsluttet_av_te ? SAKSLISTE.trukket : null;
  if (spor === 'vederlag' && linje.vederlag.krav) {
    // En kravpost etter en beregningsregel har ikke et krevd beløp (KA-U61). Uten et fast beløp
    // er kravet ikke med i summene: ukjent er ikke 0 (OV-U43).
    const { beloep, antall_uten_fast_beloep: n } = linje.vederlag.krav;
    if (beloep === null)
      return {
        tekst: FORHOLDET.ingenFastBeloep,
        tall: false,
        dempet: true,
        utenFast: null,
        merknad,
      };
    return {
      tekst: kroner(beloep),
      tall: true,
      dempet,
      utenFast: n ? FORHOLDET.utenFastBeloep(n) : null,
      merknad,
    };
  }
  // KA-U74: dagene gjelder hver frist for seg og legges ikke sammen.
  if (spor === 'frist' && linje.frist.krav) {
    const { frister } = linje.frist.krav;
    return frister.length === 1
      ? { tekst: dager(frister[0]!.dager), tall: true, dempet, utenFast: null, merknad }
      : { tekst: SAKSLISTE.frister(frister.length), tall: false, dempet, utenFast: null, merknad };
  }
  if (l.har_varsel)
    return {
      tekst: SAKSLISTE.varslet,
      tall: false,
      // MM-U38: et varsel uten krav telles når kjernen sier at det står, utenfor en endringsordre.
      dempet: iEndringsordre || !l.varselet_staar,
      utenFast: null,
      merknad,
    };
  return { tekst: SAKSLISTE.ikkeKrevd, tall: false, dempet: false, utenFast: null, merknad: null };
}

export type Noekkeltall = {
  /** `utenBeloep` er krav etter regningsarbeid eller enhetspriser: ukjent er ikke 0 (OV-U43). */
  vederlag: { sum: number; krav: number; varslet: number; utenBeloep: number };
  frist: { krav: number; varslet: number };
};

/**
 * Kravene i sakene som ikke inngår i en endringsordre (MM-U38). Et
 * krav telles når serveren sier at det står (`kravet_staar`, som utelater trukne krav og saker
 * TE har avsluttet). Et varsel uten krav telles for seg (`varselet_staar`). Krav
 * etter regningsarbeid eller enhetspriser har ikke beløp i lista og telles for seg.
 * Fristdagene summeres ikke.
 */
export function noekkeltall(linjer: readonly Sakslinje[], eo: Endringsordrer): Noekkeltall {
  const n: Noekkeltall = {
    vederlag: { sum: 0, krav: 0, varslet: 0, utenBeloep: 0 },
    frist: { krav: 0, varslet: 0 },
  };
  // I øre, som summen i kjernen (`krevdSamlet`), så summen ikke får avrundingsfeil.
  let sum = NULL_OERE;
  for (const l of linjer) {
    if (!l.forstaatt || eo[l.sak_id] || l.avsluttet_av_te) continue;
    const v = l.vederlag;
    // Et krav med faste beløp telles med summen av dem, også når det har kravposter etter en
    // beregningsregel (KA-U61, #1663).
    if (v.krav && v.kravet_staar && v.krav.beloep !== null) {
      n.vederlag.krav += 1;
      sum += beloep(v.krav.beloep)!;
    } else if (v.krav && v.kravet_staar) n.vederlag.utenBeloep += 1;
    else if (v.varselet_staar) n.vederlag.varslet += 1;
    if (l.frist.krav && l.frist.kravet_staar) n.frist.krav += 1;
    else if (l.frist.varselet_staar) n.frist.varslet += 1;
  }
  n.vederlag.sum = tilTall(sum);
  return n;
}

export type Utvalg = 'alle' | 'eo' | 'ikke-eo' | 'avsluttet';
export type Sortering = 'siste-brev' | 'opprettet';

export function iUtvalg(linje: Sakslinje, utvalg: Utvalg, eo: Endringsordrer): boolean {
  if (utvalg === 'eo') return Boolean(eo[linje.sak_id]);
  if (utvalg === 'ikke-eo') return !eo[linje.sak_id];
  if (utvalg === 'avsluttet') return linje.avsluttet_av_te;
  return true;
}

/** Søket leser tittelen, forholdet og koden for endringsordren, også EO-sakens egen kode. */
export function treff(linje: Sakslinje, soek: string, eo: Endringsordrer): boolean {
  // EO-saken finnes også på sin egen kode, som raden i EO-fanen viser (#3000).
  const egen = linje.kode === 'eo' ? sakskodeI(linje) : null;
  return soekeTreff(soek, [
    linje.sakstittel,
    forholdet(linje),
    eo[linje.sak_id],
    egen && sakensKode(egen),
  ]);
}

/** Søket i TEs utkast leser tittelen og forholdet, som for en sak (#1508). */
export const utkastetTreff = (utkast: Utfylling, soek: string) =>
  soekeTreff(soek, [utkast.tittel, utkastetsForhold(utkast)]);

function soekeTreff(soek: string, tekster: (string | null | undefined)[]) {
  const q = soek.trim().toLocaleLowerCase('nb');
  return !q || tekster.some((t) => t?.toLocaleLowerCase('nb').includes(q));
}

/**
 * Nyeste først, etter datoen for sakens siste brev eller etter når saken ble opprettet. En sak
 * uten brev, eller som kjernen ikke forstår, sorteres etter dagen i Oslo for siste hendelse, som
 * brevets dato. Samme dag sorteres etter siste hendelse.
 */
export const sorter = (linjer: readonly Sakslinje[], etter: Sortering): Sakslinje[] => {
  const naar = (l: Sakslinje) =>
    etter === 'siste-brev'
      ? `${l.siste_brev?.dato ?? kalenderdag(l.siste_hendelse) ?? l.siste_hendelse} ${l.siste_hendelse}`
      : l.opprettet;
  return [...linjer].sort((a, b) => naar(b).localeCompare(naar(a)));
};
