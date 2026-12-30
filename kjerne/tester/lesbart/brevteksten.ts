/**
 * Radene i `LESBART` for området: brevteksten (`frosset/brevtekst.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

const VARSEL_I_DOKUMENT = 'frosset/brevdeler.ts:varselIDokument';
const BREVET_VISER_TIL = 'frosset/brevtekst.ts:brevetViserTil';
const DET_DEN_FOERER_TIL = 'frosset/brevtekst.ts:detDenFoererTil';
const UTSAGNSTEKST = 'frosset/brevtekst.ts:utsagnstekst';
const MED_ARBEIDET = 'frosset/varselendringstekst.ts:varselendringstekst.medArbeidet';
const OMTALT = 'frosset/varselendringstekst.ts:varselendringstekst.omtalt';
const OM_VARSELET_I_SVARET = 'spor/forhold/tekst.ts:omVarseletISvaret';

export const BREVTEKSTEN: Lesbar[] = [
  // Brevteksten (frosset/brevtekst.ts, LV-U2, LV-U3, #369). Leses bare når brevet skrives.
  [
    'Dokumentdata',
    'rad',
    'brevtekst brevtittel brevnummer merking deres_ref tittelopplysninger traadtittel',
    [
      'format/leser.ts:lesDokument',
      'format/leser.ts:kontrollerTittelopplysningene',
      'format/leser.ts:lesInnholdet',
      'format/leser.ts:kontrollerBrevfeltene',
    ],
  ],
  [
    'Avsnitt',
    'brevtekst',
    'gjelder',
    ['format/leser.ts', 'frosset/brevdeler.ts', 'kommandoer/handlinger.ts:harForbehold'],
  ],
  ['Avsnitt', 'brevtekst', 'laast utdypning', ['frosset/brevtekst.ts']],
  // LV-U70: leseren prøver at hvert element har ett avsnitt, eller ett per punkt, og at
  // overskriften står først i den låste delen. Teksten lager punktene.
  ['Avsnitt', 'brevtekst', 'laast punkt overskrift poster', ['format/leser.ts']],
  // MM-U57: den frosne inndelingen av tittelen og avsnittene.
  ['Tittelopplysninger', 'brevtekst', 'sak', ['format/leser.ts:kontrollerBrevfeltene']],
  ['Tittelopplysninger', 'brevtekst', 'paaberopt_forhold', ['format/brevet.ts:avvikITittelen']],
  ['Forholdet', 'brevtekst', 'kode', ['frosset/brevtittel.ts:lagBrevetsTitler']],
  [
    'Avsnitt',
    'brevtekst',
    'oppbygning',
    [
      'format/leser.ts',
      'format/brevet.ts',
      'frosset/tekst.ts',
      'frosset/brevtekst.ts:deleneTilGjengivelse',
      'kommandoer/skriving.ts:frysBrevdelene',
    ],
  ],
  ['Avsnittsoppbygning', 'brevtekst', 'art', ['format/brevet.ts']],
  [
    'Avsnittsoppbygning',
    'brevtekst',
    'rader',
    ['format/leser.ts', 'format/brevet.ts', 'frosset/brevtekst.ts:deleneTilGjengivelse'],
  ],
  ['Avsnittsoppbygning', 'brevtekst', 'deler', ['format/brevet.ts']],
  ['Avsnittsdel', 'brevtekst', 'art', ['format/brevet.ts']],
  [
    'Avsnittsdel',
    'brevtekst',
    'tekst etikett betegnelse fortsettelse',
    ['format/brevet.ts:tekstenIDelen'],
  ],
  [
    'format/brevet.ts',
    'brevtekst',
    'laastMedOppbygning',
    ['format/leser.ts:avvikIOppbygningen', 'frosset/brevtekst.ts'],
  ],
  // LV-U71: utdypningen per punkt kopieres til teksten under punktet.
  ['Utdypning', 'brevtekst', 'utdypning utdypninger forbehold', ['frosset/brevtekst.ts']],
  // Stedet i brevteksten en avvisning for tegnene viser til (`avsnittsnavn`).
  ['Avsnitt', 'brevtekst', 'gjelder punkt overskrift', ['kommandoer/skriving.ts:avsnittsnavn']],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'UtdypningUtenPunkt',
    ['frosset/brevtekst.ts', 'kommandoer/skriving.ts:skriv'],
  ],
  ['Journalrad.data', 'rad', 'sakstittel', ['format/leser.ts']],
  // #801, #1138: skriv kontrollerer tegnene i sakstittelen og filnavnene i brevet.
  [
    'Domenehendelse',
    'brevtekst',
    'tittel',
    ['kommandoer/skriving.ts:brevtekstFor', 'kommandoer/skriving.ts:skriv'],
  ],
  // Utdypningen kopieres til teksten. Kontrollene leser bare om den finnes (A6 i
  // paragrafmatrisen, KA-U31–KA-U34 (opphevet av KA-U46), GR-U15).
  ['Svarutkast', 'kommando', 'utdypning', ['kommandoer/skriving.ts:svar']],
  // KA-U46 punkt 3 og KA-U47: kontrollen leser bare om punktet om forholdet har en begrunnelse.
  [
    'Svarutkast',
    'kommando',
    'utdypninger utdypninger.*',
    ['kommandoer/skriving.ts:svar', 'spor/forhold/kommando.ts:begrunnelseIForholdet'],
  ],
  ['Kommando', 'kommando', 'utdypninger', ['kommandoer/skriving.ts:dokument']],
  // KA-U82, LV-U74: forbeholdet i kravet står i brevteksten og leses ikke av noen regel.
  ['Kommando', 'kommando', 'forbehold', ['kommandoer/skriving.ts:dokument']],
  [
    'Kommando',
    'kommando',
    'utdypning',
    ['kommandoer/skriving.ts:dokument', 'kommandoer/nyttelast.ts:kravetsUtdypning'],
  ],
  // MM-U58: bare sammenlikningen leser brevet klienten viste.
  [
    'ForhaandsvistBrev',
    'kommando',
    'brevtittel brevhode merking deres_ref brevtekst rammetekst ledetekster',
    ['kommandoer/skriving.ts:tekstavvik'],
  ],
  ['kommandoer/kommando.ts', 'skjema', 'BREVFELTENE', ['kommandoer/skriving.ts:skriv']],
  [
    'Journalrad.data',
    'rad',
    'brevtittel merking deres_ref',
    ['kommandoer/skriving.ts:forhaandsvistBrev'],
  ],
  // LV-U88: Hodet leses som frosne opplysninger, av leseren og til brevkontrollen.
  [
    'format/format.ts',
    'skjema',
    'BREVHODE',
    ['format/leser.ts:brevhodeI', 'kommandoer/kommando.ts'],
  ],
  [
    'Journalrad.data',
    'rad',
    'brevhode',
    ['format/leser.ts:brevhodeI', 'format/leser.ts:manglerBrevhode'],
  ],
  [
    'Dokumentdata',
    'rad',
    'brevhode',
    ['format/leser.ts:lesInnholdet', 'format/leser.ts:kontrollerBrevfeltene'],
  ],
  ['format/leser.ts', 'rad', 'brevhodeI', ['kommandoer/skriving.ts:forhaandsvistBrev']],
  ['Kontekst', 'kontekst', 'brevhode', ['kommandoer/skriving.ts:frysBrevdelene']],
  [
    'Brevhode',
    'brevtekst',
    'prosjektnavn kontraktsnavn websak_saksnummer avsender mottaker kopi',
    ['kommandoer/skriving.ts:frysBrevhode', 'kommandoer/skriving.ts:avvikIBrevhodet'],
  ],
  [
    'Brevhode',
    'brevtekst',
    'avsender.navn avsender.organisasjon mottaker.navn mottaker.stilling mottaker.organisasjon',
    ['kommandoer/skriving.ts:avvikIBrevhodet'],
  ],
  ['Kopimottaker', 'brevtekst', 'navn organisasjon', ['kommandoer/skriving.ts:avvikIBrevhodet']],
  // LV-U103: opplysningene om avsenderen fryses med hodet, og leseren kontrollerer formatet.
  [
    'Brevhode',
    'brevtekst',
    'avsender avsender.opplysninger',
    [
      'format/leser.ts:kontrollerBrevfeltene',
      'kommandoer/skriving.ts:frysBrevhode',
      'kommandoer/skriving.ts:avvikIBrevhodet',
    ],
  ],
  [
    'Brevhode',
    'brevtekst',
    'avsender.navn avsender.organisasjon',
    ['kommandoer/skriving.ts:frysBrevhode'],
  ],
  [
    'Partsopplysninger',
    'brevtekst',
    'organisasjonsnummer organisasjonsform epost telefon',
    ['kommandoer/skriving.ts:frysOpplysningene'],
  ],
  [
    'UfullstendigeOpplysninger',
    'brevtekst',
    'forretningsadresse postadresse',
    ['kommandoer/skriving.ts:frysOpplysningene'],
  ],
  ['Adresse', 'brevtekst', 'adresse postnummer poststed', ['kommandoer/skriving.ts:adressen']],
  // LV-U102, LV-U103: postadressen i bunnteksten, fra det frosne hodet.
  [
    'Brevhode',
    'brevtekst',
    'avsender avsender.opplysninger',
    ['frosset/brevhode.ts:postadresselinjer'],
  ],
  ['Partsopplysninger', 'brevtekst', 'postadresse', ['frosset/brevhode.ts:postadresselinjer']],
  [
    'Adresse',
    'brevtekst',
    'adresse postnummer poststed',
    ['frosset/brevhode.ts:postadresselinjer'],
  ],
  // LV-U100: ordene rundt brevteksten fryses med brevet, og leseren kontrollerer formen.
  [
    'format/format.ts',
    'skjema',
    'RAMMETEKST',
    ['format/leser.ts:rammetekstI', 'kommandoer/kommando.ts'],
  ],
  // MM-U58: brevkontrollen sammenlikner ordene rundt brevteksten med det avsenderen så.
  ['format/leser.ts', 'rad', 'rammetekstI', ['kommandoer/skriving.ts:forhaandsvistBrev']],
  ['Avsnitt', 'brevtekst', 'ledetekst', ['kommandoer/skriving.ts:forhaandsvistBrev']],
  [
    'Rammetekst',
    'brevtekst',
    'avsender mottaker deres vaar dato prosjekt hilsen underskrift kopi',
    ['kommandoer/skriving.ts:avvikIRammeteksten'],
  ],
  ['Hodelinje', 'brevtekst', 'tekst dempet', ['kommandoer/skriving.ts:likeHodelinjer']],
  [
    'Referansefelt',
    'brevtekst',
    'etikett verdier',
    ['kommandoer/skriving.ts:likeReferansefelt', 'kommandoer/skriving.ts:avvikIRammeteksten'],
  ],
  [
    'Journalrad.data',
    'rad',
    'rammetekst',
    ['format/leser.ts:rammetekstI', 'format/leser.ts:kontrollerBrevteksten'],
  ],
  [
    'Dokumentdata',
    'rad',
    'rammetekst',
    ['format/leser.ts:lesInnholdet', 'format/leser.ts:kontrollerBrevfeltene'],
  ],
  ['frosset/brevhode.ts', 'brevtekst', 'rammetekst', ['kommandoer/skriving.ts:frysBrevdelene']],
  [
    'Brevhodefeltene',
    'brevtekst',
    'avsender mottaker deres vaar',
    ['frosset/brevhode.ts:rammetekst'],
  ],
  [
    'Brevhode',
    'brevtekst',
    'avsender avsender.navn prosjektnavn',
    ['frosset/brevhode.ts:rammetekst'],
  ],
  // LV-U90, LV-U91: partene og referansene i hodet, som PDF-en og visningen leser (#2763).
  [
    'Brevhode',
    'brevtekst',
    'websak_saksnummer avsender mottaker avsender.organisasjon mottaker.navn mottaker.organisasjon',
    ['frosset/brevhode.ts:brevhodefeltene'],
  ],
  // #864: brevteksten i en lagret rad leses ett sted, med formen i formatet.
  [
    'Journalrad.data',
    'rad',
    'brevtekst',
    ['format/leser.ts:brevtekstI', 'format/leser.ts:manglerBrevhode'],
  ],
  ['format/format.ts', 'skjema', 'BREVTEKST', ['format/leser.ts:brevtekstI']],
  [
    'format/leser.ts',
    'rad',
    'brevtekstI',
    ['kommandoer/skriving.ts:laastTekst', 'kommandoer/skriving.ts:forhaandsvistBrev'],
  ],
  ['Avsnitt', 'brevtekst', 'laast', ['kommandoer/skriving.ts:laastTekstIAvsnittene']],
  [
    'frosset/brevtekst.ts',
    'brevtekst',
    'lagBrevtekst lagDeresRef forbeholdetBestrider',
    ['kommandoer/skriving.ts:brevtekstFor'],
  ],
  ['frosset/brevdeler.ts', 'brevtekst', 'BrevetAvvises', ['kommandoer/skriving.ts:skriv']],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'KanIkkeUttrykkes',
    ['kommandoer/skriving.ts:brevtekstFor'],
  ],
  // MM-U57, #1533: leseren kontrollerer tittelopplysningene mot innholdet i brevet.
  ['format/brevet.ts', 'brevtekst', 'avvikITittelen', ['format/leser.ts:kontrollerBrevfeltene']],
  ['frosset/brevtittel.ts', 'brevtekst', 'lagBrevetsTitler', ['kommandoer/skriving.ts']],
  // #1635, U-3 i BF-50: hva rettingen retter, og sporet til kravet trekket gjelder.
  ['Tittelsoppslag', 'relasjon', 'trukket', ['frosset/brevtittel.ts']],
  // MM-U47, designdelen: innlegget har tittelen parten skrev (`leser.ts`).
  [
    'format/brevet.ts',
    'brevtekst',
    'erInnlegg',
    ['format/leser.ts:kontrollerUtsagnene', 'format/leser.ts:kontrollerBrevfeltene'],
  ],
  [
    'UTSAGNSTITTEL',
    'brevtekst',
    'aksept trekk trekkAvForholdet kunnskapsdato foresporsel foresporselssvar',
    ['frosset/brevtittel.ts'],
  ],
  // LV-U80, LV-U81: det svaret gjelder, i tittelen, overskriften på svaret og forbeholdet.
  ['DetSvaretGjelder', 'brevtekst', 'tittel', ['frosset/brevtittel.ts']],
  ['DetSvaretGjelder', 'brevtekst', 'del', ['frosset/brevtekst.ts']],
  [
    'frosset/brevtittel.ts',
    'brevtekst',
    'iBrevetsRekkefoelge svaretGjelder',
    ['frosset/brevtekst.ts'],
  ],
  // LV-U44, LV-U45: brevets nummer i saken, det neste etter det høyeste.
  ['Dokument', 'brevtekst', 'brevnummer', ['kommandoer/skriving.ts:nesteBrevnummer']],
  // LV-U49, U-2 i BF-07: Deres ref. står i rekkefølgen etter brevnummeret.
  ['Dokument', 'brevtekst', 'brevnummer', [BREVET_VISER_TIL]],
  [
    'kommandoer/skriving.ts:brevtekstFor',
    'brevtekst',
    'tekst titler deresRef',
    ['kommandoer/skriving.ts:skriv'],
  ],
  ['BrevetAvvises', 'brevtekst', 'regel', ['kommandoer/skriving.ts:skriv']],
  ['format/brevet.ts', 'brevtekst', 'FORBEHOLDET', ['frosset/brevtekst.ts', 'frosset/tekst.ts']],
  // LV-U81: forbeholdet i et svar kan stå i punktet «Forbehold» sist i brevet.
  ['format/brevet.ts', 'brevtekst', 'FORBEHOLDET', ['format/leser.ts']],
  // U-6 i BF-37: punktet for hvert varsel i et brev med flere varsler, som leseren godtar.
  ['format/brevet.ts', 'brevtekst', 'VARSELPUNKTET', ['format/leser.ts']],
  // #2145: punktet med forholdet i svaret på vederlaget og fristen har ingen begrunnelse.
  ['frosset/tekst.ts', 'brevtekst', 'FORHOLDET', ['spor/frist/tekst.ts', 'spor/vederlag/tekst.ts']],
  // Svaret 16.11 i #1997: leseren kontrollerer nøklene i punktet med tabellen.
  // og i vederlagskravet etter LV-U97 punkt 6.
  ['format/brevet.ts', 'brevtekst', 'OVERSIKTEN', ['format/leser.ts']],
  [
    'Avsnitt',
    'brevtekst',
    'overskrift',
    ['format/brevet.ts:laastMedOppbygning', 'frosset/brevtekst.ts:deleneTilGjengivelse'],
  ],
  // Svaret 16.11 i #2049: hardt mellomrom etter «punkt», «pkt.» og «kl.» i brevet.
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'medHardeMellomrom',
    ['frosset/brevtekst.ts', 'frosset/brevtittel.ts'],
  ],
  // V4 og V11 i brevform C: partens tekst under et punkt, med ledeteksten, i visningen og PDF-en.
  // Ledeteksten fryses med punktet (LV-U100), og gjengivelsen leser den frosne.
  ['Avsnitt', 'brevtekst', 'laast punkt overskrift utdypning', ['frosset/tekst.ts:ledeteksten']],
  ['Avsnitt', 'brevtekst', 'punkt utdypning ledetekst', ['frosset/tekst.ts:partensTekst']],
  ['Avsnitt', 'brevtekst', 'ledetekst', ['format/leser.ts:avvikIOppbygningen']],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'LEDETEKSTEN_FOR_BEGRUNNELSEN',
    ['frosset/tekst.ts:ledeteksten'],
  ],
  ['frosset/tekst.ts', 'brevtekst', 'medLedeteksten', ['kommandoer/skriving.ts:frysBrevdelene']],
  ['frosset/tekst.ts', 'brevtekst', 'partensTekst', ['frosset/brevtekst.ts:deleneTilGjengivelse']],
  ['Partstekst', 'brevtekst', 'partstekst ledetekst', ['frosset/brevtekst.ts:gjengi']],
  ['frosset/ordlyd.ts', 'brevtekst', 'dager', ['spor/frist/ordlyd.ts']],
  [
    'spor/frist/ordlyd.ts',
    'brevtekst',
    'FRISTKRAVETS_ORDLYD FRISTSVARETS_ORDLYD fristMedDager',
    ['spor/frist/tekst.ts'],
  ],
  ['FRISTKRAVETS_ORDLYD', 'brevtekst', 'kravetOm fristene', ['spor/frist/tekst.ts']],
  [
    'FRISTSVARETS_ORDLYD',
    'brevtekst',
    'varseletISvaret svaretGjelder forholdet varselet forespoerselssvaret hindringen spesifiseringen dagene enigI',
    ['spor/frist/tekst.ts'],
  ],
  ['frosset/tekst.ts', 'brevtekst', 'kroner', ['frosset/brevdeler.ts']],
  // OV-U79, LV-U45: typen korrespondanse i omtalen i brevet, med ordene skjemaet og visningen
  // deler (#807).
  ['KORRESPONDANSETYPEN', 'brevtekst', 'ubestemt', ['frosset/ordlyd.ts']],
  // Oppslaget i sporet for en rolle, og virkningen av et standpunkt (#1783).
  [
    'frosset/byggeklosser.ts',
    'frosset',
    'iSporet',
    [
      'frosset/brevtekst.ts',
      'frosset/utregning.ts',
      'kommandoer/forutsetninger.ts',
      'kommandoer/kommando.ts',
      'kommandoer/nyttelast.ts',
      'kommandoer/skriving.ts',
      'utledning/kontroller.ts',
    ],
  ],
  // Teksten i sporene, som brevteksten og linjen slår opp (#1783).
  ['Sporsbrevtekst', 'brevtekst', 'svaretGjelder varseletISvaret', ['frosset/brevtekst.ts']],
  [
    'spor/vederlag/ordlyd.ts:medHjemmelen',
    'brevtekst',
    'varselet hjemmel',
    ['spor/vederlag/ordlyd.ts'],
  ],
  [
    'PostenIOversikten',
    'brevtekst',
    'post kravpost navn oppgjoersform krevd',
    ['spor/vederlag/tekst.ts'],
  ],
  ['Kravsporsbrevtekst', 'brevtekst', 'enigI kravetOm trukket', ['frosset/brevtekst.ts']],
  ['spor/vederlag/tekst.ts', 'brevtekst', 'BREVTEKSTEN_I_VEDERLAGET', ['frosset/brevtekst.ts']],
  [
    'spor/vederlag/ordlyd.ts',
    'brevtekst',
    'VEDERLAGSKRAVETS_ORDLYD VEDERLAGSSVARETS_ORDLYD',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSKRAVETS_ORDLYD',
    'brevtekst',
    'kravetOm postbeloep kravetsBeloep',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSSVARETS_ORDLYD',
    'brevtekst',
    'svaretGjelder forholdet varselet kravpostoverskrift enigI varseletISvaret tilbudKrevesICellen',
    ['spor/vederlag/tekst.ts'],
  ],
  ['spor/frist/tekst.ts', 'brevtekst', 'BREVTEKSTEN_I_FRISTEN', ['frosset/brevtekst.ts']],
  ['spor/forhold/tekst.ts', 'brevtekst', 'BREVTEKSTEN_I_FORHOLDET', ['frosset/brevtekst.ts']],
  // Byggeklossene i brevteksten (#1783).
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'Journalen KanIkkeUttrykkes eksMva kravpostenI norskDato tidligere',
    ['frosset/brevtekst.ts', 'spor/vederlag/tekst.ts', 'spor/frist/tekst.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'punktum', ['spor/vederlag/tekst.ts']],
  ['frosset/brevdeler.ts', 'brevtekst', 'KanIkkeUttrykkes norskDato', ['spor/forhold/tekst.ts']],
  // Byggeklossene i brevteksten som teksten i sporene også bruker (#1783).
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'stor',
    [
      'frosset/brevtekst.ts',
      'frosset/brevhode.ts:brevhodefeltene',
      'spor/forhold/tekst.ts',
      'spor/frist/ordlyd.ts',
    ],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'liste', ['frosset/brevtekst.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'BREVTEKSTENS_ORDLYD', ['frosset/brevtekst.ts']],
  ['frosset/brevdeler.ts', 'brevtekst', 'BrevetAvvises', ['spor/forhold/tekst.ts']],
  ['frosset/tekst.ts', 'brevtekst', 'kroner', ['spor/vederlag/tekst.ts']],
  // A2 og LV-U4 punkt 6: svaret på påberopelsen og om sporene er subsidiære, lest av
  // utledningen før brevet, så `frosset/` ikke når utledningen (A6).
  // MM-U9, OV-U32: om tallet i gjeldende svar er subsidiært, som den gamle sakslisten leser til #1545 (#1050).
  ['Sporutledning', 'predikat', 'subsidiaer', ['kommandoer/skriving.ts:brevtekstFor']],
  // GR-U26: forbeholdet for ubesvart forhold skrives ikke når forholdet er avklart ved frafall.
  ['Saken', 'brevtekst', 'sakskode tittel subsidiaer', ['frosset/brevtekst.ts']],
  ['Saken', 'brevtekst', 'datoopplysninger', ['spor/forhold/tekst.ts']],
  ['Saken', 'relasjon', 'varsletFoer', ['spor/vederlag/tekst.ts']],
  // VS-U113: kravet varselet for kravposten ble gitt i, for innledningen i svaret bare på varselet.
  ['Saken', 'relasjon', 'varseletISvaret varseletISvaret.*', ['frosset/brevtekst.ts']],
  // BL-14, #3209: brevet varselet for kravposten står i, når svaret på kravet bestrider det.
  [
    'Saken',
    'relasjon',
    'varseletISvaret varseletISvaret.*',
    ['frosset/brevdeler.ts:varseletIEtAnnetBrev'],
  ],
  ['frosset/brevdeler.ts', 'relasjon', 'varseletIEtAnnetBrev', ['frosset/brevtekst.ts']],
  ['Saken', 'relasjon', 'paaberopelse', ['spor/vederlag/tekst.ts']],
  // LV-U56: TEs opplysninger om datoen, fra utledningen (`Datoopplysning`).
  ['Saken.datoopplysninger', 'utsagn', 'felt dato', ['spor/forhold/tekst.ts']],
  ['Saken.datoopplysninger', 'relasjon', 'dokument', ['spor/forhold/tekst.ts']],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'klarOverUtgiftene',
    [
      'frosset/brevtekst.ts',
      'kommandoer/nyttelast.ts:kunnskapsdatoEtterBrevet',
      'spor/vederlag/kommando.ts',
    ],
  ],
  ['frosset/brevdeler.ts', 'brevtekst', 'kunnskapsdatoTekst', ['spor/vederlag/tekst.ts']],
  [
    'Tekst',
    'brevtekst',
    'j saken nytt sak',
    [
      'frosset/brevdeler.ts',
      'frosset/brevtekst.ts',
      'spor/vederlag/tekst.ts',
      'spor/frist/tekst.ts',
    ],
  ],
  ['Tekst', 'brevtekst', 'j saken', ['spor/forhold/tekst.ts']],
  ['Dokument', 'relasjon', 'id registrert', ['frosset/brevtekst.ts', 'frosset/brevdeler.ts']],
  // Datoen appen registrerte brevet.
  ['Dokument', 'relasjon', 'registrert', ['format/leser.ts:registrertDato']],
  // LV-U35: partene skrives fullt ut, også i meldingen når kommandoen avvises (#1953).
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'PARTEN',
    [
      'frosset/brevhode.ts:brevhodefeltene',
      'kommandoer/forutsetninger.ts:forutsetninger',
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
    ],
  ],
  // Feltene i meldingen, listet som i brevet.
  ['frosset/ordlyd.ts', 'brevtekst', 'opplistet', ['spor/frist/ordlyd.ts']],
  // LV-U80: tittelen nevner alle kravene brevet svarer på.
  ['frosset/ordlyd.ts', 'brevtekst', 'liste', ['frosset/brevtittel.ts']],
  // Datoene i meldingen, skrevet som i brevet.
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'norskDato',
    [
      'kommandoer/nyttelast.ts:oppgittDatoEtterBrevet',
      'kommandoer/nyttelast.ts:ugyldigFrist',
      'spor/forhold/kommando.ts:datosperre',
      'spor/forhold/kommando.ts:kontrollerKorrigering',
      'kommandoer/nyttelast.ts:kunnskapsdatoEtterBrevet',
    ],
  ],
  // A4: vedleggene står i teksten, og et avsnitt kan gjelde dem.
  [
    'Dokument',
    'utsagn',
    'dokumentasjon',
    ['frosset/brevtekst.ts', 'format/leser.ts', 'frosset/brevdeler.ts'],
  ],
  ['Vedlegg', 'relasjon', 'vedlegg_id', ['frosset/brevdeler.ts']],
  // Arbeidsvalg 10 i #790: teksten lister vedleggene med filnavnet.
  ['Vedlegg', 'utsagn', 'filnavn', ['frosset/brevtekst.ts', 'kommandoer/skriving.ts:skriv']],
  // GR-U14: TEs beskrivelse siteres fra teksten i brevet kravet står i.
  // Unntaket fra «ingen regel leser teksten»: PAALEGGET_IKKE_BESKREVET leser bare om
  // utdypningen finnes (A6).
  ['Dokument', 'brevtekst', 'brevtekst', ['frosset/brevdeler.ts']],
  [
    'Krav',
    'relasjon',
    'dokument',
    [
      'frosset/brevtekst.ts',
      'frosset/brevdeler.ts',
      'spor/forhold/tekst.ts',
      'spor/vederlag/tekst.ts',
    ],
  ],
  ['Krav', 'relasjon', 'dokument', ['utledning/dagene.ts:datoenDetBleSendt']],
  [
    'Journalen',
    'brevtekst',
    'legg brev brevet dokument dokumentetTil dokumentMed dokumenter element elementer iDokument krav svar versjon',
    [
      'frosset/brevtekst.ts',
      'frosset/brevdeler.ts',
      'spor/vederlag/tekst.ts',
      'spor/frist/tekst.ts',
    ],
  ],
  ['Journalen', 'brevtekst', 'utdypning', ['spor/forhold/tekst.ts']],
  // #1711: brevtekstens egen `Element`, ikke elementet i utledningen.
  [
    'frosset/brevdeler.ts:Element',
    'brevtekst',
    'art dokument krav svar utsagn',
    ['frosset/brevtekst.ts', 'frosset/brevdeler.ts'],
  ],
  // Forholdene med navnet og hjemmelen (svaret på Q3 i #1488, LV-U43).
  ['spor/forhold/tekst.ts', 'brevtekst', 'paaberoptForhold', ['frosset/brevtittel.ts']],
  // GR-U31: koden for forholdet brevet påberoper, som tittelen og leseren bruker.
  [
    'spor/forhold/format.ts',
    'brevtekst',
    'paaberoptForholdskode',
    ['spor/forhold/tekst.ts:paaberoptForhold', 'format/brevet.ts:avvikITittelen'],
  ],
  // LV-U25: utsagnene som gir brevet en tittel, i tittelen og i leseren.
  ['format/brevet.ts', 'brevtekst', 'harUtsagnstittel', ['frosset/brevtittel.ts:tittelen']],
  ['spor/forhold/ordlyd.ts', 'brevtekst', 'paaberopelsenAv', ['frosset/brevtittel.ts']],
  [
    'spor/forhold/ordlyd.ts',
    'brevtekst',
    'FORHOLDSGRUPPENES_NAVN FORHOLDENES_NAVN FORHOLDSSVARETS_ORDLYD FORHOLDSSTANDPUNKTETS_ORDLYD',
    ['spor/forhold/tekst.ts'],
  ],
  [
    'FORHOLDSSVARETS_ORDLYD',
    'brevtekst',
    'varseletISvaret svaretGjelder paaberopelsen varseloverskrift forholdsoverskrift',
    ['spor/forhold/tekst.ts'],
  ],
  [
    'FORHOLDSSTANDPUNKTETS_ORDLYD',
    'brevtekst',
    'frafall enig_i_endring enig_31_3 avslag_endringsordre avslag',
    ['spor/forhold/tekst.ts'],
  ],
  // #2596: kodene og hjemlene står i sammensetningen, navnene i ordlyden.
  ['Hjemlene', 'brevtekst', 'gruppe forhold', ['spor/forhold/tekst.ts']],
  ['Hjemlene.forhold', 'brevtekst', 'kode hjemmel', ['spor/forhold/tekst.ts']],
  ['FORHOLDSGRUPPER', 'brevtekst', 'forhold', ['spor/forhold/tekst.ts']],
  ['Forholdet', 'brevtekst', 'kode', ['spor/forhold/tekst.ts']],
  ['Forholdet', 'brevtekst', 'navn hjemmel', ['spor/forhold/tekst.ts']],
  ['Forholdet', 'brevtekst', 'navn', ['frosset/brevtittel.ts']],
  ['spor/forhold/tekst.ts.LEDD_I_33_1', 'brevtekst', '*', ['spor/forhold/tekst.ts']],
  // LV-U76, LV-U77, LV-U49: innsigelsene forespørselen fastholder, og varslene de gjelder.
  [
    'frosset/brevtekst.ts:innsigelseneIForesporselen',
    'relasjon',
    'gjelder',
    ['frosset/brevtekst.ts'],
  ],
  // Teksten sier det brevet sier: § 32.2 for kravet og endringsordren etter GR-U12.
  ['frosset/byggeklosser.ts', 'brevtekst', 'gjelderVarslingsplikten', ['spor/forhold/tekst.ts']],
  // Den felles ordlyden i tekstlaget (#2297, MM-U58): ordene brevteksten, titlene og linjen
  // for byggherrens standpunkt settes sammen av.
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'datoMedOrd KUNNSKAPSDATOEN medEksMva OMTALEN',
    ['frosset/brevdeler.ts'],
  ],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'TITLENES_ORDLYD SVARET_GJELDER VARSLENE_I_VEDERLAGSKRAVET UTSAGNSTITTEL KRAVTITTEL',
    ['frosset/brevtittel.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'kronerAvOere', ['frosset/tekst.ts']],
  ['KUNNSKAPSDATOEN', 'brevtekst', 'oppgitt leddsetning', ['frosset/brevdeler.ts']],
  ['OMTALEN', 'brevtekst', 'medMerking registrert', ['frosset/brevdeler.ts']],
  [
    'BREVTEKSTENS_ORDLYD',
    'brevtekst',
    'sak forbeholdFor vedlegg aksept trekk korrigering kunnskapsdato innlegg',
    ['frosset/brevtekst.ts'],
  ],
  [
    'BREVTEKSTENS_ORDLYD.aksept',
    'brevtekst',
    'godtar ikkeForholdet etterFristen',
    ['frosset/brevtekst.ts'],
  ],
  ['BREVTEKSTENS_ORDLYD.trekk', 'brevtekst', 'forholdet kravet', ['frosset/brevtekst.ts']],
  [
    'BREVTEKSTENS_ORDLYD.kunnskapsdato',
    'brevtekst',
    'oppgirNaa gjelder tidligere',
    ['frosset/brevtekst.ts'],
  ],
  [
    'TITLENES_ORDLYD',
    'brevtekst',
    'medSakskode svar korrigering svarene paaberopelsen utenTittel varsler flereVarsler VARSLET VARSLET_I_SPORET',
    ['frosset/brevtittel.ts'],
  ],
  [
    'TITLENES_ORDLYD.VARSLET_I_SPORET',
    'brevtekst',
    'forhold vederlag frist',
    ['frosset/brevtittel.ts'],
  ],
  [
    'Saken',
    'relasjon',
    'innsigelseneFoer',
    ['frosset/brevdeler.ts:innsigelsenFoer', 'spor/vederlag/tekst.ts'],
  ],
  // VS-U137 punkt 11 og 12: innsigelsen brevet sier om gjelder kravposten.
  [
    'InnsigelseneISporene',
    'relasjon',
    'uavklart',
    ['frosset/brevdeler.ts:innsigelsenFoer', 'spor/vederlag/tekst.ts'],
  ],
  ['frosset/standpunkt.ts', 'relasjon', 'INGEN_INNSIGELSER', ['kommandoer/skriving.ts']],
  [
    'InnsigelseFoer',
    'relasjon',
    'gjelder hjemmel',
    [
      'frosset/brevdeler.ts:innsigelsenFoer',
      'frosset/brevdeler.ts:gjelderAnnenKravpost',
      'frosset/brevdeler.ts:gjelderAnnetVarsel',
    ],
  ],
  ['UavklartFoer', 'relasjon', 'annetVarsel', ['frosset/brevdeler.ts:gjelderAnnetVarsel']],
  ['frosset/brevdeler.ts', 'brevtekst', 'erSvarPaaVarselet erVarselet', ['frosset/brevtekst.ts']],
  // EO-U49 punkt 17, 19 og 20, BF-06: brevet med endringsordren i EO-saken.
  ['Utsagn', 'utsagn', 'beskrivelse konsekvenser', ['frosset/brevtekst.ts:endringsordretekst']],
  [
    'Konsekvenser',
    'utsagn',
    'sha kvalitet annet beskrivelse',
    ['frosset/brevtekst.ts:endringsordretekst'],
  ],
  [
    'OmfattetSak',
    'relasjon',
    'sakskode tittel paaberopelsen enigIForholdet ikkeEnEndring',
    ['frosset/brevtekst.ts:endringsordretekst'],
  ],
  // EO-U49 punkt 19 (EO-U47): den faste teksten for en sak om svikt nevner forholdet.
  [
    'spor/forhold/tekst.ts',
    'brevtekst',
    'navnetPaaForholdet',
    ['frosset/brevtekst.ts:endringsordretekst'],
  ],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'ENDRINGSORDRENS_ORD',
    ['frosset/brevtekst.ts', 'frosset/tekst.ts'],
  ],
  [
    'ENDRINGSORDRENS_ORD',
    'brevtekst',
    'tittel endringen sakene konsekvenser',
    ['frosset/brevtekst.ts', 'frosset/tekst.ts:ledeteksten'],
  ],
  ['ENDRINGSORDRENS_ORD.endringen', 'brevtekst', 'overskrift paalegg ledetekst'],
  [
    'ENDRINGSORDRENS_ORD.sakene',
    'brevtekst',
    'overskrift omfatter enigIForholdet ikkeEnEndring utenKode',
  ],
  ['ENDRINGSORDRENS_ORD.konsekvenser', 'brevtekst', 'overskrift har ingen ledetekst'],
  ['KONSEKVENSENE', 'brevtekst', 'sha kvalitet annet', ['frosset/ordlyd.ts']],
  [
    'format/brevet.ts',
    'brevtekst',
    'ENDRINGSORDREPUNKTENE',
    ['frosset/brevtekst.ts:endringsordretekst', 'frosset/tekst.ts:ledeteksten', 'format/leser.ts'],
  ],
  // EO-U49 punkt 19 og 21–24, 69–70 (#2999 del 2): postene og avslagene i brevet med endringsordren.
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'poster', ['frosset/brevtekst.ts:endringsordretekst']],
  [
    'ENDRINGSORDRENS_ORD.poster',
    'brevtekst',
    'avslag beloep fradrag frist gjengir navn omtale oppgjoer overskrift overslag svarerPaa tilbud tilbudUtenomGjengivelsen utenBeloep',
  ],
  [
    'ENDRINGSORDRENS_ORD.poster.oppgjoer',
    'brevtekst',
    'enhetspriser justert regningsarbeid tilbud',
  ],
  ['ENDRINGSORDRENS_ORD.poster.overskrift', 'brevtekst', 'frist vederlag'],
  [
    'Endringsordrepost',
    'utsagn',
    'beloep fradrag frister gjelder gjengir justert omtale oppgjoersform overslag saerskilt spor',
    ['frosset/brevtekst.ts:endringsordretekst'],
  ],
  ['Postfrist', 'utsagn', 'dager', ['frosset/brevtekst.ts:endringsordretekst']],
  ['Utsagn', 'utsagn', 'saerskilt', ['frosset/brevtekst.ts:endringsordretekst']],
  ['OmfattetSak', 'relasjon', 'enigheten kravene', ['frosset/brevtekst.ts:endringsordretekst']],
  ['OmfattetSak.enigheten', 'relasjon', 'brevet', ['frosset/brevtekst.ts:endringsordretekst']],
  [
    'Kravet',
    'relasjon',
    'betegnelse gjelder saerskilt spor',
    ['frosset/brevtekst.ts:endringsordretekst', 'frosset/brevtekst.ts:endringsordretekst.linjen'],
  ],
  [
    'frosset/brevtekst.ts:endringsordretekst',
    'relasjon',
    'enigheten k sak',
    ['frosset/brevtekst.ts:endringsordretekst', 'frosset/brevtekst.ts:endringsordretekst.linjen'],
  ],
  ['frosset/tekst.ts', 'brevtekst', 'kroner', ['frosset/brevtekst.ts:endringsordretekst']],
  ['spor/frist/format.ts', 'brevtekst', 'betegnelsen', ['frosset/brevtekst.ts:endringsordretekst']],
  // #3175: bestridelsen av utsagn i en endringsordre, erstatningen og telleregelen.
  ['BREVTEKSTENS_ORDLYD', 'brevtekst', 'bestridelse', ['spor/forhold/tekst.ts']],
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'erstatter', ['frosset/brevtekst.ts']],
  ['ENDRINGSORDRENS_ORD.erstatter', 'brevtekst', 'linje', ['frosset/brevtekst.ts']],
  ['Endringsordrepost', 'utsagn', 'id', ['frosset/brevtekst.ts']],
  ['OmtaltBestridelse', 'brevtekst', 'brevet endringsordre utsagn', ['spor/forhold/tekst.ts']],
  ['Saken', 'brevtekst', 'bestridelsen', ['spor/forhold/tekst.ts']],
  ['Utsagn', 'utsagn', 'utsagn', ['spor/forhold/tekst.ts']],
  // #3280: oppgjøret av det som er bestridt (EO-U72–EO-U75).
  ['Utsagn', 'utsagn', 'utsagn', ['frosset/brevdeler.ts']],
  ['ENDRINGSORDRENS_ORD', 'brevtekst', 'avslagetEndrerIkke', ['frosset/brevtekst.ts']],
  ['Erstatningen', 'brevtekst', 'beloepet dager saker samletFor utsagn', ['frosset/brevtekst.ts']],
  ['Oppgjoersomtaler', 'brevtekst', 'erstatning staar', ['frosset/brevtekst.ts']],
  [
    'frosset/oppgjoerstekst.ts',
    'brevtekst',
    'beloepsendringen dagendringen',
    ['frosset/brevtekst.ts'],
  ],
  ['Beloepsendringen', 'brevtekst', 'blir foer posten', ['frosset/oppgjoerstekst.ts']],
  ['Dagene', 'predikat', 'blir forskjellen frist', ['frosset/oppgjoerstekst.ts']],
  [
    'ENDRINGSORDRENS_ORD',
    'brevtekst',
    'avslagetEndrerIkke erstatter',
    ['frosset/oppgjoerstekst.ts'],
  ],
  ['ENDRINGSORDRENS_ORD.erstatter', 'brevtekst', 'post', ['frosset/oppgjoerstekst.ts']],
  ['GodkjentIPosten', 'brevtekst', 'avslaatt', ['frosset/oppgjoerstekst.ts']],
  ['KravetOmPosten', 'predikat', 'krav staar', ['frosset/oppgjoerstekst.ts']],
  [
    'OPPGJOERETS_ORD',
    'brevtekst',
    'blir etFradrag forskjellen fradraget fristforlengelsen kilden posten samletFor sammeFradrag uendret',
    ['frosset/oppgjoerstekst.ts'],
  ],
  ['OPPGJOERETS_ORD.kilden', 'brevtekst', 'krav svar', ['frosset/oppgjoerstekst.ts']],
  ['StaaendePost', 'frosset', 'endringsordre navn', ['frosset/oppgjoerstekst.ts']],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'ENDRINGSORDRENS_ORD OPPGJOERETS_ORD dager kronerAvOere liste',
    ['frosset/oppgjoerstekst.ts'],
  ],
  ['spor/frist/format.ts', 'brevtekst', 'betegnelsen', ['frosset/oppgjoerstekst.ts']],
  ['spor/frist/ordlyd.ts', 'brevtekst', 'fristMedDager', ['frosset/oppgjoerstekst.ts']],
  ['Journalen', 'brevtekst', 'bestridt', ['spor/frist/tekst.ts']],
  ['spor/frist/format.ts', 'frosset svar', 'dagsvarene', ['spor/frist/tekst.ts']],
  ['Journalen', 'brevtekst', 'bestridt', ['spor/vederlag/tekst.ts']],
  ['spor/vederlag/format.ts', 'utsagn', 'krevdIVederlaget', ['spor/vederlag/tekst.ts']],
  [
    'frosset/oppgjoerstekst.ts',
    'brevtekst',
    'endringsteksten staarSomFoer',
    ['spor/frist/tekst.ts'],
  ],
  [
    'frosset/oppgjoerstekst.ts',
    'brevtekst',
    'endringsteksten omtalenAvPosten posteneEtterSvaret',
    ['spor/vederlag/tekst.ts'],
  ],
  ['Oppgjoersendring', 'predikat', 'blir foer spor staar', ['frosset/oppgjoerstekst.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'posteneBlir vederlagskravetPerPost',
    ['frosset/oppgjoerstekst.ts'],
  ],
  ['utledning/oppgjoeret.ts', 'predikat', 'dageneBlir dageneEtterSvaret', ['spor/frist/tekst.ts']],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'bestridtAvKravet gruppen posteneBlir somStaar',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'utledning/oppgjoeret.ts:dageneEtterSvaret',
    'predikat',
    'endringer staar',
    ['spor/frist/tekst.ts'],
  ],
  ['VEDERLAGET_I_BLANKETTEN', 'brevtekst', 'gjelderPosten', ['spor/vederlag/tekst.ts']],
  // VS-U146 punkt 11: det korte brevet om varselet, og LV-U119: en ny versjon nevner den forrige.
  [
    'UTSAGNSTITTEL',
    'brevtekst',
    'bytte_av_varsel retting_av_varseldato',
    ['frosset/brevtekst.ts', 'frosset/brevtittel.ts'],
  ],
  ['BREVTEKSTENS_ORDLYD', 'brevtekst', 'gjaldtNoeAnnet', ['frosset/brevtekst.ts']],
  [
    'FORHOLDET_I_BLANKETTEN',
    'brevtekst',
    'kreverEndringsordreEtterVarsel erVarselet byggerPaa viserTil nyVersjonAv',
    ['spor/forhold/tekst.ts'],
  ],
  // FM-77, VS-U146 punkt 12, 19 og 20: hva aksepten og trekket fører til, i brevet.
  [
    'BREVTEKSTENS_ORDLYD.aksept',
    'brevtekst',
    'kravet innsigelsen fallerBort avsluttet aapen',
    ['frosset/brevtekst.ts'],
  ],
  ['BREVTEKSTENS_ORDLYD.trekk', 'brevtekst', 'bareForholdet', ['frosset/brevtekst.ts']],
  // GR-U46: en ny godkjenning viser til endringsordren som står.
  ['spor/forhold/tekst.ts', 'brevtekst', 'endringsordrenISaken', ['frosset/brevtekst.ts']],
  ['Forholdsordene', 'frosset', 'endringsordrenStaar', ['spor/forhold/tekst.ts']],
  ['FORHOLDET_I_BLANKETTEN', 'brevtekst', 'endringsordrenStaar', ['spor/forhold/tekst.ts']],
  // VS-U146 punkt 14 og VS-U167: ordene for innsigelsen om varselet, frafallet av den og fastholdelsen.
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'FEILET_VED_VARSELET',
    ['spor/forhold/kommando.ts:begrunnelseIForholdet', 'spor/forhold/ordlyd.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'feiletVedVarselet', ['spor/forhold/ordlyd.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'BLANKETTENS_ORDLYD', ['spor/forhold/tekst.ts']],
  ['spor/forhold/ordlyd.ts:?', 'brevtekst', 'gjelder mente', ['spor/forhold/ordlyd.ts']],
  ['BLANKETTENS_ORDLYD', 'brevtekst', 'fastholdt', ['spor/forhold/tekst.ts']],
  ['BLANKETTENS_ORDLYD.fastholdt', 'brevtekst', 'varsel322', ['spor/forhold/tekst.ts']],
  ['spor/forhold/tekst.ts', 'brevtekst', 'fastholdtOmForholdet', ['frosset/blankett.ts']],
  ['Fastholdelse.varsel', 'brevtekst', 'svar', ['frosset/blankett.ts']],
  [
    'FORHOLDET_I_BLANKETTEN',
    'brevtekst',
    'girOppInnsigelsen innsigelsen forutsetterInnsigelsen',
    ['spor/forhold/tekst.ts'],
  ],
  [
    'FORHOLDET_I_BLANKETTEN.forutsetninger',
    'brevtekst',
    'endringen_uten_paalegg',
    ['spor/forhold/tekst.ts'],
  ],
  [
    'FORHOLDSSTANDPUNKTETS_ORDLYD',
    'brevtekst',
    'enig_i_endring_uten_paalegg',
    ['spor/forhold/tekst.ts'],
  ],
  ['Journalen', 'brevtekst', 'svar', ['frosset/blankett.ts']],
  ['Journalen', 'brevtekst', 'dokumentMed', ['spor/forhold/tekst.ts']],
  [
    'frosset/brevtekst.ts:innsigelseneIForesporselen',
    'brevtekst',
    'svar',
    ['frosset/brevtekst.ts'],
  ],
  // Omtalen av et dokument og vedleggene i brevet (OV-U150, LV-U42), og datoene i meldingene.
  ['Journalen', 'brevtekst', 'lagtTil', ['frosset/brevdeler.ts']],
  ['KORRESPONDANSETYPEN', 'brevtekst', 'bestemt', ['frosset/ordlyd.ts']],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'varseletErVedlagt',
    ['spor/frist/tekst.ts', 'spor/vederlag/tekst.ts'],
  ],
  ['frosset/blankettdeler.ts:brevet', 'brevtekst', 'sendt', ['frosset/blankettdeler.ts']],

  // Brevet viser til varselet og det første stedet innsigelsen sto (OV-U150, VS-U146).
  ['BREVTEKSTENS_ORDLYD.aksept', 'brevtekst', 'forutsetterForholdet', [UTSAGNSTEKST]],
  ['Blankettbygger', 'brevtekst', 'foerstGitt kilder', [OM_VARSELET_I_SVARET]],
  ['Blankettledd', 'brevtekst', 'tekst', [OMTALT]],
  ['Dokument', 'relasjon', 'id', ['frosset/varselendringstekst.ts:varselendringstekst']],
  ['Dokumentpunkt', 'relasjon', 'varsel_id', ['frosset/brevdeler.ts:utgifteneIDokumentet']],
  ['Dokumentpunkt', 'utsagn', 'utgifter', ['frosset/brevdeler.ts:utgifteneIDokumentet']],
  ['FORHOLDET_I_BLANKETTEN', 'brevtekst', 'tidligereInnsigelse', [OM_VARSELET_I_SVARET]],
  [
    'FellesSvar',
    'frosset',
    'beslutningsgrunnlag',
    [
      'spor/forhold/tekst.ts:avslaget',
      'spor/forhold/tekst.ts:standpunktetTilForholdet',
      'spor/forhold/tekst.ts:varselet',
    ],
  ],
  [
    'FellesSvar',
    'relasjon',
    'dokument',
    ['frosset/brevdeler.ts:oppslag', DET_DEN_FOERER_TIL, UTSAGNSTEKST],
  ],
  ['FellesSvar', 'relasjon', 'erstatter', ['frosset/brevtekst.ts:sisteSvarPaa']],
  [
    'FellesSvar',
    'relasjon',
    'gjelder',
    [
      'frosset/brevdeler.ts:erSvarPaaVarselet',
      'frosset/brevdeler.ts:kravVedSvaret',
      'frosset/brevdeler.ts:varseletIEtAnnetBrev',
      BREVET_VISER_TIL,
      'frosset/brevtekst.ts:forbeholdetFor',
      'frosset/brevtekst.ts:sisteSvarPaa',
      'frosset/brevtekst.ts:staarIBrevet',
      UTSAGNSTEKST,
      'frosset/brevtittel.ts:blankettittelen',
      'spor/forhold/tekst.ts:avslaget',
      'spor/forhold/tekst.ts:sammendraget',
      'spor/forhold/tekst.ts:standpunktetTilForholdet',
      'spor/forhold/tekst.ts:standpunktssetningen',
      'spor/forhold/tekst.ts:utenPaalegg',
      'spor/forhold/tekst.ts:varsleneDaSvaretBleSendt',
    ],
  ],
  [
    'FellesSvar',
    'relasjon',
    'id',
    [
      'frosset/brevdeler.ts:legg',
      'frosset/brevtekst.ts:iBlankettform',
      'frosset/brevtekst.ts:innsigelseneIForesporselen',
      'frosset/brevtekst.ts:sisteSvarPaa',
      'frosset/brevtekst.ts:typenAv',
      'spor/forhold/tekst.ts:fastholdtOmForholdet',
      'spor/forhold/tekst.ts:forholdetFraByggherren',
      OM_VARSELET_I_SVARET,
      'spor/forhold/tekst.ts:standpunktssetningen',
      'spor/forhold/tekst.ts:svareneFoer',
      'spor/forhold/tekst.ts:svaretsDeler',
      'spor/forhold/tekst.ts:tidligereSvaret',
      'spor/forhold/tekst.ts:utenPaalegg',
      'spor/forhold/tekst.ts:varsleneDaSvaretBleSendt',
    ],
  ],
  ['FellesSvar', 'relasjon', 'paaberopelse', ['spor/forhold/tekst.ts:forholdetFraByggherren']],
  ['FellesSvar', 'utsagn', 'akseptfrist', [UTSAGNSTEKST]],
  [
    'FellesSvar',
    'utsagn',
    'bareVarselet',
    [
      'frosset/brevdeler.ts:varseletIEtAnnetBrev',
      BREVET_VISER_TIL,
      'frosset/brevtittel.ts:svaretGjelder',
    ],
  ],
  [
    'FellesSvar',
    'utsagn',
    'standpunkter',
    [
      'frosset/brevdeler.ts:innsigelsenFoer',
      'frosset/brevdeler.ts:legg',
      'frosset/brevdeler.ts:utelates',
      BREVET_VISER_TIL,
      'frosset/brevtekst.ts:innsigelseneIForesporselen',
      'frosset/brevtekst.ts:varseleneISvaret',
      'frosset/brevtittel.ts:svaretGjelder',
      'frosset/brevtittel.ts:varseletsHjemmel',
    ],
  ],
  ['FoerstGitt', 'relasjon', 'hendelse varsel', [DET_DEN_FOERER_TIL, OM_VARSELET_I_SVARET]],
  ['FoerstGitt', 'utsagn', 'dato', [DET_DEN_FOERER_TIL]],
  ['Fristinnhold', 'relasjon', 'svarer_paa', [BREVET_VISER_TIL]],
  [
    'HenvisningTilHendelse',
    'relasjon',
    'element',
    ['frosset/brevdeler.ts:innsigelsenFoer', BREVET_VISER_TIL],
  ],
  ['Innsigelseskilde', 'relasjon', 'gitt svar', [OM_VARSELET_I_SVARET]],
  ['Innsigelseskilde', 'utsagn', 'foerst ment', [OM_VARSELET_I_SVARET]],
  [
    'Journalen',
    'brevtekst',
    'brevet',
    ['frosset/varselendringstekst.ts:varselendringstekst', OMTALT],
  ],
  ['Journalen', 'brevtekst', 'dokumenter', ['frosset/varselendringstekst.ts:varselendringstekst']],
  ['Journalen', 'brevtekst', 'foresporsler', ['frosset/brevtekst.ts:detRettidighetenGjelder']],
  [
    'Journalen',
    'brevtekst',
    'oppslag',
    ['frosset/brevdeler.ts:kravVedSvaret', 'frosset/brevdeler.ts:varselsted'],
  ],
  ['Journalen', 'brevtekst', 'spurt', ['frosset/brevdeler.ts:?']],
  ['Journalen', 'brevtekst', 'varselIDokument', [OMTALT, 'spor/forhold/tekst.ts:varselstedet']],
  ['Journalen', 'brevtekst', 'varslene', ['frosset/brevdeler.ts:oppslag']],
  ['KjentVarsel', 'relasjon', 'oppgittI', ['frosset/varselendringstekst.ts:varselendringstekst']],
  [
    'KjentVarsel',
    'relasjon',
    'varsel',
    ['frosset/brevdeler.ts:varselsted', 'frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  ['Krav', 'relasjon', 'dokument', ['frosset/varselendringstekst.ts:varselendringstekst']],
  [
    'Kravpostvarsel',
    'relasjon',
    'gjelder',
    [
      'frosset/brevdeler.ts:legg',
      'frosset/varselendringstekst.ts:varselendringstekst',
      MED_ARBEIDET,
    ],
  ],
  ['Kravpostvarsel', 'relasjon', 'henvisning', ['frosset/brevdeler.ts:varselsted', OMTALT]],
  ['Kravpostvarsel', 'relasjon', 'id', ['frosset/brevdeler.ts:legg']],
  [
    'Kravpostvarsel',
    'utsagn',
    'hjemmel',
    [
      'frosset/brevdeler.ts:legg',
      'frosset/brevtittel.ts:tittelen',
      'frosset/varselendringstekst.ts:varselendringstekst',
      OMTALT,
    ],
  ],
  [
    'Kravpostvarsel',
    'utsagn',
    'utgifter',
    [
      'frosset/brevdeler.ts:legg',
      'frosset/varselendringstekst.ts:varselendringstekst',
      MED_ARBEIDET,
    ],
  ],
  ['Kravsutfall', 'frosset svar', 'betinget poster', [UTSAGNSTEKST]],
  ['Kravsutfall.poster', 'frosset svar', 'innsigelser', [UTSAGNSTEKST]],
  ['LagtTil', 'relasjon', 'id', [VARSEL_I_DOKUMENT]],
  ['OMTALEN', 'brevtekst', 'punktIDokument', [VARSEL_I_DOKUMENT]],
  ['Saken', 'predikat', 'harHattInnsigelse', ['frosset/brevdeler.ts:utelates']],
  ['Saken', 'predikat', 'kunnskapsdatoer', [UTSAGNSTEKST]],
  ['Saken.kunnskapsdatoer', 'predikat', '* dato', [UTSAGNSTEKST]],
  ['Saken.kunnskapsdatoer', 'relasjon', 'dokument', [UTSAGNSTEKST]],
  ['Standpunkt', 'relasjon', 'foerstGitt', [DET_DEN_FOERER_TIL, OM_VARSELET_I_SVARET]],
  [
    'Standpunkt',
    'utsagn',
    'foresporsler',
    ['frosset/brevdeler.ts:innsigelsenFoer', 'frosset/brevtekst.ts:detRettidighetenGjelder'],
  ],
  ['Standpunkt', 'utsagn', 'mener', [DET_DEN_FOERER_TIL]],
  ['Tittelsoppslag', 'brevtekst', 'varselhjemmel', ['frosset/brevtittel.ts:tittelen']],
  [
    'UTSAGNSTITTEL',
    'brevtekst',
    'viser_til_varsel',
    ['frosset/brevtekst.ts:typenAv', 'frosset/brevtittel.ts:henvisningstittel'],
  ],
  ['Utsagn', 'relasjon', 'fra poster', ['frosset/varselendringstekst.ts:varselendringstekst']],
  ['Utsagn', 'relasjon', 'svarer_paa', [BREVET_VISER_TIL]],
  [
    'Utsagn',
    'relasjon',
    'til',
    [
      UTSAGNSTEKST,
      'frosset/brevtittel.ts:tittelen',
      'frosset/varselendringstekst.ts:varselendringstekst',
    ],
  ],
  [
    'Utsagn',
    'relasjon',
    'varsel',
    ['frosset/brevtittel.ts:tittelen', 'frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  [
    'VARSELENDRINGENES_ORDLYD',
    'brevtekst',
    'bytte kravpostene retting',
    ['frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  ['VARSELENDRINGENES_ORDLYD', 'brevtekst', 'varselet', [MED_ARBEIDET]],
  ['VEDERLAGET_I_BLANKETTEN', 'brevtekst', 'andreUtgifterIHenv', [MED_ARBEIDET]],
  [
    'VEDERLAGET_I_BLANKETTEN',
    'brevtekst',
    'kravpostenGjelderUtgiftene',
    ['frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  ['VarselIPaaberopelsen', 'relasjon', 'henvisning', [VARSEL_I_DOKUMENT, OMTALT]],
  ['VarselIPaaberopelsen', 'relasjon', 'id', [VARSEL_I_DOKUMENT]],
  ['VarselIPaaberopelsen', 'utsagn', 'hjemmel', [VARSEL_I_DOKUMENT]],
  ['VarselIPaaberopelsen.henvisning', 'utsagn', 'dato', [VARSEL_I_DOKUMENT, OMTALT]],
  ['VarselIPaaberopelsen.henvisning', 'utsagn', 'element', [VARSEL_I_DOKUMENT]],
  ['VarselOmFristen', 'utsagn', 'hjemmel', ['frosset/brevtittel.ts:tittelen']],
  [
    'VarseletISvaret',
    'utsagn',
    'krav',
    [
      'frosset/brevdeler.ts:varseletIEtAnnetBrev',
      BREVET_VISER_TIL,
      'frosset/brevtekst.ts:detRettidighetenGjelder',
    ],
  ],
  [
    'VarseletISvaret',
    'utsagn',
    'sendt',
    [
      'frosset/brevdeler.ts:varseletIEtAnnetBrev',
      'frosset/brevtekst.ts:varseleneISvaret',
      'frosset/brevtekst.ts:varseletIEtDokument',
    ],
  ],
  ['Varselsted', 'relasjon', 'dokument', [VARSEL_I_DOKUMENT]],
  ['format/leser.ts', 'rad', 'gjelderBareVarselet', ['frosset/brevdeler.ts:erSvarPaaVarselet']],
  [
    'format/varselendringer.ts',
    'predikat',
    'varseloppslag',
    [
      'frosset/brevdeler.ts:?',
      'frosset/brevdeler.ts:oppslag',
      'frosset/varselendringstekst.ts:varselendringstekst',
    ],
  ],
  [
    'format/varselendringer.ts',
    'predikat',
    'varseloppslagVedSvaret',
    ['frosset/brevdeler.ts:oppslag'],
  ],
  ['format/varselendringer.ts', 'predikat', 'varselpunkt', [VARSEL_I_DOKUMENT]],
  [
    'format/varselendringer.ts',
    'predikat',
    'varsleneEtter',
    ['spor/forhold/tekst.ts:varsleneDaSvaretBleSendt'],
  ],
  [
    'format/varselendringer.ts:varseloppslag',
    'predikat',
    'kjente',
    ['frosset/brevdeler.ts:varselsted', 'frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  [
    'format/varselendringer.ts:varseloppslag',
    'predikat',
    'krav',
    ['frosset/brevdeler.ts:kravVedSvaret'],
  ],
  ['format/varselendringer.ts:varselpunkt', 'predikat', 'nummer', [VARSEL_I_DOKUMENT]],
  ['format/varselendringer.ts:varselpunkt', 'relasjon', 'id', [VARSEL_I_DOKUMENT]],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'KanIkkeUttrykkes',
    ['frosset/varselendringstekst.ts:varselendringstekst.kjent'],
  ],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'norskDato',
    ['frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'varselnoekkelen',
    ['frosset/brevtekst.ts:detRettidighetenGjelder', 'frosset/brevtekst.ts:varseletIEtDokument'],
  ],
  [
    'frosset/brevtekst.ts:varseletIEtDokument(varseletISvaret)',
    'brevtekst',
    '*',
    ['frosset/brevtekst.ts:varseletIEtDokument'],
  ],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'VARSELENDRINGENES_ORDLYD',
    ['frosset/varselendringstekst.ts:varselendringstekst', MED_ARBEIDET],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'punktnavn', [VARSEL_I_DOKUMENT]],
  ['frosset/ordlyd.ts:?', 'brevtekst', 'dato gjelder sted', ['frosset/ordlyd.ts:?']],
  ['frosset/varselendringstekst.ts', 'brevtekst', 'varselendringstekst', [UTSAGNSTEKST]],
  [
    'frosset/varselendringstekst.ts:varselendringstekst',
    'brevtekst',
    'j nytt',
    ['frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  ['spor/forhold/tekst.ts', 'brevtekst', 'innsigelsenI', [DET_DEN_FOERER_TIL]],
  [
    'spor/frist/format.ts',
    'utsagn',
    'fristvarseletsHjemmel',
    ['frosset/brevtittel.ts:svaretGjelder'],
  ],
  ['spor/frist/format.ts', 'utsagn', 'innholdIFristen', [BREVET_VISER_TIL]],
  ['spor/frist/tekst.ts', 'brevtekst', 'fristhenvisningstekst godtakelsenIFristen', [UTSAGNSTEKST]],
  ['spor/vederlag/format.ts', 'predikat', 'erKravetSelv', ['frosset/brevdeler.ts:legg']],
  [
    'spor/vederlag/format.ts',
    'relasjon',
    'stedetForVarselet',
    ['frosset/varselendringstekst.ts:varselendringstekst', OMTALT],
  ],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'kravposterI',
    ['frosset/varselendringstekst.ts:varselendringstekst'],
  ],
  ['spor/vederlag/format.ts', 'utsagn', 'vederlagsvarsleneI', ['frosset/brevdeler.ts:legg']],
  [
    'spor/vederlag/ordlyd.ts',
    'brevtekst',
    'VEDERLAGET_I_BLANKETTEN',
    ['frosset/varselendringstekst.ts:varselendringstekst', MED_ARBEIDET],
  ],
  [
    'spor/vederlag/tekst.ts',
    'brevtekst',
    'enigIOppgjoeret godtakelsenIVederlaget henvisningstekst',
    [UTSAGNSTEKST],
  ],
  ['spor/vederlag/tekst.ts', 'brevtekst', 'stedetForVarsel', [DET_DEN_FOERER_TIL, UTSAGNSTEKST]],
  [
    'spor/vederlag/tekst.ts',
    'brevtekst',
    'utgiftstypeFoer',
    ['frosset/varselendringstekst.ts:varselendringstekst', MED_ARBEIDET],
  ],
  ['typer.ts', 'predikat', 'erFristvarsler', [UTSAGNSTEKST]],
  ['utledning/foresporsler.ts', 'predikat', 'svarPaaForesporsler', ['frosset/brevdeler.ts:?']],
  [
    'utledning/foresporsler.ts',
    'predikat',
    'svareneTil',
    ['frosset/brevtekst.ts:detRettidighetenGjelder'],
  ],
];
