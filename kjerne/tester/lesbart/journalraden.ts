/**
 * Radene i `LESBART` for området: journalraden i format 1 (`format/leser.ts`, `kommandoer/skriving.ts`).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

export const JOURNALRADEN: Lesbar[] = [
  // Journalraden i format 1 (leser.ts, skriving.ts). `data` er uten type, så feltene har
  // funksjonen og parameteren som eier.
  [
    'Journalrad',
    'rad',
    'event_id event_type versjon tidsstempel aktor_rolle refererer_til_event_id format data',
    ['format/leser.ts', 'kommandoer/skriving.ts'],
  ],
  ['Journalrad.data', 'rad', 'svar', ['kommandoer/skriving.ts']],
  // GFK-U34 punkt 1 og 2: om brevet går gjennom byggherrens godkjenning.
  ['Journalrad', 'rad', 'aktor_rolle data', ['kommandoer/godkjenning.ts:maaGodkjennes']],
  ['Journalrad.data', 'rad', 'brevtekst svar', ['kommandoer/godkjenning.ts:maaGodkjennes']],
  // #2997: sakstypen i `sak_opprettet`, som velger reglene i registeret.
  ['Journalrad.data', 'rad', 'sakstype', ['format/leser.ts:lesJournal']],
  // #2998: henvisningsraden, som ikke kan vise til saken den står i.
  ['Journalrad.data', 'rad', 'art fra_sak fra_hendelse', ['format/leser.ts:lesJournal']],
  // GR-U40 punkt 9: saken den nye kommer fra. Bare formen kontrolleres.
  ['Journalrad.data', 'rad', 'opprettet_fra_sak', ['format/leser.ts:lesJournal']],
  ['Journalrad', 'rad', 'sak_id', ['format/leser.ts:lesJournal']],
  ['format/leser.ts:element(verdi)', 'rad', 'art hva spor', ['format/leser.ts']],
  ['format/leser.ts:element(skjemaer)', 'rad', '*', ['format/leser.ts']],
  [
    'Dokumentdata',
    'rad',
    'krav svar utsagn dokumentasjon',
    ['format/leser.ts:kontrollerInnholdet', 'format/leser.ts:lesInnholdet'],
  ],
  ['format/leser.ts:lesKravet(e)', 'rad', 'id spor erstatter innhold', ['format/leser.ts']],
  [
    'format/leser.ts:lesUtsagnet(e)',
    'rad',
    'id art hjemmel gjelder paalegg_mottatt klar_over_forholdet',
    ['format/leser.ts'],
  ],
  [
    'format/leser.ts:standpunkterISvaret(e)',
    'rad',
    'id art gjelder hjemmel i_tide begrenset_beloep',
    ['format/leser.ts'],
  ],
  [
    'spor/frist/format.ts:standpunktIFristen(e)',
    'rad',
    'id art gjelder i_tide oppfylt',
    ['spor/frist/format.ts'],
  ],
  [
    'spor/vederlag/format.ts:standpunktIVederlaget(e)',
    'rad',
    'id art gjelder beloep krever_tilbud godtar',
    ['spor/vederlag/format.ts'],
  ],
  // #1783: det som er sporets eget i lesingen av svaret.
  [
    'Svarlesing',
    'skjema',
    'gjentas rettidighet subsidiaertVerdi standpunkt kontrollerHjemlene kontrollerStandpunktene',
    ['format/leser.ts'],
  ],
  ['spor/vederlag/format.ts', 'rad', 'LESING_I_VEDERLAGET', ['format/leser.ts']],
  ['spor/frist/format.ts', 'rad', 'LESING_I_FRISTEN', ['format/leser.ts']],
  // OV-U31, KA-U57 (e): radene i utregningen per post og lag, mot standpunktene og totalene.
  // Resultatet og dagene i standpunktet leses av utregningen (4.3 i designnotatet, #331 punkt 4).
  // Utregningen leses med typen for sporet (#1777).
  [
    'format/leser.ts:standpunkterISvaret(svar)',
    'rad',
    'standpunkter utregning',
    ['format/leser.ts'],
  ],
  [
    'Vederlagsutregning',
    'rad',
    'resultat subsidiaert_resultat poster',
    ['spor/vederlag/format.ts'],
  ],
  ['Fristutregning', 'rad', 'frister', ['spor/frist/format.ts']],
  ['Fristrad', 'rad', 'gjelder resultat godkjent_dager', ['spor/frist/format.ts']],
  ['Utregningsrad', 'rad', 'gjelder', ['spor/vederlag/format.ts']],
  // #2242: kommandoen og utregningen lager standpunktene i fristen av vurderingene likt.
  ['spor/frist/frysing.ts', 'rad', 'standpunkterIFristen', ['spor/frist/kommando.ts']],
  // Det brevet fryser, som skrivingen og predikatet for et svarutkast deler (#351).
  ['frosset/frysing.ts', 'regelsett', 'frys', ['kommandoer/skriving.ts']],
  // Standpunktene i et svarutkast, som skrivingen lagrer og revisjonen sammenliknes med (HF-U5).
  ['kommandoer/standpunkter.ts', 'utsagn', 'standpunkter', ['kommandoer/skriving.ts']],
  // Standpunktene i vederlaget, som standpunktene i et svarutkast og lagene slår opp i (#1783).
  [
    'spor/vederlag/kommando.ts',
    'utsagn',
    'STANDPUNKTER_I_VEDERLAGET',
    ['kommandoer/standpunkter.ts'],
  ],
  // Standpunktene i fristen (#1783).
  ['spor/frist/kommando.ts', 'utsagn', 'STANDPUNKTER_I_FRISTEN', ['kommandoer/standpunkter.ts']],
  [
    'kommandoer/skriving.ts:frysBrev(s)',
    'rad',
    'spor gjelder paaberopelse',
    ['kommandoer/skriving.ts'],
  ],
  ['kommandoer/skriving.ts:frysSvarene(s)', 'rad', 'spor', ['kommandoer/skriving.ts']],
  // #342, #2011: også påberopelsen svaret er regnet mot, som svaret lagrer.
  [
    'kommandoer/skriving.ts:frosneSvar(s)',
    'rad',
    'spor gjelder paaberopelse',
    ['kommandoer/skriving.ts'],
  ],
  // Dokumentene i journalen (#787), som var i utled.ts (#1783).
  [
    'format/leser.ts',
    'rad',
    'dokumenterI',
    ['utledning/aksepten.ts', 'utledning/dagene.ts', 'utledning/varslene.ts'],
  ],
  [
    'format/leser.ts',
    'rad',
    'lesJournal',
    ['kommandoer/skriving.ts', 'kommandoer/henvisning.ts', 'sakstyper/register.ts:utledJournal'],
  ],
  [
    'format/leser.ts',
    'rad',
    'standpunkterISvaret',
    [
      'frosset/frysing.ts',
      'kommandoer/skriving.ts',
      'spor/vederlag/kommando.ts',
      'spor/frist/kommando.ts',
      'spor/frist/frysing.ts:regnUtFrist',
    ],
  ],
  [
    'format/skjema.ts',
    'rad',
    'Uforstaatt',
    [
      'format/leser.ts',
      'kommandoer/skriving.ts',
      'spor/vederlag/format.ts',
      'spor/frist/format.ts',
      'spor/frist/frysing.ts:lest',
    ],
  ],
  // Et svar som ikke er gitt, for spørsmålene regelen krever svar på (#2025).
  ['regler/typer.ts', 'predikat', 'mangler'],
  // #474: datoene i KA-U36 (opphevet av KA-U46) og VS-U26 sammenliknes som kalenderdager.
  [
    'format/leser.ts',
    'relasjon',
    'kalenderdag',
    ['kommandoer/nyttelast.ts', 'frosset/brevdeler.ts'],
  ],
  // OV-U150: dokumentet i lagret form, og rettingen som sier at det ikke hører til saken.
  [
    'format/leser.ts:lesLagtTil',
    'rad',
    'sendemaate korrespondansetype innhold sendt beskrivelse dokumentasjon retter samme_korrespondanse',
    ['format/leser.ts'],
  ],
  ['Journalrad.data', 'rad', 'ikke_i_saken retter', ['format/leser.ts']],

  // Feltene i det lagrede svaret før leseren har tolket dem (MM-U79).
  [
    'FellesSvar',
    'relasjon',
    'id',
    ['format/leser.ts:kontrollerBrevteksten', 'format/leser.ts:kontrollerPunktet'],
  ],
  ['FellesSvar', 'utsagn', 'standpunkter', ['format/leser.ts:gjelderBareVarselet']],
  [
    'SvarPaaForholdet',
    'utsagn',
    'godkjenner innsigelser',
    ['format/leser.ts:lesForholdssvar', 'format/leser.ts:lesValgeneIForholdet'],
  ],
  ['SvarPaaForholdet.godkjenner', 'utsagn', 'resultat', ['format/leser.ts:lesForholdssvar']],
  ['Svarlesing', 'predikat', 'iRekkefolgen', ['format/leser.ts:standpunkterISvaret']],
  [
    'format/format.ts',
    'skjema',
    'NYTT_SVAR_I_VEDERLAGET SVAR_PAA_VEDERLAGSVARSEL',
    ['format/leser.ts:lesSvar'],
  ],
  ['format/leser.ts:harBeloep(v)', 'rad', 'art', ['format/leser.ts:harBeloep']],
  [
    'format/leser.ts:lesForholdssvar(v)',
    'rad',
    'erstatter gjelder id regelversjon varslingsplikt',
    ['format/leser.ts:lesForholdssvar'],
  ],
  [
    "format/leser.ts:lesSvar(muligVarselsvar ? v : element(v, SVAR, 'spor', sti))",
    'rad',
    'akseptfrist erstatter gjelder godkjenner_hele_kravet id maa_godtas_paa_nytt paaberopelse regelversjon spor svarplikt_3412',
    ['format/leser.ts:lesSvar'],
  ],
  ['format/leser.ts:lesSvar(v)', 'rad', 'standpunkter', ['format/leser.ts:lesSvar']],
  ['format/leser.ts:lesUtsagnet(e)', 'rad', 'utgifter', ['format/leser.ts:lesUtsagnet']],
  [
    'format/leser.ts:standpunkterISvaret(e)',
    'rad',
    'foresporsler',
    ['format/leser.ts:standpunkterISvaret'],
  ],
  [
    'format/leser.ts:standpunkterISvaret(v)',
    'rad',
    'art gjelder id mener',
    ['format/leser.ts:standpunkterISvaret'],
  ],
  [
    'format/leser.ts:varsleneIInnsigelsen(e)',
    'rad',
    'hjemmel mot_varslene utpekt',
    ['format/leser.ts:varsleneIInnsigelsen'],
  ],
  ['format/skjema.ts', 'skjema', 'lesVarselIder', ['format/leser.ts:varsleneIInnsigelsen']],
  [
    'spor/forhold/format.ts',
    'predikat',
    'godkjennerForholdet',
    ['format/leser.ts:lesForholdssvar'],
  ],
  ['spor/forhold/format.ts', 'relasjon', 'varselkilder', ['format/leser.ts:lesForholdssvar']],
  [
    'spor/forhold/format.ts',
    'skjema',
    'NYTT_SVAR_PAA_FORHOLDET',
    ['format/leser.ts:lesValgeneIForholdet'],
  ],
  [
    'spor/forhold/format.ts',
    'utsagn',
    'standpunktenePaaForholdet',
    ['format/leser.ts:lesForholdssvar'],
  ],
  [
    'spor/frist/format.ts',
    'predikat',
    'svaretGjelderFristvarselet',
    ['format/leser.ts:erVarselsvar'],
  ],
  [
    'spor/vederlag/format.ts',
    'predikat',
    'svaretGjelderEtVarsel',
    ['format/leser.ts:erVarselsvar'],
  ],
  [
    'spor/vederlag/format.ts',
    'skjema',
    'MERKNAD_I_VEDERLAGET',
    ['format/leser.ts:standpunkterISvaret'],
  ],
];
