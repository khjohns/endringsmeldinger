# Token-broker for Catenda

Brokeren lar skyøkta bruke Catenda-integrasjonen uten at Catendas klienthemmelighet
eller tokenet fra Catenda kommer inn i økta (#806). Den holder integrasjonens
klient-ID og hemmelighet og henter tokenet selv. Den videresender bare kall
som står i tillatelseslisten i `broker.ts`, avgrenset til ett Catenda-prosjekt og
ett topic board. Unntaket er `GET /v2/user`, som bare gir brukeren tokenet tilhører,
altså integrasjonen selv. Økta får en brokernøkkel, som kan byttes uten å røre Catenda.

Innloggingen med `authorization_code` går ikke gjennom brokeren (#715).

**Ansvarlig:** repoeieren (khjohns). Tillatelseslisten følger Catenda-kallene i
`docs/datamodell/dataflyt.toml`, og `dataflyt.test.ts` er rød for et kall der
som listen avviser og som ikke står blant unntakene (#1200). Får integrasjonen et
nytt kall, må det inn i `TILLATT` og i `broker.test.ts`. Slettingen av topics, dokumentreferanser og items
er bare for live-testene, som rydder etter seg. Appen sletter ingen av dem, så de
står ikke i `dataflyt.toml`.

## Slettingen

Testprosjektet er delt, så sletting skal aldri treffe andres filer eller topics. Live-testene
navngir alt de oppretter med prefikset `koe-livetest-` (`LIVETESTPREFIKS` i `broker.ts`).
Før en sletting slår brokeren opp ressursen med Catenda-tokenet og sletter bare når:

- et item har `name` som begynner med prefikset, og `parentId` er `CATENDA_MAPPE_ID`
- en topic har `title` som begynner med prefikset
- en dokumentreferanse står i lista over referanser på en topic der `title` begynner
  med prefikset

Ellers svarer brokeren 403 uten å slette. Gir oppslaget noe annet enn 200, får økta
Catendas svar, og ingenting slettes. Et kall med query eller `Bimsync-Params` avvises.

En PUT på en topic tolkes strengt som et JSON-objekt i UTF-8 og sendes til Catenda i
kanonisk form (`JSON.stringify` av det som ble tolket, med `Content-Type: application/json`).
En kropp som ikke er et JSON-objekt, er i et annet tegnsett, begynner med BOM, er større enn
64 KiB eller har mer enn 32 nivåer av objekter og lister, avvises. Kroppen leses ikke
lenger enn til den biten som går over grensen.
Kan en nøkkel eller streng i kroppen bli prefikset, må topicen ha prefikset fra før.
Strengen sammenlignes med `koelivetest` bare på bokstaver og sifre, etter at prosentkoding,
tallentiteter og tagger er dekodet eller fjernet, med NFKC og små bokstaver. Hver form
underveis sammenlignes, i den rekkefølgen brokeren dekoder: NFKC, prosentkoding,
tallentiteter, så tagger fra en «<» til neste «>». Det
hindrer at en økt gir en annens topic prefikset og så sletter den.

## Boardene, typene og statusene

Driftsskriptet `server/registrering.ts` setter opp typene og statusene i et topic board
(C18, #3050). Brokeren slipper gjennom:

- GET på `extensions/types` og `extensions/statuses` på det faste testboardet
- GET `/opencde/bcf/3.0/projects` bare med query `?bimsync_project_id=` lik testprosjektet i
  kanonisk form, og ingen annen query eller `Bimsync-Params`
- POST `/opencde/bcf/3.0/projects` bare når kroppen er et JSON-objekt med bare `name`, som
  begynner med prefikset, og `bimsync_project_id` lik testprosjektet i kanonisk form. Kroppen
  tolkes og sendes i kanonisk form, som ved en PUT på en topic.
- GET på boardet, GET, POST og DELETE på `extensions/types` og GET, POST, PUT og DELETE på
  `extensions/statuses` på et annet board enn det faste. Før kallet slår brokeren opp boardet
  (`GET /opencde/bcf/3.0/projects/{id}`) og sender bare når `name` begynner med prefikset og
  `bimsync_project_id` er testprosjektet. Det faste testboardet er delt, så skriving der avvises.

Mappen `CATENDA_MAPPE_ID` skal bare brukes av live-testene. En undermappe med prefiks
rett under den kan slettes, og Catenda sletter da innholdet med.

### Hva brokeren ikke hindrer

- PUT og DELETE på `related_topics` kontrolleres ikke mot prefiks. En økt kan endre
  koblinger på andres topics på testboardet. Koblinger kan settes tilbake, men ingenting
  varsler om endringen. Vurderes på nytt når relasjonene flyttes til TS (FK, #902).
- `GET /v2/user` gir integrasjonens egen identitet (ID, brukernavn, e-post), utenfor
  avgrensningen til prosjektet.
- Kommentarene kontrolleres ikke mot prefiks. En økt kan lese kommentarene på andres
  topics på testboardet, og skrive kommentarer der. Brokeren har ingen sletting av
  kommentarer, så en kommentar på en annens topic blir liggende.
- Kontrollen av PUT på en topic forutsetter at Catenda lagrer tittelen slik den ble sendt,
  bortsett fra det kontrollen selv dekoder og normaliserer. Fjerner Catenda andre tegn eller
  dekoder andre former, kan en økt likevel gi en annens topic prefikset. Eksempler som ikke
  fanges: navngitte entiteter (`&kopf;`), ugyldige UTF-8-bytes blandet med gyldige i
  prosentkoding, en tagg med «>» i et attributt (`koe-<a title="x>y">livetest`), og former
  som bare oppstår når tagger fjernes før entiteter dekodes (`koe-&#60;live<b>test>`).
- Catenda-API-et har ingen sletting av et board. Live-testen gjenbruker derfor ett board,
  `koe-livetest-board`, og oppretter det bare når det mangler. En økt kan likevel opprette
  boards med prefikset i testprosjektet, og de blir liggende.
- Typene og statusene på et board med prefikset kontrolleres ikke mot prefiks. En økt kan
  endre dem på en annen økts board med prefikset.
- Oppslaget og slettingen er to kall. Flyttes et item ut av testmappen eller får en
  topic ny tittel mellom dem, slettes ressursen likevel.

## Hemmelighetene

| Navn | Innhold |
| --- | --- |
| `BROKERNOKKEL` | Nøkkelen økta bruker. Lag den med `openssl rand -hex 32` |
| `CATENDA_CLIENT_ID`, `CATENDA_CLIENT_SECRET` | Integrasjonens nøkkel i Catenda |
| `CATENDA_PROSJEKT_ID` | Testprosjektets ID i `/v2/projects/…` |
| `CATENDA_TOPIC_BOARD_ID` | Testprosjektets topic board i `/opencde/bcf/3.0/projects/…` |
| `CATENDA_BIBLIOTEK_ID` | Biblioteket live-testene sletter items i, samme verdi som `CATENDA_LIBRARY_ID` i skymiljøet |
| `CATENDA_MAPPE_ID` | Mappen i biblioteket der live-testene sletter items, samme verdi som `CATENDA_FOLDER_ID` i skymiljøet |

Mangler `CATENDA_BIBLIOTEK_ID` eller `CATENDA_MAPPE_ID`, avvises sletting av items,
og ingenting annet endres. Prefikset er en konstant i koden, ikke en hemmelighet.

Settes fra egen maskin, aldri fra en skyøkt. Verdiene skrives ikke i issues,
PR-er eller chat.

## Utrulling

Brokeren rulles ut med `rull-ut.sh`, fra egen maskin:

```bash
npx wrangler@4.147.0 login
verktoy/catenda-broker/rull-ut.sh
```

Skriptet ruller bare ut en commit som er på `origin/main`, fra et rent
arbeidstre. Det viser diffen i brokeren siden forrige utrulling fra samme
maskin, og ruller ut først når du skriver «ja». Commiten står på utrullingen i
Cloudflare (`--tag` og `--message`) og i
`~/.local/state/catenda-broker/sist-utrullet`.

Hemmelighetene settes i `verktoy/catenda-broker/` med
`npx wrangler@4.147.0 secret put <NAVN>`, én gang per hemmelighet i tabellen. Etter utrullingen settes
dette i skymiljøet:

- `CATENDA_GRUNNADRESSE`: brokerens https-adresse
- `CATENDA_CLIENT_SECRET`: brokernøkkelen

Brokerens vert må også stå under *Allowed domains*. Den ekte hemmeligheten
fjernes fra miljøet og roteres i Catenda.

## Vern mot endringer

Brokerens grenser står og faller med koden som er rullet ut, og med
Cloudflare-kontoen. Repoet ruller ikke ut noe av seg selv.

- **Brokervakten** (`.claude/hooks/brokervakt.mjs`) avviser i alle Claude-økter
  skriving i denne mappa, i `.claude/settings*.json` og i vakten selv. Den
  avviser også Bash-kommandoer som nevner brokeren, `wrangler` eller
  hookoppsettet. Unntatt er en kommando der hvert ledd er et lesende program i `LESENDE`
  i vakten, uten omdirigering, utvidelse eller underskall (#1764). Skal en økt endre brokeren, start den med `BROKERVAKT_AV=1` i
  miljøet. Vakten leser miljøet til Claude, ikke til kommandoen, så en agent
  kan ikke låse den opp med `BROKERVAKT_AV=1 <kommando>`.
- Vakten er et vern mot uhell, ikke en sikkerhetsgrense. Den kjenner igjen
  navnene, så en kommando som setter sammen stien eller endrer filer via
  `git checkout`, slipper forbi. Et menneske eller en agent utenfor Claude
  Code stoppes ikke.
- **Sperren som virker, er utrullingen.** Ingen endring når Cloudflare før du
  har sett diffen i `rull-ut.sh` og skrevet «ja». Legg aldri en
  Cloudflare-nøkkel i skymiljøet.

## Kontroll

`npx vitest run verktoy` prøver tokenkallet, nøkkelkontrollen,
tillatelseslisten og videresendingen mot en fetch-dobbel. Det testene ikke
prøver: at Catenda godtar de videresendte kallene, og at verten er tillatt
fra skyøkta. Det prøves fra skyøkta etter utrullingen.

Brokerens egne avvisninger har en kropp, så de skilles fra Catendas 401 og 403:
`{"feil": "brokernoekkel"}` (401) betyr at brokernøkkelen mangler eller er feil, og
`{"feil": "broker_avviste"}` (403) at kallet ikke står i tillatelseslisten, eller at
ressursen som skulle slettes, ikke oppfyller kravene under «Slettingen».

En 502 fra brokeren har en kropp som sier hvilket steg som feilet:
`{"feil": "tokenkall", "status": 401}` betyr at Catenda avviste brokerens
tokenkall, oftest feil `CATENDA_CLIENT_ID` eller `CATENDA_CLIENT_SECRET` i
brokeren. Statusen er 0 når Catenda ikke svarte. `{"feil": "catenda_svarte_ikke"}`
gjelder selve kallet. Kroppen har aldri med hemmeligheter eller Catendas svar. Bare statuskodene
skrives ut.
