---
name: utrulling
description: Sjekklisten for å rulle ut endringsmeldinger til Azure og for å gå tilbake når noe er galt. Hva som kontrolleres før, under og etter, hva som er endret når utrullingen stopper, når det holder å bytte versjon av løsningen, når basen også må gjenopprettes, og en øvelse i testmiljøet. Brukes av en økt eller en person før en utrulling startes, når en utrulling har stoppet eller løsningen feiler etter en, og når gjenopprettingen skal øves på.
---

# Utrulling og veien tilbake

Kommandoene står i [`infra/README.md`](../../../infra/README.md): utrullingen i «Utrulling og
skalering» og «Utrulling fra GitHub», resten i
[«Å gå tilbake»](../../../infra/README.md#å-gå-tilbake). En skyøkt har ikke tilgang til Azure.
Den kan gjøre stegene i git og GitHub, og en person gjør resten.

**Tre regler:**

- Feil i basen rettes aldri for hånd. Rett med en ny migrasjon, eller gjenopprett.
- Er du i tvil: stopp og noter klokka i UTC. En halvferdig utrulling kan vente.
- Skriv ikke navn på ressurser, ID-er eller saksdata i et issue eller en PR.

## Før

Start ikke før hver linje er i orden. Noter det som er merket **noter**.

| Steg | Det du skal se | Når du ikke ser det |
| --- | --- | --- |
| Les hvor langt tilbake basen kan gjenopprettes | En dato før i dag | Stopp. Du har ingen vei tilbake |
| Les bildene som kjører. **Noter** commiten og den aktive revisjonen | Samme commit på begge bildene | Stopp, og finn ut hva som kjører |
| List migrasjonene mellom den commiten og den nye. **Noter** antallet | Filene du venter | Feil commit. Finn den riktige |
| Se om jobben «Forrige versjon mot den nye basen» er grønn i hver PR som rulles ut | Ja: løsningen kan byttes tilbake alene | Nei: veien tilbake kan kreve at basen gjenopprettes, og innlogging og sending kan feile i noen minutter |
| Se etter filer som kan stoppe på data som finnes: `UNIQUE`, `CHECK`, `NOT NULL` og `THROW` utenfor prosedyrene. Lag en lesespørring for hver, og kjør den mot basen | Ingen treff | Rett opplysningene med driftsskriptet fra versjonen som kjører, før utrullingen |
| Finn PR-en som sist ble merget til `main` | Grønn CI på PR-en. CI kjører ikke på `main` etterpå | Vent til feilen er rettet |
| Les «Hva kan gå galt» og det som ikke er kontrollert, i PR-ene som rulles ut. **Noter** det som gjelder utrullingen | Du vet hva som kan stoppe eller vente, og hva som skal måles etterpå. «Det som gjelder neste utrulling» under er lest | Spør den som laget PR-en, eller oppdragsgiver |
| Si fra til dem som bruker løsningen | Ingen er inne, og ingen oppretter topics i Catenda | Vent |
| **Noter** klokka i UTC rett før du starter | Tidspunktet basen kan gjenopprettes til | Ikke start uten |

## Under

Loggen i GitHub er offentlig og viser ikke navn, ID-er eller feilmeldingen fra Azure. Sist i
steget står det hvor mange linjer som er holdt tilbake. Det er normalt.

| Rekkefølge i loggen | Når det ikke kommer |
| --- | --- |
| 1. «SUCCESS: Environment refresh completed» | Se «Når det stopper», rad 1 |
| 2. «Anvender migrasjonene fra» commiten du ruller ut | Rad 1 |
| 3. «Migreringen er fullført», med filene fra listen din og prosedyrene som er endret eller slettet | Rad 2 og 3. Ikke avbryt kjøringen mens basen migreres |
| 4. «Bygger koe-web» og «Bygger koe-server», eller «finnes». Dette tar noen minutter | Rad 4 |
| 5. «Creating/Updating resources» | Rad 5 |
| 6. «SUCCESS: Your application was provisioned», eller «There are no changes to provision» når alt var rullet ut | Rad 5 |

## Etter

| Steg | Det du skal se | Når du ikke ser det |
| --- | --- | --- |
| Les bildene som kjører | Den nye commiten på begge | Rad 5 |
| Les revisjonene | Bare den nye er aktiv. Den gamle svarer til den nye er klar | Rad 6 |
| Les de siste filene i historikken i basen | Den siste fila i listen din | Rad 3 |
| Åpne `/api/auth/session` uten å være logget inn | `401`. `/health` holder ikke, for den svarer `200` også når serveren er nede | Rad 6 |
| Logg inn | Prosjektene dine | Rad 7 |
| Åpne en sak som fantes før utrullingen | Tidslinjen og brevene | Rad 7 |
| Send et varsel i en prøvesak | Det står i tidslinjen, og kommer til Catenda | Rad 7 |

Etter den første reelle hendelsen sendes det ikke noe på prøve i en ekte sak.

## Det som gjelder neste utrulling

Et punkt fjernes når endringen er rullet ut og målt.

**De nye tilgangsreglene i basen
([#3387](https://github.com/khjohns/endringsmeldinger/pull/3387)):**

- **Lesing og sending venter mens basen migreres.** Lokalt med lite prosessorkraft tok det
  18–38 sekunder. En sending i det tidsrommet kan feile og må sendes på nytt, så rull ut når
  ingen bruker løsningen.
- **Løsningen kan ikke byttes tilbake alene.** Den forrige versjonen starter ikke mot basen
  etterpå. Gå tilbake etter punkt 2 i «Å gå tilbake».
- **Mål etterpå.** Tallene er bare målt lokalt. Den første sendingen og den første
  jobbhentingen etter utrullingen måles i Azure før andre bruker løsningen, og tiden skrives i
  [#3373](https://github.com/khjohns/endringsmeldinger/issues/3373). Lokalt med 0,1 kjerne tok
  de 12–15 og 3–4 sekunder. Stopper en av dem ved tidsgrensen, meld det der. Tidsgrensene heves
  ikke.

**HR-kopien og Entra-identitetene fjernes fra basen
([#3197](https://github.com/khjohns/endringsmeldinger/issues/3197)):**

- **Kjør denne spørringen i basen før utrullingen.** Den leser bare:

  ```sql
  SELECT COUNT(*) AS bare_entra
    FROM koe.app_identities e
   WHERE e.provider = N'entra'
     AND NOT EXISTS (SELECT 1 FROM koe.app_identities c
                      WHERE c.user_id = e.user_id AND c.provider = N'catenda');
  ```

  Er svaret 0, som ventet, gjelder ikke neste punkt.
- **Migreringen kan stoppe.** Er en bruker med bare en Entra-identitet vist til fra for eksempel
  en hendelse, stopper den med «En bruker med bare en Entra-identitet er vist til fra rader som
  skal bestå». Ingenting i fila er da anvendt. Meld det i #3197. Hvem brukeren er i Catenda, må
  avklares før neste forsøk.
- **Data slettes, og det kan bare angres ved å gjenopprette basen.** HR-kopien, rollene,
  stillingstitlene, de godkjente Entra-tenantene og Entra-identitetene er borte etterpå. En
  bruker som bare har en Entra-identitet, og som ingenting viser til, slettes også. Brukere med en
  Entra-identitet logges ut. Sakene, brevene og tilgangsloggen står.
- **Løsningen kan ikke byttes tilbake alene.** Den forrige versjonen starter ikke mot basen
  etterpå. Gå tilbake etter punkt 2 i «Å gå tilbake».
- **Se etter etterpå:** innloggingen med Catenda virker, og navnet ditt står på en sak du har
  skrevet i før.
- **Rydd etterpå:** `ENTRA_CLIENT_ID`, `ENTRA_AUTHORITY` og `HR_TENANT_ID` i GitHub-miljøet og
  `entra-client-secret` i Key Vault brukes ikke lenger, og kan slettes hvis de finnes.

**E-posten til brukerne fjernes fra basen
([#3372](https://github.com/khjohns/endringsmeldinger/issues/3372)):**

- **Kjør denne spørringen i basen før utrullingen.** Den leser bare:

  ```sql
  SELECT COUNT(*) AS uten_navn FROM koe.app_users WHERE LEN(name) = 0;
  ```

  Brukerne den teller, har etterpå bare Catenda-ID-en å kjennes igjen på til Catenda oppgir
  navnet ved neste innlogging eller synkronisering. Det stopper ikke utrullingen. Er tallet
  høyt, kontroller navnene i Catenda først.
- **Data slettes, og det kan bare angres ved å gjenopprette basen.** E-posten i `koe.app_users`
  og kopien i `koe.app_project_memberships` er borte etterpå. Brukerne, navnene, medlemskapene,
  sakene, brevene og kontaktopplysningene for partene står. Sikkerhetskopiene fra før
  utrullingen har e-posten til de er utløpt.
- **Ingen må opprette saker i Catenda mens det rulles ut.** Fra basen er migrert til den nye
  versjonen kjører, sender den gamle fortsatt e-posten, og basen avviser kallet. En ny topic fra
  det tidsrommet blir aldri en sak i løsningen, og Catenda viser ingen feil. Innlogging feiler
  også så lenge. Endringen stopper ikke dem som alt er logget inn.
- **Kjør denne spørringen når den nye versjonen kjører**, med tidspunktet utrullingen startet, i
  UTC. Den leser bare:

  ```sql
  SELECT h.mottatt, h.hendelsestype, JSON_VALUE(h.kropp, '$.issue.id') AS topic
    FROM koe.innkommende_behandling b
    JOIN koe.innkommende_hendelse h ON h.id = b.innkommende_hendelse_id
   WHERE b.utfall = N'feilet' AND b.behandlet >= '<ÅÅÅÅ-MM-DDTTT:MM:SS>';
  ```

  Er en topic med `issue.created` i svaret, må totalentreprenøren opprette den på nytt i Catenda.
- **Løsningen kan ikke byttes tilbake alene.** Den forrige versjonen starter ikke mot basen
  etterpå. Gå tilbake etter punkt 2 i «Å gå tilbake».
- **Se etter etterpå:** logg ut og inn igjen, og se at navnet ditt står i topplinja.

**Hendelser fra Catenda prøves igjen
([#3407](https://github.com/khjohns/endringsmeldinger/issues/3407)):**

- Når den er rullet ut, strykes «og ingen oppretter topics i Catenda» i «Før». Fram til da gjelder
  rådet.

## En topic som ikke ble en sak

Gjelder når #3407 er rullet ut. Feiler behandlingen av en topic uventet, også fordi basen er
migrert før den nye versjonen kjører, prøver løsningen igjen i om lag 17 timer. Etter en utrulling
kommer saken av seg selv, senest en time etter at den nye versjonen kjører.

Varer feilen lenger, får hendelsen utfallet `feilet` og en feil i loggen, og topicen en kommentar
om at saken ikke er opprettet. Denne spørringen finner
dem som ikke er startet på nytt. Den leser bare:

```sql
SELECT h.id, h.mottatt, h.hendelsestype, JSON_VALUE(h.kropp, '$.issue.id') AS topic
  FROM koe.innkommende_behandling b
  JOIN koe.innkommende_hendelse h ON h.id = b.innkommende_hendelse_id
 WHERE b.utfall = N'feilet'
   AND NOT EXISTS (SELECT 1 FROM koe.innkommende_hendelse n
                    WHERE n.opprinnelig_id = ISNULL(h.opprinnelig_id, h.id) AND n.id > h.id);
```

1. Rett årsaken først. Loggen har `innkommende_hendelse_id` og feilen.
2. Se om totalentreprenøren har opprettet saken på nytt. Da startes ikke hendelsen, for det gir to
   saker.
3. Kjør `EXEC koe_api.start_innkommende_paa_nytt @innkommende_hendelse_id = <id>;` som eieren av
   basen. Det blir høyst én sak for topicen, også når den første behandlingen rakk å lagre den.

## Når det stopper

| Nr. | Hvor det stoppet | Hva som er endret | Hva du gjør |
| --- | --- | --- | --- |
| 1 | Før migreringen: innlogging, en variabel, `BILDETAG` eller feil base | Ingenting | Rett oppsettet, og start på nytt |
| 2 | Migreringen sier «er anvendt, men finnes ikke i mappa» eller «er endret» | Ingenting | Du ruller ut feil commit. Finn den riktige |
| 3 | Migreringen stoppet | Ingenting, når det står «Ingenting er lagret». Den gamle versjonen kjører som før. `feilet_fil` er fila den stoppet på | Et brudd i forbindelsen, eller «Svaret på COMMIT gikk tapt»: start på nytt. Det som er lagret, hoppes over. Data som ikke passer: rett årsaken, og start på nytt. «Er lagret uten historikkraden»: gjenopprett basen, rett fila, og start på nytt |
| 4 | Byggingen av bildene | Alle filene er anvendt. Den gamle versjonen kjører | Start på nytt. Filene som er anvendt, hoppes over |
| 5 | Bicep | Som rad 4 | Start på nytt. Feiler det igjen, les feilen i Azure, under «Deployments» i ressursgruppen |
| 6 | Den nye versjonen starter ikke | Alle filene er anvendt | Les loggen fra serveren. «Serveren kan ikke bruke basen» har grunnen under `hindringer`. Rett på `main` og rull ut, eller gå tilbake |
| 7 | Den nye versjonen kjører, men gjør feil | Alle filene er anvendt, og nye hendelser kan være skrevet | Rett på `main` og rull ut. Skriver den feil i basen, stopp løsningen og gå tilbake |

## Å gå tilbake

Å rette feilen på `main` og rulle ut på nytt er førstevalget. Gå tilbake når det haster mer
enn rettingen tar, eller når det som er skrevet i basen, er feil.

1. **Var jobben «Forrige versjon mot den nye basen» grønn i PR-ene som ble rullet ut?**
   Bytt tilbake til versjonen som kjørte rett før, aldri en eldre. En eldre versjon er ikke prøvd
   mot basen. Den kan likevel starte, og feile for eksempel ved innlogging, når en av
   utrullingene etter den var uten en ny migrasjon. Basen blir stående, og ingen hendelser
   går tapt. En sak med en ny type hendelse kan vises som ikke forstått. Start «Utrulling til
   Azure» på `main` med commiten du noterte, i feltet `commit`
   ([grensene for feltet](../../../infra/README.md#bytte-tilbake-til-den-forrige-versjonen-av-løsningen)).
2. **Ellers:** gjenopprett basen til tidspunktet du noterte, og start den forrige versjonen.
   Alt som er skrevet etter tidspunktet, forsvinner fra løsningen.
3. Gå gjennom «Etter» med den forrige commiten.
4. **Neste utrulling etter at en ble rullet tilbake, eller stoppet etter migreringen:** Se om den
   har en ny migrasjon. Har den det, kan ikke versjonen som kjører, starte på nytt når basen er
   migrert, og du kan ikke gå tilbake til den. Kan den stoppede commiten rulles ut på nytt, gjør
   det først. Ellers rull ut når ingen bruker løsningen, og rett en ny feil på `main`.
5. Behold basen med feilen til årsaken er funnet. Den koster som en vanlig base til den slettes.

En jobb som sto i kø ved tidspunktet, og som ble levert etterpå, står i kø igjen i den
gjenopprettede basen. Se etter dobbel levering i Catenda.

## Etter den første reelle hendelsen

- Den forrige versjonen skal virke mot den nye basen
  ([DL-U16](../../../docs/plans/vedtak.md#dl-u16)). Punkt 1 over er da veien tilbake.
- **En gjenoppretting kan slette brev partene har sendt.** Catenda og e-posten har dem fortsatt,
  og brevene gjelder mellom partene uansett hva løsningen viser.
- **Oppdragsgiver avgjør om basen gjenopprettes**, etter å ha sett hvilke brev som går tapt
  (#3358). Drift stopper løsningen med en gang, men gjenoppretter ikke på egen hånd. Partene i
  hver berørt kontrakt får vite hvilke brev som mangler, og at de fortsatt gjelder. Hvem som er
  stedfortreder for oppdragsgiver, er ikke bestemt.
- Basen med feilen slettes ikke. Den er det eneste stedet i løsningen som har brevene.
- **Lag listen over brevene som går tapt**, når løsningen er stoppet og før basen gjenopprettes.
  Kjør [spørringen](../../../infra/README.md#brevene-som-går-tapt) mot basen med feilen, med
  tidspunktet basen skal gjenopprettes til. Den endrer ingenting, og virker også når basen har
  byttet navn.
- Se først på brevene som er merket «ikke levert». De kan mangle i Catenda, og da finnes de bare i
  basen med feilen.
- Interne notater, utkast, vedlegg som ikke er sendt, og svar til godkjenning går også tapt, men
  står ikke i listen.

## Øvelse i testmiljøet

Øvelsen tar om lag en halv time og rører ikke basen som er i bruk. Oppdragsgiver kjører den.
Den er ikke kjørt ennå. Øv samme dag som en utrulling med migrasjoner, mens ingen bruker
løsningen. Da viser den siste fila i kopien at tidspunktet ble lest som UTC.

| Steg | Det du skal se | Når du ikke ser det |
| --- | --- | --- |
| Kjør de tre spørringene mot basen, og **noter** svarene | Siste fil, antall rader og brukeren til løsningen | Du er ikke logget inn som databaseeieren |
| **Noter** et tidspunkt i UTC som er 15–45 minutter etter at utrullingen var ferdig | Det er minst et kvarter siden | Vent |
| Lag en kopi til det tidspunktet. **Noter** hvor lang tid det tar | En ny base med navnet du ga den | Er tidspunktet for nytt, vent noen minutter og prøv igjen |
| Kjør de tre spørringene mot kopien | De samme svarene | Mangler de nyeste filene, ble tidspunktet ikke lest som UTC. Skriv hva som er ulikt. Kopien kan ikke brukes før det er forklart |
| Slett kopien. Les navnet to ganger | Bare den vanlige basen står igjen | Kopien koster penger til den er slettet |

Skriv datoen og tiden gjenopprettingen tok, i tabellen under.

## Hva som er prøvd

| Del | Status |
| --- | --- |
| Migreringen og serveren godtar en base som er én utrulling foran, og avviser en som er to foran | Prøvd i testbasen i skyøkta 24.12.2026 |
| Den gamle versjonen starter mot en base på sin egen versjon | Prøvd i testbasen i skyøkta 23.12.2026 |
| Utrulling fra GitHub | Kjørt i testmiljøet 21.12.2026 |
| Loggen uten navn og ID-er | Prøvd med oppdiktede verdier 23.12.2026. Ikke kjørt i GitHub |
| Gjenoppretting til en kopi | Ikke prøvd |
| Listen over brevene som går tapt | Prøvd i testbasen i skyøkta 24.12.2026, også med et nytt navn på basen. Ikke kjørt i Azure |
| Å stoppe løsningen, bytte navn på basene og starte igjen | Ikke prøvd. Øvelsen dekker det ikke |
| Å rulle ut en eldre commit fra GitHub, med feltet `commit` | Stegene er prøvd i skyøkta 23.12.2026 mot testbasen, uten Azure. Ikke kjørt i GitHub eller i testmiljøet |
| Å rulle ut en eldre commit fra en egen maskin | Ikke prøvd |
| Påstandene om Azure | Kontrollert mot utdrag fra dokumentasjonen. Sidene er ikke lest i sin helhet |
