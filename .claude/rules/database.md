---
paths:
  - "database/**"
  - "scripts/testbase/**"
  - "server/**"
  - "sprakprove/kjernelagring/**"
---

# Database og migrasjoner

Datalaget bygges mot SQL Server ([DL-U1](../../docs/plans/vedtak.md#dl-u1)).
Python-stien, Supabase-lagrene og migrasjonene for PostgreSQL er slettet (#49).
Supabase-prosjektene brukes ikke; endre dem ikke, og les ikke saksdata der.

**Katalogen i testbasen er kilden for skjemaet.** Teksten til en prosedyre eller
trigger står i `database/objekter/`. Tabellene, policyen og funksjonene noe er
bundet til, kan være endret i flere migrasjoner. Spør derfor katalogen i en base
bygget fra filene, og les ikke kjøretidstilstanden ut av migrasjonene. Å utlede den
fra migrasjonsfiler er den dokumenterte årsaken til flere feilklassifiserte funn.

**Prosedyrene, triggerne, visningen og funksjonene har én fil hver i
`database/objekter/`** ([DL-U22](../../docs/plans/vedtak.md#dl-u22)), med navnet
`<skjema>.<navn>.sql`. Formen på fila står i `server/objekter.ts`.

- **En endring gjøres i fila**, uten en ny migrasjon. Etter migrasjonene legger
  runneren inn det som er ulikt teksten i katalogen.
- **Et nytt objekt er en ny fil**, med `GRANT EXECUTE` til rollen etter `GO`.
- **Et objekt fjernes ved å slette fila**, og en rettighet ved å slette linjen. Runneren
  sletter et objekt uten fil når ingenting er bundet til det, og tar bort `EXECUTE` fra en
  rolle som ikke står i fila.
- **En migrasjon kan ikke bruke et nytt eller endret objekt**, fordi objektene kommer
  etter den. Må et objekt bort mens tabellen endres, bruker migrasjonen
  `DROP … IF EXISTS`, og runneren lager det igjen.
- **En funksjon radsikkerheten, en `CHECK` eller en annen funksjon er bundet til, har
  ingen fil.** SQL Server avviser `CREATE OR ALTER` på den, så den endres i en migrasjon.
  Blir en funksjon med fil bundet til noe, slettes fila i den samme PR-en.

`server/tester/objekter.test.ts` krever at hvert objekt i basen har en fil eller er
bundet, og migrasjonsvakten avviser en ny migrasjon som definerer en prosedyre, en
trigger eller et annet objekt med fil.
Serveren kontrollerer ikke objektene ved oppstart, bare historikken. Utrullingen
stopper når migreringen feiler, før bildene byttes.

**Skjemaet endres ellers bare gjennom en migrasjonsfil i `database/migrasjoner/`, aldri
med DDL rett mot en base eller med et verktøy som stempler sin egen versjon.**
Versjonen i basen skal være versjonen i filnavnet (DA-03).

**Migrasjonene i T-SQL ligger i `database/migrasjoner/` og anvendes bare av
runneren i `server/migrering.ts`**
(#53, arbeidsvalget 16.10). Filnavnet er `ÅÅÅÅMMDDTTMMSS_navn.sql`; prefikset er
versjonen, og filnavnrekkefølgen er rekkefølgen. Fila deles på linjer med bare
`GO`. Alle nye filer og objektene anvendes i én transaksjon, så en migrering som
stopper, lar basen stå som før. `koe_migrering.historikk` lagrer
versjonen og sha256 av hele fila, og runneren nekter å kjøre når en anvendt fil
er endret, fjernet eller får en ny fil foran seg. Historikktabellen er det eneste
runneren lager selv. Testbasene bygges fra filene med `opprettMigrertTestbase` i
`server/tester/sqlserver_migrert.ts`, og katalogen i en slik base er kilden.
Tidspunkter er `datetime2(3)` i UTC med `SYSUTCDATETIME()`
([DL-U3](../../docs/plans/vedtak.md#dl-u3)).
Brukerne til rollene (`CREATE USER … FROM EXTERNAL PROVIDER`) hører til
utrullingen, ikke migrasjonene (A8 og A9 i #78).

**Forrige utgivelse skal virke mot den nye basen**
([DL-U16](../../docs/plans/vedtak.md#dl-u16) og [DL-U22](../../docs/plans/vedtak.md#dl-u22)).
Kravet gjelder fra første ekte sak. Under en utrulling kjører den gamle versjonen mot den nye
basen, og etter en tilbakerulling gjør den det til feilen er rettet.

- **Det som fjernes eller endres, tar to utgivelser.** Løsningen slutter å bruke det i den
  første, og det fjernes i den neste. En prosedyre kan endres på stedet når den gamle
  versjonen fortsatt kan kalle den og lese svaret: en ny parameter har en standardverdi, og et
  nytt felt i svaret kommer i tillegg til de gamle.
- **CI prøver det.** Jobben «Forrige versjon mot den nye basen» bygger en base med
  basegrenen, oppgraderer den med PR-en og kjører testene fra basegrenen mot den
  (`scripts/ci/forrige_versjon.sh`). Den er ikke påkrevd. Er den rød, sier PR-en hvorfor. Den
  finner bare det testene dekker, og bare testene som får basen fra malen, blir kjørt: se
  `kopierMigrertTestbase`.
- **Basen kan være én utgivelse nyere enn løsningen, ikke to.** `koe_migrering.historikk.forrige`
  er versjonen basen sto på før migreringen. Serveren og runneren avviser en base som har fått
  migrasjoner i to utrullinger etter den siste fila de har (`vurder` i `server/migrering.ts`).
  En utrulling uten en ny migrasjon telles ikke. Slutter den første av de to utgivelsene å
  bruke en prosedyre uten å ha en migrasjon, kan versjonen før den derfor starte mot basen der
  prosedyren er fjernet, og feile. Tilbakerulling gjelder bare versjonen rett før.

**Hver tabell i `koe` har en trigger mot endring** (`INSTEAD OF UPDATE, DELETE`
som kaster 51001), utenom den lukkede listen `UTEN_TRIGGER` i
`server/tester/journal.test.ts`, der hver tabell står med begrunnelsen
(arbeidsvalg 3 i #53). En ny tabell i `koe` får triggeren eller en linje i
listen; ellers er testen rød. TRUNCATE avfyrer ingen trigger, men avvises (4712)
for en tabell som en fremmednøkkel fra en annen tabell viser til; en nøkkel
tabellen har til seg selv, hindrer det ikke (#582). Har en ny uforanderlig tabell
ingen slik nøkkel mot seg, får `koe.toemmingsvern` en kolonne med fremmednøkkel
mot den, med `ALTER TABLE koe.toemmingsvern ADD` i en ny migrasjon, slik
`database/migrasjoner/20261020021000_vedleggskvittering_vern.sql` gjør. Kolonnen
legges til i én sats og fremmednøkkelen i neste, etter `GO`; i samme sats feiler
den med «Invalid column name». En ny `nvarchar`-kolonne i vernet får
tegnklassekontrollen (#609), som de andre. Tabellen lages i
`20261020011000_toemmingsvern.sql`, som er anvendt og ikke endres. Testen av
TRUNCATE i `server/tester/journal.test.ts` prøver hver tabell med triggeren og
tabellene i `OGSAA_UTEN_TOEMMING`, og er rød for en av dem uten vern. En tabell
uten triggeren som ikke skal kunne tømmes, føres i `OGSAA_UTEN_TOEMMING`.

**Runneren kjøres som `dbo`, databaseeieren** (#564). Da eies skjemaene filene
lager, av `dbo`, og eierskapskjeden fra `koe_api` og `koe_drift` til tabellene og
predikatene holder (#567). Gi aldri et skjema eieren `dbo` i ettertid med
`ALTER AUTHORIZATION ON SCHEMA`: eierbyttet fjerner rettighetene på objektene i
skjemaet. `kontrollerIdentitet` i `server/migrering.ts` avviser en annen
identitet før applåsen, og runneren leser identiteten igjen etter hver sats, så
en fil som slutter i `EXECUTE AS` uten `REVERT`, stoppes (#866). Testene står i
`server/tester/migrering.test.ts`.

**Radsikkerheten i SQL Server er én policy, `koe_sikkerhet.tilgang`, med
`SCHEMABINDING`** (DL-U5, `database/migrasjoner/20261016110000_tilgang.sql`).
Predikatene og policyen er definert på nytt i senere migrasjoner, så katalogen avgjør
hvordan de er nå.
Den gjelder også eieren: uten kontekst ser ingen noe, så en test som leser
saksdata, leser i en transaksjon med konteksten satt. En ny tabell med
saksdata får filterpredikatet `medlem(prosjekt_id)` og et blokkpredikat for
skrivingen; kjøretiden får rettigheter per objekt, aldri per skjema
(arbeidsvalg 5 i #53).
`server/tester/tilgang.test.ts` krever filterpredikatet på hver tabell
kjøretiden kan lese, og nøyaktig rettighetene den har.

**Regelen bygges ikke inn i planene** (#3373). Policyen kaller `predikat_<regel>`, som kaller
den skalare funksjonen `slipper_<regel>` med `INLINE = OFF`, som kaller `<regel>`. Ellers får hver
spørring oppslagene i regelen med i planen, og den første sendingen etter en utrulling når
tidsgrensen. En ny regel i policyen får det samme paret. `server/tester/radsikkerhet.test.ts`
krever det, og `server/tester/planer.test.ts` teller operatorene.

- De tre funksjonene og policyen er bundet til hverandre. En migrasjon som endrer en regel, lager
  den nye regelen med paret sitt ved siden av og bytter predikatet på plass med
  `ALTER SECURITY POLICY … ALTER … PREDICATE`, så ingen tabell står uten predikat.
- Reglene for godkjenneren leser tabeller som har de samme reglene i filteret. SQL Server avviser
  en ny funksjon som kaller dem («contains a self-reference», 4429), så migrasjonen stenger filtrene
  på de tabellene først, som `stengt_underveis` i
  `20261223130000_radsikkerhet_utenfor_planene.sql`. En estimert plan gir samme feil når planen
  for regelen ikke finnes fra før. Det gjelder også i portalen og i verktøyene, men ikke når
  spørringen kjøres.
- Funksjonen leser tilgangen slik den er når raden prøves, mens raden er slik den var da
  spørringen begynte. Fjernes tilgangen mens en spørring leser, gir den bare radene den rakk. Gis den
  underveis, kan den også gjelde en rad som er slettet etter at spørringen begynte.
- Vilkårene i spørringen kan prøves på rader regelen skjuler. Et uttrykk som kan feile, som `CAST` og
  divisjon, står derfor ikke i et vilkår over en tabell med radsikkerhet.

**En anvendt migrasjon er uforanderlig — også kommentarene.**
Summen i `koe_migrering.historikk` gjelder hele fila, kommentarer og alt. Retter du et ord i en fil som er kjørt, er fila ikke lenger det basen
gjorde. Har innholdet blitt feil, skriv en ny migrasjon eller en datert merknad i
`docs/` — ikke rediger historikken. CI-jobben `Migrasjoner` håndhever det; hva den kontrollerer, står i `.github/scripts/migrasjonsvakt.py`
(#1057).
En migrasjon legger til ett predikat i radsikkerheten per sats: mange i én setning tar langt mer prosessortid enn summen (#3357). `server/tester/oppgradering.test.ts` setter inn rader i
`koe.projects` og `koe.app_membership_sync` før
`20261020000000_synkroniseringsgrense.sql` og kjører alle SQL Server-migrasjonene
fra og med den over radene. En senere migrasjon som endrer rader i
andre tabeller, trenger egne rader der.

**Repoet og en delt base skal ikke drive fra hverandre.** Anvendes en migrasjon
mot en delt base, sier fila hvor og som hvilken versjon. I Supabase-basen skjedde
det i begge retninger: basen var bygget av seks migrasjoner som ikke fantes i
repoet, og en repo-migrasjon lå to dager uten å være anvendt — med den følgen at
**enhver skriving** til lageret ble avvist (20.09). En endring som bare finnes ett av stedene, er ikke
gjennomført.
