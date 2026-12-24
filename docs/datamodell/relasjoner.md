# Relasjoner og dataflyt

> Generert fra docs/datamodell/relasjoner.toml, dataflyt.toml og katalog.json av docs/verktoy/datamodell.py. Rett i registrene, ikke her.

Hvordan tabellene henger sammen, og hvilke av dem som henter fra eller sender til Catenda. Nøklene og fremmednøklene er lest fra databasekatalogen ([`katalog.json`](katalog.json)); koblingene uten fremmednøkkel og dataflyten er lest ut av koden. Tabellene er beskrevet i [tabellregisteret](tabeller.md). Registeret bygges i runder; «ikke kontrollert» betyr det det sier.

## ER-diagram

Tabellene runneren bygger fra `database/migrasjoner/` for datalaget i TS ([DL-U1](../plans/vedtak.md#dl-u1)), med navnet kvalifisert med skjemaet. Heltrukken linje er en fremmednøkkel. Stiplet linje er en kobling uten fremmednøkkel, som basen ikke håndhever.

```mermaid
erDiagram
    koe_app_identities {
        uniqueidentifier id PK
        uniqueidentifier user_id FK
        nvarchar_16 provider UK
        nvarchar_400 issuer UK
        nvarchar_400 subject UK
    }
    koe_app_membership_absences {
        nvarchar_100 project_id PK, FK
        uniqueidentifier user_id PK, FK
    }
    koe_app_membership_sync {
        nvarchar_100 project_id PK, FK
    }
    koe_app_oauth_attempts {
        varchar_64 state_hash PK
    }
    koe_app_project_memberships {
        nvarchar_100 project_id PK, FK, UK
        uniqueidentifier user_id PK, FK
        nvarchar_32 catenda_subject UK
    }
    koe_app_sessions {
        varchar_64 token_hash PK
        uniqueidentifier user_id FK
    }
    koe_app_users {
        uniqueidentifier id PK
    }
    koe_arbeidslease {
        nvarchar_200 oppgave PK
        uniqueidentifier lease UK
    }
    koe_brevdokument {
        uniqueidentifier leveringsoppdrag_id PK, FK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier forsoek_id "uten fremmednøkkel"
    }
    koe_brevkommentar {
        uniqueidentifier leveringsoppdrag_id PK, FK
        nvarchar_100 kommentar_id UK
    }
    koe_brevkommentar_forsoek {
        bigint id PK
        uniqueidentifier leveringsoppdrag_id FK
    }
    koe_brevlesing {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_36 sak_id PK, FK
        nvarchar_36 event_id PK, FK
        uniqueidentifier aktor_id PK "uten fremmednøkkel"
    }
    koe_catenda_contract_teams {
        nvarchar_100 internal_project_id PK, FK
        nvarchar_32 team_id PK
    }
    koe_catenda_project_configs {
        nvarchar_100 internal_project_id PK, FK
        uniqueidentifier catenda_project_id UK
    }
    koe_dagmulktsats {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_20 fristtype PK
    }
    koe_godkjenningshandling {
        uniqueidentifier pakke_id PK, FK
        int loepenr PK
        nvarchar_100 prosjekt_id FK
        tinyint steg FK
        uniqueidentifier aktor_id FK
        nvarchar_32 aktor_team_id FK
    }
    koe_godkjenningspakke {
        uniqueidentifier pakke_id PK, UK
        nvarchar_100 prosjekt_id FK, UK
        nvarchar_36 sak_id FK
        uniqueidentifier forrige_pakke_id FK
        uniqueidentifier aktor_id FK
        nvarchar_32 aktor_team_id UK "uten fremmednøkkel"
    }
    koe_godkjenningssteg {
        uniqueidentifier pakke_id PK, FK, UK
        nvarchar_100 prosjekt_id FK
        nvarchar_32 aktor_team_id FK
        tinyint steg PK
        uniqueidentifier godkjenner_id FK, UK
    }
    koe_hendelse {
        nvarchar_36 event_id PK, UK
        nvarchar_36 sak_id FK, UK
        nvarchar_100 prosjekt_id FK, UK
        int versjon UK
        uniqueidentifier aktor_id FK
        nvarchar_32 aktor_team_id "uten fremmednøkkel"
        nvarchar_36 refererer_til_event_id "uten fremmednøkkel"
    }
    koe_innkommende_behandling {
        bigint innkommende_hendelse_id PK, FK
        nvarchar_100 prosjekt_id FK
        nvarchar_36 sak_id FK
    }
    koe_innkommende_forsoek {
        bigint id PK
        bigint innkommende_hendelse_id FK
    }
    koe_innkommende_hendelse {
        bigint id PK
        bigint opprinnelig_id FK
    }
    koe_jobb {
        uniqueidentifier jobb_id PK
        nvarchar_36 sak_id FK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier siste_forsoek FK
        uniqueidentifier leveringsoppdrag_id FK
        uniqueidentifier logg_aktor_id "uten fremmednøkkel"
    }
    koe_jobbforsoek {
        uniqueidentifier forsoek_id PK
        uniqueidentifier jobb_id FK
    }
    koe_kjernebuffer {
        nvarchar_36 sak_id PK, FK
        nvarchar_100 prosjekt_id FK
    }
    koe_kodeliste {
        nvarchar_3 kode PK
    }
    koe_kontraktsfrist {
        nvarchar_100 prosjekt_id PK, FK, UK
        int frist_id PK
        nvarchar_200 navn UK
    }
    koe_kontraktsparter {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_20 kontraktsforkortelse UK
    }
    koe_kontraktssum {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_kopimottaker {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_2 side PK
        int plass PK
    }
    koe_kvittering {
        nvarchar_100 prosjekt_id PK, FK
        uniqueidentifier aktor_id PK "uten fremmednøkkel"
        nvarchar_36 kommando_id PK
        nvarchar_36 sak_id FK
        nvarchar_36 event_id FK, UK
    }
    koe_leveringskvittering {
        uniqueidentifier leveringsoppdrag_id PK, FK
        nvarchar_20 operasjon PK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier forsoek_id "uten fremmednøkkel"
        nvarchar_20 forutsetning FK
    }
    koe_leveringsoppdrag {
        uniqueidentifier id PK, UK
        nvarchar_100 prosjekt_id FK, UK
        nvarchar_36 sak_id FK
        nvarchar_36 event_id FK, UK
        nvarchar_100 dokumentnoekkel UK
    }
    koe_notat {
        uniqueidentifier notat_id PK
        nvarchar_36 sak_id FK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier aktor_id FK
        nvarchar_32 aktor_team_id "uten fremmednøkkel"
        nvarchar_36 refererer_til_event_id "uten fremmednøkkel"
    }
    koe_partsopplysninger {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_2 side PK
    }
    koe_projects {
        nvarchar_100 id PK
        uniqueidentifier samleprosjekt_id FK
    }
    koe_prosjekt_med_brev {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_prosjekt_med_saker {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_relasjonsart {
        nvarchar_40 art PK
    }
    koe_sak_aapen {
        nvarchar_36 sak_id PK, FK
        nvarchar_100 prosjekt_id FK
    }
    koe_sak_catenda_topic {
        nvarchar_36 sak_id PK, FK
        nvarchar_100 prosjekt_id FK
        nvarchar_100 catenda_topic_id UK
    }
    koe_sak_kode {
        nvarchar_36 sak_id PK, FK
        nvarchar_100 prosjekt_id FK, UK
        nvarchar_3 kode FK, UK
        int loepenummer UK
    }
    koe_sak_metadata {
        nvarchar_36 sak_id PK, UK
        nvarchar_100 prosjekt_id FK, UK
        uniqueidentifier created_by FK
    }
    koe_sakrelasjon {
        nvarchar_36 event_id PK, FK
        nvarchar_36 sak_id FK
        nvarchar_100 prosjekt_id FK
        nvarchar_40 art FK
        nvarchar_36 fra_sak_id FK
    }
    koe_saksantall {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_sakstype {
        nvarchar_40 sakstype PK
        nvarchar_3 kode FK
    }
    koe_samleprosjekt {
        uniqueidentifier id PK
        nvarchar_103 nummernoekkel UK
    }
    koe_skrivetidspunkt {
        smallint oekt PK
    }
    koe_teamhenting {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_teamliste {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_32 team_id PK
    }
    koe_teammedlem {
        nvarchar_100 prosjekt_id PK, FK
        nvarchar_32 team_id PK, FK
        nvarchar_32 subjekt PK
    }
    koe_tilgangslogg {
        bigint id PK
        uniqueidentifier aktor_id "uten fremmednøkkel"
        nvarchar_100 prosjekt_id "uten fremmednøkkel"
        uniqueidentifier beroert_bruker_id "uten fremmednøkkel"
    }
    koe_toemmingsvern {
        uniqueidentifier app_identities_id FK
        uniqueidentifier brevdokument_id FK
        uniqueidentifier godkjenningshandling_pakke_id FK
        int godkjenningshandling_loepenr FK
        nvarchar_100 kvittering_prosjekt_id FK
        uniqueidentifier kvittering_aktor_id FK
        nvarchar_36 kvittering_kommando_id FK
        uniqueidentifier leveringskvittering_oppdrag_id FK
        nvarchar_20 leveringskvittering_operasjon FK
        nvarchar_100 prosjekt_med_saker_id FK
        nvarchar_36 sak_catenda_topic_sak_id FK
        uniqueidentifier vedlegg_id FK
        uniqueidentifier vedleggskvittering_vedlegg_id FK
        nvarchar_20 vedleggskvittering_operasjon FK
        bigint innkommende_hendelse_id FK
        bigint innkommende_behandling_id FK
        bigint innkommende_forsoek_id FK
        bigint topic_kommentar_id FK
        nvarchar_36 sak_kode_sak_id FK
        bigint tilgangslogg_id FK
        nvarchar_40 sakstype_sakstype FK
        nvarchar_36 sakrelasjon_event_id FK
        bigint brevkommentar_forsoek_id FK
        uniqueidentifier brevkommentar_id FK
        nvarchar_100 prosjekt_med_brev_id FK
    }
    koe_topic_kommentar {
        bigint innkommende_hendelse_id PK, FK
    }
    koe_vedlegg {
        uniqueidentifier vedlegg_id PK
        nvarchar_100 prosjekt_id FK
        nvarchar_36 sak_id FK
        uniqueidentifier lastet_opp_av FK
        nvarchar_32 lastet_opp_team "uten fremmednøkkel"
        nvarchar_36 bundet_av_event_id FK
    }
    koe_vedlegg_uten_sak {
        uniqueidentifier vedlegg_id PK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier lastet_opp_av FK
        nvarchar_32 lastet_opp_team "uten fremmednøkkel"
    }
    koe_vedleggskvittering {
        uniqueidentifier vedlegg_id PK, FK
        nvarchar_20 operasjon PK
        nvarchar_100 prosjekt_id FK
        uniqueidentifier leveringsoppdrag_id FK
        uniqueidentifier forsoek_id "uten fremmednøkkel"
        nvarchar_20 forutsetning FK
    }
    koe_webhookstatus {
        nvarchar_100 prosjekt_id PK, FK
    }
    koe_app_users ||--o{ koe_app_identities : "user_id"
    koe_projects ||--o{ koe_app_project_memberships : "project_id"
    koe_app_users ||--o{ koe_app_project_memberships : "user_id"
    koe_projects ||--o| koe_catenda_project_configs : "internal_project_id"
    koe_projects ||--o{ koe_app_membership_absences : "project_id"
    koe_app_users ||--o{ koe_app_membership_absences : "user_id"
    koe_app_users ||--o{ koe_app_sessions : "user_id"
    koe_projects ||--o| koe_app_membership_sync : "project_id"
    koe_projects ||--o{ koe_teamliste : "prosjekt_id"
    koe_projects ||--o| koe_teamhenting : "prosjekt_id"
    koe_teamliste ||--o{ koe_teammedlem : "(prosjekt_id, team_id)"
    koe_projects ||--o{ koe_catenda_contract_teams : "internal_project_id"
    koe_projects ||--o{ koe_sak_metadata : "prosjekt_id"
    koe_app_users ||--o{ koe_sak_metadata : "created_by"
    koe_sak_metadata ||--o{ koe_hendelse : "(sak_id, prosjekt_id)"
    koe_app_users ||--o{ koe_hendelse : "aktor_id"
    koe_sak_metadata ||--o{ koe_notat : "(sak_id, prosjekt_id)"
    koe_app_users ||--o{ koe_notat : "aktor_id"
    koe_app_users |o..o{ koe_brevlesing : "aktor_id"
    koe_hendelse ||--o{ koe_brevlesing : "(event_id, sak_id, prosjekt_id)"
    koe_hendelse ||--o| koe_leveringsoppdrag : "(event_id, sak_id, prosjekt_id)"
    koe_app_users |o..o{ koe_kvittering : "aktor_id"
    koe_hendelse ||--o| koe_kvittering : "(event_id, sak_id, prosjekt_id)"
    koe_sak_metadata ||--o{ koe_jobb : "(sak_id, prosjekt_id)"
    koe_jobb ||--o{ koe_jobbforsoek : "jobb_id"
    koe_jobbforsoek |o--o| koe_jobb : "siste_forsoek"
    koe_leveringsoppdrag |o--o| koe_jobb : "(leveringsoppdrag_id, prosjekt_id)"
    koe_leveringsoppdrag ||--o| koe_brevdokument : "(leveringsoppdrag_id, prosjekt_id)"
    koe_jobbforsoek |o..o{ koe_brevdokument : "forsoek_id"
    koe_leveringsoppdrag ||--o{ koe_leveringskvittering : "(leveringsoppdrag_id, prosjekt_id)"
    koe_leveringskvittering |o--o| koe_leveringskvittering : "(leveringsoppdrag_id, forutsetning)"
    koe_jobbforsoek |o..o{ koe_leveringskvittering : "forsoek_id"
    koe_vedlegg ||--o{ koe_vedleggskvittering : "vedlegg_id"
    koe_vedleggskvittering |o--o| koe_vedleggskvittering : "(vedlegg_id, forutsetning)"
    koe_leveringsoppdrag ||--o{ koe_vedleggskvittering : "(leveringsoppdrag_id, prosjekt_id)"
    koe_jobbforsoek |o..o{ koe_vedleggskvittering : "forsoek_id"
    koe_app_identities |o--o{ koe_toemmingsvern : "app_identities_id"
    koe_brevdokument |o--o{ koe_toemmingsvern : "brevdokument_id"
    koe_godkjenningshandling |o--o{ koe_toemmingsvern : "(godkjenningshandling_pakke_id, godkjenningshandling_loepenr)"
    koe_kvittering |o--o{ koe_toemmingsvern : "(kvittering_prosjekt_id, kvittering_aktor_id, kvittering_kommando_id)"
    koe_leveringskvittering |o--o{ koe_toemmingsvern : "(leveringskvittering_oppdrag_id, leveringskvittering_operasjon)"
    koe_innkommende_hendelse |o--o{ koe_toemmingsvern : "innkommende_hendelse_id"
    koe_innkommende_behandling |o--o{ koe_toemmingsvern : "innkommende_behandling_id"
    koe_innkommende_forsoek |o--o{ koe_toemmingsvern : "innkommende_forsoek_id"
    koe_topic_kommentar |o--o{ koe_toemmingsvern : "topic_kommentar_id"
    koe_prosjekt_med_brev |o--o{ koe_toemmingsvern : "prosjekt_med_brev_id"
    koe_prosjekt_med_saker |o--o{ koe_toemmingsvern : "prosjekt_med_saker_id"
    koe_sak_catenda_topic |o--o{ koe_toemmingsvern : "sak_catenda_topic_sak_id"
    koe_vedlegg |o--o{ koe_toemmingsvern : "vedlegg_id"
    koe_vedleggskvittering |o--o{ koe_toemmingsvern : "(vedleggskvittering_vedlegg_id, vedleggskvittering_operasjon)"
    koe_sak_metadata ||--o| koe_sak_catenda_topic : "(sak_id, prosjekt_id)"
    koe_innkommende_hendelse ||--o| koe_innkommende_behandling : "innkommende_hendelse_id"
    koe_sak_metadata |o--o{ koe_innkommende_behandling : "(sak_id, prosjekt_id)"
    koe_innkommende_hendelse |o--o{ koe_innkommende_hendelse : "opprinnelig_id"
    koe_innkommende_hendelse ||--o{ koe_innkommende_forsoek : "innkommende_hendelse_id"
    koe_leveringsoppdrag ||--o{ koe_brevkommentar_forsoek : "leveringsoppdrag_id"
    koe_leveringsoppdrag ||--o| koe_brevkommentar : "leveringsoppdrag_id"
    koe_brevkommentar_forsoek |o--o{ koe_toemmingsvern : "brevkommentar_forsoek_id"
    koe_brevkommentar |o--o{ koe_toemmingsvern : "brevkommentar_id"
    koe_innkommende_behandling ||--o| koe_topic_kommentar : "innkommende_hendelse_id"
    koe_sak_metadata ||--o| koe_sak_aapen : "(sak_id, prosjekt_id)"
    koe_projects ||--o| koe_webhookstatus : "prosjekt_id"
    koe_projects ||--o| koe_saksantall : "prosjekt_id"
    koe_projects ||--o| koe_prosjekt_med_brev : "prosjekt_id"
    koe_projects ||--o| koe_prosjekt_med_saker : "prosjekt_id"
    koe_sak_metadata ||--o| koe_kjernebuffer : "(sak_id, prosjekt_id)"
    koe_catenda_contract_teams |o..o{ koe_hendelse : "aktor_team_id"
    koe_hendelse |o..o{ koe_hendelse : "refererer_til_event_id"
    koe_catenda_contract_teams |o..o{ koe_notat : "aktor_team_id"
    koe_hendelse |o..o{ koe_notat : "refererer_til_event_id"
    koe_sak_metadata ||--o{ koe_vedlegg : "(sak_id, prosjekt_id)"
    koe_app_users ||--o{ koe_vedlegg : "lastet_opp_av"
    koe_hendelse |o--o{ koe_vedlegg : "(bundet_av_event_id, sak_id, prosjekt_id)"
    koe_catenda_contract_teams |o..o{ koe_vedlegg : "lastet_opp_team"
    koe_sak_metadata ||--o| koe_sak_kode : "(sak_id, prosjekt_id)"
    koe_projects ||--o{ koe_sak_kode : "prosjekt_id"
    koe_sak_kode |o--o{ koe_toemmingsvern : "sak_kode_sak_id"
    koe_kodeliste ||--o{ koe_sak_kode : "kode"
    koe_kodeliste ||--o{ koe_sakstype : "kode"
    koe_sakstype |o--o{ koe_toemmingsvern : "sakstype_sakstype"
    koe_hendelse ||--o| koe_sakrelasjon : "(event_id, sak_id, prosjekt_id)"
    koe_sak_metadata ||--o{ koe_sakrelasjon : "(fra_sak_id, prosjekt_id)"
    koe_relasjonsart ||--o{ koe_sakrelasjon : "art"
    koe_sakrelasjon |o--o{ koe_toemmingsvern : "sakrelasjon_event_id"
    koe_projects ||--o{ koe_vedlegg_uten_sak : "prosjekt_id"
    koe_app_users ||--o{ koe_vedlegg_uten_sak : "lastet_opp_av"
    koe_catenda_contract_teams |o..o{ koe_vedlegg_uten_sak : "lastet_opp_team"
    koe_projects ||--o{ koe_kontraktsfrist : "prosjekt_id"
    koe_projects ||--o{ koe_dagmulktsats : "prosjekt_id"
    koe_projects ||--o| koe_kontraktssum : "prosjekt_id"
    koe_samleprosjekt |o--o{ koe_projects : "samleprosjekt_id"
    koe_projects ||--o| koe_kontraktsparter : "prosjekt_id"
    koe_kontraktsparter ||--o{ koe_kopimottaker : "prosjekt_id"
    koe_kontraktsparter ||--o{ koe_partsopplysninger : "prosjekt_id"
    koe_sak_metadata ||--o{ koe_godkjenningspakke : "(sak_id, prosjekt_id)"
    koe_godkjenningspakke |o--o{ koe_godkjenningspakke : "forrige_pakke_id"
    koe_app_users ||--o{ koe_godkjenningspakke : "aktor_id"
    koe_catenda_contract_teams |o..o{ koe_godkjenningspakke : "aktor_team_id"
    koe_godkjenningspakke ||--o{ koe_godkjenningssteg : "(pakke_id, prosjekt_id, aktor_team_id)"
    koe_app_users ||--o{ koe_godkjenningssteg : "godkjenner_id"
    koe_godkjenningspakke ||--o{ koe_godkjenningshandling : "(pakke_id, prosjekt_id, aktor_team_id)"
    koe_godkjenningssteg |o--o{ koe_godkjenningshandling : "(pakke_id, steg)"
    koe_app_users ||--o{ koe_godkjenningshandling : "aktor_id"
    koe_app_users |o..o{ koe_jobb : "logg_aktor_id"
    koe_tilgangslogg |o--o{ koe_toemmingsvern : "tilgangslogg_id"
    koe_app_users |o..o{ koe_tilgangslogg : "aktor_id"
    koe_app_users |o..o{ koe_tilgangslogg : "beroert_bruker_id"
    koe_projects |o..o{ koe_tilgangslogg : "prosjekt_id"
```

## Relasjonene

| Fra | Til | Art | Antall | Beskrivelse | Funn | Belegg |
| --- | --- | --- | --- | --- | --- | --- |
| `koe.app_identities.user_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brukeren identiteten hører til. | — | K 16.10: katalogen. |
| `koe.app_project_memberships.project_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet medlemskapet gjelder. | — | K 16.10: katalogen. |
| `koe.app_project_memberships.user_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brukeren som er medlem. | — | K 16.10: katalogen. |
| `koe.catenda_project_configs.internal_project_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet i appen som er koblet til Catenda-prosjektet. Settes av driften (arbeidsvalget 16.10 i #53). | — | K 16.10: katalogen. |
| `koe.app_membership_absences.project_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet innloggingen viste at brukeren ikke er med i (DL-U9). | — | K 16.10: katalogen. |
| `koe.app_membership_absences.user_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brukeren som logget inn. | — | K 16.10: katalogen. |
| `koe.app_sessions.user_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brukeren sesjonen er logget inn som. | — | K 16.10: katalogen. |
| `koe.app_membership_sync.project_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet medlemslisten ble skrevet for (DL-U7). | — | K 16.10: katalogen. |
| `koe.teamliste.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet teamet er registrert i (DL-U21). | — | K 23.12: katalogen. |
| `koe.teamhenting.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet lista over teamene hentes for (DL-U21). | — | K 23.12: katalogen. |
| `koe.teammedlem.(prosjekt_id, team_id)` | `koe.teamliste.(prosjekt_id, team_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Svaret fra Catenda medlemmet sto i (DL-U21). | — | K 23.12: katalogen. |
| `koe.catenda_contract_teams.internal_project_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet teamet er knyttet til. | — | K 16.10: katalogen. |
| `koe.sak_metadata.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet saken hører til, uten standardverdi (CLAUDE.md). | — | K 16.10: katalogen. |
| `koe.sak_metadata.created_by` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brukeren som opprettet saken. | — | K 16.10: katalogen. |
| `koe.hendelse.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken brevet hører til. Sammensatt med `prosjekt_id`, så brevet står i sakens prosjekt. Kaskaderer ikke. | — | K 16.10: katalogen. |
| `koe.hendelse.aktor_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Avsenderen, `app_users.id` (CLAUDE.md). | — | K 16.10: katalogen. |
| `koe.notat.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken notatet er skrevet i. Sammensatt med `prosjekt_id`, så notatet står i sakens prosjekt. | — | K 16.10: katalogen. |
| `koe.notat.aktor_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Forfatteren, `app_users.id`. | — | K 16.10: katalogen. |
| `koe.brevlesing.aktor_id` | `koe.app_users.id` | uten fremmednøkkel | mange til én | Personen som har lest brevet (#2561). Lesestatusen skal ikke sperre kobling av en Catenda-identitet til en annen brukerrad. | — | L 01.12: `20261201100000_brevlesing_tillegg.sql`. |
| `koe.brevlesing.(event_id, sak_id, prosjekt_id)` | `koe.hendelse.(event_id, sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brevet i saken som personen har lest (#2561). | — | K 01.12: katalogen. |
| `koe.leveringsoppdrag.(event_id, sak_id, prosjekt_id)` | `koe.hendelse.(event_id, sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Brevet oppdraget leverer. `event_id` er unik, så hvert brev har ett oppdrag. Sammensatt med `sak_id` og `prosjekt_id`, så oppdraget står i brevets sak og prosjekt. | — | K 16.10: katalogen. |
| `koe.kvittering.aktor_id` | `koe.app_users.id` | uten fremmednøkkel | mange til én | Aktøren som sendte kommandoen, `app_users.id`. Triggeren `koe.kvittering_samme_transaksjon` krever at den er lik `aktor_id` i brevet, så det er ingen egen fremmednøkkel. | — | K 18.10: migrasjonen. |
| `koe.kvittering.(event_id, sak_id, prosjekt_id)` | `koe.hendelse.(event_id, sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Brevet kommandoen ga (#418). `event_id` er unik, så hvert brev har høyst én kvittering. Sammensatt med `sak_id` og `prosjekt_id`, så kvitteringen står i brevets sak og prosjekt. | — | K 18.10: katalogen. |
| `koe.jobb.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken jobben gjelder. Sammensatt med `prosjekt_id`, så jobben står i sakens prosjekt. En sak har høyst én jobb `catenda_topic` (#741). | — | K 18.10: katalogen. |
| `koe.jobbforsoek.jobb_id` | `koe.jobb.jobb_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Jobben forsøket gjelder. Fremmednøkkelen hindrer også TRUNCATE av jobbene (#582). | — | K 18.10: katalogen. |
| `koe.jobb.siste_forsoek` | `koe.jobbforsoek.forsoek_id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Det siste forsøket på jobben. Fremmednøkkelen hindrer også TRUNCATE av forsøkene (#582). | — | K 18.10: katalogen. |
| `koe.jobb.(leveringsoppdrag_id, prosjekt_id)` | `koe.leveringsoppdrag.(id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Oppdraget en jobb `levering` leverer (#371). Hvert oppdrag har høyst én jobb. Sammensatt med `prosjekt_id`, så jobben står i oppdragets prosjekt (#783). | — | K 19.10: katalogen. |
| `koe.brevdokument.(leveringsoppdrag_id, prosjekt_id)` | `koe.leveringsoppdrag.(id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Oppdraget PDF-en gjengir. Det er én PDF per oppdrag (#371 del 2). Sammensatt med `prosjekt_id`, så PDF-en står i oppdragets prosjekt (#783). | — | K 19.10: katalogen. |
| `koe.brevdokument.forsoek_id` | `koe.jobbforsoek.forsoek_id` | uten fremmednøkkel | mange til én | Leasen PDF-en ble lagret med. Forsøket med samme ID lagres når forsøket er over, så det er ingen fremmednøkkel. | — | L 18.10: `database/migrasjoner/20261018140000_brevdokument.sql`. |
| `koe.leveringskvittering.(leveringsoppdrag_id, prosjekt_id)` | `koe.leveringsoppdrag.(id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Oppdraget kvitteringen gjelder: én rad for dokumentet og én for referansen på topicen (B-03, #371). Sammensatt med `prosjekt_id`, så kvitteringen står i oppdragets prosjekt (#783). | — | K 19.10: katalogen. |
| `koe.leveringskvittering.(leveringsoppdrag_id, forutsetning)` | `koe.leveringskvittering.(leveringsoppdrag_id, operasjon)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Referansen på topicen forutsetter at dokumentet er kvittert for samme oppdrag. | — | K 18.10: katalogen. |
| `koe.leveringskvittering.forsoek_id` | `koe.jobbforsoek.forsoek_id` | uten fremmednøkkel | mange til én | Leasen kvitteringen ble skrevet med. Forsøket med samme ID lagres når forsøket er over, etter kvitteringen for dokumentet, så det er ingen fremmednøkkel. | — | L 18.10: `database/migrasjoner/20261018120000_levering.sql`. |
| `koe.vedleggskvittering.vedlegg_id` | `koe.vedlegg.vedlegg_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vedlegget kvitteringen gjelder: én rad for dokumentet og én for referansen på topicen (V-3, #790). | — | K 18.10: katalogen. |
| `koe.vedleggskvittering.(vedlegg_id, forutsetning)` | `koe.vedleggskvittering.(vedlegg_id, operasjon)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Referansen på topicen forutsetter at dokumentet er kvittert for samme vedlegg. | — | K 18.10: katalogen. |
| `koe.vedleggskvittering.(leveringsoppdrag_id, prosjekt_id)` | `koe.leveringsoppdrag.(id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Oppdraget som leverte vedlegget. Et senere oppdrag som viser til samme vedlegg, får ingen ny rad. Sammensatt med `prosjekt_id`, så kvitteringen står i oppdragets prosjekt (#783). | — | K 19.10: katalogen. |
| `koe.vedleggskvittering.forsoek_id` | `koe.jobbforsoek.forsoek_id` | uten fremmednøkkel | mange til én | Leasen kvitteringen ble skrevet med. Forsøket med samme ID lagres når forsøket er over, etter kvitteringen, så det er ingen fremmednøkkel. | — | L 18.10: `database/migrasjoner/20261020020000_vedleggslevering.sql`. |
| `koe.toemmingsvern.app_identities_id` | `koe.app_identities.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.brevdokument_id` | `koe.brevdokument.leveringsoppdrag_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.(godkjenningshandling_pakke_id, godkjenningshandling_loepenr)` | `koe.godkjenningshandling.(pakke_id, loepenr)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.(kvittering_prosjekt_id, kvittering_aktor_id, kvittering_kommando_id)` | `koe.kvittering.(prosjekt_id, aktor_id, kommando_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.(leveringskvittering_oppdrag_id, leveringskvittering_operasjon)` | `koe.leveringskvittering.(leveringsoppdrag_id, operasjon)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.innkommende_hendelse_id` | `koe.innkommende_hendelse.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 19.10: katalogen. |
| `koe.toemmingsvern.innkommende_behandling_id` | `koe.innkommende_behandling.innkommende_hendelse_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 19.10: `database/migrasjoner/20261020130000_innkommende_behandling.sql`. K 19.10: katalogen. |
| `koe.toemmingsvern.innkommende_forsoek_id` | `koe.innkommende_forsoek.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 19.10: `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. K 19.10: katalogen. |
| `koe.toemmingsvern.topic_kommentar_id` | `koe.topic_kommentar.innkommende_hendelse_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 19.10: `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. K 19.10: katalogen. |
| `koe.toemmingsvern.prosjekt_med_brev_id` | `koe.prosjekt_med_brev.prosjekt_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 22.12: katalogen. |
| `koe.toemmingsvern.prosjekt_med_saker_id` | `koe.prosjekt_med_saker.prosjekt_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.sak_catenda_topic_sak_id` | `koe.sak_catenda_topic.sak_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.vedlegg_id` | `koe.vedlegg.vedlegg_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 18.10: katalogen. |
| `koe.toemmingsvern.(vedleggskvittering_vedlegg_id, vedleggskvittering_operasjon)` | `koe.vedleggskvittering.(vedlegg_id, operasjon)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 19.10: `database/migrasjoner/20261020021000_vedleggskvittering_vern.sql`. K 19.10: katalogen. |
| `koe.sak_catenda_topic.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Saken topicen hører til. `sak_id` er primærnøkkelen, så hver sak har høyst én topic. Sammensatt med `prosjekt_id`, så raden står i sakens prosjekt. | — | K 17.10: katalogen. |
| `koe.innkommende_behandling.innkommende_hendelse_id` | `koe.innkommende_hendelse.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Hendelsen i innboksen utfallet gjelder (W-1b.1, #819). Nøkkelen er primærnøkkelen, så hver hendelse har høyst ett utfall, og en hendelse uten rad er ikke behandlet. | — | L 19.10: `database/migrasjoner/20261020130000_innkommende_behandling.sql`. K 19.10: katalogen. |
| `koe.innkommende_behandling.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken hendelsen ga, bare med utfallet `sak_opprettet` (KT-U6). Med et annet utfall er `sak_id` tom, så nøkkelen gjelder ikke, og `prosjekt_id` er prosjektet koblingen ga, eller tom når prosjektet er ukjent. | — | L 19.10: `database/migrasjoner/20261020130000_innkommende_behandling.sql`. K 19.10: katalogen. |
| `koe.innkommende_hendelse.opprinnelig_id` | `koe.innkommende_hendelse.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Raden Catenda sendte, når driften har startet behandlingen på nytt (#3407). Kommando-ID-en for opprettelsen er avledet av den, så en ny start gir høyst én sak. | — | L 23.12: `database/migrasjoner/20261223190000_innboksen_proeves_igjen.sql`. K 23.12: katalogen. |
| `koe.innkommende_forsoek.innkommende_hendelse_id` | `koe.innkommende_hendelse.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Hendelsen i innboksen forsøket gjelder (W-1b.2, #819). En hendelse kan ha mange forsøk, for behandlingen og for kommentaren. | — | L 19.10: `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. K 19.10: katalogen. |
| `koe.brevkommentar_forsoek.leveringsoppdrag_id` | `koe.leveringsoppdrag.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Brevet forsøket på kommentaren gjelder (#1444). Et brev kan ha mange forsøk. | — | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`. K 17.12: katalogen. |
| `koe.brevkommentar.leveringsoppdrag_id` | `koe.leveringsoppdrag.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Brevet kommentaren hører til (#1444). Nøkkelen er primærnøkkelen, så hvert brev har høyst én kvittering. | — | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`. K 17.12: katalogen. |
| `koe.toemmingsvern.brevkommentar_forsoek_id` | `koe.brevkommentar_forsoek.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`. K 17.12: katalogen. |
| `koe.toemmingsvern.brevkommentar_id` | `koe.brevkommentar.leveringsoppdrag_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`. K 17.12: katalogen. |
| `koe.topic_kommentar.innkommende_hendelse_id` | `koe.innkommende_behandling.innkommende_hendelse_id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Utfallet kommentaren hører til (W-1b.2, #819). Nøkkelen er primærnøkkelen, så hvert utfall har høyst én kvittering. | — | L 19.10: `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. K 19.10: katalogen. |
| `koe.sak_aapen.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Saken raden gjelder. `sak_id` er primærnøkkelen. Sammensatt med `prosjekt_id`, så saken telles i kontrakten den hører til (#3233). | — | K 22.12: katalogen. |
| `koe.webhookstatus.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Kontrakten webhookene er lest for. `prosjekt_id` er primærnøkkelen, så hver kontrakt står høyst én gang (#3249). | — | K 22.12: katalogen. |
| `koe.saksantall.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Kontrakten sakene er telt for. `prosjekt_id` er primærnøkkelen, så hver kontrakt står høyst én gang (#3246). | — | K 22.12: katalogen. |
| `koe.prosjekt_med_brev.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Kontrakten som har et sendt brev. `prosjekt_id` er primærnøkkelen, så hver kontrakt står høyst én gang (#3247). | — | K 22.12: katalogen. |
| `koe.prosjekt_med_saker.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet som har saker. `prosjekt_id` er primærnøkkelen, så hvert prosjekt står høyst én gang (F-1, #820). | — | K 18.10: katalogen. |
| `koe.kjernebuffer.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Saken bufferen er regnet for. `sak_id` er primærnøkkel, så én buffer per sak. Sammensatt med `prosjekt_id`. | — | K 16.10: katalogen. |
| `koe.hendelse.aktor_team_id` | `koe.catenda_contract_teams.team_id` | uten fremmednøkkel | mange til én | Teamet avsenderen satt i, i `catenda_id()`-formen. Tom når teamet ikke var entydig (DL-U4). | — | L 16.10: migrasjonen. |
| `koe.hendelse.refererer_til_event_id` | `koe.hendelse.event_id` | uten fremmednøkkel | mange til én | Brevet dette brevet svarer på eller viser til. | — | L 16.10: migrasjonen. |
| `koe.notat.aktor_team_id` | `koe.catenda_contract_teams.team_id` | uten fremmednøkkel | mange til én | Teamet som kan lese notatet. Basen avviser et notat uten team (CLAUDE.md). | — | L 16.10: migrasjonen. |
| `koe.notat.refererer_til_event_id` | `koe.hendelse.event_id` | uten fremmednøkkel | mange til én | Brevet notatet gjelder, uten fremmednøkkel, så notatet kan slettes uten å røre journalen. | — | L 16.10: migrasjonen. |
| `koe.vedlegg.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken vedlegget er lastet opp i. Sammensatt med `prosjekt_id`, så vedlegget står i sakens prosjekt. | — | K 18.10: katalogen. |
| `koe.vedlegg.lastet_opp_av` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Den som lastet opp vedlegget, `app_users.id` (CLAUDE.md). | — | K 18.10: katalogen. |
| `koe.vedlegg.(bundet_av_event_id, sak_id, prosjekt_id)` | `koe.hendelse.(event_id, sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Den første hendelsen som viser til vedlegget (arbeidsvalg 4 i #790), i samme sak og prosjekt. Tom for et ubundet vedlegg. | — | K 18.10: katalogen. |
| `koe.vedlegg.lastet_opp_team` | `koe.catenda_contract_teams.team_id` | uten fremmednøkkel | mange til én | Teamet som ser og sletter vedlegget før det er bundet. Basen avviser et vedlegg uten team (CLAUDE.md). | — | L 18.10: migrasjonen. |
| `koe.sak_kode.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Saken koden og løpenummeret gjelder (LV-U44). `sak_id` er primærnøkkel, så saken har én kode. Sammensatt med `prosjekt_id`, så løpenummeret telles i sakens prosjekt. | — | K 04.11: katalogen. |
| `koe.sak_kode.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet løpenummeret telles i. `sak_kode_loepenummer` gjør koden og nummeret unike i prosjektet (LV-U46). | — | K 04.11: katalogen. |
| `koe.toemmingsvern.sak_kode_sak_id` | `koe.sak_kode.sak_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 04.11: katalogen. |
| `koe.sak_kode.kode` | `koe.kodeliste.kode` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Sakens kode står i kodelisten, så basen avviser en annen kode (#2996). Erstatter begrensningen `sak_kode_kode`. | — | K 15.12: katalogen og `server/tester/sakskode.test.ts`. |
| `koe.sakstype.kode` | `koe.kodeliste.kode` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Koden sakstypen gir, den eneste kilden for sammenhengen mellom sakstypen og koden (#2996). | — | K 15.12: katalogen og `server/tester/sakskode.test.ts`. |
| `koe.toemmingsvern.sakstype_sakstype` | `koe.sakstype.sakstype` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 15.12: katalogen. |
| `koe.sakrelasjon.(event_id, sak_id, prosjekt_id)` | `koe.hendelse.(event_id, sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | én til én | Henvisningsraden relasjonen er lest av (#2998). `event_id` er primærnøkkelen, så hver henvisningsrad har én relasjon, i radens sak og prosjekt. | — | K 16.12: katalogen og `server/tester/henvisning.test.ts`. |
| `koe.sakrelasjon.(fra_sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken handlingen ble gjort i (#2998). Sammensatt med `prosjekt_id`, så begge sakene er i samme prosjekt (RV-07, B-01 (a)). | — | K 16.12: katalogen og `server/tester/henvisning.test.ts`. |
| `koe.sakrelasjon.art` | `koe.relasjonsart.art` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Arten står i oppslagstabellen, så en ny art er en rad (#2998, DL-U16). | — | K 16.12: katalogen. |
| `koe.toemmingsvern.sakrelasjon_event_id` | `koe.sakrelasjon.event_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader, så nøkkelen viser aldri til en rad. | — | K 16.12: katalogen. |
| `koe.vedlegg_uten_sak.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet vedlegget er lastet opp i, før saken finnes (#1037). Saken som opprettes, må være i samme prosjekt for at vedlegget flyttes. | — | K 02.11: katalogen. |
| `koe.vedlegg_uten_sak.lastet_opp_av` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Den som lastet opp vedlegget, `app_users.id` (CLAUDE.md). Bare den samme aktøren kan flytte det inn i en sak. | — | K 02.11: katalogen. |
| `koe.vedlegg_uten_sak.lastet_opp_team` | `koe.catenda_contract_teams.team_id` | uten fremmednøkkel | mange til én | Teamet som ser og sletter vedlegget til saken er opprettet. Basen avviser et vedlegg uten team (CLAUDE.md). | — | L 02.11: migrasjonen. |
| `koe.kontraktsfrist.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet fristen gjelder i. ID-en, kontraktens nummer og navnet er hver unike i prosjektet (GFK-U18, #721). | — | L 13.11: migrasjonen. K 13.11: `server/tester/kontraktsfrister.test.ts`. |
| `koe.dagmulktsats.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet satsen gjelder i, med høyst én rad for hver type frist (GFK-U29, #3248). | — | L 22.12: migrasjonen. K 22.12: `server/tester/registrering.test.ts`. |
| `koe.kontraktssum.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet kontraktssummen gjelder i. Uten rad kan satsen av kontraktssummen ikke regnes (GFK-U3). | — | L 13.11: migrasjonen. K 13.11: `server/tester/kontraktsfrister.test.ts`. |
| `koe.projects.samleprosjekt_id` | `koe.samleprosjekt.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Prosjektet kontrakten hører til. Uten verdi er kontrakten ikke ført på et prosjekt (#3244). | — | K 22.12: katalogen og `server/tester/samleprosjekt.test.ts`. |
| `koe.kontraktsparter.prosjekt_id` | `koe.projects.id` | fremmednøkkel, ON DELETE NO ACTION | én til én | Prosjektet navnene gjelder i. Uten rad har prosjektet ingen navn på partene (#1398). | — | L 30.10: migrasjonen. K 30.10: `server/tester/prosjekter.test.ts`. |
| `koe.kopimottaker.prosjekt_id` | `koe.kontraktsparter.prosjekt_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Kontrakten kopilisten gjelder i (LV-U88). | — | Migrasjonen `20261129100000_brevhode.sql`. |
| `koe.partsopplysninger.prosjekt_id` | `koe.kontraktsparter.prosjekt_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Kontrakten opplysningene om parten gjelder i (#2937). | — | Migrasjonen `20261214100000_partsopplysninger.sql`. |
| `koe.godkjenningspakke.(sak_id, prosjekt_id)` | `koe.sak_metadata.(sak_id, prosjekt_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saken svaret i pakken gjelder, i samme prosjekt. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningspakke.forrige_pakke_id` | `koe.godkjenningspakke.pakke_id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Pakken som ble returnert eller trukket, og som denne erstatter. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningspakke.aktor_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Saksbehandleren som utarbeidet svaret. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningspakke.aktor_team_id` | `koe.catenda_contract_teams.team_id` | uten fremmednøkkel | mange til én | Teamet som ser pakken. Basen avviser en pakke uten team (CLAUDE.md). | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningssteg.(pakke_id, prosjekt_id, aktor_team_id)` | `koe.godkjenningspakke.(pakke_id, prosjekt_id, aktor_team_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Pakken steget hører til, med samme prosjekt og team, så radsikkerheten leser dem i steget. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningssteg.godkjenner_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Godkjenneren i steget. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningshandling.(pakke_id, prosjekt_id, aktor_team_id)` | `koe.godkjenningspakke.(pakke_id, prosjekt_id, aktor_team_id)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Pakken handlingen gjelder, med samme prosjekt og team. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningshandling.(pakke_id, steg)` | `koe.godkjenningssteg.(pakke_id, steg)` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Steget som er godkjent eller returnert. En trekking har ikke steg. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.godkjenningshandling.aktor_id` | `koe.app_users.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Den som godkjente, returnerte eller trakk pakken. | — | L 18.10: migrasjonen. K 18.10: `server/tester/godkjenning.test.ts`. |
| `koe.jobb.logg_aktor_id` | `koe.app_users.id` | uten fremmednøkkel | mange til én | Aktøren fra skrivekonteksten da jobben ble opprettet. Brukes i driftsloggen. | — | L 19.11: `20261119180000_korrelasjon_i_driftsloggen.sql` (#1805). |
| `koe.toemmingsvern.tilgangslogg_id` | `koe.tilgangslogg.id` | fremmednøkkel, ON DELETE NO ACTION | mange til én | Vernet mot TRUNCATE (#582). `koe.toemmingsvern` har ingen rader. | OBS-01 | K 19.11: katalogen. |
| `koe.tilgangslogg.aktor_id` | `koe.app_users.id` | uten fremmednøkkel | mange til én | Aktøren fra verifisert identitet eller sesjon. ID-en bevares også når brukeren slettes ved identitetsflytting. | OBS-01, OBS-02 | L 19.11: tilgangsloggen og innloggingsinngangene. |
| `koe.tilgangslogg.beroert_bruker_id` | `koe.app_users.id` | uten fremmednøkkel | mange til én | Brukeren endringen gjelder. ID-en bevares også når brukeren slettes ved identitetsflytting. | OBS-01 | L 19.11: tilgangsloggmigrasjonen. |
| `koe.tilgangslogg.prosjekt_id` | `koe.projects.id` | uten fremmednøkkel | mange til én | Prosjektet oppslaget eller endringen gjelder, lagret som en historisk verdi. | OBS-01, OBS-02 | L 19.11: tilgangsloggen og autorisasjonen. |

## Nøkkelkolonner uten relasjon

Kolonner som ser ut som en nøkkel eller en personreferanse, men som ikke viser til en tabell i appen. Testen krever en begrunnelse for hver.

| Kolonne | Begrunnelse |
| --- | --- |
| `koe.projects.organisasjon_id` | Virksomheten prosjektet tilhører. Det finnes ingen tabell for virksomheter (MS-10). |
| `koe.catenda_project_configs.catenda_project_id` | ID-en til prosjektet i Catenda, unik per kobling. Ingen tabell i SQL Server har Catenda-prosjektene. |
| `koe.webhookstatus.catenda_project_id` | Catenda-prosjektet webhookene ble lest i. Sammenliknes med koblingen i `koe.catenda_project_configs` når oversikten leses, men er ikke en fremmednøkkel: koblingen kan endres etter at statusen er lagret (#3249). |
| `koe.catenda_project_configs.library_id` | Dokumentbiblioteket i Catenda for brevene. Fryses i leveringsoppdraget (F0b-7, #661). |
| `koe.catenda_project_configs.folder_id` | Mappen i biblioteket. Samme som `library_id`. |
| `koe.innkommende_hendelse.hendelse_id` | `event.id` fra Catenda, unik per kilde. Ingen tabell har Catendas hendelser. |
| `koe.innkommende_hendelse.startet_av` | SID-en til innloggingen i SQL Server som startet hendelsen på nytt (#3407). Den er ikke en bruker i `koe.app_users`. |
| `koe.innkommende_behandling.catenda_topic_id` | Topicen hendelsen gjelder, i Catenda, normalisert som i `koe.sak_catenda_topic`. Står også når hendelsen ikke ga noen sak, så den har ingen fremmednøkkel dit. |
| `koe.innkommende_behandling.catenda_board_id` | Boardet topicen ble slått opp på, i Catenda. Kommentaren skrives på det boardet (W-1b.2). Står også når hendelsen ikke ga noen sak, så den har ingen fremmednøkkel. |
| `koe.brevkommentar.kommentar_id` | ID-en til kommentaren i Catenda. Ingen tabell har Catendas kommentarer. |
| `koe.topic_kommentar.kommentar_id` | ID-en til kommentaren i Catenda. Ingen tabell har Catendas kommentarer. |
| `koe.sak_catenda_topic.catenda_board_id` | Boardet topicen står i, i Catenda. Fryses i leveringsoppdraget (F0b-7, #661). |
| `koe.sak_catenda_topic.catenda_topic_id` | ID-en til sakens topic i Catenda. Fryses i leveringsoppdraget (F0b-7, #661). |
| `koe.catenda_project_configs.topic_board_id` | Boardet for saker som opprettes i appen, i Catenda (KT-U4). |
| `koe.jobb.catenda_project_id` | Catenda-prosjektet frosset da jobben ble lagt inn. Sammenliknes med koblingen når jobben hentes (invariant 6). |
| `koe.jobb.catenda_board_id` | Boardet frosset da jobben ble lagt inn. Sammenliknes med koblingen når jobben hentes (invariant 6). |
| `koe.jobb.lease` | Leasen for forsøket som pågår. Blir forsøkets ID når utfallet lagres (invariant 7). |
| `koe.arbeidslease.lease` | Leasen for den som gjør oppgaven nå (#3282). Den vises det ikke til andre steder. |
| `koe.app_membership_sync.catenda_project_id` | Catenda-prosjektet listen ble hentet fra (DL-U7). Sammenliknes med koblingen i `koe.catenda_project_configs` når alderen leses, men er ikke en fremmednøkkel: koblingen kan endres etter at listen er skrevet. |
| `koe.leveringskvittering.catenda_id` | ID-en Catenda ga dokumentet eller referansen. Den finnes bare i Catenda. |
| `koe.vedleggskvittering.catenda_id` | ID-en Catenda ga dokumentet eller referansen. Den finnes bare i Catenda. |
| `koe.kontraktsfrist.frist_id` | Fristens ID i prosjektet, tildelt av `koe_drift.sett_kontraktsfrist`. Et krav viser til fristen med den; hendelsen i journalen har ingen fremmednøkkel hit (#721). |
| `koe.jobb.korrelasjons_id` | ID-en til forespørselen som opprettet jobben. Forespørselen er en oppføring i driftsloggen. |
| `koe.innkommende_hendelse.korrelasjons_id` | ID-en til forespørselen som først lagret hendelsen. Forespørselen er en oppføring i driftsloggen. |
| `koe.tilgangslogg.korrelasjons_id` | Serverens ID for forespørselen eller jobben kan brukes til oppslag i driftsloggen. |
| `koe.tilgangslogg.forsoekt_subjekt` | Verifisert subjekt hos innloggingsleverandøren. Det trenger ingen registrert bruker. |
| `koe.tilgangslogg.forsoekt_tenant` | Skrives ikke lenger. Raden fra før #3197 viser tenanten fra et validert Entra-token. |

## Dataflyt mot Catenda

Hver pil er nummerert med flyten og steget, og viser siste ledd i kallkjeden: koden som gjør kallet, eller databasefunksjonen som skriver. Hele kjeden og endepunktet står i flytene under. «Appen, lagres ikke» betyr at dataene brukes eller vises uten å bli lagret.

### Inn fra Catenda

```mermaid
flowchart LR
    subgraph g0["Catenda"]
        c_webhook["webhook-varsel"]
        c_token["tilgangstoken"]
        c_bruker["innlogget bruker"]
        c_prosjekt["brukerens prosjekter"]
        c_medlemmer["prosjektmedlemmer"]
        c_team["team og teammedlemmer"]
        c_topic["topics"]
        c_kommentar["kommentarer"]
        c_dokument["dokumenter i biblioteket"]
        c_dokumentreferanse["dokumentreferanser på topicen"]
    end
    subgraph g1["SQL Server"]
        t_koe_app_identities["koe.app_identities"]
        t_koe_app_membership_absences["koe.app_membership_absences"]
        t_koe_app_membership_sync["koe.app_membership_sync"]
        t_koe_app_project_memberships["koe.app_project_memberships"]
        t_koe_app_users["koe.app_users"]
        t_koe_brevkommentar["koe.brevkommentar"]
        t_koe_brevkommentar_forsoek["koe.brevkommentar_forsoek"]
        t_koe_hendelse["koe.hendelse"]
        t_koe_innkommende_behandling["koe.innkommende_behandling"]
        t_koe_innkommende_forsoek["koe.innkommende_forsoek"]
        t_koe_innkommende_hendelse["koe.innkommende_hendelse"]
        t_koe_leveringskvittering["koe.leveringskvittering"]
        t_koe_sak_catenda_topic["koe.sak_catenda_topic"]
        t_koe_sak_metadata["koe.sak_metadata"]
        t_koe_teamhenting["koe.teamhenting"]
        t_koe_teamliste["koe.teamliste"]
        t_koe_teammedlem["koe.teammedlem"]
        t_koe_tilgangslogg["koe.tilgangslogg"]
        t_koe_topic_kommentar["koe.topic_kommentar"]
        t_koe_vedleggskvittering["koe.vedleggskvittering"]
    end
    t_appen(["Appen, lagres ikke"])
    c_webhook -->|"C21.1 mottaHendelse"| t_koe_innkommende_hendelse
    c_token -->|"C22.1 Integrasjonsnokkel"| t_appen
    c_bruker -->|"C22.2 CatendaOAuth"| t_appen
    c_topic -->|"C22.3 CatendaOAuth"| t_appen
    c_medlemmer -->|"C22.4 CatendaOAuth"| t_appen
    c_team -->|"C22.5 hentOgLagre"| t_koe_teamliste
    c_team -->|"C22.5 hentOgLagre"| t_koe_teammedlem
    c_team -->|"C22.5 hentOgLagre"| t_koe_teamhenting
    c_webhook -->|"C22.6 opprettSak"| t_koe_sak_metadata
    c_webhook -->|"C22.6 opprettSak"| t_koe_hendelse
    c_webhook -->|"C22.6 opprettSak"| t_koe_sak_catenda_topic
    c_webhook -->|"C22.7 registrerBehandling"| t_koe_innkommende_behandling
    c_webhook -->|"C22.8 registrerForsoek"| t_koe_innkommende_forsoek
    c_token -->|"C29.1 Integrasjonsnokkel"| t_appen
    c_team -->|"C29.2 hentOgLagre"| t_koe_teamliste
    c_team -->|"C29.2 hentOgLagre"| t_koe_teammedlem
    c_team -->|"C29.2 hentOgLagre"| t_koe_teamhenting
    c_bruker -->|"C23.1 CatendaOAuth"| t_appen
    c_kommentar -->|"C23.2 CatendaOAuth"| t_appen
    c_kommentar -->|"C23.4 kvitterKommentar"| t_koe_topic_kommentar
    c_kommentar -->|"C23.5 registrerForsoek"| t_koe_innkommende_forsoek
    c_bruker -->|"C27.1 CatendaOAuth"| t_appen
    c_kommentar -->|"C27.2 CatendaOAuth"| t_appen
    c_kommentar -->|"C27.4 kvitterBrevkommentar"| t_koe_brevkommentar
    c_kommentar -->|"C27.5 registrerBrevkommentarForsoek"| t_koe_brevkommentar_forsoek
    c_topic -->|"C24.1 CatendaOAuth"| t_appen
    c_bruker -->|"C24.2 CatendaOAuth"| t_appen
    c_topic -->|"C24.4 kjoerEnJobb"| t_koe_sak_catenda_topic
    c_dokument -->|"C25.1 CatendaOAuth"| t_appen
    c_dokumentreferanse -->|"C25.6 CatendaOAuth"| t_appen
    c_dokument -->|"C25.8 lever"| t_koe_vedleggskvittering
    c_dokumentreferanse -->|"C25.9 lever"| t_koe_vedleggskvittering
    c_dokument -->|"C25.10 lever"| t_koe_leveringskvittering
    c_dokumentreferanse -->|"C25.11 lever"| t_koe_leveringskvittering
    c_token -->|"C26.1 CatendaOAuth"| t_appen
    c_bruker -->|"C26.2 catendaIdentitet"| t_koe_app_users
    c_bruker -->|"C26.2 catendaIdentitet"| t_koe_app_identities
    c_bruker -->|"C26.2 catendaIdentitet"| t_koe_tilgangslogg
    c_prosjekt -->|"C26.3 deaktiverVedInnlogging"| t_koe_app_project_memberships
    c_prosjekt -->|"C26.3 deaktiverVedInnlogging"| t_koe_app_membership_absences
    c_medlemmer -->|"C26.4 synkroniserMedlemskap"| t_koe_app_project_memberships
    c_medlemmer -->|"C26.4 synkroniserMedlemskap"| t_koe_app_membership_sync
    c_medlemmer -->|"C26.4 synkroniserMedlemskap"| t_koe_app_membership_absences
    c_medlemmer -->|"C26.4 synkroniserMedlemskap"| t_koe_app_users
    c_medlemmer -->|"C26.4 synkroniserMedlemskap"| t_koe_app_identities
```

### Ut til Catenda

```mermaid
flowchart LR
    subgraph g0["Catenda"]
        c_topic["topics"]
        c_kommentar["kommentarer"]
        c_dokument["dokumenter i biblioteket"]
        c_dokumentreferanse["dokumentreferanser på topicen"]
    end
    subgraph g1["SQL Server"]
        t_koe_brevdokument["koe.brevdokument"]
        t_koe_innkommende_behandling["koe.innkommende_behandling"]
        t_koe_jobb["koe.jobb"]
        t_koe_leveringsoppdrag["koe.leveringsoppdrag"]
        t_koe_sak_catenda_topic["koe.sak_catenda_topic"]
        t_koe_vedlegg["koe.vedlegg"]
    end
    t_koe_innkommende_behandling -->|"C23.3 CatendaOAuth"| c_kommentar
    t_koe_leveringsoppdrag -->|"C27.3 CatendaOAuth"| c_kommentar
    t_koe_jobb -->|"C24.3 CatendaOAuth"| c_topic
    t_koe_leveringsoppdrag -->|"C25.2 CatendaOAuth"| c_dokument
    t_koe_leveringsoppdrag -->|"C25.3 CatendaOAuth"| c_dokument
    t_koe_brevdokument -->|"C25.4 CatendaOAuth"| c_dokument
    t_koe_vedlegg -->|"C25.5 CatendaOAuth"| c_dokument
    t_koe_sak_catenda_topic -->|"C25.7 CatendaOAuth"| c_dokumentreferanse
```

### Drift

Flytene bare driftsskriptene utløser. De er den eneste veien prosjekter og kontraktsteam kommer inn i basen.

```mermaid
flowchart LR
    subgraph g0["Catenda"]
        c_webhook["webhook-varsel"]
        c_prosjekt["brukerens prosjekter"]
        c_team["team og teammedlemmer"]
        c_board["topic board"]
        c_dokument["dokumenter i biblioteket"]
    end
    subgraph g1["SQL Server"]
        t_koe_catenda_contract_teams["koe.catenda_contract_teams"]
        t_koe_webhookstatus["koe.webhookstatus"]
    end
    t_appen(["Appen, lagres ikke"])
    c_team -->|"C18.1 lagreKontrakt"| t_koe_catenda_contract_teams
    c_board -->|"C18.2 CatendaOAuth"| t_appen
    c_board -->|"C18.3 CatendaOAuth"| t_appen
    t_appen -->|"C18.4 CatendaOAuth"| c_board
    c_board -->|"C18.5 CatendaOAuth"| t_appen
    c_board -->|"C18.6 CatendaOAuth"| t_appen
    t_appen -->|"C18.7 CatendaOAuth"| c_board
    t_appen -->|"C18.8 CatendaOAuth"| c_board
    c_dokument -->|"C18.9 CatendaOAuth"| t_appen
    c_dokument -->|"C18.10 CatendaOAuth"| t_appen
    c_webhook -->|"C18.11 lagreWebhookstatus"| t_koe_webhookstatus
    t_appen -->|"C18.12 CatendaOAuth"| c_webhook
    t_appen -->|"C18.13 CatendaOAuth"| c_webhook
    c_prosjekt -->|"C28.1 CatendaOAuth"| t_appen
    c_dokument -->|"C28.2 CatendaOAuth"| t_appen
    c_dokument -->|"C28.3 CatendaOAuth"| t_appen
    c_board -->|"C28.4 CatendaOAuth"| t_appen
    c_team -->|"C28.5 catendaTeam"| t_appen
    c_team -->|"C19.1 catendaTeam"| t_koe_catenda_contract_teams
```

### Tabellene og Catenda

| Tabell | Får data fra Catenda i | Sender data til Catenda i | Kvittering for kall i |
| --- | --- | --- | --- |
| `koe.app_users` | C26 | — | — |
| `koe.app_identities` | C26 | — | — |
| `koe.projects` | — | — | — |
| `koe.samleprosjekt` | — | — | — |
| `koe.app_project_memberships` | C26 | — | — |
| `koe.catenda_contract_teams` | C18, C19 | — | — |
| `koe.catenda_project_configs` | — | — | — |
| `koe.app_membership_absences` | C26 | — | — |
| `koe.app_membership_sync` | C26 | — | — |
| `koe.sak_metadata` | C22 | — | — |
| `koe.sak_kode` | — | — | — |
| `koe.kodeliste` | — | — | — |
| `koe.sakstype` | — | — | — |
| `koe.relasjonsart` | — | — | — |
| `koe.sakrelasjon` | — | — | — |
| `koe.hendelse` | C22 | — | — |
| `koe.notat` | — | — | — |
| `koe.brevlesing` | — | — | — |
| `koe.jobb` | — | C24 | — |
| `koe.jobbforsoek` | — | — | — |
| `koe.leveringsoppdrag` | — | C27, C25 | — |
| `koe.kvittering` | — | — | — |
| `koe.brevdokument` | — | C25 | — |
| `koe.vedlegg` | — | C25 | — |
| `koe.vedlegg_uten_sak` | — | — | — |
| `koe.kontraktsfrist` | — | — | — |
| `koe.dagmulktsats` | — | — | — |
| `koe.kontraktssum` | — | — | — |
| `koe.kontraktsparter` | — | — | — |
| `koe.kopimottaker` | — | — | — |
| `koe.partsopplysninger` | — | — | — |
| `koe.godkjenningspakke` | — | — | — |
| `koe.godkjenningssteg` | — | — | — |
| `koe.godkjenningshandling` | — | — | — |
| `koe.leveringskvittering` | C25 | — | — |
| `koe.vedleggskvittering` | C25 | — | — |
| `koe.sak_catenda_topic` | C22, C24 | C25 | — |
| `koe.innkommende_hendelse` | C21 | — | — |
| `koe.innkommende_behandling` | C22 | C23 | — |
| `koe.innkommende_forsoek` | C22, C23 | — | — |
| `koe.topic_kommentar` | C23 | — | — |
| `koe.brevkommentar_forsoek` | C27 | — | — |
| `koe.brevkommentar` | C27 | — | — |
| `koe.prosjekt_med_brev` | — | — | — |
| `koe.prosjekt_med_saker` | — | — | — |
| `koe.sak_aapen` | — | — | — |
| `koe.saksantall` | — | — | — |
| `koe.teamliste` | C22, C29 | — | — |
| `koe.teammedlem` | C22, C29 | — | — |
| `koe.teamhenting` | C22, C29 | — | — |
| `koe.arbeidslease` | — | — | — |
| `koe.webhookstatus` | C18 | — | — |
| `koe.skrivetidspunkt` | — | — | — |
| `koe.toemmingsvern` | — | — | — |
| `koe.kjernebuffer` | — | — | — |
| `koe.app_sessions` | — | — | — |
| `koe.app_oauth_attempts` | — | — | — |
| `koe.tilgangslogg` | C26 | — | — |

## Flytene

### C18 Prosjekt registreres av drift

**Retning:** inn. **Utløses av:** `server/driftsskript.ts registrer`; teamene med `--bh`, `--te` og `--en-totalentreprenoer`.

Drift oppgir Catenda-prosjekt, bibliotek, mappe, board og navn. Driftsskriptet `server/driftsskript.ts registrer` registrerer prosjektet mot `koe_drift.registrer_kontrakt` i SQL Server (F-1, #820), som også tar prosjektet kontrakten hører til, partene, kontraktssummen og fristene, og lagrer alt i én transaksjon (#3245). Det henter ikke navnet fra Catenda, men kontrollerer et oppgitt board mot Catenda-prosjektet (#836). Med `--opprett-board` oppretter det boardet i Catenda-prosjektet. Begge setter opp typene og statusene i `BOARDETS_OPPSETT` og sletter de andre som ikke er i bruk (#3050). Kontraktsteamene kontrolleres mot Catenda, og uten `--en-totalentreprenoer` avvises de (DL-U14). Hva en ny registrering gjør med mappen, boardet og et bytte av Catenda-prosjekt, står ved `koe.catenda_project_configs` i `tabeller.toml`. Biblioteket og mappen kontrolleres mot Catenda-prosjektet før noe endres (D-5 i BF-54). Etter at kontrakten er lagret, opprettes webhookene for nye og endrede saker som mangler, og statusen lagres. `server/driftsskript.ts webhooker` gjør bare det siste (#3249).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C18.1 | Catenda: team og teammedlemmer | koe.catenda_contract_teams | GET /v2/projects/{catenda_project_id}/teams | [`registrerKontrakt`](../../server/registrering.ts) → [`catendaTeam`](../../server/registrering.ts) → [`lagreKontrakt`](../../server/registrering.ts) | Kontroll av at teamene drift oppgir, finnes i Catenda-prosjektet. ID-ene kommer fra drift. |
| C18.2 | Catenda: topic board | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{topic_board_id} | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | `bimsync_project_id` for boardet drift oppgir, kontrollert mot Catenda-prosjektet (#836). |
| C18.3 | Catenda: topic board | Appen, lagres ikke | GET /opencde/bcf/3.0/projects?bimsync_project_id={catenda_project_id} | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Boardene integrasjonen ser i Catenda-prosjektet, med ID og navn. Med `--opprett-board` avvises et navn som finnes fra før (#3050). Lagres ikke. |
| C18.4 | Appen, lagres ikke | Catenda: topic board | POST /opencde/bcf/3.0/projects | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Navnet drift oppgir med `--opprett-board` og Catenda-prosjektet (`name`, `bimsync_project_id`). Boardets ID lagres som boardet i registreringen (#3050). |
| C18.5 | Catenda: topic board | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{topic_board_id}/extensions/types | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Navnene på typene i boardet, for oppsettet (#3050). Lagres ikke. |
| C18.6 | Catenda: topic board | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{topic_board_id}/extensions/statuses | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Navnet, typen (åpen eller lukket) og fargen på statusene i boardet, for oppsettet (#3050). Lagres ikke. |
| C18.7 | Appen, lagres ikke | Catenda: topic board | POST og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/types | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Typene i `BOARDETS_OPPSETT` som mangler, opprettes (`name`, `color`), og de andre slettes (`name`). Catenda avviser slettingen av en type som er i bruk; den står igjen (#3050). |
| C18.8 | Appen, lagres ikke | Catenda: topic board | POST og PUT og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/statuses | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Statusene i `BOARDETS_OPPSETT` som mangler, opprettes (`name`, `type`, `color`), en med feil type eller farge endres (`existingName`, `type`, `color`), og de andre slettes (`name`). Catenda avviser slettingen av en status som er i bruk; den står igjen (#3050). |
| C18.9 | Catenda: dokumenter i biblioteket | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/libraries (sidevis) | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Bibliotekene for dokumenter, for kontrollen av at det drift oppgir, finnes i Catenda-prosjektet (#3249). |
| C18.10 | Catenda: dokumenter i biblioteket | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/libraries/{library_id}/items/{item_id} | [`registrerKontrakt`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Mappen drift oppgir, for kontrollen av at den finnes i biblioteket (#3249). |
| C18.11 | Catenda: webhook-varsel | koe.webhookstatus | GET /v2/projects/{catenda_project_id}/webhooks/user | [`registrerKontrakt`](../../server/registrering.ts) → [`lagreWebhookstatus`](../../server/registrering.ts) | ID-en, hendelsen og tilstanden for webhookene som kaller løsningen. Svaret har adressene med den hemmelige stien; klienten sammenligner dem og gir dem ikke videre (INT-01). Bare om webhookene er i orden, lagres (#3249). |
| C18.12 | Appen, lagres ikke | Catenda: webhook-varsel | POST /v2/projects/{catenda_project_id}/webhooks/user | [`registrerKontrakt`](../../server/registrering.ts) → [`rettWebhooker`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Hendelsen (`issue.created` eller `issue.modified`) og adressen til webhooken, når den mangler (#3249). |
| C18.13 | Appen, lagres ikke | Catenda: webhook-varsel | PUT /v2/projects/{catenda_project_id}/webhooks/user/{webhook_id} | [`registrerKontrakt`](../../server/registrering.ts) → [`rettWebhooker`](../../server/registrering.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Slår på igjen en webhook som er slått av (`state`), i stedet for å opprette en til (#3249). |

**Funn:** —. **Belegg:** L 20.10: teamene gjennom `registrerKontrakt` i `server/registrering.ts` (#1072).

### C28 Drift velger i Catenda før registreringen

**Retning:** inn. **Utløses av:** Operasjonene i `server/catendavalg.ts`. Ingen inngang kaller dem ennå (#3251).

Listene drift velger fra, med navn og ID, og standardverdiene i `STANDARDVALG` som finnes (U-10, U-11 og G-8 i BF-54, #3249). Navnene brukes bare til å forhåndsvelge. Ingenting lagres.

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C28.1 | Catenda: brukerens prosjekter | Appen, lagres ikke | GET /v2/projects (sidevis) | [`hentCatendaprosjekter`](../../server/catendavalg.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Prosjektene integrasjonen er medlem av. |
| C28.2 | Catenda: dokumenter i biblioteket | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/libraries (sidevis) | [`hentCatendavalg`](../../server/catendavalg.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Bibliotekene for dokumenter. |
| C28.3 | Catenda: dokumenter i biblioteket | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/libraries/{library_id}/items (sidevis) | [`hentMapper`](../../server/catendavalg.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Mappene i roten av biblioteket eller under en mappe. |
| C28.4 | Catenda: topic board | Appen, lagres ikke | GET /opencde/bcf/3.0/projects?bimsync_project_id={catenda_project_id} | [`hentCatendavalg`](../../server/catendavalg.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Boardene integrasjonen har tilgang til. |
| C28.5 | Catenda: team og teammedlemmer | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/teams | [`hentCatendavalg`](../../server/catendavalg.ts) → [`catendaTeam`](../../server/registrering.ts) | Teamene i Catenda-prosjektet. |

**Funn:** —. **Belegg:** K 22.12: `server/tester/catendavalg.test.ts`, mot en falsk Catenda.

### C19 Kontraktsteam endres av drift

**Retning:** inn. **Utløses av:** `server/driftsskript.ts kontraktsteam` med `--bh`, `--te` og `--en-totalentreprenoer`.

Driftsskriptet kontrollerer teamene mot Catenda-prosjektet og kaller `koe_drift.sett_kontraktsteam`; har prosjektet saker, kan teamene bare få nye team (F-1, #820). Uten `--en-totalentreprenoer` avvises teamene (DL-U14).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C19.1 | Catenda: team og teammedlemmer | koe.catenda_contract_teams | GET /v2/projects/{catenda_project_id}/teams | [`endreKontraktsteam`](../../server/registrering.ts) → [`catendaTeam`](../../server/registrering.ts) | Kontroll av at teamene drift oppgir, finnes i Catenda-prosjektet. |

**Funn:** —. **Belegg:** L 22.12: `endreKontraktsteam` i `server/registrering.ts`.

### C21 Webhooken fra Catenda til innboksen i TS-serveren

**Retning:** inn. **Utløses av:** Webhook fra Catenda til `POST /webhook/catenda/<hemmelig sti>` i TS-serveren (W-1a, #819). Alle hendelsestyper tas imot, også `bcf.*`.

Stien sammenlignes med hemmeligheten i konstant tid, og en feil sti gir 404 som en ukjent rute (INT-01). Hendelsen og ID-ene i kroppen lagres i `koe.innkommende_hendelse` før svaret 200, uten navnet og e-postadressen til forfatteren (#940), og samme `event.id` lagres én gang. Feiler lagringen, er svaret 500, så Catenda prøver igjen (INT-02). Behandlingen av innboksen er C22 (W-1b.1), og kommentaren tilbake til topicen er C23 (W-1b.2).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C21.1 | Catenda: webhook-varsel | koe.innkommende_hendelse | Innkommende POST fra Catenda | [`taImot`](../../server/webhook.ts) → [`mottaHendelse`](../../server/webhook.ts) | `event.id` og `event.type`, også i egne kolonner, og ID-ene til topicen, boardet og Catenda-prosjektet (#940). |

**Funn:** INT-01, INT-02. **Belegg:** L 19.10: `server/webhook.ts`. K 19.10: `server/tester/webhook.test.ts`.

### C22 Behandlingen av innboksen i TS-serveren

**Retning:** inn. **Utløses av:** Løkka i jobbkjøreren, etter jobbene: `behandleEnHendelse` i `server/jobber.ts` tar den eldste hendelsen i `koe.innkommende_hendelse` uten utfall som ikke venter etter et forsøk (W-1b.1, #819).

Bare en ny topic gir en sak, og en endret topic når en tidligere hendelse for topicen ble avvist fordi tittelen har tegn PDF-en av brevet ikke kan vise, og ingen har gitt en sak (`tittel_kan_ikke_vises`, arbeidsvalgene 22.10 i #1138). Catenda signerer ikke kroppen, så av den brukes bare topic-ID-en, boardet og Catenda-prosjektet, og prosjektet tas fra koblingen mellom de to. Forfatteren, typen og tittelen leses fra topicen i Catenda, og en topic Catenda ikke finner på boardet, gir ingen sak. En topic laget av integrasjonen selv gir ingen sak (#741 punkt 17). Identiteten løses først når forfatteren står i medlemslisten fra Catenda, med navnet derfra, og siden avgjøres med kontraktsteamene i Catenda. En topic fra TE gir en sak med bare topicens tittel (KT-U6), og saken kobles til topicen i samme transaksjon, uten jobb for en ny topic. En topic fra BH gir ingen sak (KT-U7). Hver hendelse får ett utfall i `koe.innkommende_behandling`, med boardet topicen ble slått opp på. Svarer ikke Catenda eller basen, lagres forsøket i `koe.innkommende_forsoek`, og hendelsen venter før neste forsøk, lenger for hvert forsøk (#963). En uventet feil prøves igjen på samme måte, og gir utfallet `feilet` når forsøkene er brukt opp. Driften kan da starte hendelsen på nytt (#3407). Kommentaren tilbake til topicen er C23.

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C22.1 | Catenda: tilgangstoken | Appen, lagres ikke | POST /oauth2/token | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`Integrasjonsnokkel`](../../server/catenda.ts) | Integrasjonens token (`grant_type=client_credentials`), hentet på nytt før det går ut og forkastet når Catenda ikke godtar det. Det samme tokenet brukes i C23, C24 og C25. Lagres ikke. |
| C22.2 | Catenda: innlogget bruker | Appen, lagres ikke | GET /v2/user | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Integrasjonens egen Catenda-ID (`egenId`), som skiller topics integrasjonen laget. Lagres ikke. |
| C22.3 | Catenda: topics | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{topic_board_id}/topics/{topic_guid} | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Topicens tittel, type, forfatter (`bimsync_creation_author.user.ref`) og nummer (`bimsync_issue_number`), med integrasjonens token. Kroppen fra webhooken leses ikke for dem. 404 gir utfallet `ugyldig_hendelse` uten sak. |
| C22.4 | Catenda: prosjektmedlemmer | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/members?userType=user (sidevis) | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Om forfatteren er medlem av prosjektet, og navnet som sendes til `koe_api.catenda_identitet`. Uten medlemskap løses ingen identitet. |
| C22.5 | Catenda: team og teammedlemmer | koe.teamliste, koe.teammedlem, koe.teamhenting | GET /v2/projects/{catenda_project_id}/teams/{team_id}/members (sidevis), for hvert kontraktsteam | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`kontraktssideUtenSesjon`](../../server/autorisasjon.ts) → [`CatendaOAuth`](../../server/catenda.ts) → [`hentOgLagre`](../../server/teamliste.ts) | Bare når forfatteren ikke står i den lagrede lista, eller lista må hentes på nytt (C29). Forfatterens side og team leses fra den, og blir `aktor_rolle` og `aktor_team_id` i `sak_opprettet`. |
| C22.6 | Catenda: webhook-varsel | koe.sak_metadata, koe.hendelse, koe.sak_catenda_topic | Hendelsen i innboksen | [`behandleEnHendelse`](../../server/jobber.ts) → [`behandle`](../../server/hendelser.ts) → [`opprettSak`](../../server/kommandoer.ts) | Topicens tittel blir sakstittelen i `sak_opprettet`, og topicen, boardet og topicens nummer blir koblingen i `koe.sak_catenda_topic`, skrevet av `koe_api.koble_topic` fra `koe_api.opprett_sak`. Kvitteringen i `koe.kvittering` har en kommando-ID avledet av hendelsen i innboksen. Forfatteren løses til en brukerrad med navnet fra medlemslisten, som ved medlemssynkroniseringen, og bare for et medlem. |
| C22.7 | Catenda: webhook-varsel | koe.innkommende_behandling | Hendelsen i innboksen | [`behandleEnHendelse`](../../server/jobber.ts) → [`registrerBehandling`](../../server/hendelser.ts) | Utfallet, med prosjektet, saken, topicen og boardet når de er kjent. |
| C22.8 | Catenda: webhook-varsel | koe.innkommende_forsoek | Hendelsen i innboksen | [`behandleEnHendelse`](../../server/jobber.ts) → [`registrerForsoek`](../../server/hendelser.ts) | Steget `behandling` og feilklassen med meldingen, når Catenda eller basen ikke svarte. |

**Funn:** —. **Belegg:** L 19.10: `server/hendelser.ts`, `server/jobber.ts`, `database/migrasjoner/20261020130000_innkommende_behandling.sql` og `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. L 22.10: `database/migrasjoner/20261022180000_tittel_kan_ikke_vises.sql`. L 08.11: `medToken` og `Integrasjonsnokkel` i `server/catenda.ts`.

### C29 Lista over kontraktsteamene i TS-serveren

**Retning:** inn. **Utløses av:** Løkka i `server/teamliste.ts` hvert femte minutt. En forespørsel henter lista selv når løkka ikke har gått, og når brukeren ikke står i den.

Løsningen henter hvem som er i kontraktsteamene, og tilgangskontrollen bruker den siste lista, også når Catenda ikke svarer (DL-U21, #3282). Leasen i `koe.arbeidslease` gjør at bare én instans henter i løkka. Et team uten svar beholder det forrige.

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C29.1 | Catenda: tilgangstoken | Appen, lagres ikke | POST /oauth2/token | [`startTeamhenting`](../../server/teamliste.ts) → [`integrasjonen`](../../server/catenda.ts) → [`Integrasjonsnokkel`](../../server/catenda.ts) | Integrasjonens token, som i C22. Lagres ikke. |
| C29.2 | Catenda: team og teammedlemmer | koe.teamliste, koe.teammedlem, koe.teamhenting | GET /v2/projects/{catenda_project_id}/teams/{team_id}/members (sidevis), for hvert kontraktsteam | [`startTeamhenting`](../../server/teamliste.ts) → [`integrasjonen`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) → [`hentOgLagre`](../../server/teamliste.ts) | Catenda-ID-ene til medlemmene i teamet. 404 med kode 20 er et team som ikke finnes, og det regnes som tomt når de andre teamene har svart. |

**Funn:** —. **Belegg:** K 23.12: `server/tester/teamliste.test.ts`, med Catenda erstattet i testen.

### C23 Kommentaren tilbake til topicen fra innboksen i TS-serveren

**Retning:** ut. **Utløses av:** Løkka i jobbkjøreren, etter behandlingen av innboksen: `skrivEnKommentar` i `server/jobber.ts` tar det eldste utfallet i `koe.innkommende_behandling` som skal ha en kommentar, ikke har en kvittering og ikke venter etter et forsøk (W-1b.2, #819).

Utfallet `sak_opprettet` gir en kommentar om at saken er opprettet, med lenke til saken (KT-U12). `topic_fra_bh` (KT-U7) og `sakstype_ikke_stoettet` (arbeidsvalget under OV-U1 i #819) gir en kommentar om hvorfor ingen sak er opprettet. `tittel_kan_ikke_vises` gir en kommentar med tegnene som må endres, men ikke når topicen har fått en sak (#1138). `feilet` gir en kommentar om at saken ikke er opprettet på grunn av en teknisk feil, med samme unntak (#3407). Kommentarene på topicen leses først, og har integrasjonen skrevet samme tekst der alt, skrives ingen ny; da gir et nytt forsøk etter et tapt svar én kommentar. Forfatteren må være integrasjonens e-post, så en annen kan ikke hindre kommentaren ved å skrive teksten først. Uten e-post kvitteres ingen kommentar, og kommentaren skrives på nytt (#972). Bare instansen med leasen `kommentarer` i `koe.arbeidslease` leser og skriver dem (#3409). Kommentaren skrives på boardet topicen ble slått opp på, med integrasjonens token. Kvitteringen står i `koe.topic_kommentar`. Feiler et steg, lagres forsøket i `koe.innkommende_forsoek`, og utfallet venter før neste forsøk.

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C23.1 | Catenda: innlogget bruker | Appen, lagres ikke | GET /v2/user | [`skrivEnKommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Integrasjonens e-post (`email`), som er `author` på kommentarene integrasjonen skrev (#972). Lagres ikke. |
| C23.2 | Catenda: kommentarer | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/comments | [`skrivEnKommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Kommentarene på topicen, med ID, tekst og forfatter (`author`). Har integrasjonens e-post skrevet samme tekst der, brukes den kommentarens ID. Lagres ikke. |
| C23.3 | koe.innkommende_behandling | Catenda: kommentarer | POST /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/comments | [`skrivEnKommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Kommentaren for utfallet (`comment`), bare når integrasjonen ikke har skrevet samme tekst på topicen. |
| C23.4 | Catenda: kommentarer | koe.topic_kommentar | Svaret fra Catenda | [`skrivEnKommentar`](../../server/jobber.ts) → [`kvitterKommentar`](../../server/hendelser.ts) | ID-en til kommentaren i Catenda, funnet eller skrevet. |
| C23.5 | Catenda: kommentarer | koe.innkommende_forsoek | Svaret fra Catenda, eller at det mangler | [`skrivEnKommentar`](../../server/jobber.ts) → [`registrerForsoek`](../../server/hendelser.ts) | Steget `kommentar` og feilklassen med meldingen, når Catenda eller basen ikke svarte. |

**Funn:** —. **Belegg:** L 19.10: `server/jobber.ts`, `server/hendelser.ts`, `server/catenda.ts` og `database/migrasjoner/20261020140000_innkommende_forsoek_og_kommentar.sql`. L 22.10: `database/migrasjoner/20261022180000_tittel_kan_ikke_vises.sql`.

### C27 Kommentaren på sakens topic for et brev, fra jobbkjøreren i TS-serveren

**Retning:** ut. **Utløses av:** Løkka i jobbkjøreren, etter kommentarene fra innboksen: `skrivEnBrevkommentar` i `server/jobber.ts` tar det eldste leveringsoppdraget med `koe_api.neste_brevkommentar`: saken har en topic, leveringen er utført eller brevet har ingen levering, brevet har ingen kvittering og venter ikke etter et forsøk (#1444, #1175).

Kommentaren sier hvilket brev det er, hvem som sendte eller la det til, og når. Tittelen er en lenke til dokumentet i biblioteket, og omtalen av saken en lenke til saken (K1 i #1444). Den lages av leveringsoppdraget og dokumentet i `koe.leveringskvittering`. Kommentarene på topicen leses først, og har integrasjonen skrevet samme tekst der alt, skrives ingen ny. Bare instansen med leasen `kommentarer` i `koe.arbeidslease` leser og skriver dem (#3409). Kvitteringen står i `koe.brevkommentar`. Feiler et steg, lagres forsøket i `koe.brevkommentar_forsoek`, og brevet venter før neste forsøk.

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C27.1 | Catenda: innlogget bruker | Appen, lagres ikke | GET /v2/user | [`skrivEnBrevkommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Integrasjonens e-post (`email`), som er `author` på kommentarene integrasjonen skrev (#972). Lagres ikke. |
| C27.2 | Catenda: kommentarer | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/comments | [`skrivEnBrevkommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Kommentarene på topicen, med ID, tekst og forfatter (`author`). Har integrasjonens e-post skrevet samme tekst der, brukes den kommentarens ID. Lagres ikke. |
| C27.3 | koe.leveringsoppdrag | Catenda: kommentarer | POST /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/comments | [`skrivEnBrevkommentar`](../../server/jobber.ts) → [`innboksintegrasjon`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Kommentaren for brevet (`comment`), bare når integrasjonen ikke har skrevet samme tekst på topicen. |
| C27.4 | Catenda: kommentarer | koe.brevkommentar | Svaret fra Catenda | [`skrivEnBrevkommentar`](../../server/jobber.ts) → [`kvitterBrevkommentar`](../../server/brevkommentar.ts) | ID-en til kommentaren i Catenda, funnet eller skrevet. |
| C27.5 | Catenda: kommentarer | koe.brevkommentar_forsoek | Svaret fra Catenda, eller at det mangler | [`skrivEnBrevkommentar`](../../server/jobber.ts) → [`registrerBrevkommentarForsoek`](../../server/brevkommentar.ts) | Feilklassen med meldingen, når Catenda eller basen ikke svarte. |

**Funn:** —. **Belegg:** L 17.12: `database/migrasjoner/20261217100000_brevkommentar.sql`, `server/brevkommentar.ts` og `server/jobber.ts`.

### C24 Topicen for en sak fra appen, fra jobbkjøreren i TS-serveren

**Retning:** inn og ut. **Utløses av:** Løkka i jobbkjøreren: `kjoerEnJobb` i `server/jobber.ts` henter en jobb av typen `catenda_topic` med `koe_api.hent_jobb`.

Integrasjonen lager topicen på boardet med sakens tittel og en lenke til saken, med sitt eget token. ID-en og nummeret i svaret kvitteres med `koe_api.kvitter_topic` i `koe.sak_catenda_topic`, i samme form som topicene fra webhooken (#819). Svarer ikke basen, sendes den samme kvitteringen på nytt til leasen er ute (#3378). Først ser jobben etter en topic fra et tidligere forsøk: den integrasjonen har laget, med en beskrivelse som begynner med lenken til saken. Finnes den, kvitteres den. Finnes flere, eller svarer ikke Catenda, lages ingen (#3382).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C24.1 | Catenda: topics | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{catenda_board_id}/topics?$search=… (sidevis) | [`kjoerEnJobb`](../../server/jobber.ts) → [`topicoppretter`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Beskrivelsen (`description`), forfatteren (`bimsync_creation_author`), ID-en og nummeret til topicene som treffer saks-ID-en. Lagres ikke, utenom ID-en og nummeret til den som kvitteres. |
| C24.2 | Catenda: innlogget bruker | Appen, lagres ikke | GET /v2/user | [`kjoerEnJobb`](../../server/jobber.ts) → [`topicoppretter`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Integrasjonens egen Catenda-ID, som skiller topicen integrasjonen laget. Lagres ikke. |
| C24.3 | koe.jobb | Catenda: topics | POST /opencde/bcf/3.0/projects/{catenda_board_id}/topics | [`kjoerEnJobb`](../../server/jobber.ts) → [`topicoppretter`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Tittelen (`title`), lenken til saken (`description`) og topictypen (`topic_type`). |
| C24.4 | Catenda: topics | koe.sak_catenda_topic | Svaret fra Catenda | [`kjoerEnJobb`](../../server/jobber.ts) | ID-en til topicen (`guid`), i samme form som topicene fra webhooken, og topicens nummer (`bimsync_issue_number`), som lenken til saken i Catenda bruker (U-15 i BF-44), med `koe_api.kvitter_topic`. |

**Funn:** —. **Belegg:** L 08.11: `kjoerEnJobb` i `server/jobber.ts`, `topicoppretter` og `opprettTopic` i `server/catenda.ts` og `koe_api.kvitter_topic` i `database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql`. L 14.11: nummeret, `database/migrasjoner/20261114200000_topicnummer.sql`. L 23.12: `finnTopic` i `server/catenda.ts`, prøvd mot Catenda (#3382).

### C25 Leveringen av brevet og vedleggene, fra jobbkjøreren i TS-serveren

**Retning:** inn og ut. **Utløses av:** Løkka i jobbkjøreren: `kjoerEnJobb` i `server/jobber.ts` henter en jobb av typen `levering` med `koe_api.hent_jobb`.

`lever` i `server/jobber.ts` finner eller lager først mappen for saken under mappen prosjektet er registrert med (#3027, LV-U106), og leverer så vedleggene og brevet dit, hvert som et dokument i biblioteket med en referanse på topicen (B-03, #371, V-3, #790). Uten registrert mappe leveres ingenting (LV-U106). Hvert steg avstemmes først, mot navnet i biblioteket og mot referansene på topicen, så et nytt forsøk ikke lager et dokument eller en referanse til. Hver operasjon kvitteres for seg, vedleggene i `koe.vedleggskvittering` og brevet i `koe.leveringskvittering`. Et registrert brev har ikke noe dokument, bare vedlegg (LV-U11).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C25.1 | Catenda: dokumenter i biblioteket | Appen, lagres ikke | GET /v2/projects/{catenda_project_id}/libraries/{library_id}/items?scope=all&parentId=…&search=… (sidevis) | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Dokumentene med navnet i mappen for saken, før og etter opplastingen, og mappene med navnet under mappen prosjektet er registrert med (`finnMappe`). Lagres ikke. |
| C25.2 | koe.leveringsoppdrag | Catenda: dokumenter i biblioteket | POST /v2/projects/{catenda_project_id}/libraries/{library_id}/items (mappe) | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Mappen for saken og mappen for sakstypen, med navnet, `document.type = folder` og mappen den lages i som `parentId` (`opprettMappe`, #3027). Catenda svarer 409 når navnet er tatt. |
| C25.3 | koe.leveringsoppdrag | Catenda: dokumenter i biblioteket | POST /v2/projects/{catenda_project_id}/libraries/{library_id}/items | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Målet (prosjekt, bibliotek og mappe) og navnene på dokumentene, fra oppdraget. Første forsøk lager PDF-en av brevet fra oppdraget. |
| C25.4 | koe.brevdokument | Catenda: dokumenter i biblioteket | POST /v2/projects/{catenda_project_id}/libraries/{library_id}/items | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | PDF-en av brevet, lagret før opplastingen, med navnet og `failOnDocumentExists`. |
| C25.5 | koe.vedlegg | Catenda: dokumenter i biblioteket | POST /v2/projects/{catenda_project_id}/libraries/{library_id}/items | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Innholdet i hvert vedlegg brevet binder, med navnet og `failOnDocumentExists`. |
| C25.6 | Catenda: dokumentreferanser på topicen | Appen, lagres ikke | GET /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/document_references | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Dokumentene topicen viser til (`document_guid`), så en referanse ikke lages to ganger. Lagres ikke. |
| C25.7 | koe.sak_catenda_topic | Catenda: dokumentreferanser på topicen | POST /opencde/bcf/3.0/projects/{catenda_board_id}/topics/{catenda_topic_id}/document_references | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) → [`dokumentleverandoer`](../../server/catenda.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Dokument-ID-en fra biblioteket (`document_guid`), kvittert i `koe.leveringskvittering` eller `koe.vedleggskvittering`, på topicen og boardet saken er koblet til. |
| C25.8 | Catenda: dokumenter i biblioteket | koe.vedleggskvittering | Svaret fra Catenda | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) | ID-en til dokumentet for et vedlegg, funnet eller lastet opp, med `koe_api.kvitter_vedlegg` og operasjonen `dokument`. Prosedyren sletter da innholdet i `koe.vedlegg` (LV-U12). |
| C25.9 | Catenda: dokumentreferanser på topicen | koe.vedleggskvittering | Svaret fra Catenda | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) | ID-en til referansen for et vedlegg, funnet eller laget, med `koe_api.kvitter_vedlegg` og operasjonen `dokumentreferanse`. |
| C25.10 | Catenda: dokumenter i biblioteket | koe.leveringskvittering | Svaret fra Catenda | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) | ID-en til dokumentet for brevet, funnet eller lastet opp, med `koe_api.kvitter_dokument`. |
| C25.11 | Catenda: dokumentreferanser på topicen | koe.leveringskvittering | Svaret fra Catenda | [`kjoerEnJobb`](../../server/jobber.ts) → [`lever`](../../server/jobber.ts) | ID-en til referansen for brevet, funnet eller laget, med `koe_api.kvitter_levering`, som avslutter leveringen. |

**Funn:** —. **Belegg:** L 08.11: `kjoerEnJobb` og `lever` i `server/jobber.ts`, `dokumentleverandoer`, `finnDokument`, `lastOppDokument`, `dokumentreferanser` og `opprettDokumentreferanse` i `server/catenda.ts`, og `koe_api.kvitter_vedlegg`, `koe_api.kvitter_dokument` og `koe_api.kvitter_levering` i `database/migrasjoner/20261020120000_vedleggsbinding_og_tom_id.sql`.

### C26 Innloggingen med Catenda i TS-serveren

**Retning:** inn. **Utløses av:** Tilbakekallet fra Catenda til `GET /api/auth/catenda/callback` i TS-serveren, med koden og `state` fra innloggingsforsøket (F0b-5a, #659).

Koden byttes mot brukerens token (`authorization_code`), og med det tokenet leses brukeren, prosjektene brukeren er med i, og medlemslisten for hvert av dem som er koblet til et prosjekt i appen (F0b-5b, #638). Identiteten løses med `koe_api.catenda_identitet` før medlemskapet, og medlemskapet blir inaktivt i de koblede prosjektene som ikke står i prosjektlisten (DL-U8, DL-U9). Tidspunktet for listene er basens klokke før hentingen (B-04 punkt 1). Feiler et ledd, opprettes ingen sesjon. Kallene går med brukerens token, ikke integrasjonens, og ikke gjennom brokeren (#715).

| Pil | Fra | Til | Endepunkt | Kode | Data |
| --- | --- | --- | --- | --- | --- |
| C26.1 | Catenda: tilgangstoken | Appen, lagres ikke | POST /oauth2/token | [`tilbakekall`](../../server/innlogging.ts) → [`CatendaOAuth`](../../server/catenda.ts) | Brukerens token, byttet mot koden fra tilbakekallet (`grant_type=authorization_code`). Brukes til de tre kallene under og lagres ikke. |
| C26.2 | Catenda: innlogget bruker | koe.app_users, koe.app_identities, koe.tilgangslogg | GET /v2/user | [`tilbakekall`](../../server/innlogging.ts) → [`medlemskapVedInnlogging`](../../server/innlogging.ts) → [`catendaIdentitet`](../../server/innlogging.ts) | Subjektet i `catendaId()`-formen og navnet, til `koe_api.catenda_identitet`, som løser identiteten med `koe.resolve_identity`. Brukerraden får navnet. Ved avvist innlogging kan tilgangsloggen få det verifiserte subjektet når en intern bruker-ID mangler. |
| C26.3 | Catenda: brukerens prosjekter | koe.app_project_memberships, koe.app_membership_absences | GET /v2/projects (sidevis) | [`tilbakekall`](../../server/innlogging.ts) → [`medlemskapVedInnlogging`](../../server/innlogging.ts) → [`deaktiverVedInnlogging`](../../server/medlemskap.ts) | ID-ene til prosjektene brukeren er med i. `koe_api.koblede_prosjekter` finner de koblede prosjektene blant dem, og `koe_api.deaktiver_ved_innlogging` gjør medlemskapet inaktivt og fører fraværet i de koblede prosjektene som ikke står i listen. |
| C26.4 | Catenda: prosjektmedlemmer | koe.app_project_memberships, koe.app_membership_sync, koe.app_membership_absences, koe.app_users, koe.app_identities | GET /v2/projects/{catenda_project_id}/members?userType=user (sidevis), for hvert koblet prosjekt | [`tilbakekall`](../../server/innlogging.ts) → [`medlemskapVedInnlogging`](../../server/innlogging.ts) → [`synkroniserProsjekt`](../../server/medlemskap.ts) → [`synkroniserKobling`](../../server/medlemskap.ts) → [`synkroniserMedlemskap`](../../server/medlemskap.ts) | Hele medlemslisten med subjekt, navn og rolle, til `koe_api.synkroniser_medlemskap`. Prosedyren løser identiteten for hvert medlem med `koe.resolve_identity`, skriver medlemskapet og tidspunktet for listen, og gjør medlemmene som ikke står der, inaktive. |

**Funn:** —. **Belegg:** L 08.11: `tilbakekall`, `medlemskapVedInnlogging` og `catendaIdentitet` i `server/innlogging.ts`, `byttKode`, `bruker`, `prosjekter` og `medlemmer` i `server/catenda.ts` og `synkroniserProsjekt`, `synkroniserMedlemskap` og `deaktiverVedInnlogging` i `server/medlemskap.ts`. K 08.11: tabellene prosedyrene skriver, i `sys.dm_sql_referenced_entities` i en testbase bygget fra migrasjonene.

