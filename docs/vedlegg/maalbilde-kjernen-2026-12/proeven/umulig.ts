/**
 * Former som sier to ting samtidig, eller mangler noe brevet må si. Hver av dem skal være en typefeil: `@ts-expect-error`
 * gir selv en feil hvis formen er lov. Kjør: tsc (ingen utskrift er riktig).
 */
import type {
  Brev, Dokument, Forholdssvar, Fristkrav, Fristpostsvar, Fristsvar, Fristutfall, Innsigelse, InnsigelseMotForholdet, Kravinnsigelse, MerknadOmVarselet, OmBeloepet, Ordrepost, Paaberopelse, Papirordre, Utfall, Utsagn,
  Vederlagskrav, Vederlagspost, Vederlagspostsvar, Vederlagssvar,
} from './formatet.ts';

const rad = { id: 'b', part: 'BH' as const, dato: '2026-10-01' };
const her = { hendelse: 'b', dato: '2026-10-01' };
const iGammel = { hendelse: 'a', element: 'k', dato: '2026-09-01', sak: { id: 's', betegnelse: 'KOE-1' } };
const post = { id: 'P1', betegnelse: 'P1', beskrivelse: 'x' };
const forhold = { id: 'k0', spor: 'forhold' as const, hovedkategori: 'endring' as const, underkategori: 'x' };
const svar = { id: 's', gjelder: 'k', regelversjon: 1, spor: 'vederlag' as const, poster: [{ id: 'x', post: 'P1', godkjenner: { beloep: 1 } }] as [Vederlagspostsvar] };
const fristsvar = { id: 'x', post: 'T1' };
const kravpostsvar = { id: 'x', post: 'P1' };
const godkjenning = { saksbehandler: 'a', lagt_fram: 'x', godkjenner: 'b', godkjent: 'y' };
const person = { navn: 'N', stilling: null };

