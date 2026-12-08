---
name: brukerforlop
description: Designsløyfa i endringsmeldinger, der brukerhistorien, prototypen og vedtakene avklares og skrives ned før grundig bygging. Bestillingen for et brukerforløp (mål, designmål, domeneforventninger, gjennomføring og spørsmål), forløpet i demoruta eller den klikkbare prototypen for et nytt mønster, avvikene mot kjernen og vedtakene, kontrollene som gjelder, kriteriene for «klar til bygging» og overgangen til leveranseskillen. Også sammenligningen av en bygget visning med forløpet i demoruta, prototypen eller konseptet, og gjennomgangen av designet og språket i en skisse i runder. Brukes når en brukeroppgave skal designes eller endres før den bygges, når oppdragsgiver ber om en gjennomgang av en skisse, og for issues med etiketten `bestilling`.
---

# Brukerforløp og bestilling før bygging

Målet er å vite hva vi vil ha, og ha det skrevet ned, før noe bygges grundig.
Resultatet er én bestilling: ønsket brukerforløp, et godkjent forløp i demoruta (eller en prototype for et nytt mønster), vedtakene
den bygger på, forventninger byggingen kan prøves mot, og avgrensede restpunkter.
Kjernen er en kilde til hvordan løsningen virker i dag, ikke grensen for hva som kan
designes. En upraktisk arbeidsflyt bevares ikke fordi kjernen allerede har den.

## Hjemmene

| Hva | Hvor |
| --- | --- |
| Brukerforløpet: ID, status, kilder, steg og kontroller når det er kjørbart | `docs/domenetabell/brukerforlop/BF-xx.json`, med formatet i [README](../../../docs/domenetabell/brukerforlop/README.md) |
| Bestillingen: målene, designmålene, forventningene, gjennomføringen og spørsmålene | `docs/domenetabell/brukerforlop/BF-xx.md`, som forløpsfila viser til med `bestilling` |
| Prototypen for et nytt mønster | `docs/design/prototyper/`, én fil per mønster. Et forløp prøves i demoruta og har ingen fil her |
| Vedtakene | Vedtaksregisteret, gjennom [vedtaksskillen](../vedtak/SKILL.md) |
| Arbeidet som pågår | Et issue med etiketten `bestilling` |

Et ord står ett sted. Bestillingen viser til vedtaks-ID-en og skriver ikke vedtaket om.
Prototypen og forløpet i demoruta viser til punktene i bestillingen og gjentar dem ikke.

## Sløyfa

1. **Velg én brukeroppgave.** Begynn med hva brukeren vil oppnå (M), ikke med
   handlingene kjernen har i dag. Skriv utgangspunktet og avgrensningen: hva oppgaven
   ikke dekker, og produktspørsmål som hører til andre forløp (P).
2. **Kartlegg vedtakene.** En subagent søker i [vedtaksregisteret](../../../docs/vedtaksregister/README.md)
   etter forløpets begreper, hendelser og bestemmelser. Den leverer kandidater med én
   linje begrunnelse hver, og velger ingen. Den som skriver bestillingen, avgjør
   `kilder` etter å ha lest kandidatene mot vedtaksfila. Vedtak som den kognitive
   gjennomgangen i steg 6 peker på, og som forløpet ikke viser til, går også hit.
