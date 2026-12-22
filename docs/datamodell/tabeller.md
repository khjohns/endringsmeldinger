# Tabellregisteret

> Generert fra docs/datamodell/tabeller.toml av docs/verktoy/datamodell.py. Rett i registeret, ikke her.

Hver tabell i appens databaser, og data som ligger utenfor dem. Feltene og typene er forklart i [oppdraget for spor M, avsnitt 5](../historikk/prompt-datamodell-og-funksjonskart-2026-09-29.md#5-feltene-i-registeret). Registeret bygges i runder; «ikke kontrollert» betyr det det sier.

## Oversikt

| Tabell | Lagring | Type | Status | Transaksjon | Grunndata |
| --- | --- | --- | --- | --- | --- |
| [`koe.app_users`](#koeapp_users) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.app_identities`](#koeapp_identities) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.entra_tenant`](#koeentra_tenant) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.rolle`](#koerolle) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.stillingstittel`](#koestillingstittel) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.hr_kopi`](#koehr_kopi) | SQL Server | kopi | i bruk | Nei | Nei |
| [`koe.projects`](#koeprojects) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.samleprosjekt`](#koesamleprosjekt) | SQL Server | grunndata, kopi | i bruk | Nei | Delvis |
| [`koe.app_project_memberships`](#koeapp_project_memberships) | SQL Server | grunndata, kopi | i bruk | Nei | Delvis |
| [`koe.catenda_contract_teams`](#koecatenda_contract_teams) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.catenda_project_configs`](#koecatenda_project_configs) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.app_membership_absences`](#koeapp_membership_absences) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.app_membership_sync`](#koeapp_membership_sync) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.sak_metadata`](#koesak_metadata) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.sak_kode`](#koesak_kode) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.kodeliste`](#koekodeliste) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.sakstype`](#koesakstype) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.relasjonsart`](#koerelasjonsart) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.sakrelasjon`](#koesakrelasjon) | SQL Server | avledet | i bruk | Nei | Nei |
| [`koe.hendelse`](#koehendelse) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.notat`](#koenotat) | SQL Server | transaksjon | uavklart | Ja | Nei |
| [`koe.brevlesing`](#koebrevlesing) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.jobb`](#koejobb) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.jobbforsoek`](#koejobbforsoek) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.leveringsoppdrag`](#koeleveringsoppdrag) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.kvittering`](#koekvittering) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.brevdokument`](#koebrevdokument) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.vedlegg`](#koevedlegg) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.vedlegg_uten_sak`](#koevedlegg_uten_sak) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.kontraktsfrist`](#koekontraktsfrist) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.dagmulktsats`](#koedagmulktsats) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.kontraktssum`](#koekontraktssum) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.kontraktsparter`](#koekontraktsparter) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.kopimottaker`](#koekopimottaker) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.partsopplysninger`](#koepartsopplysninger) | SQL Server | grunndata | i bruk | Nei | Ja |
| [`koe.godkjenningspakke`](#koegodkjenningspakke) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.godkjenningssteg`](#koegodkjenningssteg) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.godkjenningshandling`](#koegodkjenningshandling) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.leveringskvittering`](#koeleveringskvittering) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.vedleggskvittering`](#koevedleggskvittering) | SQL Server | transaksjon | i bruk | Ja | Nei |
| [`koe.sak_catenda_topic`](#koesak_catenda_topic) | SQL Server | grunndata | uavklart | Nei | Ja |
| [`koe.innkommende_hendelse`](#koeinnkommende_hendelse) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.innkommende_behandling`](#koeinnkommende_behandling) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.innkommende_forsoek`](#koeinnkommende_forsoek) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.topic_kommentar`](#koetopic_kommentar) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.brevkommentar_forsoek`](#koebrevkommentar_forsoek) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.brevkommentar`](#koebrevkommentar) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.prosjekt_med_brev`](#koeprosjekt_med_brev) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.prosjekt_med_saker`](#koeprosjekt_med_saker) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.sak_aapen`](#koesak_aapen) | SQL Server | avledet | i bruk | Nei | Nei |
| [`koe.saksantall`](#koesaksantall) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.webhookstatus`](#koewebhookstatus) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.skrivetidspunkt`](#koeskrivetidspunkt) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.toemmingsvern`](#koetoemmingsvern) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.kjernebuffer`](#koekjernebuffer) | SQL Server | avledet | uavklart | Nei | Nei |
| [`koe.app_sessions`](#koeapp_sessions) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.app_oauth_attempts`](#koeapp_oauth_attempts) | SQL Server | teknisk | i bruk | Nei | Nei |
| [`koe.tilgangslogg`](#koetilgangslogg) | SQL Server | transaksjon, teknisk | i bruk | Delvis | Nei |

## SQL Server

### `koe.app_users`

Én rad per person. `id` er aktøren i journalen og notatet (CLAUDE.md). Navnet leses for visningen av saken gjennom `koe_api.aktornavn`, bare for aktørene i en sak leseren kan lese (F-1b, #104), fra `aktornavn` i `server/lager.ts`, i samme transaksjon som saken (#835 punkt 2).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | `koe.resolve_identity`, kalt gjennom `koe_api.catenda_identitet`, oppretter brukeren første gang en Catenda-identitet sees. Tilbakekallet fra innloggingen kaller den fra `catendaIdentitet` i `server/innlogging.ts` (F0b-5a, #659). En Entra-identitet oppretter aldri en bruker ved innloggingen: driften registrerer den med `koe_drift.registrer_entra_identitet`, som ny bruker eller koblet til en eksisterende (S-1c del 1, #831). `koe_api.entra_identitet` oppdaterer navn og e-post ved innloggingen. `koe_drift.koble_catenda_identitet` kobler en Catenda-identitet til en bruker med Entra-identitet og sletter brukeren identiteten stod på, når den bare har medlemskap, fravær og sesjoner (#1002). |
| Data fra Catenda | Delvis. Navn og e-post kommer fra Catenda-identiteten. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id). Vises til fra: koe.app_identities.user_id (fremmednøkkel, ON DELETE NO ACTION); koe.app_membership_absences.user_id (fremmednøkkel, ON DELETE NO ACTION); koe.app_project_memberships.user_id (fremmednøkkel, ON DELETE NO ACTION); koe.app_sessions.user_id (fremmednøkkel, ON DELETE NO ACTION); koe.brevlesing.aktor_id (uten fremmednøkkel); koe.godkjenningshandling.aktor_id (fremmednøkkel, ON DELETE NO ACTION); koe.godkjenningspakke.aktor_id (fremmednøkkel, ON DELETE NO ACTION); koe.godkjenningssteg.godkjenner_id (fremmednøkkel, ON DELETE NO ACTION); koe.hendelse.aktor_id (fremmednøkkel, ON DELETE NO ACTION); koe.hr_kopi.bruker_id (fremmednøkkel, ON DELETE NO ACTION); koe.jobb.logg_aktor_id (uten fremmednøkkel); koe.kvittering.aktor_id (uten fremmednøkkel); koe.notat.aktor_id (fremmednøkkel, ON DELETE NO ACTION); koe.sak_metadata.created_by (fremmednøkkel, ON DELETE NO ACTION); koe.tilgangslogg.aktor_id (uten fremmednøkkel); koe.tilgangslogg.beroert_bruker_id (uten fremmednøkkel); koe.vedlegg.lastet_opp_av (fremmednøkkel, ON DELETE NO ACTION); koe.vedlegg_uten_sak.lastet_opp_av (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. `id` er aktøren i journalen. |
| Personopplysninger | Navn og e-post. |
| Skrives av | database/migrasjoner/20261016130000_mellomrom.sql (`koe.resolve_identity`, innført i `20261016090100_identitet.sql`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.synkroniser_medlemskap`, innført i `20261016140000_medlemskap.sql`, som skriver gjennom prosedyren over); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.registrer_entra_identitet`); database/migrasjoner/20261020150000_entra_identitet.sql (`koe_api.entra_identitet`, som oppdaterer navn og e-post); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.koble_catenda_identitet`) |
| Funn | — |
| Belegg | L 16.10: migrasjonen og søk i `server/`. L 18.10: `20261019160000_aktornavn.sql`. K 18.10: `server/tester/aktornavn.test.ts` mot testbasen. |

### `koe.app_identities`

Identitetene til en bruker, unike på leverandør, issuer og subjekt. En Catenda-identitet og en Entra-identitet har issueren og subjektformen basen kontrollerer, så samme person ikke får to brukerrader (CLAUDE.md). For Entra er issueren v2-formen for tenanten og subjektet `oid`, begge i små bokstaver (#831).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | `koe.resolve_identity`, sammen med brukeren, kalt gjennom `koe_api.catenda_identitet` fra tilbakekallet i `server/innlogging.ts` (F0b-5a, #659). En Entra-identitet registreres av driften med `koe_drift.registrer_entra_identitet` og slås bare opp av `koe_api.entra_identitet` ved innloggingen (S-1c del 1, #831). Driften kobler en Catenda-identitet til en bruker med Entra-identitet med `koe_drift.koble_catenda_identitet`, som flytter identiteten bare når brukeren den stod på, ikke er brukt utover medlemskap, fravær og sesjoner; det er den eneste slettingen triggeren slipper gjennom (#1002). |
| Data fra Catenda | Ja, for leverandøren `catenda`: subjektet er Catenda-ID-en. For `entra` kommer subjektet fra ID-tokenet fra Entra ID. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id); unik (provider, issuer, subject). Viser til: user_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.app_identities_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Subjektet identifiserer en person. |
| Skrives av | database/migrasjoner/20261016130000_mellomrom.sql (`koe.resolve_identity`, innført i `20261016090100_identitet.sql`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.synkroniser_medlemskap`, innført i `20261016140000_medlemskap.sql`, som skriver gjennom prosedyren over); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.registrer_entra_identitet`); database/migrasjoner/20261020150000_entra_identitet.sql (`koe_api.entra_identitet`, som oppdaterer navn og e-post); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.koble_catenda_identitet`, som sletter én Catenda-identitet når den flyttes) |
| Funn | — |
| Belegg | L 16.10: migrasjonen og søk i `server/`. |

### `koe.entra_tenant`

Tenantene i Entra ID driften har godkjent for innloggingen (S-1c del 1, #831). `koe_api.entra_identitet` og `koe_drift.registrer_entra_identitet` avviser en tenant som ikke står her. Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driften, som eier. Lest av `koe_api.entra_identitet` fra `server/entra.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (tenant_id). Ingen relasjoner til andre tabeller. |
| Kan bygges opp igjen | nei. Driftens godkjenning er kilden. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261020150000_entra_identitet.sql (tabellen); radene skrives av driften som eier |
| Funn | — |
| Belegg | L 20.10: migrasjonen. K 20.10: `server/tester/entra.test.ts` mot testbasen. |

### `koe.rolle`

Rollene byggherren gir fullmakt etter, med beløpsgrensen i kroner, globalt for byggherren (GFK-U6, GFK-U11; S-1c del 2, #831). Ingen grense er ubegrenset (GFK-U4). Rollen er en kode med a–z og `_`. Kjøretiden har ingen rett på tabellen. `koe_api.godkjenningskjede` leser grensen når kjeden avledes, og `koe_api.registrer_godkjenningshandling` fryser rollen og grensen i godkjenningen (S-1c del 3).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driften, med `koe_drift.sett_rolle` og `koe_drift.fjern_rolle`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (rolle). Vises til fra: koe.hr_kopi.rolle (fremmednøkkel, ON DELETE NO ACTION); koe.stillingstittel.rolle (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Driftens registrering er kilden. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.sett_rolle` og `koe_drift.fjern_rolle`) |
| Funn | — |
| Belegg | L 20.10: migrasjonen. K 20.10: `server/tester/hrdata.test.ts` mot testbasen. |

### `koe.stillingstittel`

Hvilken stillingstittel (`jobTitle` i Graph) som gir hvilken rolle (S3 i #831). Tittelen må stemme tegn for tegn; nøkkelen er SHA-256 av tittelen, fordi `=` ser bort fra mellomrom til slutt. Kjøretiden leser titlene bare gjennom `koe_api.stillingstitler`.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driften, med `koe_drift.sett_stillingstittel` og `koe_drift.fjern_stillingstittel`. Lest av `koe_api.stillingstitler` og `koe_api.synkroniser_hr` fra `server/hrdata.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (noekkel). Viser til: rolle → koe.rolle.rolle (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Driftens registrering er kilden. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.sett_stillingstittel` og `koe_drift.fjern_stillingstittel`) |
| Funn | — |
| Belegg | L 20.10: migrasjonen. K 20.10: `server/tester/hrdata.test.ts` mot testbasen. |

### `koe.hr_kopi`

HR-kopien per bruker fra Graph (S-1c del 2, #831): tenanten, `oid`, rollen, lederens `oid` og når bildet ble hentet. Hver synkronisering skriver hele bildet for tenanten; en person uten en stilling som gir rolle, eller med deaktivert konto, beholder raden uten rolle og leder (GFK-U10). Kjøretiden skriver bare gjennom `koe_api.synkroniser_hr` og har ingen rett på tabellen. Godkjenningskjeden avledes av lederne i kopien (GFK-U8) i `koe_api.godkjenningskjede`, og en rad leses bare når den er hentet for under 24 timer siden og tenanten er godkjent (S-1c del 3).

| Felt | Innhold |
| --- | --- |
| Type | kopi |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.synkroniser_hr`, kalt av jobbkjøreren gjennom `synkroniserHr` i `server/hrdata.ts`. |
| Data fra Catenda | Nei. Fra Microsoft Graph. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (bruker_id); unik (tenant_id, oid). Viser til: bruker_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); rolle → koe.rolle.rolle (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja. Neste synkronisering skriver bildet på nytt. |
| Personopplysninger | Hvem som har en rolle med fullmakt, og hvem som er lederen. |
| Skrives av | server/hrdata.ts → koe_api.synkroniser_hr |
| Funn | — |
| Belegg | L 20.10: migrasjonen og `server/hrdata.ts`. K 20.10: `server/tester/hrdata.test.ts` mot testbasen og en falsk Graph. |

### `koe.projects`

Entreprisekontraktene (BF-54, D-1). `id` er prosjektgrensen i alle tabellene med saksdata, uten standardverdi (CLAUDE.md). `samleprosjekt_id` er prosjektet kontrakten hører til, og er NULL til driften har satt det. `oekonomi_status_ved_registrering` er statusen i økonomisystemet da kontrakten ble registrert på prosjektet (#3244). `is_active` er usann når kontrakten er inaktiv (DL-U17 punkt 10, #3233): predikatene i `koe_sikkerhet` slipper da gjennom lesingen og innlegget, og ingen andre handlinger. `server/prosjekter.ts` leser prosjektene aktøren er aktivt medlem i med `koe_api.brukerens_prosjekter`, og ett av dem med `koe_api.prosjekt` (#660), også når kontrakten er inaktiv.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | Driften registrerer prosjektet med skriptet `server/registrering.ts`, som kaller `koe_drift.registrer_prosjekt`; bare `koe_driftsrolle` kan kjøre den (F-1, #820). En ny registrering skriver over navnet og beskrivelsen, men endrer ikke virksomheten eller om kontrakten er aktiv. Det siste gjør bare `koe_drift.sett_kontrakt_aktiv`, kalt fra `server/kontraktsstatus.ts` (DL-U20, #3233). Skriptet sier fra når `--organisasjon` er en annen (#836). Prosedyren kan ta imot prosjektet kontrakten hører til, og `koe_drift.flytt_kontrakt` bytter det. Skriptet bruker ikke dem ennå (#3245). |
| Data fra Catenda | Nei. Navnet oppgis av driften med `--navn` til `server/registrering.ts`. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (id). Viser til: samleprosjekt_id → koe.samleprosjekt.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.app_membership_absences.project_id (fremmednøkkel, ON DELETE NO ACTION); koe.app_membership_sync.project_id (fremmednøkkel, ON DELETE NO ACTION); koe.app_project_memberships.project_id (fremmednøkkel, ON DELETE NO ACTION); koe.catenda_contract_teams.internal_project_id (fremmednøkkel, ON DELETE NO ACTION); koe.catenda_project_configs.internal_project_id (fremmednøkkel, ON DELETE NO ACTION); koe.dagmulktsats.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.kontraktsfrist.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.kontraktsparter.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.kontraktssum.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.prosjekt_med_brev.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.prosjekt_med_saker.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.sak_kode.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.sak_metadata.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.saksantall.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.tilgangslogg.prosjekt_id (uten fremmednøkkel); koe.vedlegg_uten_sak.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.webhookstatus.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222190000_leste_kontraktsteam.sql (`koe_drift.registrer_prosjekt`, kalt fra `server/registrering.ts` gjennom `registrer_kontrakt`); database/migrasjoner/20261222170000_kontraktsforkortelse.sql (`koe_drift.rett_prosjektnavn`, kalt fra `server/registrering.ts`); database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (`koe_drift.sett_kontrakt_aktiv`); database/migrasjoner/20261222100000_samleprosjekt.sql (`koe_drift.flytt_kontrakt`) |
| Funn | — |
| Belegg | L 18.10: migrasjonene og søk i `server/`. K 18.10: `server/tester/registrering.test.ts`. K 22.12: `server/tester/kontraktsstatus.test.ts`. |

### `koe.samleprosjekt`

Prosjektene som samler entreprisekontraktene (#3244, BF-54), med prosjektnummeret. `registrert_*`, `adresse` og `websak_saksnummer` er ført av drift. `oekonomi_*` er hentet fra økonomisystemet og er NULL til importen er bygget (#2982); `oekonomi_hentet` sier når, og er NULL når prosjektet ikke er koblet. `nummer`, `navn` og `prosjekttype` er de som gjelder: verdien fra økonomisystemet, ellers den drift har registrert (U-8). `nummernoekkel` gjør nummeret unikt uansett store og små bokstaver. Tabellen gir ingen tilgang til saker (D-2), og bare prosedyrene i `koe_drift` leser den.

| Felt | Innhold |
| --- | --- |
| Type | grunndata, kopi |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Prosedyrene `koe_drift.registrer_samleprosjekt` og `koe_drift.rett_samleprosjekt`, som bare `koe_driftsrolle` kan kjøre. `koe_drift.samleprosjekter` leser prosjektene og kontraktene, og `server/kontraktsoversikt.ts` leser prosjektet til hver kontrakt med `koe_drift.kontraktsoversikt` (#3246). Ingen inngang eller skript kaller prosedyrene som skriver, ennå (#3245). |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (id); unik (nummernoekkel). Vises til fra: koe.projects.samleprosjekt_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Drift fører opplysningene. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222100000_samleprosjekt.sql (`koe_drift.registrer_samleprosjekt` og `koe_drift.rett_samleprosjekt`) |
| Funn | — |
| Belegg | K 22.12: `server/tester/samleprosjekt.test.ts`. |

### `koe.app_project_memberships`

Medlemskapet i et prosjekt, fra Catenda. Leserollen er `viewer_override`. `server/autorisasjon.ts` leser aktørens aktive medlemskap med `koe_api.prosjektmedlemskap` (#658). `koe_api.brukerens_prosjekter` og `koe_api.prosjekt`, kalt fra `server/prosjekter.ts`, leser bare prosjekter der aktøren har et aktivt medlemskap (#660). `koe_api.medlemmer`, også kalt derfra, leser de aktive medlemmene for en aktør med aktivt medlemskap (#820).

| Felt | Innhold |
| --- | --- |
| Type | grunndata, kopi |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.synkroniser_medlemskap`, kalt fra `server/medlemskap.ts`, skriver medlemslisten fra Catenda og gjør medlemmer som ikke står i den, inaktive. `koe_api.deaktiver_ved_innlogging`, også kalt derfra, gjør brukerens medlemskap inaktivt i koblede prosjekter som ikke står i brukerens liste fra Catenda. `deactivated_at` er når medlemskapet sist ble gjort inaktivt, etter basens klokke; `deaktivert_hentemerke` er hentemerket etter hentingen som viste det. Bare en liste som begynte å hentes etter det merket, gjør medlemskapet aktivt igjen (DL-U8, DL-U17 punkt 7, #3124). For en bruker uten medlemskap fører innloggingen en rad i `koe.app_membership_absences`, og en liste som ikke er nyere enn den, gir ikke et nytt medlemskap (DL-U9). Tilgangskontrollen i `server/autorisasjon.ts` og tilbakekallet i `server/innlogging.ts` kaller modulen (F0b-5b). Blir koblingen opphevet, slettet eller endret, gjør triggeren `koe.catenda_project_configs_kobling_endret` alle medlemskapene i prosjektet inaktive med `deactivated_at` satt til tidspunktet for endringen (DL-U10). `koe_api.sett_leserolle`, kalt fra `server/prosjekter.ts`, setter `viewer_override` for et annet aktivt medlem når aktøren er aktiv admin uten leserolle (#820). |
| Data fra Catenda | Ja, medlemslisten i Catenda. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (project_id, user_id); unik (project_id, catenda_subject). Viser til: project_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION); user_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ikke kontrollert |
| Personopplysninger | E-post og visningsnavn. |
| Skrives av | database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.synkroniser_medlemskap`, innført i `20261016140000_medlemskap.sql`, kalt fra `server/medlemskap.ts`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.deaktiver_ved_innlogging`, innført i `20261016150000_deaktivering.sql`, kalt fra `server/medlemskap.ts`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (triggeren `koe.catenda_project_configs_kobling_endret`, innført i `20261017230000_koblingen.sql`); database/migrasjoner/20261208110000_aktivt_prosjekt_og_medlemskap.sql (`koe_api.sett_leserolle`, kalt fra `server/prosjekter.ts`); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.koble_catenda_identitet`, som flytter medlemskapene til brukeren identiteten kobles til) |
| Funn | — |
| Belegg | L 17.10: migrasjonen og søk i `server/`. K 17.10: `server/tester/medlemskap.test.ts` (DL-U10). |

### `koe.catenda_contract_teams`

Kontraktssiden (TE eller BH) for hvert Catenda-team i et prosjekt. Teamet har `catenda_id()`-formen, som `aktor_team_id` i journalen. `server/autorisasjon.ts` leser prosjektets kontraktsteam med `koe_api.kontraktsteam`, bare for en aktør med aktivt medlemskap uten leserollen (#658).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | Driften setter teamene med skriptet `server/registrering.ts`, som kontrollerer dem mot Catenda-prosjektet og kaller `koe_drift.sett_kontraktsteam`, eller ved registreringen `koe_drift.registrer_prosjekt` (F-1, #820). Teamene avvises når en annen har endret dem siden de ble lest (#3302). Begge sider må ha minst ett team. Skriptet krever `--en-totalentreprenoer`, driftens bekreftelse på at alle TE-teamene hører til samme totalentreprenør (DL-U14). Uten saker erstatter listen teamene; står prosjektet i `koe.prosjekt_med_saker`, kan de bare få nye team (svaret 18.10 i #764). Byttes Catenda-prosjektet, må teamene oppgis på nytt (#836). |
| Data fra Catenda | Delvis. Team-ID-en kommer fra Catenda; kontraktssiden settes av driften. Dataflyt: fra Catenda i C18, C19 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (internal_project_id, team_id). Viser til: internal_project_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.godkjenningspakke.aktor_team_id (uten fremmednøkkel); koe.hendelse.aktor_team_id (uten fremmednøkkel); koe.notat.aktor_team_id (uten fremmednøkkel); koe.vedlegg.lastet_opp_team (uten fremmednøkkel); koe.vedlegg_uten_sak.lastet_opp_team (uten fremmednøkkel). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222190000_leste_kontraktsteam.sql (`koe_drift.skriv_kontraktsteam`, kalt fra `server/registrering.ts` gjennom `sett_kontraktsteam`, `registrer_kontrakt` og `rett_kobling`); database/migrasjoner/20261222190000_leste_kontraktsteam.sql (`koe_drift.skriv_kobling`, kalt fra `server/registrering.ts` gjennom `registrer_kontrakt` og `rett_kobling`) |
| Funn | — |
| Belegg | L 18.10: migrasjonene og søk i `server/`. K 18.10: `server/tester/registrering.test.ts`. |

### `koe.catenda_project_configs`

Koblingen mellom prosjektet i appen og Catenda-prosjektet, og om den er aktiv (arbeidsvalget 16.10 i #53). Synkroniseringen avviser en liste fra et annet Catenda-prosjekt. `server/medlemskap.ts` leser en aktiv kobling med `koe_api.prosjektkobling` (#658, #638), og `koe_api.koblede_prosjekter` gir prosjektene koblet til brukerens Catenda-prosjekter ved innlogging. `koe_api.brukerens_prosjekter`, kalt fra `server/prosjekter.ts`, tar bare med prosjekter med aktiv kobling (#660). Triggeren `koe.catenda_project_configs_kobling_endret` gjør medlemskapene inaktive når koblingen oppheves, slettes eller endres (DL-U10), og setter Catenda-ID-en i synkroniseringsraden til NULL. Den tomme Catenda-ID-en er ikke lov. `topic_board_id` er boardet for saker som opprettes i appen (KT-U4); uten det avviser `koe_api.opprett_sak` saken (#741). `koe_api.opprett_sak` låser raden før den leses, så en ny sak og en ny registrering eller nye kontraktsteam skrives etter hverandre (#868). Triggeren `koe.catenda_project_configs_endret` setter `updated_at` ved hver endring (#618).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | Driften registrerer koblingen med skriptet `server/registrering.ts`, som kaller `koe_drift.registrer_prosjekt` (F-1, #820). En ny registrering skriver over Catenda-prosjektet og biblioteket og gjør koblingen aktiv. Mappen og boardet skrives over når de er oppgitt. Ellers står de hvis Catenda-prosjektet er det samme. Boardet fjernes hvis det er byttet. Et nytt prosjekt, et nytt bibliotek eller et nytt Catenda-prosjekt uten oppgitt mappe avvises med 52086 (LV-U106, #3174). Har prosjektet saker, avvises bytte av Catenda-prosjekt, og uten saker krever et bytte nye kontraktsteam (#836). `koe_drift.rett_kobling` retter koblingen med de samme kontrollene, og endrer ikke om den er aktiv (#3247). |
| Data fra Catenda | Delvis. ID-ene til Catenda-prosjektet og boardet. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (internal_project_id); unik (catenda_project_id). Viser til: internal_project_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222190000_leste_kontraktsteam.sql (`koe_drift.skriv_kobling`, kalt fra `server/registrering.ts` gjennom `registrer_kontrakt` og `rett_kobling`) |
| Funn | — |
| Belegg | L 18.10: migrasjonene og søk i `server/`. K 18.10: `server/tester/jobber.test.ts` og `server/tester/registrering.test.ts`. |

### `koe.app_membership_absences`

Prosjektene der innloggingens liste over brukerens Catenda-prosjekter viste at brukeren ikke er med, for en bruker uten medlemskap der (DL-U9). `observed_at` er når innloggingens liste ble hentet, etter basens klokke, og `hentemerke_etter` er hentemerket etter hentingen. En medlemsliste som ikke begynte å hentes etter merket, gir ikke brukeren et nytt medlemskap (#3124).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.deaktiver_ved_innlogging`, kalt fra `server/medlemskap.ts`, setter inn raden eller flytter `observed_at` og `hentemerke_etter` fram. `koe_api.synkroniser_medlemskap` sletter radene i prosjektet med `hentemerke_etter` før hentingen av listen den skriver. Innloggingen kaller modulen fra tilbakekallet i `server/innlogging.ts` (F0b-5b). |
| Data fra Catenda | Delvis. Tidspunktet er når hentingen fra Catenda begynte. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (project_id, user_id). Viser til: project_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION); user_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, ved en ny innlogging |
| Personopplysninger | Knyttet til en bruker gjennom `user_id`, med prosjektene brukeren ikke er med i og tidspunktene for innloggingene (`observed_at`, `updated_at`). |
| Skrives av | database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.deaktiver_ved_innlogging`, kalt fra `server/medlemskap.ts`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.synkroniser_medlemskap`, innført i `20261016140000_medlemskap.sql`, kalt fra `server/medlemskap.ts`); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.koble_catenda_identitet`, som flytter fraværet til brukeren identiteten kobles til) |
| Funn | — |
| Belegg | L 16.10: migrasjonen og `server/tester/medlemskap.test.ts`. |

### `koe.app_membership_sync`

Når medlemslisten for prosjektet sist ble hentet, og fra hvilket Catenda-prosjekt (DL-U7), og hentemerkene fra sekvensen `koe.hentemerke` før og etter hentingen. En eldre liste skriver ikke over en nyere: listene ordnes etter merkene, og overlapper to hentinger, hentes listen på nytt (DL-U17 punkt 7, #1129). Alderen leses av `koe_api.medlemsliste_alder` (B-04 punkt 4), kalt fra `server/autorisasjon.ts` etter at koblingen er kontrollert (#638 punkt 2), også gjennom `ferskeMedlemmer` for hvert prosjekt i lista i `server/prosjekter.ts` (#660). Etter at koblingen er opphevet, slettet eller endret, har raden ingen Catenda-ID (NULL), tidspunktet for endringen og ett nytt hentemerke, så ingen liste fra det koblede prosjektet finnes, og en liste hentet før endringen ikke skrives (DL-U10, #726, #1129). Den tomme Catenda-ID-en er ikke lov.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.synkroniser_medlemskap`, kalt fra `server/medlemskap.ts`, og triggeren `koe.catenda_project_configs_kobling_endret` når koblingen endres. |
| Data fra Catenda | Delvis. Tidspunktet er når hentingen fra Catenda begynte. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (project_id). Viser til: project_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, ved en ny synkronisering |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.synkroniser_medlemskap`, innført i `20261016140000_medlemskap.sql`, kalt fra `server/medlemskap.ts`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (triggeren `koe.catenda_project_configs_kobling_endret`, innført i `20261017230000_koblingen.sql`) |
| Funn | — |
| Belegg | L 17.10: migrasjonen og `server/tester/medlemskap.test.ts`. K 17.10: DL-U10 i samme test. |

### `koe.sak_metadata`

Saksregisteret: saken, prosjektet og sakstypen. En trigger avviser endring og sletting. Sakslisten leser sakene i prosjektet med journalen gjennom `koe_api.saksliste`, under radsikkerheten, fra `server/saksliste.ts` (#1022). Tilgangskontrollen leser om sakene det vises til er i prosjektet, uavhengig av siden, med `koe_api.saker_i_prosjektet` fra `server/autorisasjon.ts` (#1106).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.opprett_sak`, sammen med `sak_opprettet`, kalt fra `opprettSak` i `server/kommandoer.ts`, som `POST /api/kjerne/saker` kaller (#370), og som `server/hendelser.ts` kaller for en ny topic fra TE i innboksen (KT-U6, #819). |
| Data fra Catenda | Delvis. Saken kan være opprettet fra en topic i Catenda (KT-U6, C22). Dataflyt: fra Catenda i C22 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (sak_id); unik (sak_id, prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION); created_by → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.godkjenningspakke.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.hendelse.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.innkommende_behandling.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.jobb.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.kjernebuffer.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.notat.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.sak_aapen.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.sak_catenda_topic.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.sak_kode.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.sakrelasjon.(fra_sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.vedlegg.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | `created_by` peker på en bruker. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.opprett_sak`, innført i `20261016120000_kommandoer.sql`, kalt fra `server/kommandoer.ts`) |
| Funn | — |
| Belegg | L 16.10: migrasjonene og `server/kommandoer.ts`. K 16.10: `server/tester/kommandoer.test.ts`. L 20.10: `20261020180000_saksliste.sql`. K 20.10: `server/tester/saksliste.test.ts` mot testbasen. |

### `koe.sak_kode`

Sakens kode fra `koe.kodeliste` og løpenummeret for koden i prosjektet (LV-U88 punkt 7, arbeidsvalget N2 04.11 i #1497). Raden skrives én gang, når sakens første brev fra løsningen skrives (LV-U46): koden følger sakstypen gjennom `koe.sakstype` (#2996), og nummeret er det neste for koden i prosjektet, kontrollert under lås, så rekken ikke får hull. Et registrert brev gir ikke saken en kode, og til det første brevet er sendt, har saken ingen rad (LV-U47). «KOE-17» lagres ikke, men settes sammen når det vises. En trigger avviser endring og sletting. Sakslisten leser koden gjennom `koe_api.saksliste`. Saksvisningen leser den tildelte koden gjennom `koe_api.les_tildelt_sakskode` under samme radsikkerhet som journalen (#2210).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.skriv_hendelse` for sakens første brev fra løsningen, med løpenummeret `koe_api.sakskode` foreslo i samme transaksjon, kalt fra `skrivHendelse` og `opprettSakMedPaaberopelse` i `server/kommandoer.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (sak_id); unik (prosjekt_id, kode, loepenummer). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION); kode → koe.kodeliste.kode (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.sak_kode_sak_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Nummeret står i de sendte brevene. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`, kalt fra `server/kommandoer.ts`) |
| Funn | — |
| Belegg | L 04.11: `database/migrasjoner/20261104100000_sakskode.sql`. K 04.11: `server/tester/sakskode.test.ts` mot testbasen. L 07.12: `database/migrasjoner/20261207100000_sakskode_etter_oppretteren.sql`. K 07.12: de samme testene. L 15.12: `database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql`. K 15.12: de samme testene. |

### `koe.kodeliste`

Kodene en sak kan få i merkingen, `koe` og `eo` (LV-U88 punkt 7, #2996). `koe.sak_kode` og `koe.sakstype` viser til tabellen med fremmednøkler, så basen avviser en kode som ikke står her. En ny kode er en ny rad i en migrasjon som bare legger til (DL-U16, #1782). En trigger avviser endring og sletting. Kjøretiden har ingen rett på tabellen; prosedyrene leser den.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Migrasjonene: `20261215110000_sakstype_og_kodeliste.sql` legger inn `koe` og `eo`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (kode). Vises til fra: koe.sak_kode.kode (fremmednøkkel, ON DELETE NO ACTION); koe.sakstype.kode (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra migrasjonene. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql (lager tabellen og radene) |
| Funn | — |
| Belegg | L 15.12: `database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql`. K 15.12: `server/tester/sakskode.test.ts` mot testbasen. |

### `koe.sakstype`

Registeret for sakstypene og koden hver gir: `krav_om_endringsordre` gir `koe` og `endringsordre` gir `eo` (arbeidsvalgene 15.12 i #1423 og #2996). Den eneste kilden for sammenhengen mellom sakstypen og koden: `koe_api.sakskode` og `koe_api.skriv_hendelse` slår opp `koe.sak_metadata.sakstype` her. En sakstype uten rad gir ingen kode. Hvilke sakstyper som kan opprettes, avgjør kjernen (MM-U2). En trigger avviser endring og sletting, og `koe.toemmingsvern` stopper TRUNCATE. Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Migrasjonene: `20261215110000_sakstype_og_kodeliste.sql` legger inn de to radene. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (sakstype). Viser til: kode → koe.kodeliste.kode (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.sakstype_sakstype (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra migrasjonene. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql (lager tabellen og radene) |
| Funn | — |
| Belegg | L 15.12: `database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql`. K 15.12: `server/tester/sakskode.test.ts` mot testbasen. |

### `koe.relasjonsart`

Artene en relasjon mellom to saker kan ha (#2998). `inngaar_i_endringsordre` er at saken inngår i endringsordren i den andre saken (EO-U49 punkt 6 og 7). Arten leses fra saken henvisningsraden står i. En ny art er en rad i en fil som bare legger til (DL-U16). En trigger avviser endring og sletting, og fremmednøkkelen fra `koe.sakrelasjon` stopper TRUNCATE. Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Migrasjonene: `20261216100000_henvisning_fra_sak.sql` legger inn raden. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (art). Vises til fra: koe.sakrelasjon.art (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra migrasjonene. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261216100000_henvisning_fra_sak.sql (lager tabellen og raden) |
| Funn | — |
| Belegg | L 16.12: `database/migrasjoner/20261216100000_henvisning_fra_sak.sql`. K 16.12: `server/tester/henvisning.test.ts` mot testbasen. |

### `koe.sakrelasjon`

Relasjonsprojeksjonen etter B-01 (a) (#2998): én rad per henvisningsrad (`henvisning_fra_sak`) i journalen, med saken raden står i (`sak_id`), arten og saken handlingen ble gjort i (`fra_sak_id`). Fremmednøklene holder begge sakene i prosjektet. Den unike indeksen `sakrelasjon_hoeyst_en_endringsordre` holder EO-U49 punkt 7: en sak inngår i høyst én endringsordre. `koe.sakrelasjon_fra_journalen` er den samme projeksjonen lest av journalen, og en trigger godtar bare en rad som er det henvisningsraden i samme transaksjon og skriving gir. En trigger avviser endring og sletting, og `koe.toemmingsvern` stopper TRUNCATE. Filterpredikatet er `koe_sikkerhet.sak_synlig`, og kjøretiden leser den med `lesRelasjoner` i `server/lager.ts`.

| Felt | Innhold |
| --- | --- |
| Type | avledet |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.skriv_hendelse`, i samme kall som henvisningsraden. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (event_id); unik indeks (sak_id) WHERE ([art]=N'inngaar_i_endringsordre'). Viser til: (event_id, sak_id, prosjekt_id) → koe.hendelse.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); (fra_sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); art → koe.relasjonsart.art (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.sakrelasjon_event_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra journalen gjennom `koe.sakrelasjon_fra_journalen`. |
| Personopplysninger | Nei. |
| Skrives av | koe_api.skriv_hendelse (database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql) |
| Funn | — |
| Belegg | L 16.12: `database/migrasjoner/20261216100000_henvisning_fra_sak.sql`. K 16.12: `server/tester/henvisning.test.ts` mot testbasen. |

### `koe.hendelse`

Journalen: ett dokument per brev, med teksten og brevhodet slik de ble sendt (LV-U88). En trigger avviser endring og sletting. Teamet står bare når det er entydig (DL-U4). Sakslisten leser hendelsene i prosjektet gjennom `koe_api.saksliste` og regner statusen og tallene i kjernen ved lesing; ingen oppsummering lagres (#1022). `projeksjonsversjon` og `regelversjon` er utgaven av kjernen som skrev raden, stemplet av serveren (#3283). Ingen regel leser dem. Er de tomme, er utgaven ikke kjent.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.opprett_sak` skriver `sak_opprettet` og `koe_api.skriv_hendelse` de andre brevene, kalt fra `server/kommandoer.ts`. `koe_api.skriv_hendelse` kalles fra `POST /api/kjerne/saker/<sak_id>/kommandoer` (#661), og `koe_api.opprett_sak` fra `POST /api/kjerne/saker` (#370). |
| Data fra Catenda | Delvis. Sakstittelen i `sak_opprettet` kan være tittelen på en topic i Catenda (KT-U6, C22). Dataflyt: fra Catenda i C22 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (event_id); unik (event_id, sak_id, prosjekt_id); unik (sak_id, versjon). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); aktor_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); aktor_team_id → koe.catenda_contract_teams.team_id (uten fremmednøkkel); refererer_til_event_id → koe.hendelse.event_id (uten fremmednøkkel). Vises til fra: koe.brevlesing.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.kvittering.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.leveringsoppdrag.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.notat.refererer_til_event_id (uten fremmednøkkel); koe.sakrelasjon.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.vedlegg.(bundet_av_event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Journalen er kilden alt annet regnes fra. |
| Personopplysninger | `aktor_id` peker på en bruker. Brevhodet fryser navnene på avsenderen, mottakeren og kopimottakerne (LV-U88). Fritekst i `data` kan også inneholde personopplysninger. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.opprett_sak`, innført i `20261016120000_kommandoer.sql`); database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`, innført i `20261016120000_kommandoer.sql`); server/kommandoer.ts |
| Funn | — |
| Belegg | L 16.10: migrasjonene og `server/kommandoer.ts`. K 16.10: `server/tester/kommandoer.test.ts`. L 20.10: `20261020180000_saksliste.sql`. K 20.10: `server/tester/saksliste.test.ts` mot testbasen. |

### `koe.notat`

Interne notater, skjermet på teamet (CLAUDE.md). Ikke et kontraktsvarsel, og kan endres og slettes (MS-05).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | Ingen skriver ennå (#53, del 3). |
| Data fra Catenda | Nei Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (notat_id). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); aktor_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); aktor_team_id → koe.catenda_contract_teams.team_id (uten fremmednøkkel); refererer_til_event_id → koe.hendelse.event_id (uten fremmednøkkel). |
| Kan bygges opp igjen | nei |
| Personopplysninger | `aktor_id` peker på en bruker. Fritekst i `tekst` og `kommentar`. |
| Skrives av | Ingen funnet |
| Funn | — |
| Belegg | L 16.10: migrasjonen og søk i `server/`. |

### `koe.brevlesing`

Personlig lesestatus for brev fra motparten (#2561). Lesingen står utenfor journalen og endrer ikke sakens versjon.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.les_brev` registrerer brevet når det åpnes i tråden, med bruker og prosjekt fra sesjonskonteksten. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, sak_id, aktor_id, event_id). Viser til: aktor_id → koe.app_users.id (uten fremmednøkkel); (event_id, sak_id, prosjekt_id) → koe.hendelse.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | `aktor_id` peker på personen som åpnet brevet. Uten aktivt medlemskap er raden utilgjengelig. |
| Skrives av | database/migrasjoner/20261201100000_brevlesing_tillegg.sql (`koe_api.les_brev`); server/brev.ts |
| Funn | — |
| Belegg | L 01.12: migrasjonen og `server/brev.ts`. |

### `koe.jobb`

Jobbene jobbkjøreren gjør etter commit (B-07, arbeidsvalget 18.10 i #741). En sak fra appen får jobben `catenda_topic` i samme transaksjon, med boardet, Catenda-prosjektet og sakstittelen frosset (KT-U3, invariant 6). En sak fra en topic i innboksen får ingen jobb; den kobles til topicen (W-1b.1, #819). Et brev med tekst fra appen får jobben `levering` for leveringsoppdraget, lagt inn av triggeren `koe.leveringsoppdrag_levering` (#371). Jobben har en lease mens den gjøres, og tilstanden `venter`, `utfoert` eller `parkert`. Bare kjøreveien, `koe_jobbkjoerer`, endrer jobbene og ser dem i alle prosjekter. Kjøretiden har ingen rett på tabellen, men lesingen av saken får leveringene som er stanset, fra `koe_api.stansede_leveringer`, under samme lesefilter som leveringsoppdraget (#1046). Driftsloggen leser `korrelasjons_id` og `logg_aktor_id` for å knytte jobben til forespørselen som opprettet den (#1805).

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.opprett_sak` og triggeren `koe.leveringsoppdrag_levering`, og endres av `koe_api.hent_jobb`, `koe_api.kvitter_topic`, `koe_api.kvitter_levering`, `koe_api.registrer_jobbfeil` og driftsverktøyet `koe_api.start_jobb_paa_nytt`. |
| Data fra Catenda | Delvis. ID-ene til Catenda-prosjektet og boardet. Dataflyt: til Catenda i C24 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (jobb_id); unik indeks (lease) WHERE ([lease] IS NOT NULL); unik indeks (leveringsoppdrag_id) WHERE ([leveringsoppdrag_id] IS NOT NULL); unik indeks (sak_id) WHERE ([jobbtype]=N'catenda_topic'). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); siste_forsoek → koe.jobbforsoek.forsoek_id (fremmednøkkel, ON DELETE NO ACTION); (leveringsoppdrag_id, prosjekt_id) → koe.leveringsoppdrag.(id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); logg_aktor_id → koe.app_users.id (uten fremmednøkkel). Vises til fra: koe.jobbforsoek.jobb_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Sakstittelen kan inneholde personopplysninger. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.opprett_sak`, innført i `20261016120000_kommandoer.sql`, kalt fra `server/kommandoer.ts`); database/migrasjoner/20261221100000_saksmappen.sql (`koe_api.hent_jobb`, innført i `20261018100000_jobber.sql`, kalt fra `server/jobber.ts`); database/migrasjoner/20261020121000_oppretter_tid_og_oppdragsnoekkel.sql (driftsverktøyet `koe_api.start_jobb_paa_nytt`, innført i `20261018100000_jobber.sql`); database/migrasjoner/20261020060000_vedleggslevering_innstramming.sql (triggeren `koe.leveringsoppdrag_levering`, innført i `20261018120000_levering.sql`, ved skrivingen av hendelsen); database/migrasjoner/20261020060000_vedleggslevering_innstramming.sql (`koe_api.forny_lease`, kalt fra `server/jobber.ts`); database/migrasjoner/20261114200000_topicnummer.sql (`koe_api.kvitter_topic`, som avslutter forsøket, kalt fra `server/jobber.ts`); database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_levering`, som avslutter forsøket, kalt fra `server/jobber.ts`); database/migrasjoner/20261116120000_leveringen_parkeres_etter_forsoek.sql (`koe_api.registrer_jobbfeil`, innført i `20261018100000_jobber.sql`, som avslutter forsøket gjennom `koe_api.avslutt_forsoek` og parkerer en levering etter 24 forsøk, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/jobber.test.ts`. |

### `koe.jobbforsoek`

Hvert forsøk, hver feil, hver kvittering og hver omstart av en jobb for seg (LV-U1, invariant 7 og 8). Forsøket har leasens ID og lagres når utfallet er kjent: `utfoert`, `feilet`, `usikkert`, `avvist`, `kobling_endret` eller `startet_paa_nytt`, med SID-en til innloggingen som startet jobben på nytt (`sid:0x…`, eller `driften uten SID`). Raden endres ikke.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Prosedyrene for jobbkjøreren i `database/migrasjoner/20261018100000_jobber.sql`, og driftsverktøyet `koe_api.start_jobb_paa_nytt`, sist definert i `20261020121000_oppretter_tid_og_oppdragsnoekkel.sql`. |
| Data fra Catenda | Nei. Meldingen er fra klienten i `server/catenda.ts`, uten svarkropp. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (forsoek_id). Viser til: jobb_id → koe.jobb.jobb_id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.brevdokument.forsoek_id (uten fremmednøkkel); koe.jobb.siste_forsoek (fremmednøkkel, ON DELETE NO ACTION); koe.leveringskvittering.forsoek_id (uten fremmednøkkel); koe.vedleggskvittering.forsoek_id (uten fremmednøkkel). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Innloggingen til den i driften som startet en jobb på nytt. |
| Skrives av | database/migrasjoner/20261221100000_saksmappen.sql (`koe_api.hent_jobb`); database/migrasjoner/20261020121000_oppretter_tid_og_oppdragsnoekkel.sql (driftsverktøyet `koe_api.start_jobb_paa_nytt`, innført i `20261018100000_jobber.sql`); database/migrasjoner/20261116120000_leveringen_parkeres_etter_forsoek.sql (`koe_api.registrer_jobbfeil`, innført i `20261018100000_jobber.sql`, gjennom `koe_api.avslutt_forsoek`); database/migrasjoner/20261114200000_topicnummer.sql (`koe_api.kvitter_topic`, innført i `20261018100000_jobber.sql`, som avslutter forsøket); database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_levering`, innført i `20261018120000_levering.sql`, som avslutter forsøket) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/jobber.test.ts`. |

### `koe.leveringsoppdrag`

Leveringsoppdraget for et brev (LV-U1, B-03), frosset i samme transaksjon som brevet. Den sammensatte fremmednøkkelen holder det i brevets sak og prosjekt.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.skriv_hendelse`, med brevet `dokument_registrert` i samme transaksjon, kalt fra `skrivHendelse` i `server/kommandoer.ts`, fra `POST /api/kjerne/saker/<sak_id>/kommandoer` (#661). |
| Data fra Catenda | Nei, men oppdraget gjelder en levering til Catenda. Dataflyt: til Catenda i C27, C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id); unik (dokumentnoekkel); unik (event_id); unik (id, prosjekt_id). Viser til: (event_id, sak_id, prosjekt_id) → koe.hendelse.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.brevdokument.(leveringsoppdrag_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.brevkommentar.leveringsoppdrag_id (fremmednøkkel, ON DELETE NO ACTION); koe.brevkommentar_forsoek.leveringsoppdrag_id (fremmednøkkel, ON DELETE NO ACTION); koe.jobb.(leveringsoppdrag_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.leveringskvittering.(leveringsoppdrag_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); koe.vedleggskvittering.(leveringsoppdrag_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Innholdet er brevet og kan inneholde personopplysninger. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`, innført i `20261016120000_kommandoer.sql`, kalt fra `server/kommandoer.ts`) |
| Funn | — |
| Belegg | L 16.10: migrasjonene og `server/kommandoer.ts`. K 16.10: `server/tester/kommandoer.test.ts`. |

### `koe.kvittering`

Kvitteringen per kommando (invariant 4, #418): kommando-ID-en klienten gir, summen av innholdet serveren regner ut, og saken og brevet kommandoen ga. Lagres i samme transaksjon som brevet. Nøkkelen er prosjektet, aktøren og kommando-ID-en, så kvitteringen gjelder aktøren. Samme ID med samme sum gir brevet fra kvitteringen, og samme ID med en annen sum avvises (51410).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.skriv_hendelse` og `koe_api.opprett_sak`, og leses av `koe_api.kvittering`, kalt fra `skrivHendelse`, `opprettSak` og `opprettSakMedPaaberopelse` i `server/kommandoer.ts`, fra `POST /api/kjerne/saker` og `POST /api/kjerne/saker/<sak_id>/kommandoer`. Med saks-ID-en fra klienten skriver `koe_api.skriv_hendelse` kvitteringen for påberopelsen, og `koe_api.opprett_sak` ingen (#1487). Innboksen leser saken i kvitteringen uavhengig av siden med `koe_api.kvittert_sak`, fra `kvittertSak` i `server/kommandoer.ts` (#1106), og ved et nytt forsøk på en hendelse uavhengig av koblingen og medlemskapet med `koe_api.innboksens_sak`, fra `behandle` i `server/hendelser.ts` (#1210). |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, aktor_id, kommando_id); unik (event_id). Viser til: aktor_id → koe.app_users.id (uten fremmednøkkel); (event_id, sak_id, prosjekt_id) → koe.hendelse.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.(kvittering_prosjekt_id, kvittering_aktor_id, kvittering_kommando_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Aktørens `app_users.id`. |
| Skrives av | database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`, innført i `20261016120000_kommandoer.sql`, kalt fra `server/kommandoer.ts`); database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.opprett_sak`, kalt fra `server/kommandoer.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen og `server/kommandoer.ts`. K 18.10: `server/tester/kommandoer.test.ts`. |

### `koe.brevdokument`

PDF-en av brevet i et leveringsoppdrag (#371 del 2, merknaden 12.10): bytene og SHA-256 av dem, lagret én gang per oppdrag før første opplasting. Kjøreren har kontrollert at PDF-en gjengir den frosne brevteksten tro (LV-U2), og laster opp den lagrede. Basen regner summen etter. Raden endres ikke, og bare kjøreveien, `koe_jobbkjoerer`, kan legge inn en.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.lagre_brevdokument`, kalt av jobbkjøreren i `server/jobber.ts` med PDF-en når samme prosedyre uten PDF ikke gir noen lagret for oppdraget (#795 punkt 4, #805 punkt 5). |
| Data fra Catenda | Nei. Dataflyt: til Catenda i C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (leveringsoppdrag_id). Viser til: (leveringsoppdrag_id, prosjekt_id) → koe.leveringsoppdrag.(id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); forsoek_id → koe.jobbforsoek.forsoek_id (uten fremmednøkkel). Vises til fra: koe.toemmingsvern.brevdokument_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Det er PDF-en som ble levert. |
| Personopplysninger | Brevteksten kan ha navn på personer i prosjektet. |
| Skrives av | database/migrasjoner/20261020020000_vedleggslevering.sql (`koe_api.lagre_brevdokument`, innført i `20261018140000_brevdokument.sql`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/levering.test.ts`. |

### `koe.vedlegg`

Mellomlageret for vedlegg (V-1, del av #790): filen, filnavnet, størrelsen og SHA-256 av bytene, som basen regner etter. Filen ligger her til Catenda har kvittert for den (spørsmål 1 A i #790, 18.10). Et ubundet vedlegg er et utkast som bare teamet som lastet det opp, ser og sletter. Når en hendelse viser til det, får det `bundet_av_event_id` og ses av begge kontraktssider; et bundet vedlegg slettes ikke. `koe_api.bind_vedlegg` binder vedleggene hendelsen viser til, i samme transaksjon som hendelsen (V-2). Når Catenda har kvittert for dokumentet, setter `koe_api.kvitter_vedlegg` innholdet til NULL og beholder filnavnet og summen (LV-U12, V-3). Triggeren `koe.vedlegg_uten_endring` slipper bare gjennom de to endringene.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.lagre_vedlegg` og `koe_api.slett_vedlegg`, kalt fra `server/vedlegg.ts`, `koe_api.flytt_vedlegg_til_sak` og `koe_api.bind_vedlegg`, kalt fra `server/kommandoer.ts`, og `koe_api.kvitter_vedlegg`, kalt av jobbkjøreren i `server/jobber.ts`. |
| Data fra Catenda | Nei. Dataflyt: til Catenda i C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (vedlegg_id). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); lastet_opp_av → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); (bundet_av_event_id, sak_id, prosjekt_id) → koe.hendelse.(event_id, sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); lastet_opp_team → koe.catenda_contract_teams.team_id (uten fremmednøkkel). Vises til fra: koe.toemmingsvern.vedlegg_id (fremmednøkkel, ON DELETE NO ACTION); koe.vedleggskvittering.vedlegg_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Før levering finnes filen bare her. |
| Personopplysninger | Filen og filnavnet kan ha navn på personer i prosjektet. |
| Skrives av | database/migrasjoner/20261020200000_kontekst_full_lengde.sql (`koe_api.lagre_vedlegg`, innført i `20261018193000_vedlegg.sql`, kalt fra `server/vedlegg.ts`); database/migrasjoner/20261102130000_vedlegg_foer_saken.sql (`koe_api.slett_vedlegg`, innført i `20261018193000_vedlegg.sql`, kalt fra `server/vedlegg.ts`); database/migrasjoner/20261102130000_vedlegg_foer_saken.sql (`koe_api.flytt_vedlegg_til_sak`, kalt fra `server/kommandoer.ts`); database/migrasjoner/20261020200000_kontekst_full_lengde.sql (`koe_api.bind_vedlegg`, innført i `20261019170000_vedleggsbinding.sql`, kalt fra `server/kommandoer.ts`); database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_vedlegg`, innført i `20261020020000_vedleggslevering.sql`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonene. K 18.10: `server/tester/vedlegg.test.ts`. |

### `koe.vedlegg_uten_sak`

Vedleggene TE laster opp før saken finnes (#1037, svar 1 i #1487): filen, filnavnet, størrelsen og SHA-256 av bytene, med prosjektet, aktøren og teamet som lastet opp. Bare teamet ser og sletter dem. Når saken opprettes med påberopelsen, flytter `koe_api.flytt_vedlegg_til_sak` dem påberopelsen viser til, til `koe.vedlegg` med samme `vedlegg_id`, og sletter dem her, i samme transaksjon (KT-U11). Bare aktørens egne flyttes. Triggeren `koe.vedlegg_uten_sak_uten_endring` stopper `UPDATE`. Rader som aldri blir brukt, blir liggende; ryddingen står i et eget issue.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.lagre_vedlegg_uten_sak` og `koe_api.slett_vedlegg_uten_sak`, kalt fra `server/vedlegg.ts`, og `koe_api.flytt_vedlegg_til_sak`, kalt fra `server/kommandoer.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (vedlegg_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION); lastet_opp_av → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); lastet_opp_team → koe.catenda_contract_teams.team_id (uten fremmednøkkel). |
| Kan bygges opp igjen | nei. Filen finnes bare her til saken opprettes. |
| Personopplysninger | Filen og filnavnet kan ha navn på personer i prosjektet. |
| Skrives av | database/migrasjoner/20261102130000_vedlegg_foer_saken.sql (`koe_api.lagre_vedlegg_uten_sak`, kalt fra `server/vedlegg.ts`); database/migrasjoner/20261102130000_vedlegg_foer_saken.sql (`koe_api.slett_vedlegg_uten_sak`, kalt fra `server/vedlegg.ts`); database/migrasjoner/20261102130000_vedlegg_foer_saken.sql (`koe_api.flytt_vedlegg_til_sak`, kalt fra `server/kommandoer.ts`) |
| Funn | — |
| Belegg | L 02.11: migrasjonen. K 02.11: `server/tester/ny_sak.test.ts`. |

### `koe.kontraktsfrist`

Fristtabellen fra kontrakten (GFK-U29, #721): fristens ID i prosjektet, kontraktens nummer på fristen, navnet, datoen, om fristen er en overtakelsesfrist eller en delfrist, om den er dagmulktbelagt, og verdien av delen for en dagmulktbelagt delfrist. Typen avgjør hvilken sats i `koe.dagmulktsats` som gjelder. Basen tildeler ID-en, og den endres ikke. Den er en teknisk nøkkel; brevet viser fristen med kontraktens nummer og navnet (KA-U79). Driften registrerer og retter fristene etter bestilling fra byggherren, og fjerner en frist bare så lenge prosjektet ikke har saker. Begge parter og leserollen leser dem (GFK-U25). Dagmulkten i kroner regnes i `server/kontraktsfrister.ts`.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsfrister`. Lest av `koe_api.kontraktsfrister` fra `server/kontraktsfrister.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, frist_id); unik (prosjekt_id, navn); unik indeks (prosjekt_id, nummer) WHERE ([nummer] IS NOT NULL). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Kontrakten er kilden. |
| Personopplysninger | Ingen. |
| Skrives av | database/migrasjoner/20261222180000_dagmulkt_for_kontrakten.sql (`koe_drift.sett_kontraktsfrist`, kalt fra `server/registrering.ts`); database/migrasjoner/20261113100000_kontraktsfrister.sql (`koe_drift.fjern_kontraktsfrist`, kalt fra `server/registrering.ts`) |
| Funn | — |
| Belegg | L 22.12: migrasjonen. K 22.12: `server/tester/registrering.test.ts` og `server/tester/kontraktsfrister.test.ts`. |

### `koe.dagmulktsats`

Satsen for dagmulkten i kontrakten, én rad for overtakelsesfristene og én for delfristene (GFK-U29, #3248): promillen og minstebeløpet, eller et avtalt fast beløp per dag. Promillen er av kontraktssummen for en overtakelsesfrist og av verdien av delen for en delfrist. Uten rad er satsen ikke registrert (GFK-U3). Driften setter satsene. Har prosjektet saker, kan en sats som er registrert, ikke endres (T-2 i BF-54). Begge parter og leserollen leser dem (GFK-U25).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsfrister <prosjekt> dagmulktsats`, og registreringen av kontrakten. Lest av `koe_api.kontraktsfrister` fra `server/kontraktsfrister.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, fristtype). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Kontrakten er kilden. |
| Personopplysninger | Ingen. |
| Skrives av | database/migrasjoner/20261222180000_dagmulkt_for_kontrakten.sql (`koe_drift.sett_dagmulktsatser`, kalt fra `server/registrering.ts`) |
| Funn | — |
| Belegg | L 22.12: migrasjonen. K 22.12: `server/tester/registrering.test.ts`, `server/tester/kontraktsfrister.test.ts` og `server/tester/dagmulkt_oppgradering.test.ts`. |

### `koe.kontraktssum`

Kontraktssummen i prosjektet, som promillen for overtakelsesfristene regnes av (GFK-U16, § 40.3 a). Uten rad kan den dagmulkten ikke regnes (GFK-U3). Driften setter og retter den (GFK-U22).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsfrister <prosjekt> kontraktssum`. Lest av `koe_api.kontraktsfrister` fra `server/kontraktsfrister.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Kontrakten er kilden. |
| Personopplysninger | Ingen. |
| Skrives av | database/migrasjoner/20261222170000_kontraktsforkortelse.sql (`koe_drift.sett_kontraktssum`, kalt fra `server/registrering.ts`) |
| Funn | — |
| Belegg | L 13.11: migrasjonen. K 13.11: `server/tester/registrering.test.ts` og `server/tester/kontraktsfrister.test.ts`. |

### `koe.kontraktsparter`

Navnene på byggherren og totalentreprenøren i prosjektet (#1398), og kontraktsforkortelsen i merkingen av brevene (LV-U44, arbeidsvalget N1 04.11 i #1497). Ett prosjekt er én kontrakt (DL-U14). Navnene og forkortelsen settes sammen, og uten rad har prosjektet ingen. Kontraktens navn, saksnummeret i Websak og hver sides representant med navn og stilling kan føres her (LV-U88). Endringer gjelder nye brev. To kontrakter kan ikke ha samme forkortelse, og triggeren `koe.kontraktsparter_forkortelsen_laast` avviser en ny når kontrakten står i `koe.prosjekt_med_brev` (LV-U113, #3247).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsparter`. `koe_api.kontraktsparter` leser opplysningene for prosjektinnstillingene og brevhodet. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id); unik (kontraktsforkortelse). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.kopimottaker.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); koe.partsopplysninger.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Kontrakten er kilden. |
| Personopplysninger | Representantenes navn og stillinger. Et enkeltpersonforetak har innehaverens navn i foretaksnavnet. |
| Skrives av | database/migrasjoner/20261222170000_kontraktsforkortelse.sql (`koe_drift.sett_kontraktsparter`, kalt fra `server/registrering.ts`) |
| Funn | — |
| Belegg | L 30.10: migrasjonen. K 30.10: `server/tester/registrering.test.ts` og `server/tester/prosjekter.test.ts`. L 04.11: `20261104100000_sakskode.sql`. K 04.11: de samme testene. |

### `koe.kopimottaker`

Én rad per plass i kopilisten for en kontraktsside i prosjektet. Nye brev fryser navnet og organisasjonen for hver mottaker på avsenderens liste (LV-U88).

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsparter`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, side, plass). Viser til: prosjekt_id → koe.kontraktsparter.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Drift fører listen. |
| Personopplysninger | Kopimottakernes navn og organisasjoner. |
| Skrives av | database/migrasjoner/20261222170000_kontraktsforkortelse.sql (`koe_drift.sett_kontraktsparter`, innført i `20261129100000_brevhode.sql`) |
| Funn | — |
| Belegg | Migrasjonen og `server/tester/registrering.test.ts`. |

### `koe.partsopplysninger`

Opplysningene om en kontraktspart i prosjektet, etter feltene i Enhetsregisteret uten næringskoden (#2937): organisasjonsnummer, organisasjonsform, forretningsadresse, postadresse, e-post og telefon. Én rad per side. En opplysning som mangler, er NULL. Endringer gjelder nye brev.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Driftsskriptet `server/registrering.ts kontraktsparter`, skrevet inn for hånd. `koe_api.kontraktsparter` leser opplysningene for brevhodet. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id, side). Viser til: prosjekt_id → koe.kontraktsparter.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. Drift fører opplysningene. |
| Personopplysninger | E-post og telefon kan høre til en person. Et enkeltpersonforetak har innehaverens navn i foretaksnavnet og adressen. |
| Skrives av | database/migrasjoner/20261222170000_kontraktsforkortelse.sql (`koe_drift.sett_kontraktsparter`) |
| Funn | — |
| Belegg | Migrasjonen og `server/tester/registrering.test.ts`. |

### `koe.godkjenningspakke`

Et svar fra byggherren til intern godkjenning (S-1a, #818): brevet, grunnlaget fullmakten ble regnet av, verdien kjeden ble avledet av, saksbehandleren og teamet. Pakken er et utkast som bare teamet som laget den, ser, og uten team finnes den ikke (CLAUDE.md). Den endres ikke; en ny pakke kan erstatte en returnert eller trukket.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.lag_godkjenningspakke`, kalt fra `server/godkjenning.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (pakke_id); unik (pakke_id, prosjekt_id, aktor_team_id); unik indeks (forrige_pakke_id) WHERE ([forrige_pakke_id] IS NOT NULL). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); forrige_pakke_id → koe.godkjenningspakke.pakke_id (fremmednøkkel, ON DELETE NO ACTION); aktor_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION); aktor_team_id → koe.catenda_contract_teams.team_id (uten fremmednøkkel). Vises til fra: koe.godkjenningshandling.(pakke_id, prosjekt_id, aktor_team_id) (fremmednøkkel, ON DELETE NO ACTION); koe.godkjenningssteg.(pakke_id, prosjekt_id, aktor_team_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. |
| Personopplysninger | Saksbehandleren (`aktor_id`) og innholdet i svaret. |
| Skrives av | database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (`koe_api.lag_godkjenningspakke`, innført i `20261019110000_godkjenning.sql`, kalt fra `server/godkjenning.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |

### `koe.godkjenningssteg`

Godkjennerne i en pakke i kjedens rekkefølge, avledet av hierarkiet i `koe.hr_kopi` da pakken ble laget (GFK-U8, GFK-U10). Endres ikke.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.lag_godkjenningspakke`, kalt fra `server/godkjenning.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (pakke_id, steg); unik (pakke_id, godkjenner_id). Viser til: (pakke_id, prosjekt_id, aktor_team_id) → koe.godkjenningspakke.(pakke_id, prosjekt_id, aktor_team_id) (fremmednøkkel, ON DELETE NO ACTION); godkjenner_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.godkjenningshandling.(pakke_id, steg) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. |
| Personopplysninger | Godkjennerne (`godkjenner_id`). |
| Skrives av | database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (`koe_api.lag_godkjenningspakke`, innført i `20261019110000_godkjenning.sql`, kalt fra `server/godkjenning.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |

### `koe.godkjenningshandling`

Hver godkjenning, retur og trekking av en pakke, i rekkefølge. En godkjenning fryser rollen (`fullmakt_tittel`) og grensen godkjenneren hadde i `koe.rolle` da den ble gitt, så den står om rollen endres senere (B-04 punkt 2). En godkjenning eller retur fra godkjenneren i kjeden har pakkens team i `aktor_team_id` og alltid `BH` i `aktor_rolle`, også når godkjenneren ikke er med i teamet eller prosjektet (GFK-U9). Feltene sier hvilket team pakken hører til, ikke godkjennerens eget team. Endres ikke.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.registrer_godkjenningshandling`, kalt fra `server/godkjenning.ts`. Godkjenneren når den gjennom `POST /api/godkjenning/pakker/{pakke}/handlinger` i `server/godkjenner.ts`. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (pakke_id, loepenr); unik indeks (pakke_id) WHERE ([handling]<>N'godkjent'); unik indeks (pakke_id, steg) WHERE ([handling]=N'godkjent'). Viser til: (pakke_id, prosjekt_id, aktor_team_id) → koe.godkjenningspakke.(pakke_id, prosjekt_id, aktor_team_id) (fremmednøkkel, ON DELETE NO ACTION); (pakke_id, steg) → koe.godkjenningssteg.(pakke_id, steg) (fremmednøkkel, ON DELETE NO ACTION); aktor_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.(godkjenningshandling_pakke_id, godkjenningshandling_loepenr) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei. |
| Personopplysninger | Den som handlet (`aktor_id`) og begrunnelsen for en retur. |
| Skrives av | database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (`koe_api.registrer_godkjenningshandling`, innført i `20261019110000_godkjenning.sql`, kalt fra `server/godkjenning.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. K 15.11: `server/tester/godkjenner.test.ts` over HTTP. |

### `koe.leveringskvittering`

Kvitteringen for hver obligatoriske operasjon i leveringen av et brev (#371 del 1, invariant 7): `dokument` når dokumentet ligger i biblioteket, og `dokumentreferanse` når referansen står på topicen. Brevet er levert når begge radene finnes (B-03, arbeidsvalget 18.10 i #371). Et registrert brev har ingen rader (LV-U11); vedleggene kvitteres i `koe.vedleggskvittering`. Raden har leasen og ID-en Catenda ga, og endres ikke. Bare kjøreveien, `koe_jobbkjoerer`, kan legge inn en rad. Kjøretiden leser tidspunktet for `dokumentreferanse` som «levert» i visningen av saken (`lesOppdrag` i `server/lager.ts`, #764).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.kvitter_dokument` og `koe_api.kvitter_levering`, kalt av jobbkjøreren i `server/jobber.ts`. |
| Data fra Catenda | Ja, ID-ene er Catendas. Dataflyt: fra Catenda i C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (leveringsoppdrag_id, operasjon). Viser til: (leveringsoppdrag_id, prosjekt_id) → koe.leveringsoppdrag.(id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); (leveringsoppdrag_id, forutsetning) → koe.leveringskvittering.(leveringsoppdrag_id, operasjon) (fremmednøkkel, ON DELETE NO ACTION); forsoek_id → koe.jobbforsoek.forsoek_id (uten fremmednøkkel). Vises til fra: koe.toemmingsvern.(leveringskvittering_oppdrag_id, leveringskvittering_operasjon) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_dokument`, innført i `20261018120000_levering.sql`, kalt fra `server/jobber.ts`); database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_levering`, innført i `20261018120000_levering.sql`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/levering.test.ts`. |

### `koe.vedleggskvittering`

Kvitteringen for hver operasjon i leveringen av et vedlegg (V-3, del av #790, invariant 7): `dokument` når vedlegget ligger i biblioteket, og `dokumentreferanse` når referansen står på topicen. Kvitteringen gjelder vedlegget, ikke oppdraget, så et vedlegg et senere brev viser til igjen, leveres ikke på nytt. Raden har leasen, oppdraget som leverte og ID-en Catenda ga, og endres ikke. Bare kjøreveien, `koe_jobbkjoerer`, kan legge inn en rad. `koe_api.kvitter_levering` kvitterer leveringen som fullført først når hvert vedlegg i brevet har en referanse. Kjøretiden har ingen rett på tabellen. Lesingen av saken får vedleggene i hvert leveringsoppdrag fra `koe_api.leverte_vedlegg`, under samme lesefilter som `koe.leveringskvittering`, og API-et gir dem som `leveringsoppdrag[].vedlegg`, med `vedlegg_id` og `levert`, tidspunktet for `dokumentreferanse` eller `null` (#2026, #2028).

| Felt | Innhold |
| --- | --- |
| Type | transaksjon |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.kvitter_vedlegg`, kalt av jobbkjøreren i `server/jobber.ts`. |
| Data fra Catenda | Ja, ID-ene er Catendas. Dataflyt: fra Catenda i C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (vedlegg_id, operasjon). Viser til: vedlegg_id → koe.vedlegg.vedlegg_id (fremmednøkkel, ON DELETE NO ACTION); (vedlegg_id, forutsetning) → koe.vedleggskvittering.(vedlegg_id, operasjon) (fremmednøkkel, ON DELETE NO ACTION); (leveringsoppdrag_id, prosjekt_id) → koe.leveringsoppdrag.(id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION); forsoek_id → koe.jobbforsoek.forsoek_id (uten fremmednøkkel). Vises til fra: koe.toemmingsvern.(vedleggskvittering_vedlegg_id, vedleggskvittering_operasjon) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql (`koe_api.kvitter_vedlegg`, innført i `20261020020000_vedleggslevering.sql`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. L 13.12: `database/migrasjoner/20261213100000_leverte_vedlegg.sql`. K 18.10: `server/tester/levering.test.ts`. K 13.12: `server/tester/godkjenner.test.ts`. |

### `koe.sak_catenda_topic`

Sakens topic i Catenda, med boardet og topicens løpenummer i prosjektet (`bimsync_issue_number`). Nummeret er tomt for topicer koblet før `20261114200000_topicnummer.sql`. Én rad per sak, som bare kan legges til: topicen lages etter at saken er lagret, og saksraden er uforanderlig. `koe_api.leveringsmaal` leser den, og leveringsoppdraget fryser topicen, eller null uten rad (F0b-7, #661). Lesingen av saken leser den med samme prosedyre og setter sammen lenken til topicen i Catenda av verten i `CATENDA_NETTADRESSE`, Catenda-prosjektet og nummeret (U-15 i BF-44, #1906). Samme topic hører ikke til to saker (#741 punkt 17). En sak fra en topic i Catenda kobles til topicen i transaksjonen som oppretter saken (W-1b.1, #819). Bare kjøreveien, `koe_jobbkjoerer`, kan legge inn en rad.

| Felt | Innhold |
| --- | --- |
| Type | grunndata |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | `koe_api.kvitter_topic`, kalt av jobbkjøreren i `server/jobber.ts` etter at topicen er laget i Catenda (#741), og `koe_api.koble_topic`, kalt bare fra `koe_api.opprett_sak` når saken opprettes fra en topic i innboksen (W-1b.1, #819). |
| Data fra Catenda | Ja, ID-ene og nummeret er Catendas. Dataflyt: fra Catenda i C22, C24; til Catenda i C25 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (sak_id); unik (catenda_topic_id). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.sak_catenda_topic_sak_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261114200000_topicnummer.sql (`koe_api.kvitter_topic`, innført i `20261018100000_jobber.sql`, kalt fra `server/jobber.ts`); database/migrasjoner/20261211100000_topicboardet.sql (`koe_api.koble_topic`, innført i `20261020130000_innkommende_behandling.sql`, kalt fra `opprett_sak`, som prøver boardet med `koe.topicboard_godtatt`) |
| Funn | — |
| Belegg | L 17.10: `database/migrasjoner/20261017233000_leveringsmaal.sql`. K 18.10: `server/tester/jobber.test.ts`. |

### `koe.innkommende_hendelse`

Innboksen for webhooken fra Catenda (W-1a, #819). Hver hendelse lagres med kilden, `event.id` og `event.type` før svaret 200, og samme ID fra samme kilde lagres én gang (INT-02). Av kroppen lagres bare hendelsen og ID-ene til topicen, boardet og Catenda-prosjektet, etter listen `LAGREDE_FELT` i `server/webhook.ts` (#940). Prosjektet og saken er ikke avgjort ved mottaket, så tabellen har ingen `prosjekt_id` og ingen radsikkerhet; kjøretiden har ingen rett på den og skriver med `koe_api.motta_hendelse`. Raden kan ikke endres eller slettes. Hendelsene behandles av `server/hendelser.ts`, og utfallet står i `koe.innkommende_behandling` (W-1b.1). `korrelasjons_id` knytter forsøkene til forespørselen som først la hendelsen i innboksen (#1805).

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.motta_hendelse`, kalt av webhooken i `server/webhook.ts`. |
| Data fra Catenda | Ja, ID-ene og hendelsestypen er Catendas. Dataflyt: fra Catenda i C21 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id); unik indeks (kilde, hendelse_id). Vises til fra: koe.innkommende_behandling.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION); koe.innkommende_forsoek.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION); koe.toemmingsvern.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. Navnet og e-postadressen til forfatteren i Catenda fjernes før lagringen (#940). |
| Skrives av | database/migrasjoner/20261119180000_korrelasjon_i_driftsloggen.sql (`koe_api.motta_hendelse`, kalt fra `server/webhook.ts`) |
| Funn | INT-01, INT-02 |
| Belegg | L 19.10: migrasjonen. K 19.10 og 22.12: `server/tester/webhook.test.ts`. |

### `koe.innkommende_behandling`

Utfallet for hver hendelse i innboksen, én rad når behandlingen er ferdig (W-1b.1, #819). En hendelse uten rad er ikke behandlet. Bare en ny topic laget av TE gir en sak, med topicens tittel (KT-U6); en topic fra BH gir ingen sak (KT-U7), og heller ikke en topic som alt hører til en sak eller er laget av integrasjonen (#741 punkt 17). Saken og prosjektet står bare når utfallet er `sak_opprettet`, og prosjektet når koblingen til Catenda-prosjektet og boardet ga det. Kjøretiden har ingen rett på tabellen og skriver med `koe_api.registrer_behandling`. Boardet topicen ble slått opp på, står med utfallet, så kommentaren skrives på samme board; prosedyren godtar bare topicboardet til prosjektet med utfallet, eller boardet i topickoblingen til saken med utfallet (punkt 8 i #972). Raden kan ikke endres eller slettes; kommentaren tilbake til topicen (W-1b.2) står i `koe.topic_kommentar` og endrer ikke utfallet. En topic fra TE med et tegn i tittelen som PDF-en av brevet ikke kan vise, får `tittel_kan_ikke_vises` med tegnene i `melding`, og en senere endring av topicen er da et nytt forsøk på opprettelsen, til topicen har fått en sak (`koe_api.tittel_avvist_for_topic`, arbeidsvalgene 22.10 i #1138).

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.registrer_behandling`, kalt av `behandleEnHendelse` i `server/jobber.ts` med utfallet fra `server/hendelser.ts`. |
| Data fra Catenda | Delvis. ID-en til topicen er Catendas. Dataflyt: fra Catenda i C22; til Catenda i C23 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (innkommende_hendelse_id). Viser til: innkommende_hendelse_id → koe.innkommende_hendelse.id (fremmednøkkel, ON DELETE NO ACTION); (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.innkommende_behandling_id (fremmednøkkel, ON DELETE NO ACTION); koe.topic_kommentar.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. `melding` er en fast feiltekst fra serveren, for `tittel_kan_ikke_vises` med tegnene fra topicens tittel. |
| Skrives av | database/migrasjoner/20261023120000_behandlingens_board.sql (`koe_api.registrer_behandling`, innført i `20261020130000_innkommende_behandling.sql`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 19.10: `database/migrasjoner/20261020130000_innkommende_behandling.sql`, `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql` og `server/hendelser.ts`. L 23.10: `database/migrasjoner/20261023120000_behandlingens_board.sql`. |

### `koe.innkommende_forsoek`

Forsøkene uten utfall for en hendelse i innboksen (W-1b.2, #819), med steget: `behandling` eller `kommentar`. Et forsøk lagres når Catenda eller basen ikke svarte. Hendelsen venter da før neste forsøk, lenger for hvert forsøk (30 s, dobbelt for hvert, høyst en time), og løkka går videre, så én hendelse ikke stenger innboksen (#963). `topic_ikke_funnet` merker forsøkene der Catenda ikke fant topicen; bare de teller mot grensen for `ugyldig_hendelse`. `koe_api.neste_innkommende` og `koe_api.neste_kommentar` hopper over en hendelse som venter. Kjøretiden har ingen rett på tabellen og skriver med `koe_api.registrer_innkommende_forsoek`. Raden kan ikke endres eller slettes.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.registrer_innkommende_forsoek`, kalt av `behandleEnHendelse` og `skrivEnKommentar` i `server/jobber.ts`. |
| Data fra Catenda | Delvis. `melding` kan være feilmeldingen fra Catenda. Dataflyt: fra Catenda i C22, C23 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id). Viser til: innkommende_hendelse_id → koe.innkommende_hendelse.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.innkommende_forsoek_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. `melding` er feilklassen og meldingen fra Catenda eller basen, uten saksdata. |
| Skrives av | database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql (`koe_api.registrer_innkommende_forsoek`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 19.10: migrasjonen, `server/hendelser.ts` og `server/jobber.ts`. |

### `koe.topic_kommentar`

Kvitteringen for kommentaren løkka skrev tilbake på topicen i Catenda (W-1b.2, #819), én rad per utfall. Utfallet `sak_opprettet` gir en kommentar med lenke til saken (KT-U12), `topic_fra_bh` (KT-U7) og `sakstype_ikke_stoettet` (arbeidsvalget under OV-U1 i #819) og `tittel_kan_ikke_vises` (arbeidsvalgene 22.10 i #1138) en kommentar om hvorfor ingen sak er opprettet. Kommentarene på topicen leses først, og står teksten der alt, kvitteres den, så samme tekst skrives én gang. Kjøretiden har ingen rett på tabellen og skriver med `koe_api.kvitter_kommentar`. Raden kan ikke endres eller slettes.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.kvitter_kommentar`, kalt av `skrivEnKommentar` i `server/jobber.ts` etter at kommentaren er funnet eller skrevet i Catenda. |
| Data fra Catenda | Ja, ID-en til kommentaren er Catendas. Dataflyt: fra Catenda i C23 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (innkommende_hendelse_id). Viser til: innkommende_hendelse_id → koe.innkommende_behandling.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.topic_kommentar_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql (`koe_api.kvitter_kommentar`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 19.10: migrasjonen, `server/hendelser.ts` og `server/jobber.ts`. |

### `koe.brevkommentar_forsoek`

Forsøkene uten utfall på kommentaren på sakens topic for et brev (#1444, #1175). Et forsøk lagres når Catenda eller basen ikke svarte. Brevet venter da før neste forsøk, lenger for hvert forsøk (30 s, dobbelt for hvert, høyst en time), og `koe_api.neste_brevkommentar` hopper over det så lenge. Kjøretiden har ingen rett på tabellen og skriver med `koe_api.registrer_brevkommentar_forsoek`. Raden kan ikke endres eller slettes.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.registrer_brevkommentar_forsoek`, kalt av `skrivEnBrevkommentar` i `server/jobber.ts`. |
| Data fra Catenda | Delvis. `melding` kan være feilmeldingen fra Catenda. Dataflyt: fra Catenda i C27 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id). Viser til: leveringsoppdrag_id → koe.leveringsoppdrag.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.brevkommentar_forsoek_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. `melding` er feilklassen og meldingen fra Catenda eller basen, uten saksdata. |
| Skrives av | database/migrasjoner/20261217100000_brevkommentar.sql (`koe_api.registrer_brevkommentar_forsoek`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`, `server/brevkommentar.ts` og `server/jobber.ts`. |

### `koe.brevkommentar`

Kvitteringen for kommentaren løkka skrev på sakens topic i Catenda for et brev (#1444, #1175), én rad per leveringsoppdrag. Kommentaren skrives når leveringen er utført, eller når brevet ikke har noe å levere, og saken har en topic. Brev skrevet før migrasjonen ble anvendt, får ingen. Kommentarene på topicen leses først, og står teksten der alt, kvitteres den, så samme tekst skrives én gang. Kjøretiden har ingen rett på tabellen og skriver med `koe_api.kvitter_brevkommentar`. Raden kan ikke endres eller slettes.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.kvitter_brevkommentar`, kalt av `skrivEnBrevkommentar` i `server/jobber.ts` etter at kommentaren er funnet eller skrevet i Catenda. |
| Data fra Catenda | Ja, ID-en til kommentaren er Catendas. Dataflyt: fra Catenda i C27 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (leveringsoppdrag_id); unik (kommentar_id). Viser til: leveringsoppdrag_id → koe.leveringsoppdrag.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.brevkommentar_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261217100000_brevkommentar.sql (`koe_api.kvitter_brevkommentar`, kalt fra `server/jobber.ts`) |
| Funn | — |
| Belegg | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`, `server/brevkommentar.ts` og `server/jobber.ts`. |

### `koe.prosjekt_med_brev`

Kontraktene med minst ett sendt brev fra løsningen. Radsikkerheten skjuler brevene også for eieren, så triggeren `koe.kontraktsparter_forkortelsen_laast` og `koe_drift.kontraktsoversikt` leser her om kontraktsforkortelsen er låst (LV-U113, #3247). Raden kan ikke endres eller slettes. Tabellen har ingen opplysninger om brevene, og ingen rolle kan lese den direkte.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Triggeren `koe.hendelse_prosjekt_med_brev`, i samme transaksjon som det første brevet i kontrakten. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.prosjekt_med_brev_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, i en migrasjon som leser brevene med radsikkerheten av. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222170000_kontraktsforkortelse.sql (triggeren `koe.hendelse_prosjekt_med_brev`) |
| Funn | — |
| Belegg | K 22.12: `server/tester/kontraktsforkortelse.test.ts`. |

### `koe.prosjekt_med_saker`

Prosjektene som har minst én sak. Radsikkerheten skjuler sakene også for eieren, så `koe_drift.sett_kontraktsteam` leser her om kontraktsteamene bare kan få nye team (svaret 18.10 i #764, F-1, #820). Raden kan ikke endres eller slettes. Hadde `koe.sak_metadata` rader da migrasjonen ble anvendt, ble hvert prosjekt ført, fordi sakene ikke kunne leses.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Triggeren `koe.sak_metadata_prosjekt_med_saker`, i samme transaksjon som den første saken i prosjektet. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). Vises til fra: koe.toemmingsvern.prosjekt_med_saker_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei; sakene kan ikke leses uten kontekst. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261019140000_registrering.sql (triggeren `koe.sak_metadata_prosjekt_med_saker`) |
| Funn | — |
| Belegg | L 18.10: migrasjonen. K 18.10: `server/tester/registrering.test.ts`. |

### `koe.sak_aapen`

Om saken er åpen, for antallet drift ser før en kontrakt gjøres inaktiv (DL-U20, #3233). Kjernen utleder det av journalen, og ingen regel leser det. En endringsordresak har ingen rad. `koe_drift.kontraktsstatus` gir bare antallet, og ingen rolle kan lese tabellen direkte.

| Felt | Innhold |
| --- | --- |
| Type | avledet |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Triggeren `koe.sak_metadata_aapen` når saken opprettes, og `koe_api.skriv_hendelse` med det `sakenErAapen` i `server/kontraktsstatus.ts` gir. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (sak_id). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra journalen med kjernen. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (triggeren `koe.sak_metadata_aapen`); database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`) |
| Funn | — |
| Belegg | K 22.12: `server/tester/kontraktsstatus.test.ts`. |

### `koe.saksantall`

Hvor mange saker hver kontrakt har. En kontrakt uten saker har ingen rad. Radsikkerheten skjuler sakene også for eieren, så `koe_drift.kontraktsoversikt` leser antallet her (#3246). Tabellen har ingen opplysninger om sakene, og ingen rolle kan lese den direkte.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Triggeren `koe.sak_metadata_saksantall`, i samme transaksjon som saken. |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, i en migrasjon som teller sakene med radsikkerheten av. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222120000_kontraktsoversikt.sql (triggeren `koe.sak_metadata_saksantall`) |
| Funn | — |
| Belegg | K 22.12: `server/tester/kontraktsoversikt.test.ts`. |

### `koe.webhookstatus`

Om webhookene for nye og endrede saker var på plass og slått på i Catenda-prosjektet da de sist ble lest, og når det var (G-9 i BF-54, #3249). Kunne de ikke leses under en registrering, er statusen ukjent, og raden fjernes. `koe_drift.kontraktsoversikt` viser statusen bare når raden har Catenda-prosjektet kontrakten er koblet til nå, så et bytte gjør at webhookene mangler til de er registrert på nytt. Adressen til webhooken har den hemmelige stien og lagres ikke (INT-01).

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_drift.sett_webhookstatus`, kalt fra `server/registrering.ts` når webhookene leses eller registreres. |
| Data fra Catenda | Ja. `i_orden` er utledet av listen over webhookene. Dataflyt: fra Catenda i C18 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (prosjekt_id). Viser til: prosjekt_id → koe.projects.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, ved å lese webhookene på nytt. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261222140000_webhookstatus.sql (`koe_drift.sett_webhookstatus`, kalt fra `server/registrering.ts`) |
| Funn | — |
| Belegg | K 22.12: `server/tester/catendavalg.test.ts` og `server/tester/kontraktsoversikt.test.ts`. |

### `koe.skrivetidspunkt`

Tidspunktet basen ga for skrivingen i en transaksjon, med økt-ID-en som nøkkel, og transaksjonen og når økta logget inn, fordi transaksjons-ID-en begynner på nytt etter en omstart. `koe_api.skriv_hendelse` godtar bare dette tidspunktet på brevet, i samme transaksjon og økt (DL-U3, svaret 16.10 i #53), og bare i 30 sekunder etter at det ble gitt (#599). Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.skrivetidspunkt` fører raden, og `koe_api.skriv_hendelse` sletter den i samme transaksjon. Kalt fra `skrivHendelse` i `server/kommandoer.ts`, som ruller tilbake når den ikke skriver. En kaller som committer uten å skrive, etterlater raden; `skrivetidspunkt` erstatter den neste gang samme økt-ID fører et tidspunkt. Tabellen har høyst én rad per økt-ID. |
| Data fra Catenda | Nei Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (oekt). Ingen relasjoner til andre tabeller. |
| Kan bygges opp igjen | ja. Raden brukes bare i transaksjonen som førte den. |
| Personopplysninger | Ingen kjente. |
| Skrives av | database/migrasjoner/20261016170000_kommandoform.sql (`koe_api.skrivetidspunkt`); database/migrasjoner/20261222160000_kjerneutgave_paa_raden.sql (`koe_api.skriv_hendelse`, innført i `20261016120000_kommandoer.sql`) |
| Funn | — |
| Belegg | L 16.10: migrasjonen. K 16.10: `server/tester/kommandoer.test.ts`. K 18.10: `server/tester/skrivetidspunkt.test.ts` (grensen på 30 sekunder). |

### `koe.toemmingsvern`

Vernet mot TRUNCATE for de uforanderlige tabellene ingen annen fremmednøkkel viser til (#582). TRUNCATE avfyrer ingen trigger, men avvises for en tabell en fremmednøkkel viser til. En nøkkel en tabell har til seg selv, hindrer ikke TRUNCATE. Tabellen kan ikke ha rader (`toemmingsvern_tom`), og kjøretiden har ingen rett på den.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | Ingen. Migrasjonen lager tabellen, og skranken avviser hver rad. |
| Data fra Catenda | Nei Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: ingen. Viser til: app_identities_id → koe.app_identities.id (fremmednøkkel, ON DELETE NO ACTION); brevdokument_id → koe.brevdokument.leveringsoppdrag_id (fremmednøkkel, ON DELETE NO ACTION); (godkjenningshandling_pakke_id, godkjenningshandling_loepenr) → koe.godkjenningshandling.(pakke_id, loepenr) (fremmednøkkel, ON DELETE NO ACTION); (kvittering_prosjekt_id, kvittering_aktor_id, kvittering_kommando_id) → koe.kvittering.(prosjekt_id, aktor_id, kommando_id) (fremmednøkkel, ON DELETE NO ACTION); (leveringskvittering_oppdrag_id, leveringskvittering_operasjon) → koe.leveringskvittering.(leveringsoppdrag_id, operasjon) (fremmednøkkel, ON DELETE NO ACTION); innkommende_hendelse_id → koe.innkommende_hendelse.id (fremmednøkkel, ON DELETE NO ACTION); innkommende_behandling_id → koe.innkommende_behandling.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION); innkommende_forsoek_id → koe.innkommende_forsoek.id (fremmednøkkel, ON DELETE NO ACTION); topic_kommentar_id → koe.topic_kommentar.innkommende_hendelse_id (fremmednøkkel, ON DELETE NO ACTION); prosjekt_med_brev_id → koe.prosjekt_med_brev.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); prosjekt_med_saker_id → koe.prosjekt_med_saker.prosjekt_id (fremmednøkkel, ON DELETE NO ACTION); sak_catenda_topic_sak_id → koe.sak_catenda_topic.sak_id (fremmednøkkel, ON DELETE NO ACTION); vedlegg_id → koe.vedlegg.vedlegg_id (fremmednøkkel, ON DELETE NO ACTION); (vedleggskvittering_vedlegg_id, vedleggskvittering_operasjon) → koe.vedleggskvittering.(vedlegg_id, operasjon) (fremmednøkkel, ON DELETE NO ACTION); brevkommentar_forsoek_id → koe.brevkommentar_forsoek.id (fremmednøkkel, ON DELETE NO ACTION); brevkommentar_id → koe.brevkommentar.leveringsoppdrag_id (fremmednøkkel, ON DELETE NO ACTION); sak_kode_sak_id → koe.sak_kode.sak_id (fremmednøkkel, ON DELETE NO ACTION); sakstype_sakstype → koe.sakstype.sakstype (fremmednøkkel, ON DELETE NO ACTION); sakrelasjon_event_id → koe.sakrelasjon.event_id (fremmednøkkel, ON DELETE NO ACTION); tilgangslogg_id → koe.tilgangslogg.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja. Tabellen har ingen rader. |
| Personopplysninger | Nei. |
| Skrives av | database/migrasjoner/20261020011000_toemmingsvern.sql (lager tabellen; `toemmingsvern_tom` avviser hver rad); database/migrasjoner/20261020021000_vedleggskvittering_vern.sql (legger til fremmednøkkelen til vedleggskvitteringene); database/migrasjoner/20261020130000_innkommende_behandling.sql (legger til fremmednøkkelen til utfallene i innboksen); database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql (legger til fremmednøklene til forsøkene i innboksen og kommentarkvitteringene); database/migrasjoner/20261104100000_sakskode.sql (legger til fremmednøkkelen til sakens kode); database/migrasjoner/20261119210000_tilgangslogg.sql (legger til fremmednøkkelen til tilgangsloggen); database/migrasjoner/20261215110000_sakstype_og_kodeliste.sql (legger til fremmednøkkelen til sakstypene) |
| Funn | — |
| Belegg | L 18.10: `database/migrasjoner/20261020011000_toemmingsvern.sql`. L 19.10: `database/migrasjoner/20261020021000_vedleggskvittering_vern.sql`. K 18.10: `server/tester/journal.test.ts`. |

### `koe.kjernebuffer`

Visningen kjernen regner ut av journalen, med versjonene den er regnet med (B-10). Ingen regel og ingen bindende kommando leser den.

| Felt | Innhold |
| --- | --- |
| Type | avledet |
| Status | uavklart |
| Hvor fra appen lagres og redigeres | Ingen skriver ennå (#53, del 3). |
| Data fra Catenda | Nei Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (sak_id). Viser til: (sak_id, prosjekt_id) → koe.sak_metadata.(sak_id, prosjekt_id) (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | ja, fra journalen. |
| Personopplysninger | Som journalen den er regnet fra. |
| Skrives av | Ingen funnet |
| Funn | — |
| Belegg | L 16.10: migrasjonen og søk i `server/`. |

### `koe.app_sessions`

Innloggingssesjoner. Lagrer SHA-256 av sesjonstokenet, CSRF-tokenet og når sesjonen utløper: det tidligste av levetiden fra opprettelsen og tidsavbruddet fra siste bruk, begge konfigurasjon i serveren (B-19, #656, #1806). Siste bruk står i `sist_brukt`, så et kortere tidsavbrudd gjelder også en sesjon som alt finnes (#2499). Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.opprett_sesjon` oppretter, `koe_api.les_sesjon` flytter utløpet og siste bruk fram ved bruk, `koe_api.slett_sesjon` sletter og `koe_api.rydd_utloepte` sletter utløpte rader. Kalt fra `server/sesjon.ts`, av tilbakekallet og utloggingen i `server/innlogging.ts` (F0b-5a, #659), av lesingen i `server/autorisasjon.ts` og av ryddingen i `server/jobber.ts` hvert kvarter (#1059). Triggeren `koe.app_project_memberships_tilbakekall` sletter sesjonene til en bruker som mister det siste aktive medlemskapet, og `koe_api.synkroniser_hr` sesjonene til en person som mister rollen i HR-kopien eller er deaktivert i Entra (#1806). |
| Data fra Catenda | Nei. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (token_hash). Viser til: user_id → koe.app_users.id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei, men tapet betyr bare at brukerne må logge inn igjen. |
| Personopplysninger | Knyttet til en bruker gjennom `user_id`, med når sesjonen ble opprettet (`created_at`), sist ble brukt (`sist_brukt`) og når den utløper (`expires_at`). |
| Skrives av | database/migrasjoner/20261016190000_sesjon.sql (`koe_api.rydd_utloepte`); database/migrasjoner/20261215100000_sesjonens_siste_bruk.sql (`koe_api.opprett_sesjon`, innført i `20261016190000_sesjon.sql`); database/migrasjoner/20261215100000_sesjonens_siste_bruk.sql (`koe_api.les_sesjon`, innført i `20261016190000_sesjon.sql`); database/migrasjoner/20261127100000_sesjonens_varighet.sql (triggeren `koe.app_project_memberships_tilbakekall`); database/migrasjoner/20261127100000_sesjonens_varighet.sql (`koe_api.synkroniser_hr`, som sletter sesjonene til en person som mister rollen eller er deaktivert); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_api.slett_sesjon`, innført i `20261016190000_sesjon.sql`); database/migrasjoner/20261119210000_tilgangslogg.sql (`koe_drift.koble_catenda_identitet`, som sletter sesjonene til brukeren identiteten flyttes fra) |
| Funn | — |
| Belegg | L 16.10: migrasjonene i `skrivere`. K 16.10: `server/tester/sesjon.test.ts`, med plantesten for oppslaget på tokenhashen (#700). K 27.11: `server/tester/sesjon.test.ts` og `server/tester/sesjonens_varighet.test.ts` for levetiden, tidsavbruddet og tilbakekallingen (#1806). K 15.12: `server/tester/sesjon.test.ts` for siste bruk mot tidsavbruddet som gjelder nå (#2499). |

### `koe.app_oauth_attempts`

Påbegynte innlogginger mot Catenda (OAuth). Lagrer SHA-256 av staten og av nettlesertokenet, returstien og når forsøket utløper, 600 sekunder etter opprettelsen (B-19, #656). Kjøretiden har ingen rett på tabellen.

| Felt | Innhold |
| --- | --- |
| Type | teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | `koe_api.opprett_innloggingsforsoek` oppretter, `koe_api.bruk_innloggingsforsoek` sletter raden når den brukes, og `koe_api.rydd_utloepte` sletter utløpte rader. Kalt fra `server/sesjon.ts`, av innloggingen og tilbakekallet i `server/innlogging.ts` (F0b-5a, #659), og ryddingen av jobbkjøreren i `server/jobber.ts` hvert kvarter (#1059). Hvor mange innlogginger som kan startes i minuttet, per adresse og samlet, står i `INNLOGGINGER_PER_ADRESSE` og `INNLOGGINGER_TOTALT` i `server/innlogging.ts`. |
| Data fra Catenda | Nei, men raden hører til en innlogging hos Catenda. Dataflyt: ingen kall til Catenda skriver eller leser tabellen. |
| Relasjoner | Nøkler: primærnøkkel (state_hash). Ingen relasjoner til andre tabeller. |
| Kan bygges opp igjen | nei, men radene er kortlevde. |
| Personopplysninger | Ingen kjente; bare hasher og en returadresse. |
| Skrives av | database/migrasjoner/20261016190000_sesjon.sql (`koe_api.opprett_innloggingsforsoek`, `koe_api.rydd_utloepte`); database/migrasjoner/20261016233000_hashparametre.sql (`koe_api.bruk_innloggingsforsoek`, innført i `20261016190000_sesjon.sql`) |
| Funn | — |
| Belegg | L 16.10: de to migrasjonene i `skrivere`. K 16.10: `server/tester/sesjon.test.ts`, med plantesten for oppslaget på statehashen (#700). |

### `koe.tilgangslogg`

Tilgangshendelser med basens UTC-klokke, utfall, fast avslagsgrunn, serverens korrelasjons-ID og verifiserte bruker- og prosjekt-ID-er når de er kjent. Ved avvist innlogging kan loggen ha et verifisert leverandørsubjekt og Entra-tenant. Direkte driftskall har SQL-innloggingen. Bruker-ID-ene beholdes som historiske verdier også ved en senere identitetsflytting. Rader kan ikke endres eller slettes. Bevaring avklares i B-05.

| Felt | Innhold |
| --- | --- |
| Type | transaksjon, teknisk |
| Status | i bruk |
| Hvor fra appen lagres og redigeres | HTTP-inngangene for innlogging, utlogging og autorisasjon, prosedyrene for leserolle, roller, stillingstitler, identitetskoblinger, kontraktsteam, medlemskap og HR, og triggerne for Catenda-prosjektkoblingen og for om kontrakten er aktiv (#3233). En gjennomført endring og loggraden skrives i samme transaksjon. |
| Data fra Catenda | Delvis. Ved avslag kan et verifisert Catenda-subjekt lagres dersom intern bruker-ID mangler. Dataflyt: fra Catenda i C26 (arket Dataflyt). |
| Relasjoner | Nøkler: primærnøkkel (id). Viser til: aktor_id → koe.app_users.id (uten fremmednøkkel); beroert_bruker_id → koe.app_users.id (uten fremmednøkkel); prosjekt_id → koe.projects.id (uten fremmednøkkel). Vises til fra: koe.toemmingsvern.tilgangslogg_id (fremmednøkkel, ON DELETE NO ACTION). |
| Kan bygges opp igjen | nei |
| Personopplysninger | Bruker-ID-er, verifisert leverandørsubjekt ved avslag og SQL-innlogging ved driftsendringer. |
| Skrives av | database/migrasjoner/20261119210000_tilgangslogg.sql (`koe.skriv_tilgangslogg` og `koe.catenda_project_configs_tilgangslogg`); database/migrasjoner/20261222150000_inaktiv_kontrakt.sql (triggeren `koe.projects_tilgangslogg`); database/migrasjoner/20261221120000_hentemerke_innlogging.sql (`koe_api.deaktiver_ved_innlogging`) |
| Funn | OBS-01, OBS-02 |
| Belegg | K 19.11: katalogen og server/tester/tilgangslogg.test.ts. K 22.12: `server/tester/kontraktsstatus.test.ts`. |

## Utenfor databasene

| Navn | Lagring | Beskrivelse | Lagres fra | Belegg |
| --- | --- | --- | --- | --- |
| Catenda: topics og kommentarer | Catenda | Hver sak er knyttet til en topic i Catenda (`koe.sak_catenda_topic`). En ny topic kan opprette en sak gjennom webhooken og innboksen i TS-serveren. Appen oppretter selv topicen for en sak som er opprettet i løsningen, og skriver en kommentar på topicen når innboksen har behandlet en hendelse. | Jobbkjøreren i `server/jobber.ts`, med klienten i `server/catenda.ts`: `kjoerEnJobb` oppretter topicen (`opprettTopic`), og `skrivEnKommentar` skriver kommentaren (`opprettKommentar`, C23). | L 08.11: `server/jobber.ts` og `server/catenda.ts`. |
| Catenda: dokumentbiblioteket | Catenda | Brev og vedlegg lastes opp til Catendas dokumentbibliotek, i en mappe per sak under en mappe per sakstype i mappen prosjektet er registrert med (#3027, LV-U106), og knyttes til topicen med en dokumentreferanse (P4). Appen har bare kvitteringene i `koe.leveringskvittering` og `koe.vedleggskvittering`. | Leveringen i jobbkjøreren i `server/jobber.ts` (`lever`), med `opprettMappe`, `lastOppDokument` og `opprettDokumentreferanse` i `server/catenda.ts`. | L 08.11: `server/jobber.ts` og `server/catenda.ts`. Mappestrukturen og navngivingen er ikke kontrollert (B-03). |

## Typer og belegg

| Kode | Betyr |
| --- | --- |
| `transaksjon` | Rader som registrerer noe en part eller bruker har gjort |
| `grunndata` | Prosjekter, brukere, medlemskap og oppsett som andre rader viser til |
| `avledet` | Kan bygges opp igjen fra andre tabeller og rettes ikke for hånd |
| `kopi` | Kopi av data fra Catenda |
| `teknisk` | Sesjoner, synkroniseringsstatus, køer og kvitteringer |
| K | kjørt og observert (med dato) |
| L | lest i kode eller migrasjonsfil (med dato) |
| D | kontrollert i databasekatalogen tidligere (med dato) |
| H | historisk dokumentert i en audit |