export const UMULIG = [
  // @ts-expect-error 80 A: innsigelsen etter 32.2 gjelder ett varsel
  { hjemmel: '32.2', varsel: 'v', mener: 'for_sent' } satisfies InnsigelseMotForholdet,
  // @ts-expect-error 80 A: to innsigelser etter 32.2
  { id: 's', gjelder: 'k', regelversjon: 1, spor: 'forhold', godkjenner: { resultat: 'godkjent' }, innsigelser: [{ hjemmel: '32.2', mener: 'for_sent' }, { hjemmel: '32.2', mener: 'mangler' }] } satisfies Forholdssvar,
  // @ts-expect-error VS-U146 punkt 12: innsigelsen etter 32.2 som en merknad
  { id: 's', gjelder: 'k', regelversjon: 1, spor: 'forhold', godkjenner: { resultat: 'godkjent' }, merknader: [{ varsel: 'v', mener: 'for_sent' }] } satisfies Forholdssvar,
  // @ts-expect-error 83 A: innsigelsen viser både til varselet og til bestemmelsen
  { hjemmel: '34.1.3', varsel: 'v', mener: 'mangler' } satisfies Innsigelse,
  // @ts-expect-error VS-U146 punkt 12: innsigelsen etter 34.3.3 som en merknad, uten et varsel
  { hjemmel: '34.3.3', mener: 'mangler' } satisfies MerknadOmVarselet,
  // @ts-expect-error 83 A: et tall for justeringen når byggherren godkjenner en oppgjørsform
  { ...kravpostsvar, godkjenner: { oppgjoersform: 'enhetspriser' }, begrenset_justering: { beloep: 1 } } satisfies Vederlagspostsvar,
  // @ts-expect-error VS-U146 punkt 12: innsigelsen etter 33.6.1 som en merknad
  { ...fristsvar, godkjenner: { dager: 14 }, merknader: [{ varsel: 'v', mener: 'for_sent' }] } satisfies Fristpostsvar,
  // @ts-expect-error KA-U80: at fremdriften ikke ble hindret, for én av fristene
  { ...fristsvar, godkjenner: { dager: 14 }, ikke_hindret: {} } satisfies Fristpostsvar,
  // @ts-expect-error 78 C: beløpet delt innenfor kravposten
  { ...kravpostsvar, godkjenner: { beloep: 14 }, deler: [{ krevd: 14, godkjenner: { beloep: 14 } }] } satisfies Vederlagspostsvar,
  // @ts-expect-error 78 C: dagene delt innenfor fristen
  { ...fristsvar, godkjenner: { dager: 14 }, deler: [{ krevd: 14, godkjenner: { dager: 14 } }] } satisfies Fristpostsvar,
  // @ts-expect-error 78 C: innsigelsen etter 33.4 i svaret på én frist
  { hjemmel: '33.4', mener: 'mangler', godkjenner: { dager: 0 } } satisfies Innsigelse,
  // @ts-expect-error 78 C: innsigelsen etter 33.4 gjelder ett varsel
  { hjemmel: '33.4', varsel: 'v', mener: 'mangler', poster: [{ post: 'T1', dager: 0 }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: innsigelsen sier ikke noe om postene
  { hjemmel: '33.4', mener: 'mangler' } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: verken et tall, at innsigelsen ikke gjelder, eller at ikke noe er skrevet
  { hjemmel: '33.4', mener: 'mangler', poster: [{ post: 'T1' }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: innsigelsen gjelder ikke fristen, og har likevel et tall
  { hjemmel: '33.4', mener: 'mangler', poster: [{ post: 'T1', gjelder_ikke: true, dager: 5 }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: ikke noe er skrevet, og likevel et tall
  { hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'P1', ikke_skrevet: true, beloep: 5 }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: innsigelsen gjelder ikke posten, og ikke noe er skrevet
  { hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'P1', gjelder_ikke: true, ikke_skrevet: true }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: ikke noe er skrevet, men det ble først gitt i et dokument
  { hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'P1', ikke_skrevet: true, foerst_gitt: { henvisning: her } }] } satisfies Kravinnsigelse,
  // @ts-expect-error 77 D: dager i innsigelsen etter 34.1.2
  { hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'P1', dager: 0 }] } satisfies Kravinnsigelse,
  // @ts-expect-error 77 D: et beløp, og ord for det som står igjen
  { hjemmel: '34.1.2', mener: 'for_sent', poster: [{ post: 'P1', staar_igjen: 'x', beloep: 0 }] } satisfies Kravinnsigelse,
  // @ts-expect-error 78 C: innsigelsen etter 34.1.2 i svaret på et fristkrav
  { id: 's', gjelder: 'k', regelversjon: 1, spor: 'frist', godkjenner_hele_kravet: false, innsigelser: [{ hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'T1', beloep: 0 }] }], poster: [{ ...fristsvar, godkjenner: { dager: 1 } }] } satisfies Fristsvar,
  // @ts-expect-error 76 D: innsigelsen etter 33.6.2 sier ikke hvilken forespørsel den gjelder
  { hjemmel: '33.6.2', mener: 'for_sent', poster: [{ post: 'T1', dager: 0 }] } satisfies Kravinnsigelse,
  // @ts-expect-error arbeidsvalg 1: begge deler om det samme varselet
  { varsel: 'v', mener: 'for_sent_og_mangler' } satisfies Innsigelse,
  // @ts-expect-error 76 D: det begrensede tallet utenfor innsigelsen
  { ...fristsvar, godkjenner: { dager: 14 }, begrenset: { dager: 6 } } satisfies Fristpostsvar,
  // @ts-expect-error 77 D: et tall i innsigelsen mot ett varsel
  { varsel: 'v', mener: 'for_sent', godkjenner: { beloep: 0 } } satisfies Innsigelse,
  // @ts-expect-error 76 D: forespørselen gjelder ett varsel
  { id: 'f', art: 'foresporsel', gjelder: 'fasaden', varsel: 'v' } satisfies Utsagn,
  // @ts-expect-error 76 D: forespørselen sier ikke hva den gjelder
  { id: 'f', art: 'foresporsel' } satisfies Utsagn,
  // @ts-expect-error 76 D: totalentreprenøren viser til et varsel etter 34.3.3 uten at en post bygger på det
  { id: 'u', art: 'viser_til_varsel', varsel: { id: 'v', hjemmel: '34.3.3', gjelder: 'stein', henvisning: her } } satisfies Utsagn,
  // @ts-expect-error 78 C: leddene lagres ikke
  { ...fristsvar, godkjenner: { dager: 14 }, ledd: [] } satisfies Fristpostsvar,
  // @ts-expect-error VS-U165: begrensningen av oppgjørsformen lagres ikke i svaret
  { ...kravpostsvar, godkjenner: { oppgjoersform: 'regningsarbeid', begrenset_av: ['v'] } } satisfies Vederlagspostsvar,
  // @ts-expect-error V31: et beløp, og hva som gjelder hvis kravets oppgjørsform gjelder
  { ...kravpostsvar, godkjenner: { beloep: 100 }, hvis_kravets_oppgjoersform: { oppgjoersform: 'enhetspriser' } } satisfies Vederlagspostsvar,
  // @ts-expect-error 9: posten blir 0, og er ikke 0
  { beloep: 100, blir_null: true } satisfies OmBeloepet,
  // @ts-expect-error 2.3: innsigelsen er frafalt, men sier når den først ble gitt
  { id: 'u', art: 'svar_paa_varsel', varsel: 'v', foerst_gitt: { henvisning: her } } satisfies Utsagn,
  // @ts-expect-error 76 D: svaret på forespørselen er ikke et varsel
  { id: 'v', art: 'varsel', hjemmel: '33.6.2', henvisning: her } satisfies Utsagn,
  // @ts-expect-error VS-U95: begrunnelsen kom for sent. Det sier byggherren om forespørselen
  { id: 'u', art: 'svar_paa_varsel', begrunnelse: 'x', mener: 'for_sent' } satisfies Utsagn,
  // @ts-expect-error 3.3: forholdet tas opp igjen, og er et annet forhold
  { ...forhold, paalegg_mottatt: 'd', tar_opp: { ...iGammel, ved: 'trekk' }, fra_sak: iGammel } satisfies Paaberopelse,
  // @ts-expect-error 4.1: endringsordren på papir uten vedlegget
  { ...rad, type: 'papirordre', sendt: 'd', dokumentkode: 'x', godkjenning, utsagn: [{ id: 'a', art: 'avslag', gjelder: 'P1' }] } satisfies Papirordre,
  // @ts-expect-error 4.2: uten godkjenningen
  { ...rad, type: 'papirordre', sendt: 'd', dokumentkode: 'x', dokumentasjon: ['f'], utsagn: [{ id: 'a', art: 'avslag', gjelder: 'P1' }] } satisfies Papirordre,
  // @ts-expect-error 4.4: et fradrag uten beløp, med beløp
  { id: 'o', art: 'post', spor: 'vederlag', gjelder: [], oppgjoersform: 'enhetspriser', fradrag: true, beloep: -100 } satisfies Ordrepost,
  // @ts-expect-error 4.5: et overslag på et tilbud
  { id: 'o', art: 'post', spor: 'vederlag', gjelder: [], oppgjoersform: 'tilbud', beloep: 1, overslag: 2 } satisfies Ordrepost,
  // @ts-expect-error 4.6: en bestridelse som ikke sier hva den gjelder
  { id: 'u', art: 'bestridelse_av_utsagn', endringsordre: 'eo' } satisfies Utsagn,
  // @ts-expect-error 4.7: saken stenges ikke, og brevet sier ikke hvorfor
  { id: 'o', art: 'endringsordre', omfatter: [], beskrivelse: 'x', gjelder_ogsaa: [{ id: 's', betegnelse: 'KOE-1' }] } satisfies Utsagn,
  // @ts-expect-error 5: godkjent, med bare én underskriver
  { ...rad, type: 'brev', godkjenning, underskrivere: [{ rolle: 'godkjenner', ...person }] } satisfies Brev,
  // @ts-expect-error 5: to underskrivere uten godkjenning
  { ...rad, type: 'brev', underskrivere: [{ rolle: 'saksbehandler', ...person }, { rolle: 'godkjenner', ...person }] } satisfies Brev,
  // @ts-expect-error 6.2: rettingen av datoen endrer hva varselet gjelder
  { id: 'u', art: 'retting_av_varseldato', varsel: 'v', fra: 'd', til: 'e', gjelder: 'vinterarbeid' } satisfies Utsagn,
  // @ts-expect-error 6.3: to datoer på påberopelsen
  { ...forhold, paalegg_mottatt: 'd', klar_over_forholdet: 'e' } satisfies Paaberopelse,
  // @ts-expect-error 6.3: en endringsordre har ingen dato
  { ...forhold, endringsordre: 'EO-1', paalegg_mottatt: 'd' } satisfies Paaberopelse,
  // @ts-expect-error 6.3: korrigeringen gir begge datoene
  { id: 'u', art: 'korrigering', gjelder: 'k0', paalegg_mottatt: 'd', klar_over_forholdet: 'e' } satisfies Utsagn,
  // @ts-expect-error 7.1: et dokument uten fil
  { ...rad, type: 'dokument', sendt: 'd', beskrivelse: 'x', korrespondansetype: 'notat', innhold: [{ id: 'i', avsender: 'BH', art: 'svar' }] } satisfies Dokument,
  // @ts-expect-error 7.1: måten en e-post ble sendt på
  { ...rad, type: 'dokument', sendt: 'd', beskrivelse: 'x', dokumentasjon: ['f'], korrespondansetype: 'e_post', sendemaate: 'post', innhold: [{ id: 'i', avsender: 'BH', art: 'svar' }] } satisfies Dokument,
  // @ts-expect-error 3.1: et dokument som varsler, uten ID-en til varselet
  { ...rad, type: 'dokument', sendt: 'd', beskrivelse: 'x', dokumentasjon: ['f'], korrespondansetype: 'notat', innhold: [{ id: 'i', avsender: 'TE', art: 'varsel' }] } satisfies Dokument,
  // @ts-expect-error 8.2: byggherren krever et tilbud, og godkjenner et beløp
  { id: 'x', post: 'P1', godkjenner: { beloep: 100 }, krever_tilbud: {} } satisfies Vederlagspostsvar,
  // @ts-expect-error 8.4: justerte enhetspriser uten prisene
  { ...post, oppgjoersform: 'enhetspriser', justert: true } satisfies Vederlagspost,
  // @ts-expect-error 10: rigg og drift som tilbud
  { ...post, saerskilt: 'rigg_og_drift', oppgjoersform: 'tilbud', beloep: 1 } satisfies Vederlagspost,
  // @ts-expect-error 9: et vederlagskrav uten poster
  { id: 'k', spor: 'vederlag', trekker: ['P1'] } satisfies Vederlagskrav,
  // @ts-expect-error 9: et fristkrav uten varsler
  { id: 'k', spor: 'frist', poster: [{ id: 'T1', frist: { navn: 'x' }, dager: 1, varsler: ['v'] }] } satisfies Fristkrav,
  // @ts-expect-error 9: en annen oppgjørsform i svaret på en frist
  { ...fristsvar, godkjenner: { oppgjoersform: 'regningsarbeid' } } satisfies Fristpostsvar,
  // @ts-expect-error 9: at fremdriften ikke ble hindret, i svaret på en kravpost
  { ...kravpostsvar, godkjenner: { beloep: 1 }, ikke_hindret: {} } satisfies Vederlagspostsvar,
  // @ts-expect-error 9: svaret sier ikke om hele kravet er godkjent
  { ...svar } satisfies Vederlagssvar,
  // @ts-expect-error 9: hele kravet er godkjent, og totalentreprenøren har en frist for å godta
  { ...svar, godkjenner_hele_kravet: true, akseptfrist: 'd' } satisfies Vederlagssvar,
  // @ts-expect-error 9: må godtas på nytt, men godkjenner ikke hele kravet
  { ...svar, godkjenner_hele_kravet: false, maa_godtas_paa_nytt: true } satisfies Vederlagssvar,
  // @ts-expect-error 9: beløp i svaret på en frist
  { id: 's', gjelder: 'k', regelversjon: 1, spor: 'frist', godkjenner_hele_kravet: false, poster: [{ id: 'x', post: 'T1', godkjenner: { beloep: 1 } }] } satisfies Fristsvar,
  // @ts-expect-error 9: et beløp er godtatt for en frist
  { post: 'T1', krevd: { dager: 14 }, godtatt: { beloep: 200 } } satisfies Fristutfall,
  // @ts-expect-error 78 C: utfallet viser til et ledd
  { post: 'T1', krevd: { dager: 14 }, godtatt: { dager: 2 }, ledd: 'x' } satisfies Fristutfall,
  // @ts-expect-error 9: et utfall som ikke sier noe
  {} satisfies Utfall,
];
