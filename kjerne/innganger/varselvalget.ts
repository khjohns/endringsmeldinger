/**
 * Inngangen fra visningen til kjernen for varslene totalentreprenøren kan velge i kravene og de korte
 * brevene (VS-U146 punkt 9 til 11 og 17, #3560). Funksjonene leser de samme kontrollene som kommandoene.
 */

export {
  type ValgbartIVederlaget,
  type VarselvalgForKravposten,
  varselvalgetForKravposten,
  varsleneHenvisningenKanVelge,
  varsleneMedKunnskapsdato,
  varsleneSomKanVelgesEtter,
} from '../spor/vederlag/kommando.ts';
export { varseletNaa, varsleneByttetKanVelge } from '../kommandoer/varselendring.ts';
export {
  fristvarslerHenvisningenKanVelge,
  fristvarslerIDokumenter,
  punktnavnForFristvarsel,
  varslerSelv,
} from '../spor/frist/kommando.ts';
export { foerstSendt, sendteFristvarsler } from '../utledning/varslene.ts';
export { iDetRettedeDokumentet, punktnavnIDokument } from '../utledning/dokumentene.ts';
export { varselEtterKravet, type VarselMedSted } from '../format/varselendringer.ts';
export { maaVelgeVarsel } from '../spor/forhold/utledning.ts';

/** NS 8407 punkt 33.6.2. Forespørslene partene kan vise til, og svarene på dem. */
export { foresporselsvalg } from '../utledning/dokumentene.ts';
export { feilIValget, svareneTil } from '../utledning/foresporsler.ts';
export { OM_FORESPORSELEN } from '../spor/frist/ordlyd.ts';
