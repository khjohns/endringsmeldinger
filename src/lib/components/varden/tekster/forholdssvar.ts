import { haerdet } from './format';
/** Skjemaet for byggherrens svar på forholdet (`Forholdssvar.svelte`). */
export const FORHOLDSSVAR = haerdet({
  // Oppdragsgiver 17.12 i #3067: skjemaet og panelet kaller punktet etter punkt 32.2 «Varselet om
  // endring», med henvisningen dempet. Brevet har kjernens overskrift.
  varselTittel: 'Varselet om endring (punkt 32.2)',
  forholdTittel: 'Forholdet',
  // Radene ved varselet når varselet er et annet enn påberopelsen svaret gjelder (`SKJEMA.datorader`).
  paaberopelsenSendt: 'Påberopelsen sendt',
  tidTilPaaberopelsen: 'Tid til påberopelsen',
  varselSpoersmaal: 'Gjør du gjeldende at varselet kom for sent?',
  varselNei: 'Nei',
  varselJa: 'Ja, varselet kom for sent',
  forholdSpoersmaal: 'Hva svarer du på påberopelsen?',
  // Svarene i knapperaden (#3082). Tekstene under står i panelet.
  enig: 'Enig',
  avslaar: 'Avslår',
  enigEndringsordre: 'Enig. Svaret er en endringsordre',
  enigIEndring: 'Enig i at pålegget innebærer en endring',
  avslaarEndringsordre: 'Avslår kravet på endringsordre',
  frafaller: 'Frafaller pålegget',
  harRisikoen: 'Byggherren har risikoen',
  harIkkeRisikoen: 'Byggherren har ikke risikoen',
  enigEndringsordre313: 'Enig i at forholdet er en endringsordre',
  avslaarForholdet: 'Avslår forholdet',
  ikkeFrafallForSent:
    'Du kan ikke frafalle pålegget og samtidig gjøre gjeldende at varselet kom for sent (punkt 32.3 første ledd\u00a0c).',
  ikkeFrafallIkkeEget:
    'Frafall gjelder bare et pålegg fra byggherren selv, ikke fra offentlig myndighet (punkt 32.3 første ledd\u00a0c).',
  endringsordreMerke: 'Svaret er en endringsordre',
  brevetSier: 'Brevet sier:',
  setningenStaar: 'Setningen står i brevet også når begrunnelsen har vilkår eller forbehold.',
  manglerVarsel: 'Svar på om du gjør gjeldende at varselet kom for sent.',
  manglerForhold: 'Velg hva du svarer på påberopelsen.',
  krevesForSent:
    'Kreves fordi du gjør gjeldende at varselet kom for sent. Skriv den under punktet om varselet eller forholdet.',
  krevesAvslag: 'Kreves fordi du avslår kravet på endringsordre (punkt 32.3 første ledd b).',
  manglerBegrunnelse: 'Skriv en begrunnelse for svaret på forholdet.',
  linjeVarselForSent: 'Du gjør gjeldende at varselet etter punkt 32.2 kom for sent',
  linjeVarselIkkeForSent: 'Du gjør ikke gjeldende at varselet etter punkt 32.2 kom for sent',
  linjeEndringsordre: 'Du er enig, og svaret er en endringsordre',
  linjeEnigIEndring: 'Du er enig i at pålegget innebærer en endring',
  linjeEnig313: 'Du er enig i at forholdet er en endringsordre',
  linjeAvslag: 'Du avslår kravet på endringsordre',
  linjeAvslaarForholdet: 'Du avslår forholdet',
  linjeFrafall: 'Du frafaller pålegget',
  // U-7 og D-5: hva svaret gjør, lest av kjernens utledning av utkastet.
  virkningEndringsordre: 'Svaret er en endringsordre. Den går gjennom fullmakten før den sendes.',
  virkningEnighet:
    'Enigheten om forholdet registreres ut fra valgene. Kravene om vederlag og frist står for seg.',
  virkningFrafall:
    'Pålegget er frafalt, og forholdet er avklart. Kravene om vederlag og frist for det utførte arbeidet behandles i saken.',
  virkningSubsidiaertAvslag:
    'Svarene på vederlag og frist gjelder subsidiært. Totalentreprenøren kan godta svaret, og da avsluttes saken.',
  // HF-U35 punkt 10, HF-U37: aksepten gir enighet om at varselet kom for sent, og saken lukkes ikke.
  virkningSubsidiaertEnig:
    'Svarene på vederlag og frist gjelder subsidiært. Partene er enige om at varselet etter punkt 32.2 kom for sent hvis totalentreprenøren godtar svaret. Enigheten om vederlag og frist får da ingen virkning, og saken avsluttes ikke.',
  /** U-14 og OV-U101: et svar gitt utenfor løsningen legges til som korrespondanse. */
  leggTilSvar: 'Registrer tidligere svar',
  /** U-13 i BF-49, OV-U6: byggherrens egen endringsordre lagt til som svar. */
  egenEndringsordreSpoersmaal: 'Endringsordre',
  egenEndringsordre: 'Brevet er en endringsordre etter punkt 31.3',
  egenEndringsordreHjelp:
    'Godkjenningen over er standpunktet du har valgt. Resten av brevet legges til slik det er. Innholdet vurderes ikke.',
} as const);
