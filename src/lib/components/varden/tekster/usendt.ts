import { haerdet } from './format';

/** Et utkast som ikke lenger kan sendes eller legges til (svaret 24.12 i #3344, #2104). */
export const USENDT = haerdet({
  aarsak: {
    ikkeForstaatt: 'Saken har en hendelse som ikke kan leses',
    inaktiv: 'Kontrakten er inaktiv',
    endringsordre: 'Saken inngår i en endringsordre',
    paaberopelsenTrukket: 'Totalentreprenøren har trukket påberopelsen',
    avslagetGodtatt: 'Totalentreprenøren har godtatt avslaget på forholdet',
    kravetTrukket: 'Totalentreprenøren har trukket kravet',
    endret: 'Saken er endret siden du begynte på utkastet',
    skjemaet: 'Skjemaet er endret siden du begynte på utkastet',
  },
  det: {
    svar: 'svaret',
    krav: 'kravet',
    varsel: 'varselet',
    brev: 'brevet',
    korrespondanse: 'dokumentet',
  },
  forklaring: (aarsak: string, det: string, lagtTil: boolean) =>
    `${aarsak}, så ${det} kan ikke ${lagtTil ? 'legges til' : 'sendes'}. Utkastet står til du forkaster det.`,
  annenFane:
    'Du har endret et utkast i denne saken i en annen fane. Last siden på nytt for å fortsette her.',
  teksten: 'Det du har skrevet',
  felt: {
    tittel: 'Tittel',
    tekst: 'Tekst',
    hvaGjelder: 'Hva forespørselen gjelder',
    beskrivelse: 'Beskrivelse',
    pns: 'PNS',
    begrunnelse: 'Begrunnelse',
    forklaring: 'Forklaring',
    forbehold: 'Forbehold',
    arbeid: 'Arbeidet varselet gjelder',
    frist: 'Frist',
    endringsordre: 'Endringsordre',
    dokument: 'Dokument',
  },
  /** Tittelen når varselet svaret gjaldt, er falt bort. */
  svarPaaVarselet: 'Svar på varselet',
  /** Tittelen på et utkast fra en tidligere utgave av skjemaet (#3465). */
  eldre: 'Tidligere utkast',
  se: 'Se utkastet',
  forkast: 'Det du har fylt ut, slettes. Det kan ikke gjøres om.',
});
