/** Det totalentreprenøren blir enig i om vederlaget, lest av enigheten kjernen gir før aksepten sendes. */

import { innsigelseneIGodtakelsen, oppgjoerstekst } from '#kjerne/spor/vederlag/tekst.ts';
import { tilstandenIVederlaget } from '#kjerne/spor/vederlag/utledning.ts';
import type { Krav } from '#kjerne/typer.ts';
import type { Enighet, Utledning } from '#kjerne/utledning/typer.ts';
import { vederlagetIEnigheten } from '#lib/kjernesak/kontekst.svelte.ts';
import { kravposterUtenFastBeloep, type Brevet } from './lesing';
import { SKJEMA, STILLING } from './tekster';

/**
 * Beløpet i enigheten, og postene i endringsordren som står når kravet mot dem er avslått (EO-U73
 * ledd 1). Er hele kravet avslått, står det i stedet for 0 kr. Tomt når enigheten er om et annet
 * spor.
 */
export function vederlagetIAksepten(
  u: Utledning,
  enighet: Enighet | null,
  krav: readonly Krav[],
  svarbrevet: Brevet
): string[] {
  if (enighet?.grunnlag.utfall.beloep === undefined) return [];
  const { beloep, avslaatt, heleKravetAvslaatt } = vederlagetIEnigheten(u, enighet);
  const uten = kravposterUtenFastBeloep(enighet.grunnlag.utfall, krav);
  const svaret = u.svar[enighet.grunnlag.svar]!.svar;
  const poster = tilstandenIVederlaget(u);
  // #3631. Summen i enigheten teller tap som null, selv uten et oppgitt beløp.
  const harTall = poster.some(
    ({ svar, besvart }) => svar && !svar.venter && besvart?.beloepsresultat != null
  );
  const oppgjoer = poster.flatMap(({ besvart, svar }) => {
    if (!besvart || !svar) return [];
    const { post } = besvart;
    const navn = post.betegnelse;
    const rest = svar.ledd[0]!.oppgjoer?.staar_igjen;
    const innsigelser = innsigelseneIGodtakelsen(svaret, svar, post).map(
      ({ hjemmel, mener, kilder }) =>
        STILLING.omfatterPost(navn, hjemmel, mener, kilder, svaret.dokument)
    );
    return [
      ...innsigelser,
      ...(svar.tapt ? [STILLING.tapt(navn)] : []),
      ...(svar.venter ? [SKJEMA.venterPaaTilbud(navn)] : []),
      ...('form' in svar.godtatt && svar.godtatt.form === 'avslaatt' && !heleKravetAvslaatt
        ? [STILLING.oppgjoer(navn, oppgjoerstekst(svar.godtatt))]
        : []),
      ...(rest ? [STILLING.staarIgjen(navn, rest)] : []),
    ];
  });
  return [
    ...(enighet.grunnlag.vilkaar === 'forhold_avklart' && !u.forholdAvklart
      ? [STILLING.vilkaarForVederlaget]
      : []),
    ...oppgjoer,
    ...(heleKravetAvslaatt
      ? [STILLING.avslaget(svarbrevet)]
      : STILLING.beloepet(harTall ? beloep : null, uten, svarbrevet)),
    ...(avslaatt ?? []).map((p) => STILLING.staarSomFoer(p)),
  ];
}
