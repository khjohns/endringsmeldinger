/**
 * Virkningene av byggherrens svar, lest av svaret slik kjernen forhåndsviser det. De er de samme når
 * brevet sendes, legges fram og godkjennes.
 */
import { erVarselsvar } from '#kjerne/format/leser.ts';
import { standpunktet } from '#kjerne/frosset/byggeklosser.ts';
import { kravposterI, svarenePaaKravpostene } from '#kjerne/spor/vederlag/format.ts';
import type { Spor, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { harForbeholdOmForholdet, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { tilfellet } from './forholdssvar';
import { nyttSvarIUtkastet } from './lesing';
import { enighetslinjer, senkningslinjer } from './tidligeresvar';
import { BREVKONTROLL, BREVSTEG, FORHOLDSSVAR, SKJEMA, TIDLIGERE_SVAR, VIRKNING } from './tekster';

/** U-7 og D-5 i BF-08, og KA-U87. */
export function forholdsvirkninger(
  kjernesak: Kjernesakkontekst,
  svar: Svar,
  etter: Utledning
): string[] {
  if (etter.frafalt) return [FORHOLDSSVAR.virkningFrafall];
  const u = kjernesak.utledning!;
  const { resultat } = standpunktet(svar, 'forhold')!;
  const varselet = svar.standpunkter.find((s) => s.art === 'rettidighet' && s.hjemmel === '32.2');
  const innsigelsen =
    varselet?.art === 'rettidighet' && !varselet.iTide ? (varselet.mener ?? 'for_sent') : null;
  if (etter.forholdAvklart) {
    const krav = etter.spor.forhold.krav.find((k) => k.id === svar.gjelder)!;
    const omVarselet = innsigelsen ?? (varselet ? 'ingen' : null);
    return [
      ...(etter.endringsordre === svar.id
        ? [FORHOLDSSVAR.virkningEndringsordre]
        : tilfellet({ resultat, omVarselet }, krav, kjernesak.regler, u) === 'endringsordren_staar'
          ? [FORHOLDSSVAR.virkningEndringsordrenStaar]
          : []),
      `${FORHOLDSSVAR.valgene} ${FORHOLDSSVAR.kraveneStaarForSeg}`,
    ];
  }
  if (!innsigelsen || resultat === 'avslaatt')
    return [FORHOLDSSVAR.virkningSubsidiaertAvslag, FORHOLDSSVAR.valgene];
  return [
    ...(resultat === 'paalegg_frafalt' ? [FORHOLDSSVAR.virkningSubsidiaertFrafall] : []),
    FORHOLDSSVAR.virkningSubsidiaertEnig(innsigelsen),
    FORHOLDSSVAR.valgene,
  ];
}

function kravsvarvirkninger(
  svar: Svar,
  etter: Utledning,
  spor: 'vederlag' | 'frist',
  medForbehold: boolean
): string[] {
  const innsigelser = svar.standpunkter.flatMap((s) =>
    s.art === 'rettidighet' && !s.iTide ? [s] : []
  );
  const motFristvarselet = innsigelser.find((s) => s.hjemmel === '33.4');
  const krav = etter.spor[spor].krav.find((k) => k.id === svar.gjelder)!;
  const poster = spor === 'vederlag' ? kravposterI(krav) : [];
  return [
    BREVSTEG.valgene,
    ...(spor === 'vederlag' ? svarenePaaKravpostene(svar) : []).flatMap((x) => {
      const { betegnelse } = poster.find((p) => p.id === x.gjelder)!;
      if (x.tapt) return [SKJEMA.tapIPosten(betegnelse)];
      return x.venter ? [SKJEMA.venterPaaTilbud(betegnelse)] : [];
    }),
    ...(svar.beslutningsgrunnlag.sammenfall
      ? [VIRKNING.sammenfall(spor === 'vederlag' ? 'vederlagsjustering' : 'fristforlengelse')]
      : []),
    ...(medForbehold ? [VIRKNING.forbehold] : []),
    // KA-U64: varselet etter § 34.4 har ingen virkning.
    ...(spor === 'vederlag' && innsigelser.some((s) => s.hjemmel !== '34.4')
      ? [BREVKONTROLL.akseptOmfatterInnsigelsene]
      : []),
    ...(spor === 'frist' && motFristvarselet
      ? [BREVKONTROLL.akseptOmfatter(motFristvarselet.mener ?? 'for_sent')]
      : []),
  ];
}

/**
 * Det det nye svaret senker, og enighetene det avviker fra (S-1 og S-2 i #2014, HF-U29 punkt 8,
 * OV-U110).
 */
function tidligereSvaret(
  kjernesak: Kjernesakkontekst,
  kommando: Record<string, unknown>,
  spor: Spor
): string[] {
  // Bare et nytt svar erstatter det gjeldende; et svar på et varsel gjør det ikke (HF-U29 punkt 2).
  const etter = kommando.type === 'revisjon' ? kjernesak.forhaandsvisning(kommando) : null;
  if (!etter) return [];
  const s = etter.visning.spor[spor];
  return [
    ...senkningslinjer(etter.utledning, spor, s.senkning, TIDLIGERE_SVAR.svaret),
    ...enighetslinjer(
      etter.utledning,
      spor,
      s.enigheterOmEldreSvar,
      TIDLIGERE_SVAR.svaret,
      (e) => e.gjeldendeSvar === 'avviker'
    ).map((l) => l.join(' ')),
  ];
}

/** Virkningene av svaret i `kommando`. Tomt når kjernen avviser det, og for et svar på et varsel. */
export function svarvirkninger(
  kjernesak: Kjernesakkontekst,
  kommando: Record<string, unknown>
): string[] {
  const u = kjernesak.utledning;
  const etter = kjernesak.forhaandsvist(kommando);
  if (!u || !etter) return [];
  const svarene = (['forhold', 'vederlag', 'frist'] as const).flatMap((spor) => {
    const svar = nyttSvarIUtkastet(u, etter, spor);
    return svar ? [{ spor, svar }] : [];
  });
  // GR-U34: brevet har ikke forbeholdet når det selv svarer på forholdet.
  const medForbehold = harForbeholdOmForholdet(u, svarene);
  return svarene.flatMap(({ spor, svar }) => {
    // VS-U77 punkt 30 og 31: svaret på varselet gir ingen enighet og ikke noe sammenfall.
    if (erVarselsvar(svar)) return [];
    return [
      ...(spor === 'forhold'
        ? forholdsvirkninger(kjernesak, svar, etter)
        : kravsvarvirkninger(svar, etter, spor, medForbehold)),
      ...tidligereSvaret(kjernesak, kommando, spor),
    ];
  });
}
