/**
 * Virkningene av byggherrens svar, lest av svaret slik kjernen forhåndsviser det. De er de samme når
 * brevet sendes, legges fram og godkjennes.
 */
import { erVarselsvar } from '#kjerne/format/leser.ts';
import { standpunktet } from '#kjerne/frosset/byggeklosser.ts';
import { kravposterI, svarenePaaKravpostene } from '#kjerne/spor/vederlag/format.ts';
import type { Spor, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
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
      FORHOLDSSVAR.virkningValgene,
    ];
  }
  if (!innsigelsen || resultat === 'avslaatt') return [FORHOLDSSVAR.virkningSubsidiaertAvslag];
  return [
    ...(resultat === 'paalegg_frafalt' ? [FORHOLDSSVAR.virkningSubsidiaertFrafall] : []),
    FORHOLDSSVAR.virkningSubsidiaertEnig(innsigelsen),
  ];
}

function kravsvarvirkninger(
  kjernesak: Kjernesakkontekst,
  svar: Svar,
  etter: Utledning,
  spor: 'vederlag' | 'frist'
): string[] {
  const innsigelser = svar.standpunkter.flatMap((s) =>
    s.art === 'rettidighet' && !s.iTide ? [s.hjemmel] : []
  );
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
    ...(kjernesak.forbehold ? [VIRKNING.forbehold] : []),
    // KA-U64: varselet etter § 34.4 har ingen virkning.
    ...(spor === 'vederlag' && innsigelser.some((h) => h !== '34.4')
      ? [BREVKONTROLL.akseptOmfatterInnsigelsene]
      : []),
    ...(spor === 'frist' && innsigelser.includes('33.4') ? [BREVKONTROLL.akseptOmfatter] : []),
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
  return (['forhold', 'vederlag', 'frist'] as const).flatMap((spor) => {
    const svar = nyttSvarIUtkastet(u, etter, spor);
    // VS-U77 punkt 30 og 31: svaret på varselet gir ingen enighet og ikke noe sammenfall.
    if (!svar || erVarselsvar(svar)) return [];
    return [
      ...(spor === 'forhold'
        ? forholdsvirkninger(kjernesak, svar, etter)
        : kravsvarvirkninger(kjernesak, svar, etter, spor)),
      ...tidligereSvaret(kjernesak, kommando, spor),
    ];
  });
}
