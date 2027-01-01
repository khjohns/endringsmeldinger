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
  med et av prosjektets kontraktsteam på den siden, eller leserollen (#1056). Hver lesing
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
- **Godkjenneren** ([GFK-U34](../../docs/plans/vedtak.md#gfk-u34) punkt 3 og E3) er med i et av
  byggherrens kontraktsteam og når saken som de andre på siden. Inngangene står i
  `GODKJENNINGSRUTER` i `server/godkjenner.ts` og krever medlemskap og kontraktsrolle. Hvem som kan
  velges, avgjør `koe.kan_godkjenne`, både når svaret legges fram og når godkjenneren handler.
  Køen er `GET /api/godkjenninger`
  uten prosjekt: `koe_api.ventende_pakker` filtrerer på aktøren fra sesjonen, og serveren leser
  innholdet bare i prosjektene der aktøren er på byggherrens side nå. Kan siden i ett prosjekt ikke
  avgjøres, sier svaret at køen ikke er fullstendig (DL-U21).
- **Svaret til godkjenning hører til byggherren**
  ([GFK-U48](../../docs/plans/vedtak.md#gfk-u48)), ikke til ett team. `koe_sikkerhet.svar_synlig`
  slipper alle på byggherrens side til pakken, steget og handlingen, også når pakken er lukket, og
  også en som er med i flere av byggherrens team og derfor er uten team i konteksten. Alle på siden
  kan legge fram svaret og trekke det, men bare godkjenneren kan godkjenne eller returnere det
  (`koe_sikkerhet.handling_skriver`). Totalentreprenøren og leserollen slipper aldri til. Vedleggene
  som ikke er sendt, er teamets, og de andre på siden ser dem bare mens pakken er åpen. De interne
  notatene følger teamet (`koe_sikkerhet.notat_synlig`).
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
  `koe_sikkerhet.medlem` slipper bare gjennom saker og hendelser i prosjektet i
  konteksten, for medlemmene med siden eller leserollen, så en sak utenfor finnes ikke, og blokkpredikatet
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
- **Saker det vises til.** `sakerDetVisesTil` i `server/autorisasjon.ts` kjenner bare faste
  feltnavn. Et nytt felt med en sak må føres opp der, som en streng eller en liste med strenger.
  EO-saken i `bestrider.endringsordre` kjennes igjen bare inne i `bestrider`, fordi
  `endringsordre` i innholdet i påberopelsen er fritekst.
