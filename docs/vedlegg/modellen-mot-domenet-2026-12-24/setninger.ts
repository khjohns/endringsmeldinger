// Del 1 av bestillingen i #3462: det en prosjektleder hos byggherren og hos
// totalentreprenøren tar for gitt. Skrevet og committet før modellen ble åpnet.
// Hendelsene og svarene er i dagligspråk. Oversettelsen til modellen står i en egen fil,
// så forventningen ikke formes av det modellen har plass til.

export type Hendelse = { dato: string; hvem: 'TE' | 'BH'; hva: string };
export type Forventet = { spoersmaal: string; svar: string };
export type Setning = {
  id: string;
  setning: string;
  /** Hva prosjektlederen ville reagert på hvis løsningen sa noe annet. */
  reaksjon: string;
  kilde: string[];
  forloep: Hendelse[];
  forventet: Forventet[];
};

const TE = (dato: string, hva: string): Hendelse => ({ dato, hvem: 'TE', hva });
const BH = (dato: string, hva: string): Hendelse => ({ dato, hvem: 'BH', hva });

const paaberoper = TE('2027-01-12', 'påberoper irregulær endring (pålegg mottatt 10. januar)');
const krever300 = TE('2027-01-20', 'krever 300 000 kr');
const krever20 = TE('2027-01-22', 'krever 20 dager');

