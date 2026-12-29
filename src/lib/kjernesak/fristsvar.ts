/**
 * Det byggherrens svar på fristen leser av saken før svaret (G-4 i BF-20), gjennom lesepunktet.
 */

export { begrunnelsenKanAvvisesSomSvar } from '#kjerne/spor/frist/utledning.ts';
export {
  foresporselsvalg,
  feilIValget,
  svareneTil,
  foresporsleneISvaret,
  henvisningTilForesporselen,
} from '#kjerne/innganger/varselvalget.ts';
export { OM_FORESPORSELEN } from '#kjerne/innganger/varselvalget.ts';
export { FRISTEN_I_BLANKETTEN } from '#kjerne/innganger/blankett.ts';
export { datoVedFristkrav } from '#kjerne/utledning/visning.ts';

/** Koblingen mellom punktet i brevet og spørsmålet i fristsvaret, som kjernen eier (#2234). */
export {
  fristpunktForSpoersmaal,
  fristspoersmaalForPunkt,
  fristskjema,
} from '#kjerne/spor/frist/kommando.ts';
export { foresporselForFristsvar as foresporselenISvaret } from '#kjerne/spor/frist/utledning.ts';

/** Samme frist i kontrakten (VS-U88 punkt 12), slik kjernen leser det. */
export { fristnoekkel } from '#kjerne/innganger/endringsordre.ts';

/** KA-U76 og KA-U79, med fristen avvisningen gjelder, slik kjernen leser det. */
export { fristeneIKravetStrider } from '#kjerne/spor/frist/kommando.ts';
