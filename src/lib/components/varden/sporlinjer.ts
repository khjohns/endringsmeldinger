import { endringsordrenFor } from './endringsordresvaret';
import { akseptfristen, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Betegnelse } from '#kjerne/utledning/visning.ts';
import { betegnelsene, brevForLinja, brevMedElement, ulesteBrev, type Brevet } from './lesing';
import { dokumentetSier } from './dokumentlista';
import { BETEGNELSE, DOKUMENTENE, SAKEN, TRAADEN, brevref } from './tekster';

/** Gruppene og rekkefølgen for sporene i panelet og i raden i topplinja. */
export const SPORGRUPPENE: { id: string; etikett: string; spor: Spor[] }[] = [
  { id: 'forholdet', etikett: SAKEN.kontraktsforhold, spor: ['forhold'] },
  { id: 'kravene', etikett: SAKEN.krav, spor: ['vederlag', 'frist'] },
];

export type Sporlinje = {
  kode: Betegnelse | null;
  betegnelse: string | null;
  brev: string | null;
  tillegg: string[];
  uleste: number;
  /** Et utkast i sporet som ikke er sendt. */
  utkast: boolean;
};
export type Sporlinjer = Record<Spor, Sporlinje>;

/**
 * Det løsningen vet om hvert spor, under navnet i panelet: betegnelsen og brevet den gjelder
 * (panel B, #1899). Ikke hvem som skal handle (system.md, «Visningen sier det løsningen vet»).
 */
export function sporlinjene(
  kjernesak: Kjernesakkontekst,
  /** Saken med det som er falt bort (`slikDenVises`), som bare enigheten leser (OV-U144). */
  saken: Utledning | null,
  brev: readonly Brevet[],
  harUtkast: (s: Spor) => boolean
): Sporlinjer {
  const u = kjernesak.utledning;
  const uleste = ulesteBrev(brev, kjernesak.part, kjernesak.lesteBrev);
  const betegnelser = betegnelsene(kjernesak.saksbilde);
  // Ved «Sammenfall» står de to brevene enigheten i kjernen bygger på: kravet og svaret ved
  // sammenfall, svaret og aksepten ved aksept (KA-U1, `Enighet` i kjernen).
  const enigeI = (s: Spor): Brevet[] => {
    const e = saken?.spor[s].enighet;
    if (!u || !e) return [];
    const svaret = brevMedElement(u, e.grunnlag.svar);
    const foer =
      e.grunnlag.kilde === 'sammenfall'
        ? saken!.spor[s].gjeldendeKrav && brevMedElement(u, saken!.spor[s].gjeldendeKrav.id)
        : svaret;
    const holder = u.journal.find((h) => h.id === e.holder);
    const etter =
      e.grunnlag.kilde === 'sammenfall'
        ? svaret
        : holder?.art === 'dokument'
          ? (brev.find((x) => x.id === holder.dokument.id) ?? null)
          : null;
    return foer && etter && foer.id !== etter.id ? [foer, etter] : [];
  };
  const enige = {
    forhold: enigeI('forhold'),
    vederlag: enigeI('vederlag'),
    frist: enigeI('frist'),
  };
  const linje = (s: Spor): Sporlinje => {
    const b = u
      ? brevForLinja(
          u,
          brev.filter((x) => x.art !== 'innlegg'),
          s
        )
      : undefined;
    const sist = brev.filter((x) => x.spor.includes(s)).at(-1);
    const kode = betegnelser[s];
    // Akseptfristen i et svar som ikke er godtatt, og en aksept etter den (U-11 i BF-44, U-6 i
    // BF-46), og et innlegg etter siste brev (D-9 og D-4 i BF-03), står under betegnelsen.
    const frist = u && s !== 'forhold' ? akseptfristen(u, s)?.dato : null;
    const oversittet = kjernesak.saksbilde?.spor.find((x) => x.spor === s)?.akseptEtterFristen;
    const sier = u && dokumentetSier(u, s, kode);
    return {
      kode,
      betegnelse: sier ? DOKUMENTENE.sier[sier].betegnelse : kode ? BETEGNELSE[kode] : null,
      brev:
        kode === 'enige' && enige[s].length
          ? SAKEN.brevene(enige[s])
          : // Endringsordren er det siste svaret, så brevet med svaret vises ikke her (#3728).
            kode !== 'ingen_varsel_eller_krav' &&
              b &&
              !(u && kode === 'byggherren_har_svart' && endringsordrenFor(u, s) === 'svaret')
            ? brevref(b)
            : null,
      tillegg: [
        frist ? SAKEN.akseptfrist(frist) : oversittet ? SAKEN.akseptEtterFristen(oversittet) : null,
        sist?.art === 'innlegg' ? TRAADEN.siste(sist) : null,
      ].filter((x): x is string => !!x),
      uleste: uleste.filter((b) => b.spor.includes(s)).length,
      utkast: harUtkast(s),
    };
  };
  return { forhold: linje('forhold'), vederlag: linje('vederlag'), frist: linje('frist') };
}