3. **Skisser.** Les skillen `interface-design` og [systemfila](../../../.interface-design/system.md)
   før du skisserer eller skriver designmålene (U-punktene). Det gjelder også når forløpet
   bare prøves i demoruta. Systemfila har retningen, tokenene og mønstrene som er
   besluttet, og skissen følger dem. Et valg som avviker fra systemfila, står i
   bestillingen med begrunnelsen. Forløpet prøves i demoruta, og en HTML-skisse lages bare for et nytt
   mønster («Prototypen»). Skissen kan vise handlinger og tilstander som ikke finnes (#1331). En
   handling eller betegnelse uten rad i [handlingsregisteret](../../../docs/datamodell/handlinger.toml)
   går gjennom portene i [vurderingsfila](../../../docs/vurdering-handlinger-og-tilstander-2026-11-15.md#skjemaet)
   før prototypen lages, og spørsmålet om den stilles etter [OV-U97](../../../docs/plans/vedtak.md#ov-u97)
   i steg 5. Er spørsmålet
   bare plassering eller ordlyd, og den nye visningen er bygget for oppgaven, kan det
   prøves der i stedet.
4. **Kontroller forskjellene** mellom ønsket løsning og det kjernen og vedtakene gir.
   Dagens visning i demoruta og saksruta er ufullstendig og er ikke noe
   sammenligningsgrunnlag, fordi den nye visningen (Varden) bygges fra bunnen etter
   vedtakene og brukerforløpene (#1338). Lag en kort liste, ikke
   en kartlegging av hvert element. Se særlig på brev, beløp, statuser, virkninger og
   handlinger. Marger, kortplassering og typografi trenger ingen kobling til kjernen.
5. **Avklar** det som trengs for akkurat denne oppgaven: D- og S-punktene etter
   vedtaksskillen, U-punktene som designmål. Resten merkes som foreslått eller ikke
   støttet.
6. **Forprøv** forløpet før brukerprøven, på den versjonen som skal prøves (en commit).
   Malen for de to gjennomgangene står i [forprove.md](forprove.md). Den mekaniske
   kontrollen kjøres først: `demoruta.mjs` for et forløp i demoruta, og `prototype.mjs`
   med klikkstiene i forløpsfila for en HTML-skisse av et nytt mønster, så den
   kognitive. Den mekaniske kontrollen leser ingen vedtak og vurderer ingen tekst.
   Bredden på 390 px rapporteres, men stopper ikke, fordi mobil ikke er prioritert nå. Den kognitive gjennomgangen avgjør ikke
   rettsspørsmål; de føres som spørsmål til oppdragsgiver, med alternativer. Den sammenligner
   ikke med dagens visning, saksruta eller dagens app. Blindveier i arbeidsflyten prøves etter
   «Prøv arbeidsflyten før vedtaksteksten skrives» i [kontrollene før spørsmålene stilles](../vedtak/kontroller.md).

   Forprøven viser risiko og feil før brukerprøven. Den er ikke bevis for forståelse,
   og brukerprøven er fortsatt den første kontrollen (se «Klar til bygging»).
7. **Prøv** forløpet på brukere mot U-punktene, i demoruta med komponentene. Funnene går
   tilbake til steg 1–6, ikke til hele konseptet. Oppdragsgiver kan få demoruta som en
   privat, statisk side, uten forhåndsvisning.

| Avviket mellom ønsket løsning og kjernen og vedtakene | Neste steg |
| --- | --- |
| Opplysningen finnes i kjernen | Vis den i den nye visningen, og utvid grensesnittet mot kjernen der den ikke når fram |
| Et gjeldende vedtak krever noe som ikke er bygget | Bygg vedtaket |
| Ønsket arbeidsmåte strider mot et vedtak | Legg fram et konkret vedtaksvalg |
| Arbeidsmåten er ikke avklart | Prøv alternativer, og fatt vedtak der det trengs |
| Visningen må selv avgjøre noe kjernen eier, som laget et standpunkt står i | Domenegap. Opprett et issue mot kjernen. Bygges regelen i visningen likevel, viser kommentaren ved den til issuet |
| Ingen demosak eller ingen forløp viser tilstanden | Bygg ikke visningen for tilstanden før et forløp viser den. Forløpet føres i samme issue |

Tabellen gjelder også et designvalg i en bygget visning uten bestilling, for eksempel i en
designrunde for Varden, før valget bygges (#1391, #1400).

Ikke alle funn skal bli vedtak, og ikke alle skal presses inn som endringer i visningen.
Om et funn er vedtak, beslutning eller design, avgjøres av testen under «Hva et vedtak
er» i [vedtaksskillen](../vedtak/SKILL.md).

## Bestillingen

Hvert punkt har en ID, så prototypen, issuet og byggingen kan vise til det.

- **M, målene:** hva brukeren vil oppnå, med brukerens ord.
- **Avgrensningen:** hva forløpet ikke dekker, og hvorfor. Den står også i grensesnittet
  når brukeren ellers kan tro at en vei løser mer enn den gjør.
- **U, det brukeren skal finne og forstå:** designmål. De prøves på brukere og trenger
  ikke vedtak. De bærer også avveiningene om skjemaet og arbeidsflyten, som ikke blir vedtak
  (se [vedtaksskillen](../vedtak/SKILL.md)).
- **D, domeneforventningene:** hva som sendes og aksepteres, og hvilke bindinger som
  påvirkes, med vedtaksbelegg som lenker til vedtaksfila. Til sammen sier de hvilket brev
  eller utsagn hver handling lager, hvilke virkninger som oppstår og består, og hva som
  skjer ved et ugyldig valg og ved avbrudd. Byggeøkta skal ikke måtte finne på forventet
  atferd. En virkning gjengis med alle vilkårene i vedtaket. Et D-punkt sier bare hva som
  binder og hva som regnes med etter kontrakten. Belegget er en post med klassen vedtak
  eller beslutning, aldri en designpost alene.
- **G, gjennomføringen:** hva som finnes, hva som mangler, og hva som må prøves teknisk.
- **S, spørsmålene:** stilles og lagres ordrett etter vedtaksskillen. Et svar som følger
  av et vedtak, føres som arbeidsvalg i bestillingen. Et svar som endrer et vedtak, føres
  i vedtaksregisteret.
- **P, produktspørsmål utenfor forløpet:** står der til de tas opp i et eget issue.
- **Endringer:** dato, grunnlag og hva som er endret, per versjon.

**Et designvedtak som flyttes, blir et U-punkt** (svar 5 i
[#1534](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623211248)):

- Punktet får et anker foran ID-en, `- <a id="u-12"></a>**U-12** …`, så det kan lenkes til.
  Ankeret er ID-en med små bokstaver og står én gang i fila.
- Posten i registeret får `flyttet_til = "BF-06.md#u-12"`, med bokstaven når forløpet har
  en (`BF-02A.md#u-3`). Lenkekontrollen feiler når ankeret ikke finnes
  ([registeret](../../../docs/vedtaksregister/README.md#klassen)).
- Teksten skrives etter språkreglene ([språkfila](../../../docs/sprak.md)).
  Den flyttede teksten er ny tekst. Den sier hva visningen bygger på, ikke «appens
  vurdering», som i lesningen av MM-U23.
- Har designvedtaket en del som binder partene, står den delen i vedtaket i `bindende_i`, og
  punktet viser til det.

## Prototypen

Et forløp prøves i demoruta (`/demo/<ID>`) med de ekte Varden-komponentene, ikke i HTML.
En HTML-skisse lages bare for ett nytt mønster som ingen komponent har ennå, aldri for et
helt forløp (#1331). Demoruta er en journal i minnet som ikke sender
noe. Brukerprøven gjøres der. Oppskriften for demoruta og for skissen står i
[mockup-nettleser](../mockup-nettleser/SKILL.md).

For en HTML-skisse av et mønster gjelder dette:

- Én klikkbar fil for mønsteret, med tilstandene som ankre (`#mottatt`, `#protest`).
  Bestillingen viser til tilstandene. Brukeren skal kunne åpne brevet, velge en vei, gå
  tilbake og kontrollere det som sendes. Stillbilder prøver ikke en arbeidsmåte.
- «Vis sporbarhet» viser punktene i bestillingen på elementene (`data-spor`).
- Versjonen står i skissen og i bestillingen. En godkjent versjon er en commit.
- Teksten er prototypetekst. Ordlyd som står i en post i vedtaksregisteret, står ordrett til
  den er klassifisert på nytt ([vedtaksskillen](../vedtak/SKILL.md), «Ordlyden i visningen og brevene»).
- En HTML-skisse følger designet i [systemfila](../../../.interface-design/system.md) og
  tokenene i `theme.css`, slik `docs/design/prototyper/grunnlagsoversikt.html` viser
  det, og ikke det gamle konseptstilarket (#1461). Noen eldre prototyper i mappa bruker
  fortsatt det gamle stilarket og er ikke forbilde. Ingenting sendes, og ingen data lagres.

## Gjennomgang i runder

Når oppdragsgiver ber om en gjennomgang av designet eller språket i en skisse eller et forløp,
gjøres den i runder. Ett kall over hele siden gir grunne funn (BF-44, 13.11).

1. **Les først.** Les skillen `interface-design`, [systemfila](../../../.interface-design/system.md)
   og [språkfila](../../../docs/sprak.md) før første runde, også når økta ikke har laget skissen.
   `/design-review` laster ikke `interface-design`, men leser systemfila og språkfila selv.
2. **Helheten.** Se alle tilstandene i nettleseren, på 1440 og 390 px. Er det flere konsepter,
   anbefal ett og si hva som må rettes i det.
3. **Én del om gangen.** Kjør `/design-review` på den viktigste komponenten, så de andre. Det
   systemfila alt har bestemt, er ikke et funn.
4. **Språket til slutt, som egen runde.** Hent ut all synlig tekst i hver tilstand, også
   `aria-label`, og les den mot språkfila og systemfila. Teksten endres i designrundene, så en
   tidlig språkrunde må gjøres om. Ordlyd som står i en post i vedtaksregisteret, endres
   gjennom registeret (vedtaksskillen, «Ordlyden i visningen og brevene»).
5. **Døm, så rett.** Hver runde leverer funn med alvorlighet og en konkret retting, og
   oppdragsgiver svarer før noe endres. Slå opp om ordlyden står i en post i vedtaksregisteret før du foreslår å endre den.
6. **Etter hver runde.** Kjør den mekaniske forprøven, se på 390 px, og før valgene i U-punktene
   og endringene i bestillingen. Systemfila får bare det som gjelder uavhengig av skissen.

## Kontrollene

En iterasjon som bare rører `docs/`, krever ingen `/code-review`, `/design-review`,
`/design-deslop`, feilinnføring eller kjøring av saksruta. `/design-review` kjøres når
oppdragsgiver ber om en gjennomgang («Gjennomgang i runder»). Lenkekontrollen og
vakttesten for brukerforløpene kjøres i CI. Kommandoene står i
[miljø-skillen](../miljo/SKILL.md). Et forløp i demoruta kjøres med `demoruta.mjs`, og en
HTML-skisse vises i nettleseren med skillen `mockup-nettleser`.

En endring i formatet, i `kjerne/tester/`, følger reglene i
[leveranseskillen, «Review og funn»](../leveranse/klar.md#review-og-funn).

## Klar til bygging

Forløpet er klart når arbeidsmåten og de vesentlige virkningene er avklart, prototypen eller
forløpet i demoruta er godkjent og prøvd, og ingen åpne spørsmål hindrer leveransen. Et spørsmål som står
igjen, er avgrenset og har et tidspunkt for avklaring. Én brukerprøve er en første
kontroll, ikke bevis: funnene vurderes, og det kontrolleres at ingen vesentlige spørsmål
blokkerer leveransen. Et vedtak et svar krever, er ført før byggingen bestilles.

Før forløpet meldes klart, kontrollerer en subagent G-tabellen mot koden: for hvert
U- og D-punkt med brev, beløp, datoer, handlinger eller felt skjemaet sender, at kjernen
har det, og at det når visningen gjennom en inngang på serveren. Det som mangler, blir
G-rader og issues mot kjernen eller serveren, og de bygges før visningen («Kjernen før
visningen» i orkestreringsskillen; episoden står i
[episodefila](../orkestrering/episoder.md#kjernen-før-visningen)).

## Overgangen til bygging

- Byggeissuet viser til bestillingen og den godkjente commiten av prototypen, eller av
  forløpet som er prøvd i demoruta.
- Bestillingen er akseptkriteriene i [leveranseskillen](../leveranse/SKILL.md).
  D-punktene blir kontroller i forløpsfila, og U-punktene blir `forstaaelse` med kilde.
- Byggingen viser hvert avvik fra bestillingen som uferdig arbeid eller som et nytt
  valg. Et nytt valg går tilbake til sløyfa.
- PR-en sammenligner med prototypen eller forløpet i demoruta etter «Sammenligne en bygget
  visning» under.

## Sammenligne en bygget visning

Når en bygget visning skal vurderes mot forløpet i demoruta, en prototype for et nytt mønster eller et HTML-konsept:

1. Angi referansen med en bestemt commit, så målbildet ikke flytter seg.
2. Vis de to side om side, med samme skjermbredde og så langt det går samme rolle, data
   og situasjon. Merk det der situasjonen er ulik.
3. Før de vesentlige avvikene i en kort tabell:

| Avvik | Klassifisering | Videre |
| --- | --- | --- |
| Plasseringen eller funksjonen i referansen mangler | Ikke gjennomført ennå | Bygges eller avgrenses uttrykkelig |
| Visningen bruker en annen løsning | Bevisst endring | Begrunnelsen og hvem som valgte den |
| Kjernen støtter ikke handlingen i referansen | Domenegap | Eget spørsmål. Referansen forkastes ikke automatisk |
| Forskjellen skyldes eksempeldata | Ikke et designavvik | Sammenlign med tilsvarende data |
| Årsaken er ukjent | Uavklart | Undersøkes før vurdering |

En bevisst endring er ikke det samme som en godkjent endring. Et forståelig kompromiss i
byggeøkta skal fortsatt vurderes.
