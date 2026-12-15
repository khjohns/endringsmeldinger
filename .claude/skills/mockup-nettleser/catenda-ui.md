# Lokal prøve ende til ende med `catenda-ui.mjs`

Del av [skillen `mockup-nettleser`](SKILL.md).

Oppskrift for å starte serverne lokalt og kjøre de manuelle stegene i Catendas nettklient under
prøven ende til ende (#1027, #2668). Kjører bare lokalt på egen maskin — ikke i skyøkta, som ikke
kan logge inn i Catenda.

## Forutsetninger

- Global Playwright og installert Google Chrome uten `PLAYWRIGHT_BROWSERS_PATH`, som i
  [«Nettleseren» i `SKILL.md`](SKILL.md#nettleseren).
- Docker (på Mac: start Docker Desktop med `open -a Docker` hvis daemonen ikke kjører).
- `server/.env` med `CATENDA_CLIENT_ID`, `CATENDA_CLIENT_SECRET`, `CATENDA_PROJECT_ID`,
  `CATENDA_LIBRARY_ID`, `CATENDA_TOPIC_BOARD_ID` og `CATENDA_NETTADRESSE`.
- `ngrok` (for å motta `issue.created`-webhooken fra Catenda).

## 1. Start SQL Server og `ngrok`

Start testbasen i Docker og ta vare på `sa`-tilkoblingen:

```bash
eval "$(scripts/testbase/docker_sqlserver.sh start)"
```

Trenger du tilkoblingsstrengen senere i et annet skall, hent den med
`scripts/testbase/docker_sqlserver.sh tilkobling`.

Start tunnel mot TS-serveren på port `8090` (i egen terminal eller bakgrunnsprosess):

```bash
ngrok http 8090
```

Webhook-abonnementet i Catenda (`/v2/projects/<prosjekt>/webhooks/user`) må peke til
`<ngrok-adresse>/webhook/catenda/<WEBHOOK_SECRET_PATH>`, der hemmeligheten er minst 32 tegn
(`[A-Za-z0-9_-]`). Har du et fast ngrok-domene og et aktivt abonnement fra før, bruk samme
`WEBHOOK_SECRET_PATH` — og skriv aldri hemmeligheten i logger eller issues.

## 2. Start TS-serveren og Vite

Kjør først uten `--bh` og `--te` hvis du trenger å liste team-ID-ene i Catenda-prosjektet:

```bash
node scripts/testbase/ekte_innlogging.ts
```

Start deretter TS-serveren (`:8090`) og Vite (`:5173`) med boardet og kontraktsteamene:

```bash
WEBHOOK_SECRET_PATH=<hemmelighet> \
  node scripts/testbase/ekte_innlogging.ts \
  --te <te-team-id> --bh <bh-team-id> --board <CATENDA_TOPIC_BOARD_ID>
```

Skriptet oppretter en migrert testbase (`koe_test_lokal_<hash>`), registrerer prosjektet
`lokal-prove`, setter kontraktsparter automatisk (#2682) og rydder opp ved `Ctrl+C`.

- **Én Catenda-bruker i flere team:** Ligger brukeren i både `--te`-teamet og `--bh`-teamet, avvises
  rollen som tvetydig (fail-closed). Velg et tomt team på motsatt side (f.eks. et tomt BH-team mens
  du prøver TE-delen), og bytt senere i testbasen (se under).
- **`WEBHOOK_SECRET_PATH` vs. `CATENDA_*`:** `rentMiljoe()` i `ekte_innlogging.ts` slipper gjennom
  `WEBHOOK_SECRET_PATH`, men filtrerer bort `CATENDA_*` fra skallet (inkludert
  `CATENDA_NETTADRESSE`, som ikke videresendes til `server/start.ts`).

Logg inn i appen i nettleseren din:

```text
http://localhost:5173/api/auth/catenda/login?return_to=/lokal-prove
```

## 3. Kjør stegene i `catenda-ui.mjs`

```bash
S=.claude/skills/mockup-nettleser/catenda-ui.mjs
```

1. **Logg inn i Catenda-profilen** (én gang per bruker, og på nytt når øktkapslene er utløpt):

   ```bash
   node $S logg-inn --profil te --nettadresse https://hub.catenda.com
   ```

   Logg inn i vinduet som åpnes, og trykk Enter i terminalen. Kapslene lagres i
   `~/.catenda-ui/<profil>/catenda-ui-kapsler.json` (utenfor repoet, mode `600`).

2. **Opprett topic på testboardet og vent på webhook-kommentaren:**

   ```bash
   node $S opprett-topic --profil te \
     --prosjekt "https://hub.catenda.com/project/<prosjekt-32-tegn>/issues?board=<CATENDA_TOPIC_BOARD_ID>" \
     --vent-kommentar 120
   ```

   Skriptet oppretter en topic med typen «Krav om endringsordre», venter på kommentaren fra
   webhook-jobben (`sak_opprettet`) og skriver ut adressen til den nye topicen (`--topic`).

3. **Kontroller lenkeformen mot `CATENDA_NETTADRESSE`:**

   ```bash
   node $S lenke --profil te --topic <topic-adresse> --nettadresse https://hub.catenda.com
   ```

4. **Kontroller leverte brev, vedlegg, kommentarer og varsler etter sending:**

   ```bash
   node $S etter-levering --profil te --topic <topic-adresse>
   ```

   Med egen BH-bruker kjøres samme kommando med `--profil bh` (#1175 punkt 1).

Loggen og skjermbildene havner i `<tmp>/catenda-ui` (`--utdata` overstyrer, alltid utenfor repoet).
Skjermbildene inneholder prosjektdata og legges aldri i repoet eller et issue. Stopper et steg på en
velger, rett kandidatene i `VELGERE` øverst i `catenda-ui.mjs` ut fra `NN-feil.png`.

## 4. Bytte mellom TE og BH med én bruker underveis

Når TE har sendt påberopelse og krav og du vil svare som BH på den samme saken i testbasen, oppdater
`koe.catenda_contract_teams` i `koe_test_lokal_<hash>` og tøm `koe.app_membership_sync` slik at
serveren henter fersk medlemsliste ved neste lasting:

```sql
USE [koe_test_lokal_<hash>];
DELETE FROM koe.catenda_contract_teams WHERE internal_project_id = 'lokal-prove';
INSERT INTO koe.catenda_contract_teams (internal_project_id, team_id, contract_role) VALUES
  ('lokal-prove', '<bh-team-id>', 'BH'),
  ('lokal-prove', '<tomt-te-team-id>', 'TE');
DELETE FROM koe.app_membership_sync;
```

Last deretter saken på nytt i nettleseren — sesjonen er den samme, men rollen blir `BH`.

## 5. Rydd opp etter prøven

1. Stopp `ekte_innlogging.ts` med `Ctrl+C` (sletter testbasen og kjøretidsinnloggingen).
2. Stopp `ngrok`.
3. Stopp og slett SQL Server-containeren:

   ```bash
   scripts/testbase/docker_sqlserver.sh stopp
   ```
