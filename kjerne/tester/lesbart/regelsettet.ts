/**
 * Radene i `LESBART` for området: regelsettet (`regler/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const REGELSETTET: Lesbar[] = [
  // Regelsettet (regler/).
  [
    'Regelsett',
    'regelsett',
    'versjon gjelderVarslingsplikten gjelderVarslingspliktenForVederlag gyldigeForholdsresultater',
  ],
  ['regler/regelsett.ts', 'regelsett', 'GJELDENDE_REGLER'],
  ['regler/beloep.ts', 'regelsett', 'beloep heleOere tilTall NULL_OERE'],
  ['regler/feil.ts', 'regelsett', 'UgyldigVurdering'],
  // #550: et beløp som ikke er et tall, avvises som en ugyldig vurdering.
  [
    'regler/beloep.ts',
    'regelsett',
    'UgyldigBeloep',
    ['kommandoer/nyttelast.ts', 'spor/vederlag/format.ts', 'regler/vederlag.ts'],
  ],
  // OV-U58: brøkdeler av øre avvises og rundes ikke av.
  [
    'regler/beloep.ts',
    'regelsett',
    'BroekdelAvOere',
    ['regler/vederlag.ts', 'spor/vederlag/kommando.ts'],
  ],
  [
    'regler/forhold.ts',
    'regelsett',
    'erEndringMedVarslingsplikt foersteUnderkategori gyldigeResultater',
  ],
  // GR-U34 punkt 1: når brevet har forbeholdet eller henvisningen, og skjemaet spør (OV-U45).
  [
    'regler/forhold.ts',
    'predikat',
    'forbeholdetGjelder',
    ['frosset/brevdeler.ts:forholdetErUbesvart'],
  ],
  ['regler/forhold.ts:forbeholdetGjelder', 'relasjon', 'spor'],
  ['regler/frist.ts', 'regelsett', 'resultatAvDager'],
  ['regler/vederlag.ts', 'regelsett', 'beregnVederlag gjelderVarslingspliktenForVederlag'],
  ['regler/vederlag.ts', 'regelsett', 'beregnGodkjentBeloep', ['spor/vederlag/frysing.ts']],
  // Vurderingen av beløpet er en av verdiene i regelsettet.
  ['regler/typer.ts', 'regelsett', 'BELOEPSVURDERINGER', ['regler/vederlag.ts']],
  [
    'Fristkrav',
    'regelsett',
    'krevd_dager varsel_type er_svar_paa_foresporsel har_innsigelse_mot_varsel har_tidligere_varsel_i_tide har_begrunnelse_etter_b',
  ],
  [
    'Fristvurdering',
    'utsagn',
    `frist_varsel_ok spesifisert_krav_ok foresporsel_svar_ok begrunnelse_ikke_svar
     vilkar_oppfylt godkjent_dager`,
  ],
  [
    'regler/frist.ts:beregnSynlighet',
    'regelsett',
    'frist_varsel_ok spesifisert_krav_ok foresporsel_svar_ok',
  ],
  // Svaret per post (#1663, 2a-1b): kravposten med `gjelder`, de særskilte med `saerskilt`.
  ['Vederlagssvar', 'regelsett', 'hovedkategori poster'],
  ['Vederlagssvar', 'utsagn', 'varslet_i_tide'],
  ['Postbeloep', 'regelsett', 'krevd'],
  ['Postbeloep', 'utsagn', 'vurdering godkjent_beloep'],
  ['Kravpostsvar', 'relasjon', 'gjelder'],
  ['Kravpostsvar', 'utsagn', 'aksepterer beregningsregel'],
  ['Kravpostsvar.beregningsregel', 'utsagn', 'varselForSent justering'],
  ['RiggOgDriftsvar', 'utsagn', 'varslet_i_tide'],
  ['Postresultat', 'regelsett', 'post krevd'],
  ['Preklusjon', 'regelsett', 'hovedkrav'],
  [
    'Vederlagsberegning',
    'regelsett',
    'beregnings_resultat total_godkjent_beloep subsidiaer_resultat subsidiaer_godkjent_beloep poster',
  ],

  // Byggherrens vurderinger, dagtallene og leddene i oppgjøret (VS-U146, VS-U165).
  [
    'Formutfall',
    'frosset svar',
    'form',
    ['regler/vederlag.ts:formleddene.gir', 'regler/vederlag.ts:girIkkeOppgjoer'],
  ],
  ['Formutfall', 'frosset svar', 'justert', ['regler/vederlag.ts:formleddene.gir']],
  ['Formutfall', 'frosset svar', 'staar_igjen', ['regler/vederlag.ts:girIkkeOppgjoer']],
  [
    'Fristkrav',
    'regelsett',
    'viser_til_foresporsel',
    ['regler/frist.ts:beregnSynlighet', 'regler/frist.ts:kontroller'],
  ],
  [
    'Fristvurdering',
    'regelsett',
    'mener_om_svaret',
    ['regler/frist.ts:feilISvaretPaaForesporselen'],
  ],
  ['Fristvurdering', 'regelsett', 'mener_om_varselet', ['regler/frist.ts:kontroller']],
  [
    'Justeringssvar',
    'regelsett',
    'godtar hvisKravetsForm justert kreverTilbud oensket oensketJustert',
    ['regler/vederlag.ts:avslaarJusteringen'],
  ],
  [
    'Kravpostsvar',
    'regelsett',
    'begrenset_beloep',
    [
      'regler/vederlag.ts:kontroller',
      'regler/vederlag.ts:kontroller.kontrollerBegrensningen',
      'regler/vederlag.ts:postresultater',
      'regler/vederlag.ts:stilteSpoersmaal',
    ],
  ],
  [
    'Kravpostsvar',
    'regelsett',
    'hvis_for_sent',
    [
      'regler/vederlag.ts:kontroller',
      'regler/vederlag.ts:postresultater',
      'regler/vederlag.ts:utledVederlag.skalBliNull',
    ],
  ],
  [
    'Kravpostsvar',
    'regelsett',
    'hvis_kravets_form oensket_justert oensket_oppgjoersform',
    ['regler/vederlag.ts:formleddene', 'regler/vederlag.ts:sammeAvslag'],
  ],
  ['Kravpostsvar', 'regelsett', 'krever_tilbud', ['regler/vederlag.ts:formleddene']],
  ['Kravpostsvar', 'regelsett', 'saerskilt', ['regler/vederlag.ts:stilteSpoersmaal']],
  [
    'Kravpostsvar',
    'regelsett',
    'saerskilt_mener_om_varselet',
    ['regler/vederlag.ts:kontroller.kontrollerBegrensningen'],
  ],
  [
    'Kravpostsvar',
    'regelsett',
    'saerskilt_varslet_i_tide',
    [
      'regler/vederlag.ts:begrensningPaaberopt',
      'regler/vederlag.ts:kontroller.kontrollerBegrensningen',
      'regler/vederlag.ts:stilteSpoersmaal',
    ],
  ],
  [
    'Kravpostsvar',
    'regelsett',
    'staar_igjen',
    ['regler/vederlag.ts:kontroller', 'regler/vederlag.ts:postresultater'],
  ],
  ['Kravpostsvar.beregningsregel', 'regelsett', 'form', ['regler/vederlag.ts:formleddene']],
  [
    'Kravpostsvar.beregningsregel',
    'regelsett',
    'justert',
    ['regler/vederlag.ts:formleddene', 'regler/vederlag.ts:sammeAvslag'],
  ],
  ['Kravpostvarsel', 'relasjon', 'id', ['regler/vederlag.ts:kontrollerVarseletForKravposten']],
  ['Kravpostvarsel', 'utsagn', 'hjemmel', ['regler/vederlag.ts:kontrollerVarseletForKravposten']],
  [
    'Postresultat',
    'regelsett',
    'ledd',
    [
      'regler/vederlag.ts:lesVederlag',
      'regler/vederlag.ts:utledVederlag',
      'regler/vederlag.ts:utledVederlag.harOppgjoer',
      'regler/vederlag.ts:utledVederlag.iLaget',
    ],
  ],
  ['RiggOgDriftsvar', 'regelsett', 'saerskilt', ['regler/vederlag.ts:postnoekkel']],
  ['Vederlagsledd', 'frosset svar', 'beloep', ['regler/vederlag.ts:utledVederlag.iLaget']],
  ['Vederlagsledd', 'frosset svar', 'foererFram', ['regler/vederlag.ts:lesVederlag']],
  ['Vederlagsledd', 'frosset svar', 'oppgjoer', ['regler/vederlag.ts:utledVederlag.harOppgjoer']],
  [
    'regler/frist.ts:kontrollerSvaretPaaFristvarselet(v)',
    'regelsett',
    'begrunnelse_ikke_svar foresporsel_svar_ok mener_om_varselet spesifisert_krav_ok',
    ['regler/frist.ts:kontrollerSvaretPaaFristvarselet'],
  ],
  [
    'regler/vederlag.ts:formleddene',
    'regelsett',
    'utfall vilkaar',
    ['regler/vederlag.ts:postresultater'],
  ],
  [
    'regler/vederlag.ts:kontrollerOppgjoersformen',
    'regelsett',
    'hvis_kravets_form justert oensket_justert',
    ['regler/vederlag.ts:kontrollerOppgjoersformen'],
  ],
  [
    'regler/vederlag.ts:kontrollerSvaretPaaVarselet(v)',
    'regelsett',
    'mener_om_varselet',
    ['regler/vederlag.ts:kontrollerSvaretPaaVarselet'],
  ],
  [
    'regler/vederlag.ts:kontrollerVarseletForKravposten',
    'regelsett',
    'mener_om_varselet mot_varslene oppgjoersform saerskilt_mener_om_varselet saerskilt_mot_varslene saerskilt_varslet_i_tide varsler varslet_i_tide',
    ['regler/vederlag.ts:kontrollerVarseletForKravposten'],
  ],
  [
    'regler/vederlag.ts:kontrollerVarseletForVederlag',
    'regelsett',
    'mener_om_varselet',
    ['regler/vederlag.ts:kontrollerVarseletForVederlag'],
  ],
  [
    'regler/vederlag.ts:stiltIKravposten',
    'regelsett',
    'krever_tilbud',
    ['regler/vederlag.ts:stiltIKravposten'],
  ],
  [
    'regler/vederlag.ts:trengerVarsel',
    'regelsett',
    'oppgjoersform',
    ['regler/vederlag.ts:trengerVarsel'],
  ],
  [
    'regler/vederlag.ts:ubesvartIKravposten',
    'regelsett',
    'hvis_kravets_form oensket_justert oppgjoersform varslet_i_tide',
    ['regler/vederlag.ts:ubesvartIKravposten'],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'justerteEnhetspriser',
    ['regler/vederlag.ts:trengerVarsel'],
  ],
  [
    'typer.ts',
    'utsagn',
    'MENER_OM_VARSELET',
    [
      'regler/frist.ts:feilISvaretPaaForesporselen',
      'regler/frist.ts:kontroller',
      'regler/frist.ts:kontrollerSvaretPaaFristvarselet',
      'regler/vederlag.ts:kontroller.kontrollerBegrensningen',
      'regler/vederlag.ts:kontrollerSvaretPaaVarselet',
      'regler/vederlag.ts:kontrollerVarseletForKravposten',
      'regler/vederlag.ts:kontrollerVarseletForVederlag',
    ],
  ],
];
