---
paths:
  - "server/**"
  - "database/**"
  - "sprakprove/kjernelagring/**"
  - "src/lib/kontroll/**"
---

# Tilgang: mekanismene bak sikkerhetsinvariantene

Invariantene står i `CLAUDE.md` og gjelder hver serverinngang. Her står begrunnelsene,
hvordan TS-serveren håndhever dem, og hva den mangler.

## Begrunnelsene

- **CSRF inne i autentiseringen** er bevisst, slik at en ny mutasjonsinngang ikke kan
  glemme den.
- **Én form for `aktor_id`.** En hendelse er append-only, så en andre verdiform kan aldri
  rettes igjen. Veiene inn som løser en Catenda-identitet gjennom `koe.resolve_identity`,
  er innloggingen, behandlingen av webhooken og medlemssynkroniseringen; en ny vei inn gjør
  det samme. Fail-closed gjelder som for kontraktssiden.
- **Notatet ligger i `koe.notat`, ikke i journalen** (MS-05): det er ikke et
  kontraktsvarsel, det flytter ikke sakens versjon, og det kan slettes.
- **Ikke noe defaultprosjekt.** `prosjekt_id` er `NOT NULL` uten default på
  `koe.hendelse` og `koe.sak_metadata`, og skrivestiene stempler det fra autorisert
  kontekst. Med en fallback blir attribusjonen uetterprøvbar igjen, og det lar seg ikke
  rette i ettertid når ekte saker først finnes.

## TS-serveren

