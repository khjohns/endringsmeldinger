/**
 * Ordene i rapporten for prosjektet (BF-53): navnene på gruppene og summene, og forklaringen av dem
 * (U-4). Arket «Veiledning» i Excel-fila (`server/rapportark.ts`) og rapportsiden leser dem herfra,
 * så begge har samme ordlyd (#3099 punkt 7).
 */

import type { Rapportgruppe, Rapportsummer } from '../../../kjerne/utledning/rapport.ts';

export const GRUPPENES_NAVN: Record<Rapportgruppe, string> = {
  endring: 'Endringer',
  svikt: 'Forsinkelse eller svikt ved byggherrens ytelser',
  andre_forhold: 'Andre forhold byggherren har risikoen for',
  force_majeure: 'Force majeure',
  flere_forhold: 'Endringsordrer for flere forhold',
  uten_krav: 'Endringsordrer uten krav om endringsordre',
};

/** En sum eller et antall i rapporten, med forklaringen. */
export interface Rapportsum {
  navn: string;
  enhet: 'kroner' | 'antall';
  forklaring: string;
  verdi: (s: Rapportsummer) => number;
}

export const RAPPORTENS_SUMMER: readonly Rapportsum[] = [
  {
    navn: 'Krav om endringsordre',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren har påberopt et forhold.',
    verdi: (s) => s.saker.krav,
  },
  {
    navn: 'Endringsordrer',
    enhet: 'antall',
    forklaring: 'Antall endringsordrer fra byggherren.',
    verdi: (s) => s.saker.endringsordrer,
  },
  {
    navn: 'Vederlag krevd utenfor EO',
    enhet: 'kroner',
    forklaring:
      'Summen av det totalentreprenøren krever nå i sakene som ikke inngår i en endringsordre. Krav som er trukket, og krav som bestrider en endringsordre, er ikke med.',
    verdi: (s) => s.krevd.sum,
  },
  {
    navn: 'Krav med beløp',
    enhet: 'antall',
    forklaring: 'Antall krav i «Vederlag krevd utenfor EO».',
    verdi: (s) => s.krevd.krav,
  },
  {
    navn: 'Krav uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall krav der ingen kravpost har et beløp. Kravene er ikke med i «Vederlag krevd utenfor EO», og summen er derfor for lav.',
    verdi: (s) => s.krevd.uten_beloep,
  },
  {
    navn: 'Kravposter uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall kravposter etter regningsarbeid eller enhetspriser i kravene i de to radene over. Et krav kan ha både poster med beløp og poster uten.',
    verdi: (s) => s.krevd.kravposter_uten_beloep,
  },
  {
    navn: 'Varsler om vederlagsjustering',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren har varslet, men ikke sendt kravet.',
    verdi: (s) => s.krevd.varslet,
  },
  {
    navn: 'Vederlag i endringsordrer',
    enhet: 'kroner',
    forklaring:
      'Summen av postene med beløp i endringsordrene. Fradrag med beløp er trukket fra. En post som en senere endringsordre har erstattet, er ikke med.',
    verdi: (s) => s.i_endringsordrer.sum,
  },
  {
    navn: 'Poster med beløp',
    enhet: 'antall',
    forklaring: 'Antall poster i «Vederlag i endringsordrer».',
    verdi: (s) => s.i_endringsordrer.poster,
  },
  {
    navn: 'Endringsordrer med beløp',
    enhet: 'antall',
    forklaring: 'Antall endringsordrer postene med beløp står i.',
    verdi: (s) => s.i_endringsordrer.endringsordrer,
  },
  {
    navn: 'Poster uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall poster etter regningsarbeid eller enhetspriser. Postene er ikke med i «Vederlag i endringsordrer», og summen er derfor for lav.',
    verdi: (s) => s.i_endringsordrer.uten_beloep,
  },
  {
    navn: 'Overslag for poster uten beløp',
    enhet: 'kroner',
    forklaring:
      'Summen av overslagene byggherren har oppgitt i endringsordrene for poster uten beløp. Overslagene er ikke med i «Vederlag i endringsordrer».',
    verdi: (s) => s.i_endringsordrer.overslag.sum,
  },
  {
    navn: 'Poster med overslag',
    enhet: 'antall',
    forklaring: 'Antall poster uten beløp der byggherren har oppgitt et overslag.',
    verdi: (s) => s.i_endringsordrer.overslag.poster,
  },
  {
    navn: 'Fradrag uten beløp',
    enhet: 'antall',
    forklaring:
      'Antall fradrag uten beløp. Fradragene er ikke trukket fra «Vederlag i endringsordrer», og summen er derfor for høy.',
    verdi: (s) => s.i_endringsordrer.fradrag_uten_beloep,
  },
  {
    navn: 'Uenighet om endringsordrer',
    enhet: 'kroner',
    forklaring:
      'Summen av differansene mellom kravene som bestrider en endringsordre, og postene de bestrider.',
    verdi: (s) => s.uenighet.sum,
  },
  {
    navn: 'Vederlagskrav som bestrider en endringsordre',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren bestrider vederlaget i en endringsordre.',
    verdi: (s) => s.krevd.bestrider,
  },
  {
    navn: 'Krav der differansen er regnet',
    enhet: 'antall',
    forklaring: 'Antall krav i «Uenighet om endringsordrer».',
    verdi: (s) => s.uenighet.regnet,
  },
  {
    navn: 'Krav der differansen ikke kan regnes',
    enhet: 'antall',
    forklaring:
      'Antall krav som bestrider en endringsordre der kravet eller posten er uten beløp. Et krav kan stå både her og i raden over når det bestrider flere poster.',
    verdi: (s) => s.uenighet.kan_ikke_regnes,
  },
  {
    navn: 'Fristforlengelse krevd utenfor EO',
    enhet: 'antall',
    forklaring:
      'Antall saker med krav om fristforlengelse som ikke inngår i en endringsordre. Krav som er trukket, og krav som bestrider en endringsordre, er ikke med.',
    verdi: (s) => s.frist.krav,
  },
  {
    navn: 'Varsler om fristforlengelse',
    enhet: 'antall',
    forklaring: 'Antall saker der totalentreprenøren har varslet, men ikke krevd et antall dager.',
    verdi: (s) => s.frist.varslet,
  },
  {
    navn: 'Fristkrav som bestrider en endringsordre',
    enhet: 'antall',
    forklaring:
      'Antall krav om fristforlengelse i saker der totalentreprenøren bestrider en endringsordre.',
    verdi: (s) => s.frist.bestrider,
  },
  {
    navn: 'Endringsordrer med fristforlengelse',
    enhet: 'antall',
    forklaring:
      'Antall endringsordrer med minst én post som gir fristforlengelse og ikke er erstattet.',
    verdi: (s) => s.frist.endringsordrer,
  },
];

