/**
 * Radene i `LESBART` for området: formatet: skjemaene radene leses og kommandoene kontrolleres mot (`format/`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const FORMATET: Lesbar[] = [
  // Formatet (format.ts): skjemaene radene leses og kommandoene kontrolleres mot.
  [
    'format/format.ts',
    'rad',
    'BESLUTNINGSGRUNNLAG DOKUMENT KRAV SAK_OPPRETTET STANDPUNKT TILLATTE_STANDPUNKTER SVAR UTSAGN',
    ['format/leser.ts'],
  ],
  // #2998: henvisningsraden og artene den kan ha.
  ['format/format.ts', 'rad', 'HENVISNING_FRA_SAK', ['format/leser.ts:lesJournal']],
  ['typer.ts', 'skjema', 'RELASJONSARTER', ['format/format.ts']],
  [
    'format/format.ts',
    'rad',
    'HJEMMEL',
    [
      'format/leser.ts',
      'spor/frist/frysing.ts:standpunkterIFristen',
      'spor/vederlag/kommando.ts',
      'spor/forhold/frysing.ts',
    ],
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
  // Arbeidsvalget i #479: metodene byggherren kan oppgi etter § 34.2.2.
  [
    'spor/vederlag/format.ts',
    'skjema',
    'METODER',
    ['regler/vederlag.ts:kontrollerOppgjoersformen'],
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
  [
    'Vederlagsinnhold.saerskilt',
    'utsagn',
    'produktivitet',
    ['spor/vederlag/format.ts:kunnskapsdatoIKravet'],
  ],
  [
    'Produktivitetspost',
    'utsagn',
    'klar_over_utgiftene',
    ['spor/vederlag/format.ts:kunnskapsdatoIKravet'],
  ],
  [
    'spor/vederlag/format.ts',
    'utsagn',
    'kunnskapsdatoIKravet',
    [
      'kommandoer/kommando.ts:kunnskapsdatoIKommandoen',
      'spor/vederlag/kommando.ts:kunnskapsdatoISperren',
      'spor/vederlag/kommando.ts:kravfeil',
      'spor/vederlag/utledning.ts:kontrollerKunnskapsdatoene',
      'spor/vederlag/utledning.ts:opplysningerOmKunnskapsdatoen',
    ],
  ],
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
    [
      'spor/vederlag/kommando.ts:kunnskapsdatoenErOppgitt',
      'spor/vederlag/kommando.ts:kontrollerKunnskapsdatoen',
      'kommandoer/skriving.ts:brevtekstFor',
    ],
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
    'kravposter saerskilt saerskilt.produktivitet saerskilt.produktivitet.beloep saerskilt.produktivitet.anslag saerskilt.produktivitet.kostnadsoverslag',
    ['spor/vederlag/kommando.ts:oerefeil'],
  ],
  // #1294: justerte enhetspriser og varselet for den særskilte posten avvises til de er bygget.
  [
    'spor/vederlag/kommando.ts:ikkeByggetISaerskilt(innhold)',
    'kommando',
    'saerskilt',
    ['spor/vederlag/kommando.ts:ikkeByggetISaerskilt'],
  ],
  [
    'spor/vederlag/kommando.ts:ikkeByggetISaerskilt(erObjekt(innhold) ? (innhold as Innhold).saerskilt : undefined)',
    'kommando',
    'produktivitet',
    ['spor/vederlag/kommando.ts:ikkeByggetISaerskilt'],
  ],
  // #1775: rigg og drift i forlenget byggetid avvises til #1724 har satt formen.
  [
    'spor/vederlag/kommando.ts:harRiggOgDrift(innhold)',
    'kommando',
    'saerskilt',
    ['spor/vederlag/kommando.ts:harRiggOgDrift'],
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
    'properties required anyOf',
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
    'TILLATTE_STANDPUNKTER_I_VEDERLAGET STANDPUNKT_I_VEDERLAGET UTREGNINGSSKJEMA_I_VEDERLAGET',
    ['format/format.ts'],
  ],
  [
    'format/skjema.ts',
    'skjema',
    'artfelt',
    [
      'format/format.ts',
      'spor/forhold/format.ts',
      'spor/vederlag/format.ts',
      'spor/frist/format.ts',
    ],
  ],
  // #1783: formatet for fristen i sporet.
  [
    'spor/frist/format.ts',
    'skjema',
    'TILLATTE_STANDPUNKTER_I_FRISTEN STANDPUNKT_I_FRISTEN fristinnhold RELASJON_I_FRISTKRAVET UTREGNINGSSKJEMA_I_FRISTEN',
    ['format/format.ts'],
  ],
  // #1783: formatet for forholdet i sporet.
  [
    'spor/forhold/format.ts',
    'skjema',
    'TILLATTE_STANDPUNKTER_I_FORHOLDET STANDPUNKT_I_FORHOLDET FORHOLDSINNHOLD',
    ['format/format.ts'],
  ],
  // KA-U53, KA-U56, KA-U75: kravpostene en ny versjon får id og betegnelse for, og
  // versjonsreglene kommandoen og lesingen av journalen bruker.
  [
    'spor/vederlag/kommando.ts:medKravposter(innhold)',
    'kommando',
    'kravposter',
    ['spor/vederlag/kommando.ts:medKravposter'],
  ],
  [
    'spor/vederlag/kommando.ts:medKravposter(p)',
    'kommando',
    'id',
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
  ['spor/vederlag/utledning.ts', 'predikat', 'saerskiltStrider', ['spor/vederlag/kommando.ts']],
  // #1956: fristen deler kontrollen av trekket og av postene som mangler.
  [
    'spor/poster/utledning.ts',
    'predikat',
    'trekketStrider utelattUtenTrekk',
    ['spor/frist/utledning.ts:stridenIFristene'],
  ],
  // KA-U83: den særskilte vederlagsjusteringen mangler som en post uten trekk.
  [
    'spor/poster/utledning.ts',
    'predikat',
    'trekketStrider utelattUtenTrekk',
    ['spor/vederlag/utledning.ts:saerskiltStrider'],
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
  // VS-U87 punkt 22 og 23: varselet for hver kravpost, lest av skriveren for brevteksten (A6).
  [
    'spor/vederlag/utledning.ts',
    'relasjon',
    'kravpostvarslene',
    ['spor/vederlag/kommando.ts:kravpostvarslerIBrevet'],
  ],
  // VS-U50: om kravposten viser til et varsel etter samme bestemmelse før kravet.
  [
    'spor/vederlag/utledning.ts',
    'predikat',
    'kravpostvarseletStrider',
    ['spor/vederlag/kommando.ts'],
  ],
  [
    'spor/vederlag/utledning.ts:kravpostvarseletStrider',
    'utsagn',
    'hjemmel id',
    ['spor/vederlag/utledning.ts:kravpostvarseletStrider'],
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
  ['Svar', 'utsagn', 'akseptfrist', ['frosset/brevtekst.ts:utsagnstekst']],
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
  ['format/leser.ts:lesSvar(e)', 'rad', 'akseptfrist', ['format/leser.ts']],
  // VS-U96 punkt 38: svaret bare på varselet i kravversjonen.
  ['format/leser.ts:lesSvar(e)', 'rad', 'bare_varselet', ['format/leser.ts']],
  // VS-U96 punkt 38: standpunktene for hvert varsel i svaret på varselet.
  ['spor/vederlag/format.ts:kontrollerSvaretPaaVarselet', 'relasjon', 'gjelder arter'],
  // HF-U23 punkt 1 og 2: kontrollen av akseptfristen leser svarene slik brevet fryser dem.
  [
    'kommandoer/nyttelast.ts:akseptfristeneIBrevet(s)',
    'frosset svar',
    'akseptfrist spor utregning beslutningsgrunnlag',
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
  [
    'spor/vederlag/format.ts',
    'frosset svar',
    'godkjennerBeloepIEtLag',
    ['kommandoer/nyttelast.ts'],
  ],
  ['spor/frist/format.ts', 'frosset svar', 'godkjennerDagerIEtLag', ['kommandoer/nyttelast.ts']],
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
  ['regler/typer.ts', 'regelsett', 'FRISTRESULTATER', ['spor/frist/format.ts']],
  ['regler/typer.ts', 'regelsett', 'FORHOLDSRESULTATER', ['spor/forhold/format.ts']],
  ['regler/typer.ts', 'regelsett', 'VEDERLAGSRESULTATER SAERSKILTE', ['spor/vederlag/format.ts']],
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
  ['Standpunkt', 'utsagn', 'blirNull', ['spor/vederlag/format.ts:vederlagskravetErAvslaatt']],
  ['Svar', 'frosset svar', 'utregning', ['spor/vederlag/format.ts:vederlagskravetErAvslaatt']],
  [
    'spor/vederlag/format.ts:standpunktIVederlaget(e)',
    'rad',
    'blir_null',
    ['spor/vederlag/format.ts'],
  ],
  [
    'spor/vederlag/format.ts:vederlagskravetErAvslaatt',
    'relasjon',
    'saerskilt',
    ['spor/vederlag/format.ts'],
  ],
  ['Svar', 'frosset svar', 'utregning', ['spor/frist/format.ts']],
  // #3524: svaret på forholdet og varslene påberopelsen bygger på, i det nye formatet.
  [
    'spor/forhold/format.ts',
    'skjema',
    'VARSLER_I_PAABEROPELSEN NYTT_SVAR_PAA_FORHOLDET',
    ['format/format.ts', 'format/leser.ts:lesNyttSvar'],
  ],
  ['spor/forhold/format.ts', 'rad', 'standpunkterINyttSvar', ['format/leser.ts:lesNyttSvar']],
  [
    'format/leser.ts:lesNyttSvar(v)',
    'rad',
    'id gjelder erstatter regelversjon varslingsplikt',
    ['format/leser.ts:lesNyttSvar'],
  ],
  ['format/leser.ts:lesSvar(v)', 'rad', 'spor', ['format/leser.ts:lesSvar']],
  ['format/leser.ts:lesKravet(e)', 'rad', 'varsler', ['format/leser.ts:lesKravet']],
  ['format/skjema.ts', 'skjema', 'KALENDERDAG', ['spor/forhold/format.ts']],
  ['format/skjema.ts', 'rad', 'Uforstaatt', ['spor/forhold/format.ts:standpunkterINyttSvar']],
  [
    'spor/forhold/format.ts:standpunkterINyttSvar(svar)',
    'rad',
    'id gjelder innsigelser godkjenner varslingsplikt',
    ['spor/forhold/format.ts:standpunkterINyttSvar'],
  ],
  [
    'spor/forhold/format.ts:standpunkterINyttSvar',
    'rad',
    'resultat mener',
    ['spor/forhold/format.ts:standpunkterINyttSvar'],
  ],
  ['Svar', 'rad', 'uoversatt', ['utledning/oversettelsen.ts']],
  ['Krav', 'utsagn', 'varsler', ['spor/forhold/utledning.ts:avvikIVarslene', 'utledning/utled.ts']],
  [
    'VarselIPaaberopelsen',
    'utsagn',
    'id henvisning henvisning.dato',
    [
      'spor/forhold/utledning.ts:avvikIVarslene',
      'spor/forhold/utledning.ts:elementetMedVarselet',
      'spor/forhold/utledning.ts:varseletForForholdssvaret',
      'utledning/kontroller.ts:viserPaaberopelsenTil',
      'utledning/utled.ts',
    ],
  ],
  [
    'Dokument',
    'relasjon',
    'id',
    ['spor/forhold/utledning.ts:avvikIVarslene', 'spor/forhold/utledning.ts:elementetMedVarselet'],
  ],
  ['format/leser.ts', 'kontekst', 'registrertDato', ['spor/forhold/utledning.ts:avvikIVarslene']],
  [
    'format/leser.ts',
    'utsagn',
    'dokumenterI',
    ['spor/forhold/utledning.ts:elementetMedVarselet', 'utledning/oversettelsen.ts'],
  ],
  [
    'Utledning',
    'utsagn',
    'journal',
    [
      'spor/forhold/utledning.ts:elementetMedVarselet',
      'utledning/oversettelsen.ts',
      'kommandoer/skriving.ts',
    ],
  ],
  [
    'utledning/varslene.ts',
    'predikat',
    'varseletFoerBrevet',
    ['spor/forhold/utledning.ts:varseletForForholdssvaret'],
  ],
  ['frosset/frysing.ts', 'frosset', 'beslutningsgrunnlag', ['utledning/oversettelsen.ts']],
  ['spor/forhold/utledning.ts', 'predikat', 'avvikIVarslene', ['utledning/utled.ts']],
  [
    'spor/forhold/utledning.ts',
    'predikat',
    'varseletForForholdssvaret',
    ['utledning/oversettelsen.ts', 'utledning/innsigelser.ts', 'spor/forhold/kommando.ts'],
  ],
  ['Krav', 'relasjon', 'dokument', ['utledning/kontroller.ts:viserPaaberopelsenTil']],
  [
    'utledning/oversettelsen.ts',
    'frosset',
    'oversettForholdet',
    ['utledning/utled.ts', 'kommandoer/skriving.ts:brevtekstFor'],
  ],
  ['frosset/byggeklosser.ts', 'predikat', 'gjelderVarslingsplikten', ['spor/forhold/kommando.ts']],
  ['spor/forhold/format.ts', 'rad', 'nyttSvarPaaForholdet', ['spor/forhold/kommando.ts']],
  [
    'Utledning',
    'relasjon',
    'bortfall bortfall.*',
    ['spor/forhold/utledning.ts:varseletForForholdssvaret'],
  ],
  [
    'spor/forhold/format.ts:nyttSvarPaaForholdet(svar)',
    'rad',
    'id gjelder erstatter standpunkter beslutningsgrunnlag',
    ['spor/forhold/format.ts:nyttSvarPaaForholdet'],
  ],
  [
    'spor/forhold/format.ts:nyttSvarPaaForholdet.om(s)',
    'rad',
    'art',
    ['spor/forhold/format.ts:nyttSvarPaaForholdet.om'],
  ],
  [
    "spor/forhold/format.ts:nyttSvarPaaForholdet(om('forhold'))",
    'rad',
    'resultat',
    ['spor/forhold/format.ts:nyttSvarPaaForholdet'],
  ],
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
    'spor/forhold/format.ts:nyttSvarPaaForholdet(varselet)',
    'rad',
    'i_tide mener',
    ['spor/forhold/format.ts'],
  ],
  [
    'Svarvurdering',
    'utsagn',
    'mener_om_varselet',
    [
      'spor/forhold/frysing.ts:forholdsstandpunkter',
      'spor/forhold/kommando.ts:begrunnelseIForholdet',
      'spor/forhold/kommando.ts:lagIForholdet.erUbesvart',
    ],
  ],
  [
    'regler/svarkontroll.ts:kontrollerForholdet',
    'utsagn',
    'mener_om_varselet',
    ['regler/svarkontroll.ts:kontrollerForholdet'],
  ],
  [
    'spor/forhold/kommando.ts:lagIForholdet(feil)',
    'kommando',
    'mener_om_varselet',
    ['spor/forhold/kommando.ts:lagIForholdet'],
  ],
  // Skjemaene for utsagnene i VS-U146 punkt 11 og punktene i et dokument (OV-U150).
  ['spor/forhold/format.ts', 'skjema', 'VARSELENDRINGENE', ['format/format.ts']],
  ['typer.ts', 'skjema', 'PUNKTARTER', ['format/format.ts']],
  ['format/format.ts', 'skjema', 'PUNKTFELT', ['kommandoer/kommando.ts']],
  ['format/format.ts', 'skjema', 'LAGT_TIL IKKE_I_SAKEN', ['format/leser.ts']],
];