`server/autorisasjon.ts` kontrollerer sesjonen, prosjektet og kontraktsrollen, i
den rekkefølgen: prosjektgrensen,
også for sakene det vises til, avgjøres før kontraktsrollen, så en sak i et annet
prosjekt gir `FORBIDDEN` før teamet leses eller Catenda spørres om det (#1106).

- **Registeret.** Hver inngang i TS-serveren står i `RUTER` i `server/app.ts`
  med prosjektrollen og kontraktsrollen den krever, eller en skriftlig
  begrunnelse for at den ikke krever kontraktsrolle. Ruteren kontrollerer
  tilgangen fra registeret før behandleren kalles, og en sti som ikke står der,
  gir 404. `server/tester/register.test.ts` prøver hver inngang over HTTP:
  uten sesjon, uten og med feil CSRF-token, uten prosjekt, i feil prosjekt,
  mot en sak i et annet prosjekt, uten kontraktsteam og med leserolle.
- **Lesingen av saker og brev** (DL-U15) har `kontraktsrolle: 'lesing'` i
  registeret: et team for TE eller BH, som `kreves`, eller leserolle
  (`krevLesing` i `server/autorisasjon.ts`). Siden og teamet leses fra den siste lista
  over teamene (DL-U21). Uten entydig side gir den 403. Er lista eldre enn 72 timer, eller
  mangler personen i lista og Catenda ikke svarer, 503. Det gjelder saken, sakslisten, rapporten for prosjektet med Excel-fila (#3099) og brevet som PDF (#1054).
  Lesefilteret i basen (`koe_sikkerhet.medlem`) krever det samme: siden i konteksten,
  med et av prosjektets kontraktsteam på den siden, eller leserollen (#1056). Ellers
  slipper bare godkjenneren i en åpen pakke i saken gjennom (GFK-U9). Hver lesing
  får siden i konteksten med `sesjonskontekst` i `server/autorisasjon.ts`. Skrivingen og
  vedleggene krever siden uten leserollen (`koe_sikkerhet.kontraktsmedlem`).
- **Lista over teamene** (DL-U21, `server/teamliste.ts`): `startTeamhenting` henter den fra
  Catenda hvert femte minutt, og `teamtilhoerighet` leser den for alle inngangene. Ikke spør
  Catenda om et team noe annet sted. En som er fjernet fra et team, har derfor tilgang til
  lista er hentet på nytt. En forespørsel henter lista selv når løkka ikke har gått, når
  personen ikke står i den, og når den er eldre enn 72 timer. Det nest siste skjer høyst hvert
  halve minutt per person, og det siste høyst hvert halve minutt per prosjekt. Svarer Catenda bare for noen av teamene, gjelder svarene for dem straks.
  Endres koblingen til Catenda-prosjektet, slettes lista, og ingen part slipper inn før
  Catenda har svart for alle teamene. Leserollen følger ikke lista.
- **En inaktiv kontrakt** (DL-U17 punkt 10): `koe.projects.is_active` er 0, og koblingen til Catenda
  står. Lesingen bruker `koe_sikkerhet.koblet_prosjekt` og `medlemskap`, og handlingene
  `aktivt_prosjekt` og `aktivt_medlemskap`. Bare innlegget kan sendes (`koe_sikkerhet.innlegg`). En
  prosedyre som sender eller godkjenner, kaller `koe_api.krev_aktiv_kontrakt`, som låser statusen
  til transaksjonen er ferdig (#3233).
- **Godkjenneren** (GFK-U9, del 4 av #831) når pakken gjennom `GODKJENNERRUTER` i
  `server/godkjenner.ts`, som står i registeret med `utenMedlemskap` og begrunnelsen.
  `krevGodkjennertilgang` i `server/autorisasjon.ts` krever sesjonen og et aktivt prosjekt
  i `X-Project-ID`, men ikke medlemskap, og avviser en aktør i et team for
  totalentreprenøren. Konteksten har aktøren og prosjektet, uten side og team, så bare
  predikatet `koe_sikkerhet.godkjenner` slipper aktøren til pakken. Stien har pakken,
  aldri en sak godkjenneren oppgir selv. Saken, de sendte brevene og vedleggene leses
  gjennom pakken, under `godkjenner_i_sak` (G1 i #831). Listen over pakkene som venter,
  er `GET /api/godkjenning/pakker` uten prosjekt; `koe_api.ventende_pakker` kjører som
  `koe_godkjenneroppslag` og filtrerer selv på aktøren fra sesjonen (G2), og serveren tar
  bort pakkene i et prosjekt der aktøren er i et TE-team. `koe_api.godkjenner_i_pakken`
  kjører som samme bruker, så en pakke som er lukket, vises som lukket for godkjenneren. TE-teamene
  leses fra lista med `koe_api.teamtilhoerighet` og `@godkjenner`, også med leserollen og uten
  medlemskap i prosjektet. Har Catenda aldri svart for et av dem, gir inngangen 503. Medlemslisten
  gjøres fersk først, fordi godkjenneren må være medlem når pakken godkjennes.
- **Serverstemplede felt.** En kommando har ingen aktør, ID eller tidspunkt.
  Kroppen avvises med ukjente felt, og kjernens skjema avviser ukjente felt i
  kommandoen. Aktøren er `app_users.id` fra sesjonen.
- **Oppslagene i SQL Server.** Kjøretiden har ingen rett på koblingen,
  medlemskapet eller kontraktsteamene, og leser dem med `koe_api.prosjektkobling`,
  `koe_api.prosjektmedlemskap` og `koe_api.teamtilhoerighet`. De to siste gir bare
  svar for aktøren som spør. Om sakene det vises til er i prosjektet, og saken i
  kvitteringen for en kommando, leses uavhengig av siden med
  `koe_api.saker_i_prosjektet` og `koe_api.kvittert_sak`. De kjører som
  `koe_grenseoppslag`, en bruker uten innlogging som predikatene slipper gjennom for
  prosjektet og aktøren i konteksten når aktøren er et aktivt medlem (#1106). Alderen på
  medlemslisten leses bare i `server/autorisasjon.ts` (#638 punkt 2, `server/tester/arkitektur.test.ts`).
- **Prosjektgrensen** holdes også ved lesing og skriving av journalen. Lesingen
  i `server/lager.ts` og skrivingen i `server/kommandoer.ts` går hver i sin
  transaksjon med aktøren og prosjektet i konteksten, og med siden og teamet
  når de er avgjort. Filterpredikatet
  `koe_sikkerhet.sak_synlig` slipper bare gjennom saker og hendelser i prosjektet i
  konteksten, for medlemmene med siden eller leserollen (`medlem`) og for
  godkjenneren i en åpen pakke i saken (GFK-U9), så en sak utenfor finnes ikke, og blokkpredikatet
  `koe_sikkerhet.skriver` stopper en rad i et annet prosjekt.
  `koe_api.skriv_hendelse` kontrollerer og stempler prosjektet fra konteksten i
  tillegg.
- **Identiteten.** Catenda er den eneste innloggingen. `koe_api.catenda_identitet` og
  `koe_api.synkroniser_medlemskap` kaller `koe.resolve_identity`, som er den eneste skriveren
  av `koe.app_users` og `koe.app_identities`. `koe.app_identities` godtar bare leverandøren
  Catenda med låst issuer og normalisert subjekt, og er unik på de tre. Triggeren avviser
  endring og sletting. Derfor får samme person én brukerrad.

## Det TS-serveren mangler

- **Interne notater.** Tabellen `koe.notat` og filteret `koe_sikkerhet.notat_synlig`
  finnes, men ingen inngang eller prosedyre leser, skriver eller sletter notater, og
  lesingen av saken fletter dem ikke inn. En ny sti skal lese og skrive under filteret.
- **Saker det vises til.** `sakerDetVisesTil` i `server/autorisasjon.ts` kontrollerer
  nøkler som ingen kommando i kjernen har i dag.
