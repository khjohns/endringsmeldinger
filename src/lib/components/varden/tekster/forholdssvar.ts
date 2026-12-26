import { FEILET_VED_VARSELET } from '#kjerne/frosset/ordlyd.ts';
import type { MenerOmVarselet } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { haerdet } from './format';

/** Skjemaet for byggherrens svar på forholdet (`Forholdssvar.svelte`). */
export const FORHOLDSSVAR = haerdet({
  // Oppdragsgiver 17.12 i #3067: skjemaet og panelet kaller punktet etter punkt 32.2 «Varselet om
  // endring», med henvisningen dempet. Brevet har kjernens overskrift.
  varselTittel: 'Varselet om endring (punkt 32.2)',
  forholdTittel: 'Forholdet',
  // Raden ved varselet når varselet er et annet enn påberopelsen svaret gjelder (`SKJEMA.datorader`).
  paaberopelsenSendt: 'Påberopelsen sendt',
  // VS-U146 punkt 12 og 14. `flere` er at påberopelsen bygger på flere varsler (VS-U166).
  varselSpoersmaal: (flere: boolean) =>
    `Har du en innsigelse mot ${flere ? 'varslene' : 'varselet'}?`,
  varselSvar: (flere: boolean): Record<MenerOmVarselet | 'ingen', string> => ({
    ingen: 'Ingen innsigelse',
    for_sent: flere ? 'Varslene kom for sent' : 'Varselet kom for sent',
    mangler: 'Varselet mangler',
    for_sent_og_mangler: flere
      ? 'Varselet mangler, og varslene kom uansett for sent'
      : 'Varselet mangler, og kom uansett for sent',
  }),
  varselSamlet:
    'Du svarer samlet. Mener du at ett av varslene kom i tide, har du ingen innsigelse.',
  // VS-U167: spørsmålet står også der løsningen ikke venter et varsel.
  varselValgfritt:
    'Svar bare hvis du mener at totalentreprenøren skulle ha varslet etter punkt 32.2.',
  innsigelsenFrafalles: 'Du gir opp innsigelsen. Den er frafalt når svaret er sendt.',
  forholdSpoersmaal: 'Hva svarer du på påberopelsen?',
  // Svarene i knapperaden (#3082). Tekstene under står i panelet.
  enig: 'Enig',
  avslaar: 'Avslår',
  enigEndringsordre: 'Enig. Svaret er en endringsordre',
  enigEndringsordrenStaar: 'Enig. Endringsordren i saken står',
  enigIEndring: 'Enig i at pålegget innebærer en endring',
  avslaarEndringsordre: 'Avslår kravet på endringsordre',
  frafaller: 'Frafaller pålegget',
  harRisikoen: 'Byggherren har risikoen',
  harIkkeRisikoen: 'Byggherren har ikke risikoen',
  enigEndringsordre313: 'Enig i at forholdet er en endringsordre',
  avslaarForholdet: 'Avslår forholdet',
  ikkeFrafallIkkeEget:
    'Frafall gjelder bare et pålegg fra byggherren selv, ikke fra offentlig myndighet (punkt 32.3 første ledd\u00a0c).',
  endringsordreMerke: 'Svaret er en endringsordre',
  endringsordrenStaarMerke: 'Endringsordren i saken står',
  brevetSier: 'Brevet sier:',
  setningenStaar: 'Setningen står i brevet også når begrunnelsen har vilkår eller forbehold.',
  manglerVarsel: 'Svar på om du har en innsigelse mot varselet.',
  manglerForhold: 'Velg hva du svarer på påberopelsen.',
  krevesInnsigelse:
    'Kreves fordi du har en innsigelse mot varselet. Skriv den under punktet om varselet eller forholdet.',
  krevesAvslag: 'Kreves fordi du avslår kravet på endringsordre (punkt 32.3 første ledd b).',
  manglerBegrunnelse: 'Skriv en begrunnelse for svaret på forholdet.',
  linjeInnsigelse: (mener: MenerOmVarselet) =>
    `Du gjør gjeldende at varselet etter punkt 32.2 ${FEILET_VED_VARSELET[mener]}`,
  linjeFrafalles: (brev: Brevref) =>
    `Du gir opp innsigelsen i ${brevref(brev)} mot varselet etter punkt 32.2`,
  linjeIngenInnsigelse: 'Du har ingen innsigelse mot varselet etter punkt 32.2',
  linjeEndringsordre: 'Du er enig, og svaret er en endringsordre',
  linjeEndringsordrenStaar: 'Du er enig, og endringsordren i saken står',
  linjeEnigIEndring: 'Du er enig i at pålegget innebærer en endring',
  linjeEnig313: 'Du er enig i at forholdet er en endringsordre',
  linjeAvslag: 'Du avslår kravet på endringsordre',
  linjeAvslaarForholdet: 'Du avslår forholdet',
  linjeFrafall: 'Du frafaller pålegget',
  // U-7 og D-5: hva svaret gjør, lest av kjernens utledning av utkastet.
  virkningEndringsordre: 'Svaret er en endringsordre. Den går gjennom fullmakten før den sendes.',
  // GR-U46: endringsordren for noe nytt i beskrivelsen av pålegget sendes i en egen sak.
  virkningEndringsordrenStaar:
    'Endringsordren i saken står. En endringsordre for noe nytt i beskrivelsen av pålegget sendes i en egen sak.',
  virkningEnighet:
    'Enigheten om forholdet registreres ut fra valgene. Kravene om vederlag og frist står for seg.',
  virkningFrafall:
    'Pålegget er frafalt, og forholdet er avklart. Kravene om vederlag og frist for det utførte arbeidet behandles i saken.',
  virkningSubsidiaertAvslag:
    'Svarene på vederlag og frist gjelder subsidiært. Totalentreprenøren kan godta svaret, og da avsluttes saken.',
  // HF-U35 punkt 10, HF-U37: aksepten gir enighet om innsigelsen, og saken lukkes ikke.
  virkningSubsidiaertEnig: (mener: MenerOmVarselet) =>
    `Svarene på vederlag og frist gjelder subsidiært. Partene er enige om at varselet etter punkt 32.2 ${FEILET_VED_VARSELET[mener]} hvis totalentreprenøren godtar svaret. Enigheten om vederlag og frist får da ingen virkning, og saken avsluttes ikke.`,
  // VS-U167.
  virkningSubsidiaertFrafall:
    'Frafallet av pålegget gjelder bare hvis innsigelsen mot varselet ikke fører frem.',
} as const);