export const SETNINGER: Setning[] = [
  {
    id: 'S01',
    setning: 'Et beløp er subsidiært når byggherren har sagt nei til forholdet.',
    reaksjon: 'BH: «Jeg har sagt nei. De 200 000 er bare hvis jeg tar feil.»',
    kilde: ['GR-U7', 'GR-U34 punkt 12', 'KA-U88 punkt 2'],
    forloep: [paaberoper, krever300, BH('2027-02-01', 'sier nei til forholdet, og 200 000 kr hvis det likevel er en endring')],
    forventet: [
      { spoersmaal: 'Hva har byggherren sagt ja til å betale?', svar: '0 kr' },
      { spoersmaal: 'Hva er beløpet hvis totalentreprenøren får rett om forholdet?', svar: '200 000 kr etter byggherrens syn' },
      { spoersmaal: 'Hva er partene uenige om?', svar: 'både forholdet og beløpet (100 000 kr)' },
    ],
  },
  {
    id: 'S02',
    setning: 'Et beløp er også uten virkning for ansvaret når byggherren ennå ikke har svart på forholdet.',
    reaksjon: 'BH: «Jeg har bare sagt hva jobben er verdt, ikke at vi skal betale.»',
    kilde: ['GR-U34 punkt 3, 8 og 9', 'GR-22'],
    forloep: [paaberoper, krever300, BH('2027-02-01', 'svarer 300 000 kr på beløpet og sier ingenting om forholdet')],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'ja, 300 000 kr, betinget av forholdet' },
      { spoersmaal: 'Er det avklart at byggherren skal betale?', svar: 'nei' },
      { spoersmaal: 'Hva venter saken på?', svar: 'byggherrens svar på forholdet' },
    ],
  },
  {
    id: 'S03',
    setning: 'Å godta beløpet er ikke å godta avslaget.',
    reaksjon: 'TE: «Jeg sa ja til tallet, ikke til at dere slipper å betale.»',
    kilde: ['GR-19', 'GR-U7', 'KA-U88 punkt 12'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier nei til forholdet, og 200 000 kr subsidiært'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'ja, 200 000 kr, betinget av forholdet' },
      { spoersmaal: 'Er partene enige om forholdet?', svar: 'nei, uenigheten står' },
      { spoersmaal: 'Er saken avsluttet?', svar: 'nei' },
      { spoersmaal: 'Skal byggherren betale 200 000 kr nå?', svar: 'nei' },
    ],
  },
  {
    id: 'S04',
    setning: 'Sier byggherren senere ja til forholdet, gjelder beløpet partene alt er enige om.',
    reaksjon: 'TE: «Tallet ble vi enige om i februar. Skal vi ta det en gang til?»',
    kilde: ['GR-21', 'GR-22', 'GR-U34 punkt 12'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier nei til forholdet, og 200 000 kr subsidiært'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
      BH('2027-03-01', 'sier ja til forholdet'),
    ],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'ja, 200 000 kr, uten forbehold for forholdet' },
      { spoersmaal: 'Må noen svare på beløpet igjen?', svar: 'nei' },
    ],
  },
  {
    id: 'S05',
    setning: 'Godtar totalentreprenøren avslaget på forholdet, er det ingenting å betale, heller ikke det subsidiære.',
    reaksjon: 'BH: «Dere godtok avslaget. Da kan ikke 200 000 bli stående som noe vi er enige om.»',
    kilde: ['GR-20', 'KA-10', 'OV-U144 punkt 2', 'GR-U34 punkt 12'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier nei til forholdet, og 200 000 kr og 10 dager subsidiært'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
      TE('2027-02-20', 'godtar avslaget på forholdet'),
    ],
    forventet: [
      { spoersmaal: 'Hva står av kravet på penger?', svar: 'ingenting, det er falt bort' },
      { spoersmaal: 'Hva står av kravet på dager?', svar: 'ingenting, det er falt bort' },
      { spoersmaal: 'Er det noe subsidiært igjen?', svar: 'nei' },
      { spoersmaal: 'Er saken avsluttet?', svar: 'ja' },
      { spoersmaal: 'Hva venter saken på?', svar: 'ingen' },
    ],
  },
  {
    id: 'S06',
    setning: 'Vederlag og frist er to krav. Enighet om pengene sier ingenting om dagene.',
    reaksjon: 'TE: «Pengene er greie, men jeg trenger fortsatt de 20 dagene.»',
    kilde: ['NS 8407 punkt 33 og 34', 'KA-U88 punkt 10', 'domenetabellen, «Spor»'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier ja til forholdet, 200 000 kr og 5 dager'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'ja, 200 000 kr' },
      { spoersmaal: 'Er partene enige om dagene?', svar: 'nei, 20 krevd og 5 godkjent' },
      { spoersmaal: 'Er alt avgjort?', svar: 'nei' },
    ],
  },
  {
    id: 'S07',
    setning: 'Ja til forholdet er ikke ja til beløpet.',
    reaksjon: 'BH: «Det er en endring, men 300 000 har jeg aldri godkjent.»',
    kilde: ['EO-02', 'GR-U7', 'KA-U88 punkt 10'],
    forloep: [paaberoper, krever300, BH('2027-02-01', 'sier ja til forholdet og ingenting om beløpet')],
    forventet: [
      { spoersmaal: 'Er partene enige om forholdet?', svar: 'ja' },
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'nei, ikke besvart' },
      { spoersmaal: 'Hva venter saken på?', svar: 'byggherrens svar på 300 000 kr' },
    ],
  },
  {
    id: 'S08',
    setning: 'Nei til beløpet er ikke nei til forholdet.',
    reaksjon: 'TE: «Vi er enige om at det er en endring. Nå krangler vi bare om prisen.»',
    kilde: ['EO-26', 'KA-U88 punkt 4'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier ja til forholdet, og 0 kr'),
    ],
    forventet: [
      { spoersmaal: 'Er partene enige om forholdet?', svar: 'ja' },
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'nei, 300 000 krevd og 0 godkjent' },
      { spoersmaal: 'Er 0 kr subsidiært?', svar: 'nei, det er byggherrens egentlige svar på beløpet' },
    ],
  },
  {
    id: 'S09',
    setning: 'Et delvis ja er ikke enighet før totalentreprenøren godtar det.',
    reaksjon: 'TE: «At jeg ikke har svart, betyr ikke at jeg tar 200 000.»',
    kilde: ['KA-U88 punkt 2 og 10', 'KA-08b', 'HF-U35 punkt 4'],
    forloep: [paaberoper, krever300, BH('2027-02-01', 'sier ja til forholdet, og 200 000 kr')],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'nei, 100 000 kr skiller' },
      { spoersmaal: 'Hva har byggherren sagt ja til å betale?', svar: '200 000 kr' },
      { spoersmaal: 'Hva gjenstår?', svar: 'at totalentreprenøren godtar eller står på kravet' },
    ],
  },
  {
    id: 'S10',
    setning: 'Sier byggherren ja til alt det kreves, er partene enige uten at totalentreprenøren må svare.',
    reaksjon: 'TE: «Han ga meg det jeg ba om. Hva er det jeg skal godta?»',
    kilde: ['GR-25', 'KA-U88 punkt 11'],
    forloep: [paaberoper, krever300, BH('2027-02-01', 'sier ja til forholdet, og 300 000 kr')],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'ja, 300 000 kr' },
      { spoersmaal: 'Må totalentreprenøren gjøre noe?', svar: 'nei' },
    ],
  },
  {
    id: 'S11',
    setning: 'Kom varselet for sent, er dagene tapt, og det byggherren ellers mener, er subsidiært. Godtar totalentreprenøren svaret, blir det 0 dager.',
    reaksjon: 'BH: «Vi sa at det var for sent. Han kan ikke godta svaret og få 15 dager.»',
    kilde: ['KA-09', 'NS 8407 punkt 33.4 annet ledd', 'KA-U88 punkt 7'],
    forloep: [
      paaberoper, krever20,
      BH('2027-02-01', 'sier ja til forholdet, men at fristen ble varslet for sent; 15 dager hvis varselet var i tide'),
      TE('2027-02-10', 'godtar svaret på fristen'),
    ],
    forventet: [
      { spoersmaal: 'Hvor mange dager før totalentreprenøren godtar?', svar: '0, og 15 subsidiært' },
      { spoersmaal: 'Hvor mange dager er partene enige om etterpå?', svar: '0' },
    ],
  },
  {
    id: 'S12',
    setning: 'At fristen ble varslet for sent, rammer ikke pengene.',
    reaksjon: 'TE: «Fristen er én ting. Pengene varslet jeg i tide.»',
    kilde: ['NS 8407 punkt 33.4 og 34.1.1', 'KA-48'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier ja til forholdet, 200 000 kr, og at fristen ble varslet for sent'),
    ],
    forventet: [
      { spoersmaal: 'Hva har byggherren sagt ja til å betale?', svar: '200 000 kr, ikke subsidiært' },
      { spoersmaal: 'Hvor mange dager har byggherren sagt ja til?', svar: '0' },
    ],
  },
  {
    id: 'S13',
    setning: 'At forholdet ble varslet for sent, rammer både pengene og dagene.',
    reaksjon: 'BH: «Uten en endring er det verken penger eller dager.»',
    kilde: ['NS 8407 punkt 32.2', 'KA-10', 'GR-U34 punkt 12'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier at forholdet ble varslet for sent, men ellers er en endring; 200 000 kr og 10 dager'),
    ],
    forventet: [
      { spoersmaal: 'Hva har byggherren sagt ja til å betale?', svar: '0 kr, og 200 000 kr subsidiært' },
      { spoersmaal: 'Hvor mange dager har byggherren sagt ja til?', svar: '0, og 10 subsidiært' },
      { spoersmaal: 'Er partene enige om forholdet?', svar: 'nei' },
    ],
  },
  {
    id: 'S14',
    setning: 'Byggherren kan ha flere innsigelser etter hverandre. Faller den første, står den neste.',
    reaksjon: 'BH: «Selv om varselet var i tide, var det ingen endring. Og selv om det var det, er det verdt 200 000.»',
    kilde: ['GR-U34 punkt 11 og 12', 'NS 8407 punkt 32.2', 'HF-U25 punkt 1'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier at forholdet ble varslet for sent, subsidiært at det ikke er en endring, og atter subsidiært 200 000 kr'),
      BH('2027-02-15', 'frafaller at varselet kom for sent, og står på at det ikke er en endring'),
    ],
    forventet: [
      { spoersmaal: 'Hva er byggherrens første svar 15. februar?', svar: 'nei til forholdet' },
      { spoersmaal: 'Er 200 000 kr fortsatt subsidiært?', svar: 'ja' },
    ],
  },
  {
    id: 'S15',
    setning: 'Taushet er ikke et svar og ikke enighet.',
    reaksjon: 'BH: «Jeg har ikke svart ennå. Da kan ikke systemet si at jeg har sagt ja – eller nei.»',
    kilde: ['VS-U97', 'NS 8407 punkt 32.3 annet ledd og 33.7 annet ledd', 'KA-U88 punkt 10', 'MM-U12'],
    forloep: [paaberoper, krever300],
    forventet: [
      { spoersmaal: 'Er partene enige om noe 1. mai?', svar: 'nei' },
      { spoersmaal: 'Hva venter saken på?', svar: 'byggherrens svar på forholdet og på 300 000 kr' },
      { spoersmaal: 'Sier løsningen at byggherren har tapt innsigelsene?', svar: 'nei, den kan minne om regelen, men konkluderer ikke' },
    ],
  },
  {
    id: 'S16',
    setning: 'Et nytt krav erstatter det gamle. Det legges ikke til.',
    reaksjon: 'BH: «Krever han 350 000 eller 650 000?»',
    kilde: ['KA-02', 'KA-07', 'KA-U88 punkt 8'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier ja til forholdet, og 200 000 kr'),
      TE('2027-02-10', 'krever 350 000 kr i stedet'),
    ],
    forventet: [
      { spoersmaal: 'Hva krever totalentreprenøren?', svar: '350 000 kr' },
      { spoersmaal: 'Hva venter saken på?', svar: 'byggherrens svar på 350 000 kr' },
      { spoersmaal: 'Kan totalentreprenøren nå godta de 200 000 fra 1. februar?', svar: 'nei, svaret gjaldt det forrige kravet' },
    ],
  },
  {
    id: 'S17',
    setning: 'Det partene er blitt enige om, forsvinner ikke fordi én av dem ombestemmer seg.',
    reaksjon: 'Begge: «Vi ble enige 10. februar. Det må i det minste stå der.»',
    kilde: ['KA-04', 'MM-U50', 'MM-U34'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sier ja til forholdet, og 200 000 kr'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
      TE('2027-03-01', 'krever 350 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Vises enigheten om 200 000 kr?', svar: 'ja' },
      { spoersmaal: 'Vises det nye kravet på 350 000 kr?', svar: 'ja, og det venter på svar' },
      { spoersmaal: 'Sier løsningen hvem som har rett?', svar: 'nei' },
    ],
  },
  {
    id: 'S18',
    setning: 'Trekker totalentreprenøren kravet på penger, står forholdet og dagene.',
    reaksjon: 'TE: «Jeg droppet pengene, ikke fristen.»',
    kilde: ['KA-26', 'HF-U35 punkt 1 og 2', 'EO-25'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier ja til forholdet'),
      TE('2027-02-10', 'trekker kravet på 300 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Hva står av kravet på penger?', svar: 'ingenting, det er trukket' },
      { spoersmaal: 'Er partene enige om forholdet?', svar: 'ja' },
      { spoersmaal: 'Hva venter saken på?', svar: 'byggherrens svar på 20 dager' },
    ],
  },
  {
    id: 'S19',
    setning: 'Trekker totalentreprenøren hele forholdet, faller pengene og dagene med.',
    reaksjon: 'BH: «Da er saken død. Hvorfor står det at jeg må svare?»',
    kilde: ['GR-10', 'GR-11', 'OV-U144 punkt 2'],
    forloep: [
      paaberoper, krever300, krever20,
      BH('2027-02-01', 'sier nei til forholdet, og 200 000 kr og 10 dager subsidiært'),
      TE('2027-02-10', 'trekker påberopelsen av forholdet'),
    ],
    forventet: [
      { spoersmaal: 'Hva står av kravene?', svar: 'ingenting' },
      { spoersmaal: 'Hva venter saken på?', svar: 'ingen' },
      { spoersmaal: 'Er saken avsluttet?', svar: 'ja' },
    ],
  },
  {
    id: 'S20',
    setning: 'Frafaller byggherren pålegget, skal arbeidet som alt er utført, gjøres opp. Frafall er ikke et nei.',
    reaksjon: 'TE: «Jeg har gravd i to uker på ordre. Det skal jeg ha betalt for.»',
    kilde: ['GR-14', 'NS 8407 punkt 32.3 første ledd c', 'GR-U34 punkt 12'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'frafaller pålegget, og godkjenner 120 000 kr for det som er utført'),
    ],
    forventet: [
      { spoersmaal: 'Er 120 000 kr subsidiært?', svar: 'nei' },
      { spoersmaal: 'Er forholdet fortsatt omtvistet?', svar: 'nei' },
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'nei, 300 000 krevd og 120 000 godkjent' },
    ],
  },
  {
    id: 'S21',
    setning: 'En endringsordre er byggherrens ord. Beløpet i den er ikke avtalt fordi den er sendt.',
    reaksjon: 'TE: «At du skrev 250 000 i endringsordren, betyr ikke at jeg er enig.»',
    kilde: ['EO-U49 punkt 17 og 21', 'EO-27', 'EO-29'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sender en endringsordre som omfatter saken, med 250 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Er partene enige om beløpet?', svar: 'nei' },
      { spoersmaal: 'Hva står i endringsordren?', svar: '250 000 kr' },
      { spoersmaal: 'Er det avklart at det er en endring?', svar: 'ja' },
      { spoersmaal: 'Hva kan totalentreprenøren gjøre?', svar: 'godta beløpet, eller bestride det i en ny sak' },
    ],
  },
  {
    id: 'S22',
    setning: 'Samme jobb telles én gang: endringsordren og kravet den svarer på, legges ikke sammen.',
    reaksjon: 'BH: «Prosjektet er ikke 700 000 dyrere. Det er 250 000, og de er uenige om 150 000.»',
    kilde: ['EO-32', 'EO-30', 'EO-U64', 'EO-U59'],
    forloep: [
      paaberoper, krever300,
      BH('2027-02-01', 'sender en endringsordre som omfatter saken, med 250 000 kr'),
      TE('2027-02-15', 'bestrider beløpet i endringsordren i en ny sak og krever 400 000 kr'),
    ],
    forventet: [
      { spoersmaal: 'Hva er summen av endringsordrene?', svar: '250 000 kr' },
      { spoersmaal: 'Hva er partene uenige om?', svar: '150 000 kr' },
      { spoersmaal: 'Hva står til de blir enige?', svar: '250 000 kr' },
    ],
  },
  {
    id: 'S23',
    setning: 'Får totalentreprenøren nei til dager, kan han forsere for de dagene han ikke fikk. Godtar han avslaget, kan han ikke det.',
    reaksjon: 'TE: «Enten får jeg dagene, eller så må dere betale for at jeg tar dem igjen.»',
    kilde: ['NS 8407 punkt 33.8', 'FO-U10 punkt 1 og 9'],
    forloep: [
      paaberoper, krever20,
      BH('2027-02-01', 'sier nei til forholdet, og 20 dager subsidiært'),
    ],
    forventet: [
      { spoersmaal: 'Hvor mange dager kan totalentreprenøren forsere for?', svar: '20, fordi subsidiære dager ikke er gitt' },
      { spoersmaal: 'Og hvis svaret var ja til forholdet og 5 dager?', svar: '15' },
      { spoersmaal: 'Og etter at totalentreprenøren har godtatt de 5 dagene?', svar: '0' },
    ],
  },
  {
    id: 'S24',
    setning: 'Subsidiære dager flytter ikke fristen, og dagmulkten løper fra den gamle.',
    reaksjon: 'BH: «Jeg har ikke gitt noen fristforlengelse. Fristen er 1. juni.»',
    kilde: ['GR-U39 (alternativ A)', 'GFK-U29', 'NS 8407 punkt 40'],
    forloep: [
      paaberoper, krever20,
      BH('2027-02-01', 'sier nei til forholdet, og 10 dager subsidiært'),
    ],
    forventet: [
      { spoersmaal: 'Hvor mange dager har byggherren forlenget fristen med?', svar: '0' },
      { spoersmaal: 'Er partene enige om noen dager?', svar: 'nei' },
    ],
  },
  {
    id: 'S25',
    setning: 'Hver post i kravet får sitt svar. Ja til én post er ikke ja til den neste.',
    reaksjon: 'BH: «Grunnarbeidet er greit. Kranen betaler jeg ikke for.»',
    kilde: ['KA-56', 'KA-U59', 'KA-U88 punkt 1'],
    forloep: [
      paaberoper,
      TE('2027-01-20', 'krever 200 000 kr for grunnarbeid og 100 000 kr for kran'),
      BH('2027-02-01', 'sier ja til forholdet, 200 000 kr for grunnarbeid og 0 kr for kran'),
    ],
    forventet: [
      { spoersmaal: 'Hva har byggherren sagt ja til å betale?', svar: '200 000 kr' },
      { spoersmaal: 'Hva er partene uenige om?', svar: 'kranen, 100 000 kr' },
      { spoersmaal: 'Er grunnarbeidet subsidiært eller betinget?', svar: 'nei' },
    ],
  },
];

