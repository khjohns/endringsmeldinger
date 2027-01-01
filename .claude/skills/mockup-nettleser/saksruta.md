# Den ekte saksruta i nettleseren

Del av [skillen `mockup-nettleser`](SKILL.md).

## Den ekte saksruta

Den ekte saksruta `/{prosjekt}/{sak}` mot TS-serveren og testbasen i SQL Server ([DL-U1](../../../docs/plans/vedtak.md#dl-u1)) kreves
for en diff i saksvisningen, etter leveranseskillen, «Review og funn». Den kjøres med:

```bash
node .claude/skills/mockup-nettleser/saksrute.ts [--utdata /tmp/saksrute-skjermbilder] \
  [--forlop <ID> [--til <kontrollpunkt>] | --testsak <navn>] [--spor <spor>] [--feil] [--klokke] [--stanset] [--rapport] [--godkjenning] [--behold]
```

Med `--rapport` skrives eksempelprosjektet for rapporten (BF-53) i testbasen, og bare rapportsiden
kjøres (`rapportside.ts`, #3101): begge parter leser de samme tallene, siden prøves på 1440, 800 og
390 px i lys og mørk modus med axe og uten vannrett rulling, og Excel-fila lastes ned.

Et svar fra byggherren går alltid gjennom en godkjenner i byggherrens team, som er logget inn for seg
(GFK-U34, #3533). Skriptet sender svaret direkte først. Når serveren svarer 409 `SVARET_MAA_GODKJENNES`,
legger byggherren det fram med kallet skjemaet bruker, og godkjenneren åpner det fra køen og sender det i
nettleseren. Innlegget, forespørselen og endringsordren sendes direkte.

Med `--godkjenning` vises hele forløpet i BF-56, på 1440 og 390 px, med axe i lys og mørk modus og uten
vannrett rulling. Bruk `--forlop BF-04 --godkjenning`, som har et avslag og et subsidiært beløp:

- Byggherren skriver hvert svar i skjemaet og legger det fram fra brevkontrollen (`framleggingside.ts`).
  Skriptet kan fylle ut et avslag på forholdet og et subsidiært beløp, og stopper ved et annet svar.
- Saksbehandleren og en kollega i et annet team på byggherrens side leser brevet uten å kunne godkjenne det
  (GFK-U48).
- Det første svaret tas tilbake og returneres én gang. Godkjenneren leser og sender hvert svar
  (`godkjenningside.ts`).
- Totalentreprenøren leser det første svaret med begge underskriverne, og har ikke svaret i saken før det
  er godkjent.

Testsaken `fullmakten-endret` viser et svar der fullmakten endres mens det venter (U-27).

De hele forløpene i den nye kjernen står i [`forloepene.ts`](forloepene.ts): `forloepet-avslaget`,
`forloepet-varselet-i-e-post` og `forloepet-frafallet` (#3524, #3529). Partene og godkjenneren gjør alt i
nettleseren, fra skjemaet for ny sak. `kall` sender en kommando rett til serveren, så en avvisning er prøvd
der også når skjemaet ikke tilbyr handlingen. Stopper en kjøring, ligger sidene i
`stoppet-*.png` og som tekst i `stoppet-*.txt`, og loggen fra serveren og Vite i `stoppet-logg-*.txt`.

Skriptet trenger `KOE_SQLSERVER_TILKOBLING`, som oppstartshooken setter, og port 5173
og 8090 ledige. Det tar 1–2 minutter, og rydder basen, innloggingen og prosessene
etterpå. Det skriver hvert kall med status og svar og stopper med exit 1 når et svar
ikke er det forventede:

1. Lager en migrert testbase og registrerer ett prosjekt med Catenda-kobling,
   board og kontraktsteam for TE og BH (to for BH), med `settInn` som `lagOppsett` i
   `server/tester/testbase.ts`. Det er det `server/registrering.ts` gjør i drift.
   Kontraktsfristene i `FRISTTABELLEN` i `kjerne/tester/kjoerer.ts` settes med
   `koe_drift.sett_kontraktsfrist`, i rekkefølgen som gir dem samme ID som i
   kjøringen i minnet, så et forløp med fristkrav (BF-45) kjører (#2299).
   Brukere, medlemskap og sesjoner lages ikke: innloggingen lager dem.
2. Starter en falsk Catenda på 127.0.0.1 med en TE- og en BH-bruker, hver i sitt
   team, en godkjenner i teamet til BH-brukeren og en kollega i et annet team hos BH.
   Den svarer på OAuth (`/oauth2/authorize`, `/oauth2/token`), `/v2/user`,
   `/v2/projects`, medlemslisten, teammedlemmene og topicen jobbkjøreren lager, og
   på leveringen av brev: biblioteket (søk og opplasting), kommentarene og
   dokumentreferansene på topicen, med alt i minnet (#1221, #3128).
   Et annet kall skrives som «falsk Catenda: ukjent kall» og får 404, og kjøringen
   ender med exit 1.
3. Starter TS-serveren (`server/start.ts`) med en egen innlogging i rollen
   `koe_runtime`, som oppstartskontrollen krever, og `APP_ENV=development`.
   Innloggingen er ekte: ingen `DISABLE_AUTH`, og sesjonen, CSRF-tokenet,
   prosjekttilgangen og kontraktsrollen avgjøres av serveren. De ekte `CATENDA_*`-variablene
   i skyøkta fjernes fra miljøet, så ingenting når Catenda.
   Så starter `vite dev` på 5173, som `AUTH_FRONTEND_URL` og proxyen forutsetter.
4. Logger inn TE, BH og godkjenneren i hver sin nettleserkontekst gjennom
   `/api/auth/catenda/login`. Den falske Catenda velger brukeren etter cookien
   `bruker=te|bh|godkjenner|kollega` på sin egen adresse.
5. Oppretter saken som TE med `POST /api/kjerne/saker` fra siden (201), prøver
   kallet uten CSRF-token (403) og som BH (400 `FEIL_PART` fra kjernen: registeret
   slipper begge sider gjennom, og kjernen avviser), og leser saken med `GET` som
   begge (200, med `part` fra sesjonen).
6. Med `--forlop` sender skriptet stegene i [brukerforløpet](../../../docs/domenetabell/brukerforlop/README.md),
   til kontrollpunktet i `--til` eller til siste steg (#1330). Saken får forløpets tittel.
   Kjøreren i `kjerne/tester/kjoerer.ts` lager kommandoen og den låste teksten mot journalen
   fra `GET`, og sender den med `brevtekst` og `expected_version` til
   `POST /api/kjerne/saker/{sak}/kommandoer` fra siden til parten som handler (201).
   Et svar fra BH går gjennom godkjenneren.
   Serveren avviser en annen tekst (LV-U2). Kontrollene ved hvert kontrollpunkt leses av
   journalen serveren gir tilbake, så samme forløp er prøvd i minnet, mot testbasen og
   gjennom serveren. Et forløp kjøres her bare når `visninger` i forløpsfila har
   `saksruta`. Skriptet venter til jobbkjøreren har levert alle brevene til den falske Catenda.
   Har forløpet `utgangspunkt.opprettes` (BF-05, KT-U11), oppretter ikke skriptet saken med
   `POST`. TE fyller ut og sender det første steget i skjemaet på `/{prosjekt}/ny` i
   nettleseren, og skriptet tar `ny-sak-skjema.png`, `ny-sak-brev.png` og `ny-sak-sendt.png`,
   kontrollerer at TE kommer til saken med kvitteringen, og at påberopelsen i journalen har
   feltene TE fylte ut. Til slutt avbryter TE et nytt skjema og kommer til sakslisten
   (`ny-sak-avbrutt.png`).
   Med `--testsak` sender skriptet stegene i en testsak fra
   [`testsaker.ts`](testsaker.ts) på samme måte, med kjøreren og gjennom kommandoruta, uten
   kontrollpunkter (#2349). Saken får testsakens tittel, og skjermbildene åpner sporet i `spor`
   når `--spor` ikke er gitt. Har testsaken `iNettleseren`, drives siden videre etter
   skjermbildene i punkt 7, for eksempel et svarskjema som ikke sendes. Et svar fra BH sendes med
   `sendSvaret`, som legger det fram fra brevkontrollen og lar godkjenneren sende det. `testsaker.test.ts`
   kjører stegene i minnet, så en testsak kjernen avviser, feiler i testene.
7. Tar skjermbildene `saksrute-te.png` og `saksrute-bh.png` av saksruta ved 1440 × 900, med
   `--spor` av siden for sporet (`?spor=vederlag`),
   `saksrute-te-390.png` og `saksrute-bh-390.png` ved 390 × 844 og `saksliste-te.png` av
   sakslisten. Klipper en beholder i saksruta eller sakslisten innhold brukeren ikke kan rulle
   til (`overflow-y` `hidden` eller `clip`, over 100 px høy), stopper skriptet med exit 1 og
   navngir beholderen (#1630).
8. Med `--feil` (krever et kontrollpunkt der TE kan godta BHs svar på vederlagskravet, som
   `--forlop BF-01 --til te-har-mottatt-svaret`) framkaller skriptet feiltilstandene ved
   sendingen i Varden (#1215, #1676). TE åpner vederlagssporet, velger «Godta svaret» og
   krysser av i brevkontrollen, og `page.route` på `**/api/kjerne/saker/{sak}/kommandoer`
   svarer på `POST` i stedet for serveren: 409 `VERSJONSKONFLIKT`, 403 `FORBIDDEN`, 500
   `INTERNAL_ERROR`, 503 `CONTRACT_ACCESS_UNAVAILABLE` (DL-U21), og et avbrudd (`route.abort`),
   som er et usikkert utfall. Kroppene har
   formen serveren gir. `GET` går til serveren, så en ny innlasting etter 409 er ekte.
   Aksepten er valgt fordi den sendes gjennom brevkontrollen, som alle brevene i Varden
   bruker, uten et skjema med felt foran. Skriptet skriver teksten i `role="alert"` og tar
   `feil-409.png`, `feil-403.png`, `feil-500.png`, `feil-503-teamene.png` og `feil-avbrutt.png`, med meldingen rullet
   inn i bildet. Det stopper med exit 1 hvis skjemaet ikke sender, eller ikke viser den
   forventede meldingen i `role="alert"`.
9. Et forløp med steget `tiden_gaar` (BF-46) får akseptfristen den siste hverdagen før i dag,
   og stegene før `tiden_gaar` dateres 14 dager før den (G-2 i
   [BF-46](../../../docs/domenetabell/brukerforlop/BF-46.md)). Kjøreren vurderer dem med kjernen,
   og skriptet skriver radene tilbakedatert i `koe.hendelse` med eieren av testbasen, med
   aktøren, prosjektet, siden og teamet i transaksjonskonteksten (G-3). Stegene etter
   `tiden_gaar` går gjennom serveren som i punkt 6. De tilbakedaterte radene har ingen
   leveringsoppdrag, og de beviser ikke aktørstemplingen og tilgangen (G-9). Saken er opprettet
   gjennom serveren med dagens tidspunkt, så `sak_opprettet` er datert etter brevene i den. Med `--klokke`
   (krever et slikt forløp og `--til`, som `--forlop BF-46 --til te-etter-akseptfristen`)
   settes nettleserens klokke til akseptfristen (`page.clock`) mens basen er etter den. TE godtar
   svaret på fristkravet, og skriptet krever at brevkontrollen sier at aksepten er sendt etter
   akseptfristen, at sendingen gir 201, og at journalen har den samme teksten (U-5, #2319). Det
   tar `klokke-brevkontroll.png` og `klokke-sendt.png`.

10. Med `--stanset` avviser den falske Catenda opplastingen til biblioteket med 400, så
    jobbkjøreren parkerer hver levering. Skriptet venter til alle brevene er stanset, og
    skjermbildene viser den stansede leveringen i tråden (LV-U16, #1046). Kan TE godta et svar
    ved kontrollpunktet, som `--forlop BF-01 --til te-har-mottatt-svaret`, sender TE aksepten i
    nettleseren og skriptet tar `stanset-kvittering.png`, og `stanset-traaden.png` når også
    aksepten er stanset.

Med `--behold` står alt og kjører til Ctrl+C, så du kan drive siden selv, for eksempel
med et eget Playwright-skript. Send aldri rett i tabellene; unntaket er de tilbakedaterte radene i punkt 9. Slik drives skjemaene videre:

1. Start med `--forlop` og `--til` for det saken skal ha før skjemaet du vil vise, eller med
   `--testsak` når ingen forløp når tilstanden (under). Med `--behold`
   skriver skriptet adressen til saksruta, og du kan se den selv.
2. Det skjermbildet skal vise i et skjema som ikke sendes, drives i `iNettleseren` i
   testsaken, med sidene `te` og `bh`. Lag ikke en kopi av `saksrute.ts`.
3. Det skjermbildet ikke skal vise, hører hjemme i forløpet. Formen på hver handling står
   i `kommandoFor` i `kjerne/tester/klient.ts`. Kjernen avviser en kommando som ikke passer
   saken, og meldingen sier hvorfor.
4. Det skjermbildet skal vise, drives i skjemaet: fyll ut, «Se brevet før sending»,
   avkrysningen og «Send til byggherren», eller framleggingen for BHs svar. Ta bildet før og
   etter sendingen. Vent på teksten i siden, ikke på en fast tid.

**Testsak eller forløp.** Et forløp i `docs/domenetabell/brukerforlop/` er en brukerhistorie
fra designsløyfa og teller i dekningen. Er tilstanden en del av en brukerhistorie, prøves den i
forløpet, og et forløp som mangler steg, utvides der. Trengs tilstanden bare for å prøve en
endring i nettleseren, for eksempel flere kravposter, flere lag eller en kombinasjon ingen
brukerhistorie har, skrives en testsak i `testsaker.ts`. Den teller ikke i dekningen, og PR-en
skriver «prøvd med testsaken X», ikke «prøvd i BF-xx». Viser en testsak seg å være en
brukerhistorie, går den til designsløyfa og blir et forløp der. En testsak løser ikke ekstern
tilstand (vedlegg i Catenda, leveringen) eller tid som går ut over `--klokke`.

Det skriptet ikke dekker:

- Ekte Catenda: OAuth-flyten, medlemslistene og teamene er den falske leverandørens
  svar, så de prøver serverens tolkning, ikke Catendas. Kontraktstestene mot ekte
  Catenda står i [miljø-skillen](../miljo/SKILL.md).
- Webhooken, og levering av brev og vedlegg til Catenda.
- Leserollen, en bruker uten team og en bruker i flere av byggherrens team.
