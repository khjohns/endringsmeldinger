/** Det `src/` leser og lager et brev i blankettform med (#3165, #2822). */
export {
  SAMMENDRAGET,
  deleneIBlanketten,
  innsigelsesnoekkel,
  medMellomrom,
  tabelltekst,
  talletISammendraget,
  tekstenILeddene,
  visteDeler,
  type Tallet,
} from '../format/blanketten.ts';
export { laastMedOppbygning } from '../format/brevet.ts';
export { kroner } from '../frosset/tekst.ts';
export { hjemmelForUtgiftene, VEDERLAGET_I_BLANKETTEN } from '../spor/vederlag/ordlyd.ts';
export { innsigelseneIGodtakelsen, oppgjoerstekst } from '../spor/vederlag/tekst.ts';
export { OMTALEN } from '../frosset/ordlyd.ts';
export { FRISTEN_I_BLANKETTEN } from '../spor/frist/ordlyd.ts';

export {
  skjemaForUtkastet,
  spoersmaalIVarselsvaret,
  type Varselskjema,
} from '../kommandoer/svarskjema.ts';