/** Det leseren må vite før tallene brukes (U-4). */
export const RAPPORTENS_FORBEHOLD: readonly string[] = [
  'Beløpene er eks. mva.',
  '«Vederlag krevd utenfor EO», «Vederlag i endringsordrer» og «Uenighet om endringsordrer» legges ikke sammen.',
  'Summene er beregninger og viser ikke hva partene har avtalt.',
  'Krav og poster uten beløp og varsler er ikke med i kronebeløpene.',
];

/** «Slik leses summene» (U-4), som spørsmålene leseren har. */
export const SLIK_LESES_SUMMENE: readonly { spoersmaal: string; svar: string }[] = [
  {
    spoersmaal: 'Hva er krevd?',
    svar: '«Vederlag krevd utenfor EO» er det totalentreprenøren krever nå i sakene som ingen endringsordre omfatter. Et krav som er erstattet av et nytt, telles bare med det nye beløpet. Kravet telles også når byggherren har svart. Et krav som bestrider en endringsordre, er ikke med.',
  },
  {
    spoersmaal: 'Hva står i endringsordrene?',
    svar: 'En endringsordre er som en bestilling, og hver post er en ordrelinje. «Vederlag i endringsordrer» er summen av postene med beløp, også i endringsordrer uten krav om endringsordre. Fradrag med beløp er trukket fra. En post som en senere endringsordre har erstattet, telles ikke. Kolonnen «I brevet» viser beløpene i endringsordren, og «Telles i summen» viser det som er med i summen. Byggherren krever en endringsordre som underlag for en faktura om vederlagsjustering. Rapporten viser ikke hva som er fakturert.',
  },
  {
    spoersmaal: 'Hva er uenigheten om endringsordrene?',
    svar: 'Totalentreprenøren kan bestride en post i en endringsordre med et nytt krav. Kravet legges ikke til summen av kravene. Rapporten viser i stedet differansen fra posten når den kan regnes. Eksempel: Kravet er på 420 000 kr, og posten det bestrider, er på 300 000 kr. Differansen er 120 000 kr. «Uenighet om endringsordrer» er summen av differansene. Den legges ikke til noen sum og sier ikke hva partene er enige om.',
  },
  {
    spoersmaal: 'Hvorfor mangler noen beløp?',
    svar: 'Et krav eller en post etter regningsarbeid eller enhetspriser står uten beløp i rapporten, også etter at arbeidet er gjort opp. Et krav som bare er varslet, har heller ikke et beløp. Et ukjent beløp er ikke 0. Rapporten viser hvor mange det er. De andre postene i endringsordren er med i summen. Et overslag fra byggherren står ved siden av summen når det er oppgitt i endringsordren.',
  },
  {
    spoersmaal: 'Hva betyr et fradrag uten beløp?',
    svar: 'Endringsordren har et fradrag etter enhetsprisene, og rapporten får ikke det endelige beløpet. Fradraget er derfor ikke trukket fra, og det gjør summen for høy. De andre postene kan fortsatt være underlag for en faktura.',
  },
  {
    spoersmaal: 'Hvorfor er ikke svarene og enigheten lagt sammen?',
    svar: 'Byggherrens svar og registrert enighet står ved hver sak. Et svar kan være subsidiært, og samme beløp kan stå både i et svar og i en enighet. Dagene med fristforlengelse legges heller ikke sammen. Rapporten teller antall krav og antall endringsordrer, og dagene står ved hver sak.',
  },
  {
    spoersmaal: 'Hvilke krav er ikke med i summen av kravene?',
    svar: 'Krav i saker som inngår i en endringsordre. Der telles postene i endringsordren i stedet. Trukne krav og krav som bestrider en endringsordre, er heller ikke med. Det samme gjelder krav i saker der totalentreprenøren har trukket påberopelsen eller godtatt at byggherren avslo den.',
  },
  {
    spoersmaal: 'Hva er tillegget?',
    svar: 'Tillegget er det nye beløpet minus det gamle når en ny post erstatter en gammel. Det regnes når postene gjelder det samme arbeidet og har beløp og samme oppgjørsform. Det står ved endringsordren og i Excel-fila, så fakturaene kan stemmes mot det. Tillegget legges ikke til summen, fordi den nye posten telles med hele beløpet.',
  },
  {
    spoersmaal: 'Hva sier rapporten ikke?',
    svar: 'Rapporten viser brevene som er sendt eller registrert i løsningen. Den sier ikke hva partene har avtalt, hvem som har rett, eller om en frist er oversittet. «Svar ikke registrert» viser datoen totalentreprenøren sendte kravet eller påberopelsen, og antall dager fra den datoen til dagen rapporten er regnet ut. Fristene står ved kravet i saken.',
  },
];

/** Hvordan postene i arket «Poster» føres som ordrelinjer (U-20). */
export const SLIK_FOERES_POSTENE: readonly string[] = [
  'Arket «Poster» har én rad per post om vederlag i endringsordrene, så postene kan føres som ordrelinjer. En post som er erstattet, står i arket med henvisning til den nye posten.',
  'Er den erstattede posten ført, øker bestillingen bare med tillegget. Er den ikke ført, føres bare den nye posten.',
  'Står det «Kan ikke regnes», føres den nye posten i stedet for den gamle.',
  'En post uten beløp har ikke et beløp å føre. Overslaget er en opplysning og ikke beløpet i posten.',
];
