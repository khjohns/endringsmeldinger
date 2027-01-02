/**
 * Radene i `LESBART` for området: formatet: skjemaene radene leses og kommandoene kontrolleres mot (`format/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

const UTGIFTER_I_VARSELBREV = 'format/varselendringer.ts:utgifterIVarselbrev';
const VARSELOPPSLAG = 'format/varselendringer.ts:varseloppslag';
const STANDPUNKTENE_MED_VILKAAR = 'spor/vederlag/format.ts:standpunkteneMedVilkaar';

export const FORMATET: Lesbar[] = [
  ['Utsagn', 'utsagn', 'utgifter', [UTGIFTER_I_VARSELBREV]],
  ['spor/vederlag/format.ts', 'utsagn', 'vederlagsvarsleneI', [UTGIFTER_I_VARSELBREV]],
  ['Kravpostvarsel', 'relasjon', 'id', [UTGIFTER_I_VARSELBREV]],
  ['Kravpostvarsel', 'utsagn', 'utgifter', [UTGIFTER_I_VARSELBREV]],
  // Formatet (format.ts): skjemaene radene leses og kommandoene kontrolleres mot.
  [
    'format/format.ts',
    'rad',
    'DOKUMENT KRAV SAK_OPPRETTET STANDPUNKT TILLATTE_STANDPUNKTER SVAR UTSAGN',
    ['format/leser.ts'],
  ],
  // #2998: henvisningsraden og artene den kan ha.
  ['format/format.ts', 'rad', 'HENVISNING_FRA_SAK', ['format/leser.ts:lesJournal']],
  ['typer.ts', 'skjema', 'RELASJONSARTER', ['format/format.ts']],
  [
    'format/format.ts',
    'rad',
    'HJEMMEL',
    ['format/leser.ts', 'spor/frist/frysing.ts:standpunkterIFristen', 'spor/vederlag/kommando.ts'],
  ],
  ['format/format.ts', 'kontekst', 'FORMAT LESERFORMAT', ['versjon.ts']],
  [
    'format/format.ts',
    'rad',
    'FORMAT_MED_BREVOPPBYGNING FORMAT_MED_BREVHODE FORMAT_MED_RAMMETEKST',
    ['format/leser.ts', 'kommandoer/skriving.ts:frysBrevdelene'],
  ],
  // LV-U103: opplysningene om avsenderen fryses med hodet fra format 4.
  [
    'format/format.ts',
    'rad',
    'FORMAT_MED_PARTSOPPLYSNINGER',
    ['format/leser.ts:kontrollerBrevfeltene', 'kommandoer/skriving.ts:frysBrevhode'],
  ],
  ['format/format.ts', 'skjema', 'KRAVINNHOLD', ['spor/forhold/kommando.ts']],
  [
    'format/skjema.ts',
    'skjema',
    'DATO ID liste objekt TEKST',
    [
      'format/format.ts',
      'kommandoer/kommando.ts',
      'spor/forhold/format.ts',
      'spor/vederlag/format.ts',
      'spor/frist/format.ts',
    ],
  ],
  [
    'format/skjema.ts',
    'skjema',
    'objekt',
    ['spor/vederlag/kommando.ts:kravfeil', 'spor/forhold/kommando.ts', 'spor/frist/kommando.ts'],
  ],
  // VS-U26: datoen TE oppgir i påberopelsen. Bare formkontrollen, kontrollen mot
  // brevets dato og brevteksten leser den, så ingen regel vurderer rettidigheten av den.
  ['OPPGITT_DATO', 'skjema', 'endring svikt andre_forhold', ['spor/forhold/format.ts']],
  // Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TEs korrigering av datoen
  // etter VS-U26, og TEs opplysninger om datoen i grunnlagskravet og i korrigeringene. Den
  // siste er TEs siste opplysning; ingen regel vurderer rettidigheten (punkt 11).
  ['Utsagn', 'utsagn', 'felt dato'],
  ['Utledning', 'utsagn', 'datoopplysninger'],
  ['Datoopplysning', 'relasjon', 'id'],
  ['Datoopplysning', 'utsagn', 'felt dato'],
  ['Dokument', 'relasjon', 'id', ['spor/forhold/utledning.ts:opplysningerOmDatoen']],
  ['spor/forhold/utledning.ts:kontrollerKorrigeringene(elementer)', 'relasjon', '*'],
  [
    'spor/forhold/utledning.ts',
    'utsagn',
    'sisteDatoopplysning',
    [
      'spor/forhold/kommando.ts:korrigering',
      'spor/forhold/kommando.ts:datosperre',
      'spor/forhold/kommando.ts:kontrollerKorrigering',
    ],
  ],
  // VS-U86 punkt 12–14 (VS-U82–VS-U85): kunnskapsdatoen etter § 34.1.3 annet ledd, i varselet,
  // i vederlagskravet og i det egne utsagnet. Formkontrollen, kontrollen mot datoen brevet er
  // sendt (VS-U83), at den bare endres i det egne utsagnet (VS-U85) og brevteksten leser den;
  // ingen regel vurderer rettidigheten (punkt 16).
  ['Utsagn', 'utsagn', 'klar_over_utgiftene'],
  ['format/leser.ts:lesUtsagnet(e)', 'rad', 'klar_over_utgiftene'],
  // VS-U87 punkt 27: arbeidet i varselet står i brevet.
  ['Utsagn', 'utsagn', 'arbeid'],
  ['format/leser.ts:lesUtsagnet(e)', 'rad', 'arbeid'],
  ['Kommando', 'kommando', 'klar_over_utgiftene'],
  ['kommandoer/kommando.ts:kunnskapsdatoen(kommando)', 'kommando', 'klar_over_utgiftene'],
  [
    'kommandoer/kommando.ts',
    'kommando',
    'kunnskapsdatoIKommandoen',
    ['kommandoer/nyttelast.ts:kunnskapsdatoEtterBrevet'],
  ],
  ['Utledning', 'utsagn', 'kunnskapsdatoer'],
  ['Kunnskapsopplysning', 'relasjon', 'id'],
  ['Kunnskapsopplysning', 'utsagn', 'dato'],
  // VS-U85: den første opplysningen og hvert eget utsagn blir TEs siste.
  ['Kunnskapsopplysning', 'predikat', 'blirSiste'],
  ['Dokument', 'relasjon', 'id', ['spor/vederlag/utledning.ts:opplysningerOmKunnskapsdatoen']],
  [
    'spor/vederlag/utledning.ts',
    'predikat',
    'kontrollerKunnskapsdatoene opplysningerOmKunnskapsdatoen',
    ['utledning/utled.ts:utledSporene'],
  ],
  [
    'spor/vederlag/utledning.ts',
    'utsagn',
    'sisteKunnskapsdato',
    ['spor/vederlag/kommando.ts:kontrollerKunnskapsdatoen'],
  ],
  [
    'spor/vederlag/kommando.ts',
    'predikat',
    'kunnskapsdatoen',
    ['kommandoer/forutsetninger.ts:henvisning'],
  ],
  [
    'spor/vederlag/kommando.ts',
    'predikat',
    'kontrollerKunnskapsdatoen',
    ['kommandoer/nyttelast.ts:nyttelastkontroll'],
  ],
  [
    'Kommando',
    'kommando',
    'paalegg_mottatt klar_over_forholdet',
    ['spor/forhold/kommando.ts:korrigertDato'],
  ],
  ['spor/forhold/kommando.ts:korrigertDato', 'kommando', 'felt dato'],
  [
    'spor/forhold/kommando.ts',
    'kommando',
    'korrigertDato',
    [
      'kommandoer/nyttelast.ts',
      'kommandoer/skriving.ts:dokument',
      'kommandoer/kommando.ts:datoenIKorrigeringen',
    ],
  ],
  [
    'spor/forhold/kommando.ts:datofeil(innhold)',
    'kommando',
    'hovedkategori underkategori paalegg_mottatt klar_over_forholdet',
    ['spor/forhold/kommando.ts:datofeil'],
  ],
  // OV-U58: beløpene TE krever, som formkontrollen leser for å avvise brøkdeler av øre.
  [
    'spor/vederlag/kommando.ts:oerefeil(innhold)',
    'kommando',
    'kravposter',
    ['spor/vederlag/kommando.ts:oerefeil'],
  ],
  [
    'spor/vederlag/kommando.ts:oerefeil(p)',
    'kommando',
    'beloep anslag kostnadsoverslag',
    ['spor/vederlag/kommando.ts:oerefeil'],
  ],
  // OV-U115 punkt 19–22, arbeidsvalget 07.11 i domenetabellen: skjemaet for vederlagskravet i kommandoen.
  [
    'spor/vederlag/format.ts',
    'skjema',
    'vederlagsinnhold',
    ['spor/vederlag/kommando.ts:kravfeil', 'format/format.ts'],
  ],
  [
    'spor/vederlag/format.ts:vederlagsinnhold',
    'skjema',
    'properties required',
    ['spor/vederlag/kommando.ts:kravfeil'],
  ],
  [
    'spor/frist/format.ts:fristinnhold',
    'skjema',
    'properties required anyOf',
    ['spor/frist/kommando.ts'],
  ],
  ['spor/frist/format.ts', 'skjema', 'fristinnhold', ['spor/frist/kommando.ts']],
  // #1783: formatet for vederlaget i sporet.
  [
    'spor/vederlag/format.ts',
    'skjema',
    'TILLATTE_STANDPUNKTER_I_VEDERLAGET STANDPUNKT_I_VEDERLAGET',
    ['format/format.ts'],
  ],
  [
    'format/skjema.ts',
    'skjema',
    'artfelt',
    ['format/format.ts', 'spor/vederlag/format.ts', 'spor/frist/format.ts'],
  ],
  // #1783: formatet for fristen i sporet.
  [
    'spor/frist/format.ts',
    'skjema',
    'TILLATTE_STANDPUNKTER_I_FRISTEN STANDPUNKT_I_FRISTEN fristinnhold',
    ['format/format.ts'],
  ],
  // #1783: formatet for forholdet i sporet.
  ['spor/forhold/format.ts', 'skjema', 'FORHOLDSINNHOLD', ['format/format.ts']],
  // KA-U53, KA-U56, KA-U75: kravpostene en ny versjon får id og betegnelse for, og
  // versjonsreglene kommandoen og lesingen av journalen bruker.
  [
    'spor/vederlag/kommando.ts:medKravposter(innhold)',
    'kommando',
    'kravposter',
    ['spor/vederlag/kommando.ts:medKravposter'],
  ],
  [
    'Kravversjonsinndata',
    'kommando',
    'kravposter trekker',
    ['spor/vederlag/utledning.ts:kravposteneStrider'],
  ],
  // #1778: versjonsregelen for postene, som vederlaget bruker for kravpostene.
  ['Versjonsinndata', 'kommando', 'poster trekker', ['spor/poster/utledning.ts:posteneStrider']],
  ['Postinndata', 'kommando', 'id betegnelse', ['spor/poster/utledning.ts:posteneStrider']],
  ['Post', 'relasjon', 'id betegnelse', ['spor/poster/utledning.ts']],
  [
    'spor/poster/utledning.ts',
    'predikat',
    'posteneStrider',
    ['spor/vederlag/utledning.ts:kravposteneStrider'],
  ],
  ['spor/vederlag/utledning.ts', 'predikat', 'kravposteneStrider', ['spor/vederlag/kommando.ts']],
  // #1956: fristen deler kontrollen av trekket og av postene som mangler.
  [
    'spor/poster/utledning.ts',
    'predikat',
    'trekketStrider utelattUtenTrekk',
    ['spor/frist/utledning.ts:stridenIFristene'],
  ],
  [
    'spor/poster/utledning.ts',
    'relasjon',
    'brukteBetegnelser',
    ['spor/vederlag/kommando.ts:medKravposter'],
  ],
  [
    'spor/poster/utledning.ts',
    'relasjon',
    'nesteBetegnelse',
    ['spor/vederlag/kommando.ts:medKravposter'],
  ],
  [
    'Kommando.innhold',
    'kommando',
    'paalegg_mottatt klar_over_forholdet',
    ['spor/forhold/kommando.ts:datosperre'],
  ],
  // Datoen parten oppgir, det den gjelder og hvem som oppgir den, som bare kontrollen mot
  // brevets dato leser.
  [
    'kommandoer/nyttelast.ts:OppgittDato',
    'kommando',
    'dato gjelder av',
    ['kommandoer/nyttelast.ts:oppgittDatoEtterBrevet'],
  ],
  [
    'kommandoer/nyttelast.ts',
    'kommando',
    'oppgittDatoEtterBrevet',
    ['kommandoer/avvisning.ts:avvisning'],
  ],
  // #698, #1952: det datoen gjelder, med de samme ordene i meldingene, skjemaet og brevet.
  [
    'spor/forhold/format.ts',
    'brevtekst',
    'DATOEN_GJELDER',
    [
      'kommandoer/nyttelast.ts',
      'spor/forhold/kommando.ts',
      'spor/forhold/tekst.ts',
      'frosset/brevtekst.ts',
      // LV-U93: tittelen på korrigeringen navngir datoen.
      'frosset/brevtittel.ts',
    ],
  ],
  // Brevets dato er serverens tidspunkt i norsk tid (VS-U8).
  ['format/leser.ts', 'kontekst', 'registrertDato', ['kommandoer/skriving.ts:skriv']],
  // HF-U23: akseptfristen i svaret, som brevet ved aksepten sammenlikner med dagen den sendes.
  ['format/leser.ts', 'kontekst', 'registrertDato', ['frosset/brevtekst.ts:utsagnstekst']],
  [
    'regler/akseptfrist.ts',
    'regelsett',
    'etterAkseptfristen',
    ['frosset/brevtekst.ts:utsagnstekst'],
  ],
  ['Svarutkast', 'kommando', 'akseptfrist', ['kommandoer/skriving.ts:svar']],
  [
    'format/skjema.ts',
    'skjema',
    'KALENDERDAG',
    ['format/format.ts', 'kommandoer/kommando.ts', 'spor/vederlag/format.ts'],
  ],
  // #1588: merkingen og tittelen i samme brev nevner samme sak (LV-U27, LV-U48).
  [
    'format/brevet.ts',
    'brevtekst',
    'ulikSakIMerkingenOgTittelen',
    ['format/leser.ts:kontrollerBrevfeltene'],
  ],
  ['spor/vederlag/format.ts:kontrollerSvaretPaaVarselet', 'relasjon', 'gjelder arter'],
  // HF-U23 punkt 1 og 2: kontrollen av akseptfristen leser svarene slik brevet fryser dem.
  [
    'kommandoer/nyttelast.ts:akseptfristeneIBrevet(s)',
    'frosset svar',
    'akseptfrist spor utregning',
    ['kommandoer/nyttelast.ts:akseptfristeneIBrevet'],
  ],
  [
    'UTEN_AKSEPTFRIST',
    'brevtekst',
    'forholdet avslag hele_kravet',
    ['kommandoer/nyttelast.ts:akseptfristeneIBrevet'],
  ],
  [
    'regler/akseptfrist.ts',
    'regelsett',
    'utenAkseptfrist ugyldigAkseptfrist',
    ['kommandoer/nyttelast.ts:akseptfristeneIBrevet', 'kommandoer/nyttelast.ts:ugyldigFrist'],
  ],
  ['Svaretsomfang', 'frosset svar', 'spor godkjennerNoe sammenfall', ['regler/akseptfrist.ts']],
  ['regler/hverdager.ts', 'regelsett', 'erHverdag erLoerdag', ['regler/akseptfrist.ts']],
  [
    'kommandoer/nyttelast.ts',
    'kommando',
    'akseptfristeneIBrevet',
    ['kommandoer/skriving.ts:skriv'],
  ],
  ['kommandoer/skriving.ts:skriv(data)', 'rad', 'svar', ['kommandoer/skriving.ts:skriv']],
  ['TILLATTE_STANDPUNKTER', 'rad', 'art paakrevd', ['format/leser.ts']],
  ['KRAVINNHOLD', 'skjema', 'properties required anyOf'],
  // Kodene i formatet for kategoriene (#335): formen på påberopelsen.
  ['format/koder.ts', 'skjema', 'HOVEDKATEGORIER UNDERKATEGORIER', ['spor/forhold/format.ts']],
  // #516: kategoriene står i regelsettet, så reglene types mot dem.
  ['regler/typer.ts', 'skjema', 'KATEGORIER', ['spor/forhold/format.ts', 'format/koder.ts']],
  ['KATEGORIER', 'skjema', 'endring svikt andre_forhold force_majeure', ['spor/forhold/format.ts']],
  // Oversettelsen fra katalogens koder, for klienten og språkprøven (#335).
  ['format/koder.ts:fraKatalogen(tabell)', 'kommando', '*', ['format/koder.ts']],
  [
    'format/koder.ts:kategoriFraKatalogen',
    'kommando',
    'hovedkategori underkategori',
    ['format/koder.ts'],
  ],
  // EO-U49 punkt 1, 20, 21 og 69: utsagnene som bare står i brevet med endringsordren.
  [
    'format/brevet.ts',
    'skjema',
    'iEndringsordren etterEndringsordren',
    ['format/leser.ts', 'utledning/utled.ts', 'utledning/endringsordre.ts'],
  ],
  // #3280: oppgjøret av det som er bestridt (EO-U72–EO-U75).
  ['VEDERLAG_I_POSTEN', 'skjema', 'beloep fradrag justert oppgjoersform', ['format/format.ts']],
  ['spor/frist/format.ts:standpunktIFristen(e)', 'rad', 'blir_null', ['spor/frist/format.ts']],
  ['Kravpost', 'relasjon', 'bestrider', ['spor/vederlag/format.ts']],
  ['MedInnhold', 'relasjon', 'id', ['spor/vederlag/format.ts']],
  [
    'spor/vederlag/format.ts:standpunktIVederlaget(e)',
    'rad',
    'blir_null',
    ['spor/vederlag/format.ts'],
  ],
  // #3524: svaret på forholdet og varslene påberopelsen bygger på, i det nye formatet.
  ['spor/forhold/format.ts', 'skjema', 'NYTT_SVAR_PAA_FORHOLDET', ['format/format.ts']],
  ['format/leser.ts:lesSvar(v)', 'rad', 'spor', ['format/leser.ts:lesSvar']],
  ['format/leser.ts:lesKravet(e)', 'rad', 'varsler', ['format/leser.ts:lesKravet']],
  ['Krav', 'utsagn', 'varsler', ['utledning/utled.ts']],
  ['VarselIPaaberopelsen', 'utsagn', 'id henvisning henvisning.dato', ['utledning/utled.ts']],
  ['Utledning', 'utsagn', 'journal', ['kommandoer/skriving.ts']],
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'varseletForForholdssvaret',
    ['spor/forhold/kommando.ts'],
  ],
  ['frosset/byggeklosser.ts', 'predikat', 'gjelderVarslingsplikten', ['spor/forhold/kommando.ts']],
  [
    'kommandoer/skriving.ts:lagreSvarene(data)',
    'rad',
    'svar',
    ['kommandoer/skriving.ts:lagreSvarene'],
  ],
  [
    'kommandoer/skriving.ts:lagreSvarene(s)',
    'rad',
    'spor',
    ['kommandoer/skriving.ts:lagreSvarene'],
  ],
  // VS-U146 punkt 17: datoen for pålegget, eller datoen totalentreprenøren ble klar over forholdet.
  ['Forholdsinnhold', 'utsagn', 'datoer', ['spor/forhold/format.ts']],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'innholdIForholdet',
    [
      'spor/forhold/kommando.ts:oppgitteDatoerIForholdet',
      'spor/forhold/kommando.ts:utdypningIForholdet',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'datoenIPaaberopelsen',
    [
      'frosset/brevtekst.ts',
      'spor/forhold/kommando.ts:oppgitteDatoerIForholdet',
      'spor/forhold/kommando.ts:utdypningIForholdet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:opplysningerOmDatoen',
    ],
  ],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'datofeltene',
    [
      'spor/forhold/kommando.ts:datofeil',
      'spor/forhold/kommando.ts:kontrollerKorrigering',
      'spor/forhold/kommando.ts:korrigering',
    ],
  ],
  [
    'spor/forhold/format.ts:datoenIPaaberopelsen',
    'utsagn',
    'felt',
    [
      'frosset/brevtekst.ts',
      'spor/forhold/kommando.ts:oppgitteDatoerIForholdet',
      'spor/forhold/kommando.ts:utdypningIForholdet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:opplysningerOmDatoen',
    ],
  ],
  [
    'spor/forhold/format.ts:datoenIPaaberopelsen',
    'utsagn',
    'dato',
    [
      'frosset/brevtekst.ts',
      'spor/forhold/kommando.ts:oppgitteDatoerIForholdet',
      'spor/forhold/tekst.ts',
      'spor/forhold/utledning.ts:opplysningerOmDatoen',
    ],
  ],
  // VS-U146 punkt 14: leseren og kontrollen av svaret på varselet om forholdet.
  ['format/leser.ts:standpunkterISvaret(e)', 'rad', 'mener', ['format/leser.ts']],
  [
    'Svarvurdering',
    'utsagn',
    'mener_om_varselet',
    ['spor/forhold/kommando.ts:begrunnelseIForholdet'],
  ],
  [
    'regler/svarkontroll.ts:kontrollerForholdet',
    'utsagn',
    'mener_om_varselet',
    ['regler/svarkontroll.ts:kontrollerForholdet'],
  ],
  ['typer.ts', 'skjema', 'PUNKTARTER', ['format/format.ts']],
  ['format/format.ts', 'skjema', 'PUNKTFELT', ['kommandoer/kommando.ts']],
  ['format/format.ts', 'skjema', 'LAGT_TIL IKKE_I_SAKEN', ['format/leser.ts']],

  // Henvisninger til varslene og standpunktene i det sendte svaret (OV-U150, MM-U79).
  [
    'Dokument',
    'relasjon',
    'id',
    [VARSELOPPSLAG, 'format/varselendringer.ts:varseloppslagVedSvaret'],
  ],
  [
    'Dokumentpunkt',
    'relasjon',
    'avsender id spor varsel_id',
    ['format/varselendringer.ts:varselpunkt'],
  ],
  ['Dokumentpunkt', 'utsagn', 'art hjemmel utgifter', ['format/varselendringer.ts:varselpunkt']],
  ['FORHOLDSUTFALL', 'skjema', 'anyOf', ['format/format.ts:?']],
  [
    'FellesSvar',
    'frosset svar',
    'utregning',
    ['spor/frist/format.ts:dagsvarene', 'spor/vederlag/format.ts:svarenePaaKravpostene'],
  ],
  [
    'FellesSvar',
    'relasjon',
    'dokument',
    [
      'format/varselendringer.ts:varseloppslagVedSvaret',
      'format/varselendringer.ts:oppslagIBrevene',
    ],
  ],
  [
    'FellesSvar',
    'utsagn',
    'standpunkter',
    [
      'spor/frist/format.ts:fristvarseletsHjemmel',
      'spor/vederlag/format.ts:beloepetErAvslaatt',
      'spor/vederlag/format.ts:fasteBeloepISvaret',
      'spor/vederlag/format.ts:harKrevdTilbud',
      STANDPUNKTENE_MED_VILKAAR,
      'spor/vederlag/format.ts:svarenePaaKravpostene',
      'spor/vederlag/format.ts:svaretGjelderEtVarsel',
    ],
  ],
  [
    'Formutfall',
    'frosset svar',
    'form',
    [
      'spor/vederlag/format.ts:beloepeneILeddene',
      'spor/vederlag/format.ts:hovedleddet',
      'spor/vederlag/format.ts:oppgjoeretIKravpostene',
    ],
  ],
  ['Fristinndata', 'kommando', 'frist_id navn nummer', ['spor/frist/format.ts:fristnoekkel']],
  [
    'Fristinnhold',
    'relasjon',
    'viser_til',
    [VARSELOPPSLAG, 'format/varselendringer.ts:varseloppslag.forFristkravet'],
  ],
  ['Fristrad', 'frosset svar', 'alternativer', ['spor/frist/format.ts:dagtallene']],
  ['Fristrad.alternativer', 'frosset svar', 'dager', ['spor/frist/format.ts:dagtallene']],
  ['InnsigelseIFristen', 'utsagn', 'innsigelse', ['spor/frist/format.ts:gjelderFristen']],
  [
    'KjentVarsel',
    'relasjon',
    'varsel',
    [VARSELOPPSLAG, 'format/varselendringer.ts:varseloppslag.forPost'],
  ],
  ['Krav', 'relasjon', 'dokument', ['format/varselendringer.ts:varseloppslag.krav']],
  ['Krav', 'utsagn', 'varsler', [VARSELOPPSLAG]],
  ['Krav.innhold', 'relasjon', 'svarer_paa viser_til', ['spor/frist/format.ts:innholdIFristen']],
  [
    'Kravpost',
    'utsagn',
    'saerskilt',
    [
      'spor/vederlag/format.ts:krevdIKravposten',
      'spor/vederlag/format.ts:krevdIVederlaget',
      'spor/vederlag/format.ts:varslenePostenTrenger',
    ],
  ],
  [
    'Kravpost',
    'utsagn',
    'varsler',
    [
      VARSELOPPSLAG,
      'format/varselendringer.ts:varseloppslag.historikkForPost',
      'format/varselendringer.ts:varseloppslag.krav',
      'spor/vederlag/format.ts:varsleneMedHjemmel',
      'spor/vederlag/format.ts:vederlagsvarsleneI',
    ],
  ],
  [
    'Kravpostvarsel',
    'relasjon',
    'henvisning',
    [
      'format/varselendringer.ts:medDatoen',
      'format/varselendringer.ts:varseloppslag.forPost',
      'spor/vederlag/format.ts:erKravetSelv',
      'spor/vederlag/format.ts:stedetForVarselet',
    ],
  ],
  [
    'Kravpostvarsel',
    'relasjon',
    'id',
    [
      'format/varselendringer.ts:varseloppslag.bygger',
      'format/varselendringer.ts:varseloppslag.forPost',
      'spor/vederlag/format.ts:varsleneMedHjemmel',
    ],
  ],
  [
    'Kravpostvarsel',
    'utsagn',
    'hjemmel',
    [
      'format/varselendringer.ts:varseloppslag.historikkForPost',
      'spor/vederlag/format.ts:varsleneMedHjemmel',
      'spor/vederlag/format.ts:vederlagsvarsleneI',
    ],
  ],
  ['LagtTil', 'utsagn', 'innhold', ['format/varselendringer.ts:varselpunkt']],
  [
    'OPPGJOERSHJEMMEL',
    'utsagn',
    'enhetspriser regningsarbeid tilbud',
    ['spor/vederlag/format.ts:standpunktIVederlaget'],
  ],
  ['OPPGJOER_I_UTFALLET', 'skjema', 'anyOf', ['format/format.ts:?']],
  ['Standpunkt', 'utsagn', 'blirNull', ['spor/vederlag/format.ts:beloepetErAvslaatt']],
  ['Standpunkt', 'utsagn', 'gjelderIkke', ['spor/frist/format.ts:vilkaarMedFrister']],
  [
    'Standpunkt',
    'utsagn',
    'kravetsForm',
    [
      'spor/vederlag/format.ts:avslaarJusteringenISvaret',
      'spor/vederlag/format.ts:menerUtenJustering',
    ],
  ],
  ['Standpunkt', 'utsagn', 'rekkefolge', ['spor/vederlag/format.ts:iRekkefolgen']],
  ['Standpunktsvilkaar', 'regelsett', 'standpunkt vilkaar', [STANDPUNKTENE_MED_VILKAAR]],
  [
    'SvarPaaForholdet',
    'utsagn',
    'godkjenner innsigelser',
    ['spor/forhold/format.ts:standpunktenePaaForholdet'],
  ],
  [
    'SvarPaaForholdet.godkjenner',
    'utsagn',
    'resultat',
    ['spor/forhold/format.ts:resultatIForholdet'],
  ],
  [
    'SvarPaaForholdet.innsigelser',
    'relasjon',
    'mot_varslene',
    ['spor/forhold/format.ts:rettidighetEtter322'],
  ],
  [
    'SvarPaaForholdet.innsigelser',
    'utsagn',
    'mener',
    ['spor/forhold/format.ts:rettidighetEtter322'],
  ],
  [
    'Utregningsrad',
    'frosset svar',
    'ledd',
    [
      'spor/vederlag/format.ts:beloepeneILeddene',
      'spor/vederlag/format.ts:harTapsledd',
      'spor/vederlag/format.ts:hovedleddet',
      'spor/vederlag/format.ts:oppgjoeretIKravpostene',
      'spor/vederlag/format.ts:standpunktIVederlaget',
      STANDPUNKTENE_MED_VILKAAR,
    ],
  ],
  ['Utsagn', 'relasjon', 'fra poster varsel', [VARSELOPPSLAG]],
  ['Utsagn', 'relasjon', 'til', [VARSELOPPSLAG, 'spor/vederlag/format.ts:vederlagsvarsleneI']],
  [
    'VarselIPaaberopelsen.henvisning',
    'utsagn',
    'dato',
    ['format/varselendringer.ts:varseloppslag.forPost', 'spor/forhold/format.ts:ordnedeVarsler'],
  ],
  [
    'VarselIPaaberopelsen.henvisning',
    'utsagn',
    'element',
    [
      'spor/forhold/format.ts:elementetMedVarselet',
      'spor/forhold/format.ts:varselkilden',
      'spor/vederlag/format.ts:erKravetSelv',
    ],
  ],
  ['Varselsted', 'relasjon', 'dokument hendelse', ['spor/vederlag/format.ts:stedetForVarselet']],
  [
    'Vederlagsinnhold',
    'relasjon',
    'viser_til',
    [
      VARSELOPPSLAG,
      'format/varselendringer.ts:varseloppslag.krav',
      'spor/vederlag/format.ts:innholdIVederlaget',
      'spor/vederlag/format.ts:vederlagsvarsleneI',
    ],
  ],
  [
    'Vederlagsledd',
    'frosset svar',
    'beloep',
    [
      'spor/vederlag/format.ts:beloepeneILeddene',
      'spor/vederlag/format.ts:beloepetErAvslaatt',
      'spor/vederlag/format.ts:oppgjoeretIKravpostene',
      STANDPUNKTENE_MED_VILKAAR,
    ],
  ],
  [
    'Vederlagsledd',
    'frosset svar',
    'foererFram',
    [
      'spor/vederlag/format.ts:beloepetErAvslaatt',
      'spor/vederlag/format.ts:harTapsledd',
      'spor/vederlag/format.ts:standpunktIVederlaget',
      STANDPUNKTENE_MED_VILKAAR,
      'spor/vederlag/format.ts:svarenePaaKravpostene',
    ],
  ],
  ['Vederlagsledd', 'frosset svar', 'foererIkkeFram', [STANDPUNKTENE_MED_VILKAAR]],
  [
    'Vederlagsledd',
    'frosset svar',
    'oppgjoer',
    [
      'spor/vederlag/format.ts:beloepeneILeddene',
      'spor/vederlag/format.ts:hovedleddet',
      'spor/vederlag/format.ts:oppgjoeretIKravpostene',
      'spor/vederlag/format.ts:svarenePaaKravpostene',
    ],
  ],
  [
    'format/skjema.ts',
    'skjema',
    'MOT_VARSLENE',
    ['format/format.ts:?', 'spor/forhold/format.ts:?', 'spor/vederlag/format.ts:?'],
  ],
  ['format/skjema.ts', 'skjema', 'ID artfelt liste objekt', ['format/varselendringer.ts:?']],
  [
    'format/skjema.ts',
    'skjema',
    'KALENDERDAG',
    ['format/varselendringer.ts:?', 'spor/frist/format.ts:?'],
  ],
  ['format/skjema.ts', 'skjema', 'lesVarselIder', ['spor/forhold/format.ts:rettidighetEtter322']],
  [
    'format/varselendringer.ts',
    'predikat',
    'varsleneEtter',
    ['spor/forhold/format.ts:ordnedeVarsler'],
  ],
  [
    'format/varselendringer.ts',
    'skjema',
    'VARSELENDRINGENE VARSLER_I_PAABEROPELSEN',
    ['format/format.ts:?'],
  ],
  ['format/varselendringer.ts.VARSLENE', 'skjema', 'items', ['format/varselendringer.ts:?']],
  [
    VARSELOPPSLAG,
    'predikat',
    'brev til',
    [
      'format/varselendringer.ts:varseloppslag.forPost',
      'format/varselendringer.ts:varseloppslag.historikkForPost',
    ],
  ],
  [VARSELOPPSLAG, 'predikat', 'forPost', ['format/varselendringer.ts:varsleneEtter']],
  [VARSELOPPSLAG, 'predikat', 'fra', ['format/varselendringer.ts:varseloppslag.forPost']],
  [VARSELOPPSLAG, 'predikat', 'krav', ['format/varselendringer.ts:kravMedVarselendringer']],
  [
    'format/varselendringer.ts:varseloppslag.forPost',
    'predikat',
    'varsler',
    ['format/varselendringer.ts:varseloppslag.forPost'],
  ],
  [
    'format/varselendringer.ts:varseloppslag.forPost',
    'relasjon',
    'id',
    ['format/varselendringer.ts:varseloppslag.forPost'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'avslaarJusteringen',
    ['spor/vederlag/format.ts:avslaarJusteringenISvaret'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'girIkkeOppgjoer',
    ['spor/vederlag/format.ts:svarenePaaKravpostene'],
  ],
  [
    'regler/vederlag.ts',
    'regelsett',
    'vilkaarForForm',
    [
      'spor/vederlag/format.ts:iRekkefolgen',
      'spor/vederlag/format.ts:iRekkefolgen.plassen',
      STANDPUNKTENE_MED_VILKAAR,
    ],
  ],
  [
    'spor/forhold/format.ts:varseletEtter322',
    'relasjon',
    'id',
    ['spor/forhold/format.ts:elementetMedVarselet'],
  ],
  ['spor/frist/format.ts', 'skjema', 'FORESPORSLER', ['format/format.ts:?']],
  ['spor/frist/format.ts', 'skjema', 'FRISTVARSEL_I_DOKUMENT', ['format/varselendringer.ts:?']],
  [
    'spor/frist/format.ts',
    'utsagn',
    'innholdIFristen',
    [VARSELOPPSLAG, 'format/varselendringer.ts:varseloppslag.forFristkravet'],
  ],
  [
    'spor/frist/format.ts:standpunktIFristen(e)',
    'rad',
    'dager dager_maatte_forstaa foresporsler gjelder_ikke hvis_tapt',
    ['spor/frist/format.ts:standpunktIFristen'],
  ],
  [
    'spor/frist/format.ts:vilkaarMedFrister',
    'utsagn',
    'punkt',
    ['spor/frist/format.ts:vilkaarForFriststandpunkt'],
  ],
  [
    'spor/vederlag/format.ts',
    'skjema',
    'KRAVPOSTVARSEL VARSEL_OM_VEDERLAGET',
    ['format/varselendringer.ts:?'],
  ],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'innholdIVederlaget kravposterI',
    [VARSELOPPSLAG, 'format/varselendringer.ts:varseloppslag.krav'],
  ],
  [
    'spor/vederlag/format.ts:oppgjoeretIKravpostene',
    'frosset svar',
    'gjelder godtatt ledd tapt venter',
    ['spor/vederlag/format.ts:svarenePaaKravpostene'],
  ],
  [
    'spor/vederlag/format.ts:standpunktIVederlaget(e)',
    'rad',
    'godkjenner hvis_for_sent hvis_kravets_oppgjoersform kravets_form rekkefolge staar_igjen',
    ['spor/vederlag/format.ts:standpunktIVederlaget'],
  ],
  [
    'spor/vederlag/format.ts:svarenePaaKravpostene',
    'frosset svar',
    'avslaatt',
    ['spor/vederlag/format.ts:vederlagskravetErAvslaatt'],
  ],
  [
    'spor/vederlag/format.ts:svarenePaaKravpostene',
    'frosset svar',
    'venter',
    ['spor/vederlag/format.ts:venterPaaTilbud'],
  ],
  [
    'typer.ts',
    'predikat',
    'erFristvarsler',
    [VARSELOPPSLAG, 'spor/vederlag/format.ts:vederlagsvarsleneI'],
  ],
  ['typer.ts', 'utsagn', 'FRISTINNSIGELSER', ['spor/frist/format.ts:?']],
  [
    'typer.ts',
    'utsagn',
    'KRAVPOSTVARSLER MENER_OM_VARSELET VEDERLAGSVILKAAR',
    ['spor/vederlag/format.ts:?'],
  ],
  // #3325: trekket av bestridelsen, og utsagnene fristkravet gjelder (EO-U95, EO-U96).
  ['Krav.innhold', 'relasjon', 'bestrider', ['spor/frist/format.ts']],
];
