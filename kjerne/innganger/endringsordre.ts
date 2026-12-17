/**
 * Inngangen fra visningen til kjernen for endringsordren (#3062, #2822): forhåndsvisningen av
 * brevet med `utstedelse` (MM-U58), tittelen og koden i hodet, og journalen og tittelen til de
 * andre sakene skjemaet leser. Porten `src/lib/kjernesak/endringsordre.ts` når kjernen bare
 * gjennom denne fila og `kjerne/typer.ts`.
 */

export { utstedelse } from '../kommandoer/endringsordre.ts';
export { sakensKode } from '../format/brevet.ts';
export { lesJournal, sakstittelen } from '../format/leser.ts';
export { endringsordretittel } from '../frosset/brevtekst.ts';
export { KJERNE } from '../versjon.ts';