/** Lagt til etter at modellen var lest: S26 fordi en innlagt feil ikke ble fanget, S27 fra lesingen av reglene (KA-57), og S28 fra bevis-sakene uten plass i modellen (33.1). */
export const TILLEGG: Setning[] = [
  {
    id: 'S26',
    setning: 'Sier byggherren et nytt beløp etter at det forrige er godtatt, er ikke det nye godtatt.',
    reaksjon: 'TE: «Jeg godtok 200 000, ikke 100 000.»',
    kilde: ['KA-U88 punkt 13', 'MM-U50', 'HF-U36 punkt 8'],
    forloep: [
      paaberoper,
      krever300,
      BH('2027-02-01', 'sier ja til forholdet, og 200 000 kr'),
      TE('2027-02-10', 'godtar beløpet på 200 000 kr'),
      BH('2027-03-01', 'svarer 100 000 kr'),
    ],
    forventet: [{ spoersmaal: 'Er partene enige om 100 000 kr?', svar: 'nei' }],
  },
  {
    id: 'S27',
    setning: 'Dager for to frister legges ikke sammen.',
    reaksjon: 'BH: «20 dager på sluttfristen og 10 på delfristen er ikke 30 dager.»',
    kilde: ['KA-57', 'VS-U88 (KA-U74)'],
    forloep: [
      paaberoper,
      TE('2027-01-22', 'krever 20 dager på sluttfristen og 10 dager på delfristen'),
      BH('2027-02-01', 'sier ja til forholdet og til dagene'),
    ],
    forventet: [{ spoersmaal: 'Hvor mange dager er partene enige om?', svar: '20 for sluttfristen og 10 for delfristen' }],
  },
  {
    id: 'S28',
    setning: 'Byggherren kan si 0 dager fordi arbeidet ikke ble forsinket, og et antall dager hvis det likevel ble det.',
    reaksjon: 'BH: «Det forsinket dere ikke. Og om det gjorde det, var det høyst 10 dager.»',
    kilde: ['NS 8407 punkt 33.1', 'VS-U88 punkt 17', 'EO-26', 'KA-U88 punkt 7'],
    forloep: [
      paaberoper,
      krever20,
      BH('2027-02-01', 'sier ja til forholdet, men 0 dager fordi fremdriften ikke ble hindret, subsidiært 10 dager'),
      TE('2027-02-10', 'godtar svaret'),
    ],
    forventet: [
      { spoersmaal: 'Hvor mange dager har byggherren gitt før svaret godtas?', svar: '0, og 10 subsidiært' },
      { spoersmaal: 'Hvor mange dager er partene enige om etterpå?', svar: '0' },
    ],
  },
];
