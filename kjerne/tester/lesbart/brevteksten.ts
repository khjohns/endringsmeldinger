/**
 * Radene i `LESBART` for området: brevteksten (`frosset/brevtekst.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const BREVTEKSTEN: Lesbar[] = [
  // Brevteksten (frosset/brevtekst.ts, LV-U2, LV-U3, #369). Leses bare når brevet skrives.
  [
    'Dokumentdata',
    'rad',
    'brevtekst brevtittel brevnummer merking deres_ref korrespondansetype sendemaate tittelopplysninger traadtittel',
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
  [
    'kommandoer/kommando.ts',
    'skjema',
    'BREVFELTENE',
    ['kommandoer/skriving.ts:skriv', 'kommandoer/skriving.ts:tekstavvik'],
  ],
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
    'avsender avsender.navn prosjektnavn kopi',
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
  // VS-U108, #2736: lagene i utkastet sier om standpunktet står i brevet, som brevteksten.
  [
    'frosset/brevtekst.ts',
    'brevtekst',
    'rettidighetenStaarIBrevet',
    ['kommandoer/utkastlag.ts:iBrevet'],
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
  ['Tittelsoppslag', 'relasjon', 'rettes trukket', ['frosset/brevtittel.ts']],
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
  ['Dokument', 'brevtekst', 'brevnummer', ['frosset/brevtekst.ts:brevetViserTil']],
  // LV-U42: registrert korrespondanse omtales med parten, typen og datoen.
  ['Dokument', 'brevtekst', 'korrespondansetype', ['frosset/brevdeler.ts']],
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
    ['frosset/brevtekst.ts', 'frosset/linje.ts', 'frosset/brevtittel.ts'],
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
    'frosset/ordlyd.ts',
    'brevtekst',
    'KRAVET_ETTER_33_6_1 VARSELET_ETTER_33_4',
    ['spor/frist/ordlyd.ts'],
  ],
  [
    'spor/frist/ordlyd.ts',
    'brevtekst',
    'FRISTKRAVETS_ORDLYD FRISTSVARETS_ORDLYD FRISTLINJENS_ORDLYD fristMedDager',
    ['spor/frist/tekst.ts'],
  ],
  ['FRISTKRAVETS_ORDLYD', 'brevtekst', 'kravetOm fristene', ['spor/frist/tekst.ts']],
  [
    'FRISTSVARETS_ORDLYD',
    'brevtekst',
    'varseletISvaret svaretGjelder forholdet varselet forespoerselssvaret hindringen spesifiseringen dagene enigI',
    ['spor/frist/tekst.ts'],
  ],
  // VS-U88 punkt 11: fristene svaret ikke oppgir dagene byggherren måtte forstå for.
  ['spor/frist/tekst.ts:?', 'utsagn', 'frist dager', ['spor/frist/tekst.ts']],
  [
    'FRISTLINJENS_ORDLYD',
    'brevtekst',
    'medHindring utenHindring spesifisertITide spesifisertForSentMedDager spesifisertForSentUtenDager dageneErIkkeOppgitt dageneErIkkeOppgittFor varseletKomITide godkjent avslaatt',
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
      'frosset/linje.ts',
      'frosset/standpunkt.ts',
      'frosset/utregning.ts',
      'kommandoer/standpunkter.ts',
      'kommandoer/forutsetninger.ts',
      'kommandoer/kommando.ts',
      'kommandoer/nyttelast.ts',
      'kommandoer/skriving.ts',
      'kommandoer/lag.ts',
      'utledning/kontroller.ts',
    ],
  ],
  [
    'frosset/byggeklosser.ts',
    'frosset',
    'virkningen',
    ['spor/frist/tekst.ts', 'spor/forhold/tekst.ts', 'spor/vederlag/tekst.ts'],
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
    'VEDERLAGSKRAVETS_ORDLYD VEDERLAGSSVARETS_ORDLYD VEDERLAGSLINJENS_ORDLYD',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSKRAVETS_ORDLYD',
    'brevtekst',
    'kravetOm saerskiltOverskrift saerskiltPost postbeloep saerskiltBeloep riggbeloep kravetsBeloep',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSSVARETS_ORDLYD',
    'brevtekst',
    'svaretGjelder forholdet varselet kravpostoverskrift saerskiltOverskrift enigI varseletISvaret oppgjoersformICellen ikkeILagetICellen tilbudKrevesICellen',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSSVARETS_ORDLYD.oppgjoersformICellen',
    'brevtekst',
    'enhetspriser regningsarbeid',
    ['spor/vederlag/tekst.ts'],
  ],
  [
    'VEDERLAGSLINJENS_ORDLYD',
    'brevtekst',
    'saerskilt justeringenEllers begrenset tilbudetIkkeAkseptert beregningsregelenIkkeGodtatt forSent forSentFoer iTide gittOpp gjelderIkke justeringBestridt justering avslaatt godkjent',
    ['spor/vederlag/tekst.ts'],
  ],
  ['Sporslinje', 'brevtekst', 'grunner egetLedd ledd', ['frosset/linje.ts']],
  ['spor/vederlag/tekst.ts', 'brevtekst', 'LINJEN_I_VEDERLAGET', ['frosset/linje.ts']],
  ['spor/frist/tekst.ts', 'brevtekst', 'BREVTEKSTEN_I_FRISTEN', ['frosset/brevtekst.ts']],
  ['spor/frist/tekst.ts', 'brevtekst', 'LINJEN_I_FRISTEN', ['frosset/linje.ts']],
  [
    'spor/forhold/tekst.ts',
    'brevtekst',
    'BREVTEKSTEN_I_FORHOLDET paaberopelsenAvForholdet',
    ['frosset/brevtekst.ts'],
  ],
  ['spor/forhold/tekst.ts', 'brevtekst', 'LINJEN_I_FORHOLDET', ['frosset/linje.ts']],
  // Byggeklossene i brevteksten (#1783).
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'Journalen KanIkkeUttrykkes eksMva erDato kravpostenI norskDato tidligere',
    ['frosset/brevtekst.ts', 'spor/vederlag/tekst.ts', 'spor/frist/tekst.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'punktum', ['spor/vederlag/tekst.ts']],
  [
    'frosset/brevdeler.ts',
    'brevtekst',
    'Journalen KanIkkeUttrykkes norskDato',
    ['spor/forhold/tekst.ts'],
  ],
  // LV-U35: partene skrives fullt ut, i eiendomsform, i brevteksten.
  ['frosset/ordlyd.ts', 'brevtekst', 'PARTENS', ['kommandoer/nyttelast.ts:retting']],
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
      // VS-U122: kravet i meldingen, som i rettingen (`DET_SOM_RETTES`).
      'kommandoer/nyttelast.ts:kravetsDato',
    ],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'liste', ['frosset/brevtekst.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'BREVTEKSTENS_ORDLYD', ['frosset/brevtekst.ts']],
  ['frosset/brevdeler.ts', 'brevtekst', 'BrevetAvvises', ['spor/forhold/tekst.ts']],
  // OV-U32: etiketten brevet bruker for laget.
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'etikett',
    [
      'frosset/byggeklosser.ts',
      'kommandoer/utkastlag.ts',
      'spor/forhold/kommando.ts:lagIForholdet',
    ],
  ],
  ['Linjeledd', 'brevtekst', 'tekst', ['frosset/linje.ts']],
  [
    'frosset/linje.ts:beslutningslinje(grunntekst)',
    'brevtekst',
    'forhold ikke_svar beloep oppgjoersform justering hindring spesifisering dager',
    ['frosset/linje.ts:beslutningslinje'],
  ],
  ['frosset/linje.ts:beslutningslinje.plass', 'brevtekst', 'virkning', ['frosset/linje.ts']],
  // OV-U32: leddene i samme lag under én etikett, i linjen og brevteksten.
  ['frosset/tekst.ts:iLagene', 'brevtekst', 'k l', ['frosset/tekst.ts']],
  ['frosset/tekst.ts', 'brevtekst', 'iLagene', ['frosset/linje.ts']],
  // MM-U9: linjen i beslutningsgrunnlaget, frosset når brevet sendes.
  ['frosset/linje.ts', 'brevtekst', 'beslutningslinje', ['frosset/frysing.ts:beslutningsgrunnlag']],
  ['frosset/tekst.ts', 'brevtekst', 'kroner', ['spor/vederlag/tekst.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'SENT_I_LINJEN', ['spor/vederlag/ordlyd.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'SOM_FOER', ['spor/vederlag/ordlyd.ts']],
  // A2 og LV-U4 punkt 6: svaret på påberopelsen og om sporene er subsidiære, lest av
  // utledningen før brevet, så `frosset/` ikke når utledningen (A6).
  // MM-U9, OV-U32: om tallet i gjeldende svar er subsidiært, som den gamle sakslisten leser til #1545 (#1050).
  [
    'Sporutledning',
    'predikat',
    'subsidiaer',
    [
      'kommandoer/skriving.ts:brevtekstFor',
      'utledning/predikater.ts:lageneISvaret',
      'utledning/predikater.ts:standpunktetErSubsidiaert',
    ],
  ],
  // GR-U26: forbeholdet for ubesvart forhold skrives ikke når forholdet er avklart ved frafall.
  [
    'Saken',
    'brevtekst',
    'sakskode tittel svarPaaPaaberopelsen datoopplysninger subsidiaer avklartVedFrafall',
    ['frosset/brevtekst.ts'],
  ],
  ['Saken', 'brevtekst', 'sakskode tittel datoopplysninger', ['spor/forhold/tekst.ts']],
  // VS-U49, VS-U55: varselet for hver kravpost, utledet før brevet (`kravpostvarslene`, A6).
  ['Saken', 'relasjon', 'kravpostvarsler kravpostvarsler.*', ['spor/vederlag/tekst.ts']],
  ['Kravpostvarselet', 'relasjon', 'art varsel', ['spor/vederlag/tekst.ts']],
  ['Saken', 'relasjon', 'varsletFoer', ['spor/vederlag/tekst.ts', 'spor/frist/tekst.ts']],
  // VS-U96 punkt 25: et varsel som ligger ved kravet, omtales også når det ikke er det første.
  ['Saken', 'relasjon', 'registrerteVarsler', ['spor/vederlag/tekst.ts']],
  // VS-U113: kravet varselet for kravposten ble gitt i, for innledningen i svaret bare på varselet.
  [
    'Saken',
    'relasjon',
    'varseletISvaret varseletISvaret.* varseletISvaret.krav',
    ['frosset/brevtekst.ts'],
  ],
  // BL-14, #3209: brevet varselet for kravposten står i, når svaret på kravet bestrider det.
  [
    'Saken',
    'relasjon',
    'varseletISvaret varseletISvaret.* varseletISvaret.krav',
    ['frosset/brevdeler.ts:varseletIEtAnnetBrev'],
  ],
  ['frosset/brevdeler.ts', 'relasjon', 'varseletIEtAnnetBrev', ['frosset/brevtekst.ts']],
  ['Saken', 'relasjon', 'paaberopelse', ['spor/vederlag/tekst.ts']],
  // LV-U56: TEs opplysninger om datoen, fra utledningen (`Datoopplysning`).
  ['Saken.datoopplysninger', 'utsagn', 'felt dato', ['spor/forhold/tekst.ts']],
  ['Saken.datoopplysninger', 'relasjon', 'dokument', ['spor/forhold/tekst.ts']],
  // VS-U86 punkt 14 og designdelen: TEs siste opplysning om kunnskapsdatoen før brevet, i det
  // egne utsagnet og i svaret (`sisteKunnskapsdato`).
  ['Saken', 'utsagn', 'sisteKunnskapsdato sisteKunnskapsdato.dato', ['frosset/brevtekst.ts']],
  ['Saken', 'relasjon', 'sisteKunnskapsdato.dokument', ['frosset/brevtekst.ts']],
  // Punkt 8 i samlevedtaket for retting av sendt brev (MM-U59), D-9 i BF-50 og LV-U83, endret av
  // MM-U63: den siste rettingen av datoen før brevet, i brevet med rettingen og i varselsetningen.
  ['Saken', 'utsagn', 'rettetDato rettetDato.* rettetDato.dato', ['frosset/brevtekst.ts']],
  ['Saken', 'relasjon', 'rettetDato.dokument', ['frosset/brevtekst.ts']],
  // U-3 i BF-50: tittelen på brevet med rettingen.
  ['RETTINGSTITTEL', 'brevtekst', 'varsel krav', ['frosset/brevtittel.ts']],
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
  ['Tekst', 'brevtekst', 'j saken sak', ['spor/forhold/tekst.ts']],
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
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'opplistet',
    ['kommandoer/nyttelast.ts:fristvarseletVedKravet', 'spor/frist/ordlyd.ts'],
  ],
  // #2144: kravpostene avvisningen nevner.
  ['frosset/ordlyd.ts', 'brevtekst', 'liste', ['spor/vederlag/kommando.ts:varslenesNavn']],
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
      'spor/forhold/kommando.ts:varseletEtter322',
      'spor/forhold/kommando.ts:datosperre',
      'spor/forhold/kommando.ts:sendtFoerEgenDato',
      'spor/forhold/kommando.ts:kontrollerKorrigering',
      'kommandoer/nyttelast.ts:varseletFoerGrunnlagsdatoen',
      'kommandoer/nyttelast.ts:kravetsDato',
      'kommandoer/nyttelast.ts:korrigeringEtterVarslene',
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
  [
    'Vedlegg',
    'relasjon',
    'vedlegg_id',
    ['spor/vederlag/kommando.ts:vedleggIVarslene', 'frosset/brevdeler.ts'],
  ],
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
  [
    'Krav',
    'relasjon',
    'dokument',
    ['utledning/dagene.ts:datoenDetBleSendt', 'utledning/utled.ts:utledSporene.sendt'],
  ],
  ['Forholdsinnhold', 'utsagn', 'datoer', ['frosset/brevtekst.ts', 'spor/forhold/tekst.ts']],
  [
    'Journalen',
    'brevtekst',
    'legg brev brevet dokument dokumentetTil dokumentMed dokumenter element elementer erRegistrert iDokument krav rettetSendt rettetSendtFor svar utdypning versjon',
    [
      'frosset/brevtekst.ts',
      'frosset/brevdeler.ts',
      'spor/vederlag/tekst.ts',
      'spor/frist/tekst.ts',
    ],
  ],
  ['Journalen', 'brevtekst', 'brevet erRegistrert utdypning', ['spor/forhold/tekst.ts']],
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
    'FORHOLDSGRUPPENES_NAVN FORHOLDENES_NAVN FORHOLDSSVARETS_ORDLYD FORHOLDSSTANDPUNKTETS_ORDLYD SVARET_PAA_PAABEROPELSEN',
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
  ['spor/forhold/frysing.ts', 'brevtekst', 'blirEndringsordre', ['spor/forhold/tekst.ts']],
  ['frosset/byggeklosser.ts', 'brevtekst', 'gjelderVarslingsplikten', ['spor/forhold/tekst.ts']],
  // Den felles ordlyden i tekstlaget (#2297, MM-U58): ordene brevteksten, titlene og linjen
  // for byggherrens standpunkt settes sammen av.
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'datoMedOrd KUNNSKAPSDATOEN medEksMva OMTALEN medBeskrivelsen',
    ['frosset/brevdeler.ts'],
  ],
  [
    'frosset/ordlyd.ts',
    'brevtekst',
    'TITLENES_ORDLYD SVARET_GJELDER VARSLENE_I_VEDERLAGSKRAVET UTSAGNSTITTEL RETTINGSTITTEL KRAVTITTEL',
    ['frosset/brevtittel.ts'],
  ],
  ['frosset/ordlyd.ts', 'brevtekst', 'LINJENS_ORDLYD', ['frosset/linje.ts']],
  ['frosset/ordlyd.ts', 'brevtekst', 'kronerAvOere', ['frosset/tekst.ts']],
  ['KUNNSKAPSDATOEN', 'brevtekst', 'oppgitt leddsetning', ['frosset/brevdeler.ts']],
  ['OMTALEN', 'brevtekst', 'medMerking registrert', ['frosset/brevdeler.ts']],
  [
    'BREVTEKSTENS_ORDLYD',
    'brevtekst',
    'sak forbeholdFor vedlegg derfor foresporselen omArbeidet aksept trekk korrigering kunnskapsdato retting innlegg opplysning',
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
    'BREVTEKSTENS_ORDLYD.retting.kort',
    'brevtekst',
    'paaberopelse krav varsel',
    ['frosset/brevtekst.ts'],
  ],
  [
    'BREVTEKSTENS_ORDLYD.retting',
    'brevtekst',
    'kort riktig rettetFoer lagtTil oppgitt',
    ['frosset/brevtekst.ts'],
  ],
  [
    'BREVTEKSTENS_ORDLYD.opplysning',
    'brevtekst',
    'sendtEllerMottatt endringsordre opplyser',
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
  ['LINJENS_ORDLYD', 'brevtekst', 'sent sentFoer etikettert linje', ['frosset/linje.ts']],
  [
    'Saken',
    'relasjon',
    'innsigelseneFoer',
    ['frosset/brevdeler.ts:innsigelsenFoer', 'frosset/brevdeler.ts:gjelderAnnenKravpost'],
  ],
  // VS-U137 punkt 11 og 12: innsigelsen brevet sier om gjelder kravposten.
  [
    'InnsigelseneISporene',
    'relasjon',
    'uavklart',
    [
      'frosset/brevdeler.ts:innsigelsenFoer',
      'frosset/brevdeler.ts:gjelderAnnenKravpost',
      'frosset/frysing.ts:beslutningsgrunnlag',
    ],
  ],
  [
    'frosset/standpunkt.ts',
    'relasjon',
    'INGEN_INNSIGELSER',
    ['frosset/frysing.ts', 'kommandoer/skriving.ts'],
  ],
  [
    'InnsigelseFoer',
    'relasjon',
    'gjelder hjemmel dokument',
    ['frosset/brevdeler.ts:innsigelsenFoer', 'frosset/brevdeler.ts:gjelderAnnenKravpost'],
  ],
  // VS-U137 punkt 12: linja sier at innsigelsen for en annen kravpost ikke gjelder denne.
  [
    'InnsigelseFoer',
    'relasjon',
    'gjelder hjemmel',
    ['spor/vederlag/tekst.ts:leddISvaretPaaVarselet'],
  ],
  ['frosset/brevdeler.ts', 'brevtekst', 'erSvarPaaVarselet erVarselet', ['frosset/brevtekst.ts']],
  [
    'frosset/brevdeler.ts:Element',
    'brevtekst',
    'art utsagn',
    ['spor/vederlag/tekst.ts:annetVarsel'],
  ],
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
  ['Svar', 'frosset svar', 'utregning', ['spor/vederlag/tekst.ts:godkjentPrinsipalt']],
  ['spor/vederlag/format.ts', 'utsagn', 'krevdIVederlaget', ['spor/vederlag/tekst.ts']],
  [
    'spor/vederlag/format.ts',
    'frosset svar',
    'beloepeneILagene utregningIVederlaget vederlagskravetErAvslaatt',
    ['spor/vederlag/tekst.ts'],
  ],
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
    'bestridtAvKravet dageneBlir posteneBlir somStaar vederlagskravetPerPost',
    ['frosset/oppgjoerstekst.ts'],
  ],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'bestridtAvKravet dageneBlir dageneEtterSvaret somStaar',
    ['spor/frist/tekst.ts'],
  ],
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
];
