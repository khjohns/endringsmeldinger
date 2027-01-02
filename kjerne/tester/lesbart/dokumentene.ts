/**
 * Radene i `LESBART` for området: dokumentene og utsagnene i dem (`typer.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

/** GFK-U26: lesingen av forlengelsene i en sak. */
const FORLENGELSENE = 'spor/frist/utledning.ts:forlengelseneISaken';
const DAGENE_I_SAKEN = 'spor/frist/utledning.ts:dageneISaken';
const I_SAKENE = 'utledning/forlengelsene.ts:forlengelseneISakene';
const FRISTENE_I_POSTEN = 'utledning/forlengelsene.ts:fristeneI';
const POSTENE_BAK = 'utledning/forlengelsene.ts:posteneBak';
const UTEN_NY_FRIST = 'utledning/forlengelsene.ts:fristeneUtenNyFrist';

export const DOKUMENTENE: Lesbar[] = [
  // Dokumentene og utsagnene i dem (typer.ts).
  ['Dokument', 'relasjon', 'avsender'],
  ['Dokument', 'utsagn', 'krav svar utsagn'],
  ['Domenehendelse', 'relasjon', 'art id versjon dokument grunn'],
  // #2998: henvisningen fra en annen sak. KOE-saken leser den som at saken inngår i en
  // endringsordre (EO-U49 punkt 12, #2999).
  ['Domenehendelse', 'relasjon', 'henvisning', ['utledning/utled.ts']],
  [
    'Henvisning',
    'relasjon',
    'art fraSak fraHendelse',
    ['kommandoer/henvisning.ts', 'utledning/utled.ts'],
  ],
  // MM-U2, #2079: tittelen fra opprettelsen, til sakslisten og saksbildet.
  ['Domenehendelse', 'utsagn', 'tittel', ['format/leser.ts:sakstittelen']],
  ['Domenehendelse', 'utsagn', 'sakstype', ['format/leser.ts:sakstypenTil']],
  ['Krav', 'relasjon', 'id spor erstatter'],
  ['Krav', 'utsagn', 'innhold'],
  // #1707, #1711: kravinnholdet leses gjennom den typede tilgangen i formatfila for sporet (#1783).
  ['Krav.innhold', 'utsagn', 'frister trekker', ['spor/frist/format.ts']],
  [
    'Krav.innhold',
    'utsagn',
    'hovedkategori underkategori endringsordre paalegg_mottatt klar_over_forholdet',
    ['spor/forhold/format.ts:innholdIForholdet'],
  ],
  ['Forholdsinnhold', 'utsagn', 'hovedkategori underkategori'],
  [
    'Forholdsinnhold',
    'utsagn',
    'endringsordre',
    ['spor/forhold/tekst.ts', 'spor/forhold/kommando.ts:kategorisperre'],
  ],
  // KA-U74, KA-U76, KA-U79: fristene i fristkravet med dagene for hver, og fristene TE trekker.
  ['Fristinnhold', 'utsagn', 'frister trekker'],
  ['FristIKravet', 'relasjon', 'id frist_id'],
  ['FristIKravet', 'utsagn', 'dager'],
  ['spor/frist/format.ts:betegnelsen', 'utsagn', 'nummer navn'],
  // #2857: en frist med nummer heter «frist 3 Tett bygg» i kravet, en uten bare navnet.
  ['FristIKravet', 'utsagn', 'nummer', ['spor/frist/tekst.ts']],
  [
    'FristIKravet',
    'relasjon',
    'bestrider',
    [
      'kommandoer/bestridelse.ts:kravetIBestridelsen',
      'kommandoer/bestridelse.ts:medBestridteUtsagn',
      'kommandoer/bestridelse.ts:uklartFristkrav',
      'spor/frist/kommando.ts:godkjentFristkrav',
      'utledning/kontroller.ts:kontrollerBestridteUtsagn',
      'utledning/oppgjoeret.ts:bestridtAvFristen',
      'utledning/oppgjoeret.ts:bestridtAvFristene',
    ],
  ],
  // OV-U115 punkt 19–22 og arbeidsvalget 07.11 i domenetabellen: kravpostene i vederlagskravet, og kravpostene
  // fra forrige versjon TE trekker (KA-U56).
  [
    'Vederlagsinnhold',
    'utsagn',
    'kravposter',
    ['spor/vederlag/format.ts:innholdIVederlaget', 'spor/vederlag/format.ts:kravposterI'],
  ],
  [
    'Vederlagsinnhold',
    'utsagn',
    'trekker',
    ['spor/vederlag/format.ts:innholdIVederlaget', 'spor/vederlag/tekst.ts'],
  ],
  ['Kravpost', 'relasjon', 'id betegnelse'],
  [
    'Kravpost',
    'utsagn',
    'oppgjoersform beloep',
    ['spor/vederlag/format.ts', 'spor/vederlag/tekst.ts'],
  ],
  // VS-U87 punkt 22 og 23: om kravet er varselet for posten.
  ['Kravpost', 'utsagn', 'oppgjoersform', ['spor/vederlag/format.ts:varselhjemmel']],
  // OV-U115 punkt 5: om kravposten følger en beregningsregel, og ikke en fast sum (#2844).
  ['typer.ts:etterBeregningsregel', 'utsagn', 'oppgjoersform'],
  [
    'typer.ts',
    'predikat',
    'etterBeregningsregel',
    [
      'regler/vederlag.ts',
      'spor/vederlag/format.ts',
      'spor/vederlag/frysing.ts',
      'spor/vederlag/kommando.ts',
      'spor/vederlag/utledning.ts',
    ],
  ],
  // KA-U54, KA-U64, KA-U68, OV-U115 punkt 5: svaret på en kravpost etter en beregningsregel.
  [
    'Kravpost',
    'utsagn',
    'oppgjoersform',
    ['spor/vederlag/frysing.ts', 'spor/vederlag/kommando.ts', 'spor/vederlag/utledning.ts'],
  ],
  [
    'Kravpost',
    'utsagn',
    'anslag beskrivelse bestrider justert kostnadsoverslag pns',
    ['spor/vederlag/tekst.ts'],
  ],
  ['Svar', 'relasjon', 'spor'],
  ['spor/frist/format.ts', 'frosset svar', 'utregningIFristen', [FORLENGELSENE]],
  ['Fristutregning', 'frosset svar', 'frister', [FORLENGELSENE]],
  ['Fristrad', 'frosset svar', 'gjelder', ['spor/frist/utledning.ts:forlengelseneISaken']],
  ['Enighetsgrunnlag', 'frosset svar', 'utfall', [DAGENE_I_SAKEN]],
  ['Utfall', 'frosset svar', 'frister frister.gjelder frister.dager', [DAGENE_I_SAKEN]],
  ['spor/frist/format.ts', 'frosset svar', 'dagsvarene', [DAGENE_I_SAKEN]],
  [
    'spor/frist/utledning.ts:registrerte',
    'frosset svar',
    'frist_id dager',
    ['spor/frist/utledning.ts:registrerte'],
  ],
  // GFK-U19: fristen etter dagene i de andre sakene som forlenger den.
  ['Forlengelse', 'frosset svar', 'fristId', ['spor/frist/utledning.ts:fristenEtterForlengelsene']],
  ['Utsagn', 'relasjon', 'id art gjelder'],
  // OV-U5: bestemmelsen TEs varsel er gitt etter, § 33.4 eller § 34.1.2.
  ['Utsagn', 'utsagn', 'hjemmel'],
  ['Standpunkt', 'relasjon', 'id art gjelder'],
  [
    'Standpunkt',
    'utsagn',
    'hjemmel iTide resultat godkjent oppfylt vurdert aksepterer oensket godtar kreverTilbud',
  ],
  // OV-U26, OV-U31, VS-U5: posten beløpet gjelder, og beløpet etter begrensningen etter § 34.1.3.
  ['Standpunkt', 'utsagn', 'begrenset'],
  ['Beslutningsgrunnlag', 'frosset', 'regelversjon sammenfall varslingsplikt'],
  // GR-U32, LV-U41: ordene for standpunktet til forholdet, lest av det frosne svaret og påberopelsen.
  ['Forholdsordene', 'frosset', 'endringsordre varslingsplikt risiko', ['spor/forhold/tekst.ts']],
  // EO-U77 og EO-U59 regel 1: dagene i postene, det som erstatter dem, og KOE-saken i endringsordren.
  ['Endringsordrepost', 'utsagn', 'erstatter frister id spor', [I_SAKENE]],
  // KA-U77, EO-U73: sakene som bestrider en post, og sakene der ny frist ikke vises.
  ['utledning/oppgjoeret.ts', 'predikat', 'erstattesMed', [UTEN_NY_FRIST]],
  ['Utledning', 'relasjon', 'inngaarIEndringsordre', [UTEN_NY_FRIST]],
  [UTEN_NY_FRIST, 'relasjon', 'post sakId u', [UTEN_NY_FRIST]],
  ['Endringsordrepost', 'utsagn', 'erstatter', [UTEN_NY_FRIST]],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'somStaar',
    [
      UTEN_NY_FRIST,
      POSTENE_BAK,
      'spor/frist/tekst.ts:dageneSomStaarFor',
      'utledning/forlengelsene.ts:dageneIKravet',
    ],
  ],
  [
    'StaaendePost',
    'frosset',
    'id',
    [
      UTEN_NY_FRIST,
      POSTENE_BAK,
      'utledning/forlengelsene.ts:dageneForFristen',
      'utledning/forlengelsene.ts:dageneIKravet',
    ],
  ],
  [
    'Bestridelsen',
    'utsagn',
    'utsagn',
    [
      I_SAKENE,
      'spor/frist/utledning.ts:enighetenOmDagene',
      'utledning/forlengelsene.ts:bestridtOmFristen',
      'utledning/forlengelsene.ts:dageneIKravet',
    ],
  ],
  [
    'Utledning',
    'relasjon',
    'bestridelsen',
    [
      I_SAKENE,
      'kommandoer/skriving.ts:brevtekstFor',
      'spor/frist/utledning.ts:enighetenOmDagene',
      'utledning/forlengelsene.ts:bestridtOmFristen',
      'utledning/forlengelsene.ts:dageneIKravet',
    ],
  ],
  [
    'utledning/oppgjoeret.ts',
    'predikat',
    'bestridtAvKravet',
    [I_SAKENE, 'utledning/forlengelsene.ts:bestridtOmFristen'],
  ],
  ['utledning/bestridelsen.ts', 'predikat', 'virksommeBestridelser', [I_SAKENE]],
  ['utledning/bestridelsen.ts', 'predikat', 'postenISaken', [`${I_SAKENE}.gjoeresOppIEnAnnen`]],
  ['Utledning', 'relasjon', 'bestridelsen', [`${I_SAKENE}.gjoeresOppIEnAnnen`]],
  ['Bestridelsen', 'relasjon', 'endringsordre', [`${I_SAKENE}.gjoeresOppIEnAnnen`]],
  ['Enighet', 'relasjon', 'holder', ['spor/frist/utledning.ts:enighetenOmDagene']],
  ['Utledning', 'relasjon', 'inngaarIEndringsordre', [DAGENE_I_SAKEN]],
  ['Dagsvaret', 'frosset svar', 'avslaatt', [DAGENE_I_SAKEN]],
  [
    'spor/frist/utledning.ts',
    'predikat',
    'dageneISaken forlengelseneISaken registrerte',
    [I_SAKENE],
  ],
  [
    'spor/frist/utledning.ts:dageneISaken',
    'frosset svar',
    'frister',
    [
      FORLENGELSENE,
      'spor/frist/utledning.ts:enighetenOmDagene',
      'utledning/forlengelsene.ts:forlengelseneISakene',
    ],
  ],
  [
    'spor/frist/utledning.ts:dageneISaken',
    'relasjon',
    'grunnlag',
    [FORLENGELSENE, 'utledning/forlengelsene.ts:forlengelseneISakene'],
  ],
  ['Utledning', 'relasjon', 'journal', [I_SAKENE]],
  [
    'utledning/forlengelsene.ts:forlengelseneISakene',
    'relasjon',
    'dager i post sakId u virksomme',
    [I_SAKENE, `${I_SAKENE}.gjoeresOppIEnAnnen`],
  ],
  [
    'utledning/forlengelsene.ts:forlengelseneISakene',
    'predikat',
    'krevd',
    ['utledning/forlengelsene.ts:forlengelseneISakene'],
  ],
  ['Endringsordrepost', 'utsagn', 'frister spor', [FRISTENE_I_POSTEN]],
  [
    'Postfrist',
    'utsagn',
    'frist_id',
    [FRISTENE_I_POSTEN, 'utledning/forlengelsene.ts:forlengelseneISakene'],
  ],
  ['Forlengelse', 'frosset svar', 'fristId', [I_SAKENE]],
  ['spor/frist/utledning.ts:forlengelseneISaken', 'predikat', 'tattMed', [I_SAKENE]],
  [FORLENGELSENE, 'predikat', 'ikkeTattMed', [I_SAKENE]],
  // #3175: bestridelsen av utsagn i en endringsordre, erstatningen og telleregelen.
  ['BestridtUtsagn', 'frosset', 'id', ['format/leser.ts']],
  ['Journalrad.data', 'rad', 'utsagn', ['format/leser.ts']],
  ['Utsagn', 'utsagn', 'utsagn', ['format/leser.ts']],
  ['spor/forhold/format.ts', 'utsagn', 'innholdIForholdet', ['format/leser.ts']],
  // OV-U150 punkt 1 og 2: dokumentene partene har lagt til. Utfallet leser dem ikke. Rettingene, henvisningene
  // til dem og omtalen i brevet gjør det (OV-U130 til OV-U134, VS-U146 punkt 10).
  [
    'Domenehendelse',
    'utsagn',
    'lagtTil',
    [
      'frosset/brevdeler.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/dokumentene.ts:dokumenteneI',
    ],
  ],
  ['Domenehendelse', 'relasjon', 'retter lagtTilAv', ['utledning/dokumentene.ts:dokumenteneI']],
  [
    'LagtTil',
    'relasjon',
    'id',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'kommandoer/skriving.ts:lagtTil',
      'utledning/dokumentene.ts:dokumenteneI',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:sammeKorrespondanse',
    ],
  ],
  [
    'LagtTil',
    'relasjon',
    'lagtTilAv',
    [
      'kommandoer/nyttelast.ts:retting',
      'utledning/dokumentene.ts:dokumenteneI',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:sammeKorrespondanse',
      'utledning/dokumentene.ts:sammeKorrespondanseFeil',
    ],
  ],
  ['LagtTil', 'relasjon', 'retter', ['utledning/dokumentene.ts:dokumenteneI']],
  [
    'LagtTil',
    'relasjon',
    'sammeKorrespondanse',
    ['utledning/dokumentene.ts:dokumenteneI', 'utledning/dokumentene.ts:sammeKorrespondanse'],
  ],
  [
    'LagtTil',
    'utsagn',
    'innhold',
    [
      'format/blanketten.ts',
      'frosset/brevdeler.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
      'utledning/dokumentene.ts:harSagtNoe',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'LagtTil',
    'utsagn',
    'sendt',
    [
      'frosset/brevdeler.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'utledning/dokumentene.ts:sammeKorrespondanse',
    ],
  ],
  ['LagtTil', 'utsagn', 'korrespondansetype', ['frosset/brevdeler.ts']],
  [
    'Dokumentpunkt',
    'relasjon',
    'id',
    [
      'format/blanketten.ts',
      'format/leser.ts',
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
    ],
  ],
  [
    'Dokumentpunkt',
    'relasjon',
    'varsel_id',
    [
      'format/leser.ts',
      'kommandoer/skriving.ts:lagtTil',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  [
    'Dokumentpunkt',
    'relasjon',
    'avsender',
    [
      'frosset/brevdeler.ts',
      'utledning/dokumentene.ts:harSagtNoe',
      'utledning/dokumentene.ts:varseletIDokumentet',
    ],
  ],
  ['Dokumentpunkt', 'relasjon', 'spor', ['kommandoer/kommando.ts:dokumentet']],
  ['Dokumentpunkt', 'relasjon', 'svarer_paa', ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa']],
  [
    'Dokumentpunkt',
    'utsagn',
    'art',
    ['format/leser.ts', 'kommandoer/kommando.ts:dokumentet', 'kommandoer/skriving.ts:lagtTil'],
  ],
  ['Dokumentpunkt', 'utsagn', 'hjemmel', ['kommandoer/kommando.ts:dokumentet']],
  [
    'DokumentISaken',
    'relasjon',
    'rettetAv',
    [
      'kommandoer/nyttelast.ts:retting',
      'utledning/dokumentene.ts:dokumenteneI.rett',
      'utledning/dokumentene.ts:gjeldendeDokumenter',
      'utledning/dokumentene.ts:sammeKorrespondanse',
      'utledning/dokumentene.ts:sammeKorrespondanse.siste',
    ],
  ],
  [
    'Utledning',
    'utsagn',
    'dokumentene',
    [
      'kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/nyttelast.ts:retting',
      'kommandoer/nyttelast.ts:sammeKorrespondansen',
      'kommandoer/skriving.ts:lagtTil',
      'utledning/dokumentene.ts:gjeldendeDokumenter',
    ],
  ],
  [
    'HenvisningTilHendelse',
    'relasjon',
    'hendelse element dato',
    ['kommandoer/nyttelast.ts:detPunkteneSvarerPaa.finnes'],
  ],
  ['Dokumentet', 'relasjon', 'korrespondanse', ['utledning/dokumentene.ts:avvikIHenvisningene']],
  [
    'Punktutkast',
    'kommando',
    'id',
    [
      'kommandoer/kommando.ts:dokumentet',
      'kommandoer/nyttelast.ts:punkteneIRettingen',
      'kommandoer/skriving.ts:lagtTil',
    ],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'gjeldendeDokumenter',
    ['kommandoer/nyttelast.ts:henvisningenIInnlegget'],
  ],
  [
    'utledning/dokumentene.ts',
    'predikat',
    'dokumenteneI avvikIHenvisningene',
    ['utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  [
    'utledning/dokumentene.ts:dokumenteneI',
    'utsagn',
    'dokumentene samme feil',
    ['utledning/utled.ts:utledKravOmEndringsordre'],
  ],
  [
    'format/blanketten.ts',
    'relasjon',
    'avvikIKildene',
    ['utledning/dokumentene.ts:avvikIHenvisningene'],
  ],
  // VS-U146 punkt 9, 10 og 17: varslene påberopelsen bygger på, og stedet hvert av dem står.
  ['Krav', 'utsagn', 'varsler', ['spor/forhold/format.ts', 'spor/forhold/tekst.ts']],
  [
    'VarselIPaaberopelsen',
    'relasjon',
    'id',
    [
      'kommandoer/handlinger.ts:kandidater',
      'spor/forhold/format.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
    ],
  ],
  [
    'VarselIPaaberopelsen',
    'relasjon',
    'henvisning',
    [
      'spor/forhold/format.ts',
      'spor/forhold/tekst.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
    ],
  ],
  [
    'VarselIPaaberopelsen.henvisning',
    'relasjon',
    'element',
    ['spor/forhold/tekst.ts', 'utledning/dokumentene.ts:varseletIDokumentet'],
  ],
  [
    'Varselsted',
    'relasjon',
    'dokument',
    [
      'spor/forhold/format.ts',
      'utledning/dokumentene.ts:avvikIHenvisningene',
      'utledning/utled.ts:utledSporene.registrerVarselet',
    ],
  ],
  ['Varselsted', 'relasjon', 'hendelse', ['spor/forhold/format.ts']],
  [
    'spor/forhold/format.ts',
    'relasjon',
    'stedet',
    ['spor/forhold/tekst.ts', 'utledning/utled.ts:utledSporene.lesBrevet'],
  ],
  [
    'spor/forhold/utledning.ts',
    'relasjon',
    'varsleneEtterDato',
    ['kommandoer/handlinger.ts:kandidater', 'spor/forhold/kommando.ts:harVarselvalget'],
  ],
  ['Utsagn', 'relasjon', 'til', ['utledning/utled.ts:utledSporene.sorter']],
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'varselendringene',
    ['utledning/utled.ts:utledSporene'],
  ],
  // VS-U146 punkt 12 og 20 (FM-77): det trekket eller aksepten førte til, frosset i brevet. Bare teksten leser det.
  ['Utsagn', 'frosset', 'utfall', ['frosset/brevtekst.ts']],
  ['Forholdsutfall', 'frosset', 'faller_bort', ['frosset/brevtekst.ts']],
  // VS-U146 punkt 14: varselet mangler, kom for sent, eller begge deler.
  ['Standpunkt', 'utsagn', 'mener', ['spor/forhold/tekst.ts']],
  [
    'typer.ts',
    'utsagn',
    'MENER_OM_VARSELET',
    ['format/format.ts', 'regler/svarkontroll.ts:kontrollerForholdet', 'spor/forhold/format.ts'],
  ],

  ['VarselOmFristen', 'utsagn', 'hjemmel', ['typer.ts:erFristvarsler']],
];
