# Designsystemet

Beslutningene for Varden, og hvorfor de er tatt. Fila gjelder bare Varden
(#1646). Metoden står i
[interface-design-skillen](../.claude/skills/interface-design/SKILL.md).

**Verdiene står ikke her** (#1080). Farger, flater, kanter og skrifter er definert i
[`termino.css`](../src/lib/termino.css), avstand og radius i
`@theme` i [`app.css`](../src/app.css). Fila nevner bare tokennavnene, og
[`designsystem.test.ts`](../src/lib/designsystem.test.ts) feiler når et token
som nevnes her, ikke finnes der. Det som betyr noe juridisk, står i
[vedtaksfila](../docs/plans/vedtak.md). Fila viser til vedtakene og gjengir dem ikke.

Språket i teksten står i [språkfila](../docs/sprak.md).

Fila har også design som er flyttet fra [vedtaksregisteret](../docs/vedtaksregister/README.md#klassen):
poster med klassen design, som viser hit med «Flyttet til» (svar 5 04.11 i
[#1534](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623211248)).
Den flyttede teksten har et anker med vedtakets ID i små bokstaver, som `<a id="mm-u22"></a>`,
og er skrevet etter språkfila.
Brukerprøven endrer det uten vedtak, men ikke noe et vedtak sier. En endring som ville endre
noe et vedtak sier, krever nytt vedtak ([vedtaksskillen](../.claude/skills/vedtak/SKILL.md)).

## Retningen

**Varden er visningen** (#1338, runde 6).

**Skoggrønt** erstatter Lyng (#2575) i Varden og på demoruta. Se
[formstudiene](../docs/design/prototyper/varden-form/README.md). Grensesnittet står i Geist (oppdragsgiver 18.12).
Fargene følger profilen til Termino (#3048, `docs/design/termino/profil/`). De står på `:root`
og `:root.dark`, så de gjelder også det som står utenfor en side, som utloggingen nederst.
Profilen for ordinære brev og unntaket for kontraktsblanketter står under Typografi.

- **Arbeidsflaten og brevet.** I lys modus ligger arbeidet på hvitt og brevet på en
  grågrønn bakgrunn. I mørk modus beholdes de mørke flatene og lys grønn markerer
  handlinger. Den doble ringen følger enigheten uavhengig av hvilket brev leseren åpner.
- **Streken til venstre betyr «her er du»**, og det står én strek om gangen i en kolonne:
  valgt spor i panelet, brevet leseren har åpnet, seksjonen i skjemaet som venter på svar, og
  punktet i «Punktene i brevet» som speiler den. En åpen kravpost inni seksjonen har bare
  flaten. Streken ved seksjonen står i margen, så innholdet ikke flytter seg når den kommer.
  En opplysning, som «Når du sender», har ikke strek (oppdragsgiver 12.12, #2910).
- **Én venstreakse i arbeidet.** Topplinja og arbeidet deler kanten i alle visningene
  av saken, så logoen, fanene, overskriften for sporet og overskriftene for seksjonene står
  under hverandre, og logoen står stille mellom sporsiden, skjemaet og brevkontrollen. En
  seksjon uten ramme har ikke innrykk. En fane setter av bredden til den fete skriften, så
  fanene står stille når valget flyttes (oppdragsgiver 12.12, #2910).
- **Merket er Termino** (#3048). Navnet står i [språkfila](../docs/sprak.md#hva-løsningen-kalles),
  og [designpakken](../docs/design/termino/README.md) med profilguiden er referansen.
  - **Kombinasjonsmerket** er `varden/Terminomerke.svelte`: symbolet og navnet som bokstavkonturer
    fra `logo/topplinje.svg` i pakken, og `Terminomerke.test.ts` feiler når de skilles. Flisen
    følger `--symbol` og navnet `--ink`, som gir pakkens lyse og mørke variant. Stolpen er den
    eneste fargen i merket (oppdragsgiver 18.12). Merket
    er 26 px høyt og 24 px under 601 px, og bredden følger høyden. Det står først i topplinja og
    øverst på «Om Termino», som én lenke til forsiden med det tilgjengelige navnet «Termino»
    (`role="img"`). Det har minst en halv flishøyde fri rundt seg (profilguiden).
  - **Innloggingen** har illustrasjonen fra pakken (#2965, #3048). Fra 721 px er kortet delt i to
    like kolonner, med kombinasjonsmerket på 32 px over «Logg inn» og illustrasjonen til høyre.
    Under 721 px er kortet stablet med illustrasjonen først, og merket på 28 px og undertittelen
    står på himmelen i den lyse variantens farge i begge temaene (oppdragsgiver 17.12).
    I mørkt tema går illustrasjonen over i `--surface`. Illustrasjonen beskjæres ikke, så hele
    motivet synes, og blir skjemaet høyere, fyller himmelfargen fra bildet flaten over. Den er
    dekorativ og har tom alt-tekst.
  - **Prosjektvelgeren** har banneret fra pakken øverst i kortet, med utsnittet fra
    klassen for banneret i `profil/termino.css`: 5 : 1, og 3 : 1 under 601 px (#3048). Overskriften står under banneret på
    `--surface`.
  - **Bildene** ligger i `src/lib/assets/termino/` som WebP i to bredder, skalert ned fra
    originalene i pakken.
  - **Favikonet** er symbolet fra `ikon/` i pakken, i SVG, ICO og 180 px for Apple.
  - **Topplinja er lik på alle sidene med innlogging** (`toppen/Topplinje.svelte`): prosjektvelgeren,
    sakslisten, saken, «Ny sak» og skjemaene. Den har kombinasjonsmerket, en loddrett skillelinje og
    prosjektnavnet med `ArrowLeftRight` som går til prosjektvelgeren, og brukermenyen til høyre
    (#2966, #2967 valg 2, #2987, #2992). Den er 60 px høy, med en nedre kant på 1 px og ingen kant over
    (oppdragsgiver 18.12). Har brukeren ikke navn, står «Bruker uten navn», med `User` i ringen i
    stedet for initialene (oppdragsgiver 23.12, #3372). Prosjektvelgeren
    har ikke prosjektnavn. Har brukeren ett prosjekt, står navnet uten pil og er ikke en lenke. I saken står topplinja over arbeidsflaten, og under
    861 px over panelet, og kanten følger arbeidet («Én venstreakse i arbeidet»). Foran brukermenyen
    står «Til godkjenning», med antallet brev som venter på den innloggede i alle prosjektene. Uten brev
    står lenken uten tall ([U-1 i BF-56](../docs/domenetabell/brukerforlop/BF-56.md), #3533).
  - **Fanene «Saker» og «Rapport»** står rett under topplinja på sakslisten og rapporten, 44 px høye
    og med samme kant som topplinja, med streken på 3 px i `--brand` under siden leseren er på
    (`varden/Prosjektfaner.svelte`, U-1 i [BF-53](../docs/domenetabell/brukerforlop/BF-53.md#u-1),
    #3101). Saken har dem ikke.
  - **Lenken «Saker»** med `ArrowLeft` står foran sakstittelen i saken og i «Ny sak», og går
    til sakslisten (#2987 valg 3, oppdragsgiver 15.12, #2992).
  - **Lenken til saken i Catenda** hører til saken og står til høyre på raden med «Saker», ikke i
    topplinja (#2994, som erstatter plassen i topplinja fra 13.11). Topplinja har ingen lenker som
    hører til én sak. Lenken har teksten «Catenda» med `ExternalLink` 6 px etter, navnet «Åpne saken
    i Catenda (åpnes i ny fane)», og samme skrift, farge, peker og fokus som «Saker»
    (`varden/Catendalenke.svelte`). Uten lenken fra serveren står det ingen lenke og ingen tom plass.
  - **Navigasjonsikonene** følger funksjonen (#2992, oppdragsgiver 15.12), i 16 px fra
    `lucide-svelte`:

    | Funksjon | Ikon |
    | --- | --- |
    | Navigasjon tilbake | `ArrowLeft` |
    | Videreføring av en arbeidsflyt, som «Fortsett» og «Opprett ny sak» | `ArrowRight` |
    | Åpning av et element i en liste, som raden i sakslisten, «Brevtyper» og «Åpne» | `ChevronRight` |
    | Blaing mellom elementer, som brevene | `ChevronLeft` / `ChevronRight` |
    | Sammenfolding og utvidelse | `ChevronRight` lukket, `ChevronDown` åpen |
    | Navigasjon til et eksternt system, som «Åpne saken i Catenda» | `ExternalLink` |
    | Prosjektbytte | `ArrowLeftRight` |

    Brukermenyen åpnes med `ChevronDown`, og søketreffene i brevtråden blas med `ChevronUp` og
    `ChevronDown`. Lenkene tilbake, som «Saker», «Tilbake til saken» og «Tilbake til utkastet»,
    er `Tilbakelenke`: ikonet 6 px foran teksten i `--ink-2`, `--ink` og understrek ved pekeren,
    og fokusringen i `--control-focus`.
- **Hver farge betyr én ting:**
  - `--brand` er handling: primærknappen og valgt svar. Valgt svar har også flaten
    `--surface-selected`. I panelet til venstre markeres valgt spor med en strek i `--brand` og
    flaten `--sidebar-active`.
  - `--draft` er utkast: det som ikke er sendt. Utkastet har
    stiplet kant rundt arket eller oppsummeringen i vederlagskravet og stempelet «Utkast · ikke sendt» med `--draft-bg`, så det
    aldri ser ut som et sendt brev. Når utkastet vises til på oversikten, kan kortet ha
    `--draft-bg` i hodet (oppdragsgiver 17.11, #2163). Ellers er bare kjennetegnet `--gul`
    gult, og det står aldri som tekst eller eneste markør på en lys flate (profilguiden).
  - `--symbol`, `--salvie`, `--gul` og `--krem` er profilfargene uten fast rolle i
    visningen. En rolle avtales før de tas i bruk. `--fjord` gir tonen for gjeldende brev i
    brevtråden (se «Farge som betyr noe», #3085).
  - `--control-focus` er fokus og ingenting annet.
  - `--danger` er feil.
- **Vilkåret for et svar får ingen farge.** Det skilles med tekst og form (#197). Over et spørsmål
  som bare gjelder hvis en innsigelse ikke fører frem, står en lukket liste som dempet tekst, i
  samme familie som «Valgfri» og henvisningen, uten flate, ramme eller merke. Lista har én linje per
  innsigelse spørsmålet bygger på, med en kantlinje til venstre, og spørsmålet selv står kort
  (#1391). Hver linje lenker til feltet sitt. Grunnen fra svaret på forholdet har ikke noe felt i
  skjemaet, så den åpner siden for forholdet, og utkastet beholdes (#1412). Skjermleseren får lista
  med spørsmålet også når den er lukket. Vilkårene kommer fra kjernen (#1400).
  - I svaret på vederlagskravet heter lista «Gjelder hvis». Ordet «subsidiært» brukes ikke, og det
    står ingen setning under svaret (OV-U155, #3631).
  - I de andre svarskjemaene heter den «Subsidiært», ett ord også ved flere innsigelser. Rett under
    svaret som gjør svarene under subsidiære, står «Svarene under er subsidiære.», med fristen når
    det bare gjelder én av flere (#3024).
- **Byggherrens tidligere svar står over spørsmålet om varselet** (`Svarhistorikk`): datoen, brevet,
  standpunktet, kravet det gjaldt og begrunnelsen i brevet, på `--surface-inset`. «Vis til» setter en
  setning inn i begrunnelsen én gang og flytter fokus dit
  ([VS-U180](../docs/plans/vedtak.md#vs-u180)). Knappen står når brevet har feltet, og plassen er
  satt av fra start. På siden for saken står de samme svarene bak «2 tidligere svar» ved
  standpunktet, uten «Vis til». I forespørselen om dager står én liste for hver bestemmelse over
  feltet «Begrunnelse», som kan stå tomt. Tittelen og setningen nevner punktet, for feltet er felles
  ([VS-U181](../docs/plans/vedtak.md#vs-u181)).
- **Demomerket** «Termino · eksperimentell visning» er nøytralt og bruker ikke utkastfargen.
- **Skriften er Geist** (`--font-sans`). Grunnskalaen er 12, 14, 16, 20 og 24 px, og overskriftstrinnene 18 og 27 px
  (oppdragsgiver 13.12, #2913). Vakten i `designsystem.test.ts` leser skalaen fra setningen og
  feiler for en størrelse utenfor den i `varden/`.
  Fra 1181 px har sporsiden 27 px overskrift med balansert linjedeling og høyst 535 px
  linjebredde (`--varden-sportittel`). Overskriftene over brevtråden, «Varsler og datoer», «Varsler du kan sende», kortet med kravet og
  svaret og «Tilknyttede krav» er 18 px. Alle har vekt 700 (oppdragsgiver 18.12 om kortet). 12 px er etiketter og metadata, 14 px er
  brødtekst og hjelpetekst, og 20 px er overskriftene. I skjemaene er labelen over et felt og
  spørsmålet over en gruppe valg 16 px, også i en tabellrad som er åpnet (oppdragsgiver 05.12,
  #2705). Vekt og farge gjør resten av
  hierarkiet (#198). Brevene har egne skrifter, under «Typografi».
- **Skallet** har et lyst panel til venstre (`--sidebar-bg`, 280 px) over hele høyden, med en
  kantlinje mot arbeidsflaten. En strek i primærfargen viser aktivt spor
  (oppdragsgiver 02.12: «Lyst panel er fint!», #2575, i stedet for det mørke panelet). Panelet er
  et saksomslag: saken øverst, sporene rett under, og partene og avsenderen samlet nederst
  (panel B i `vederlagsoversikt.html`, oppdragsgiver 13.11: «Ja, panel B», [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065#issuecomment-6861711203);
  plassen til sporene og partene er revidert i #2994).
  - **Saken:** øverst en rad på 60 px, like høy som topplinja, med «Saker» til venstre og
    Catenda til høyre, uten strek under. Under den saksnummeret i 12 px halvfet i `--ink-3`, og
    4 px under det sakstittelen som `h1` i 16 px halvfet, hele tittelen med vanlig linjebryting.
  - **Sporene** står i gruppene «Kontraktsforhold» og «Krav». Overskriften er 12 px halvfet i
    `--ink-3`, 8 px over første rad, og gruppene har 20 px mellom seg. Hver rad er en
    knapp over hele bredden, med samme polstring, flaten `--surface-warm` ved pekeren og
    fokusringen innenfor kanten. Valgt spor har `--sidebar-active` og streken på 3 px, uten
    kantlinjer over og under. Navnet er 14 px: halvfet når sporet er åpent eller valgt, ellers
    medium. Statuslinja er 12 px og sekundær, også i valgt spor.
  - **Partene** står over avsenderen, og ledig høyde står mellom sporene og partene. På en lav
    skjerm følger partene sporene, og panelet ruller. Rollen står over navnet, 12 px i `--ink-3`
    over 14 px medium. Et langt navn brytes før ringen.
  - **Avsenderen** står nederst på den tonede flaten `--surface-inset`, med organisasjonen,
    kontraktens forkortelse fra brevmerkingen og kontraktsformen («K201 · Totalentreprise NS
    8407»), og «Termino · eksperimentell visning» under på samme flate uten strek. Prosjektet står
    i topplinja og ikke i avsenderen (#2994).
  - **Skillelinjene** er bare disse: inntrukket (`--rule-subtle`, 20 px inn) under saken og før
    partene, over hele bredden før avsenderen, og loddrett mot arbeidsflaten. Ellers skiller luft.

  Et navn som
  mangler, står ikke der (#1398). All tekst i panelet står på samme akse, 20 px fra kanten, og
  streken ved valgt spor flytter den ikke. Panelet har bare blekknivåene, ingen tilstandsfarger:
  et avklart spor står i `--ink-2` og et tomt i `--ink-3`. Under navnet på sporet står
  betegnelsen etter MM-U30 og brevet den gjelder, uten parten («Svar ikke registrert · brev 3»).
  Ved «Sammenfall» står de to brevene sammenfallet bygger på: kravet og svaret ved sammenfall,
  svaret og aksepten ved aksept («Sammenfall · brev 4 og 5»),
  og under det akseptfristen, et innlegg etter siste brev, de uleste og merket «Utkast». De
  uleste står som «● 1 ulest» i 12 px halvfet, med samme prikk som i fanene 6 px foran antallet.
  Prikken er skjult for skjermleseren, og antallet leses én gang (#2994). Ved
  partene står en ring som nøkkel mot ringene i brevtråden: åpen for totalentreprenøren og fylt
  for byggherren. Forkortelsene står bare i ringene. Topplinja står over arbeidsflaten.
  Arbeidet i sporet begynner rett under.
- **Panelet står fra 1900 px** på sidene for saken, også i skjemaene og når brevet leses ved siden
  av, så det ikke hopper når parten bytter mellom oversikten og et skjema. Fra 861 til 1899 px
  er det felt inn (#3132): under topplinja står en rad med lenken «Saker», saksnummeret og sakens tittel,
  med Catenda til høyre, og sporene i en rad under den, med merket «Utkast» (U-16 i
  [BF-44](../docs/domenetabell/brukerforlop/BF-44.md#u-16), #1899). De to radene er én flate i
  `--surface` uten strek mellom seg, og streken under den valgte fanen ligger på skillelinja under
  dem (#2992). Saksnummeret står 24 px etter «Saker» i 14 px medium i `--ink-3`, og tittelen 8 px
  etter det i 16 px halvfet. En lang tittel brytes før Catenda. Med én tittellinje er topplinja,
  raden for saken og fanene 60 + 48 + 44 px. Under 861 px står panelet over
  arbeidet, med «Saker», saksnummeret og Catenda til høyre på én linje og tittelen under, og sporene står som tre
  like faner uten rulling, med bare navnet, prikken for uleste og pennen for utkast.
- **Fanene som står vannrett** (der panelet er felt inn, og under 861 px) har navnet, prikken for
  uleste og merket for utkast på én linje, så faneraden har samme høyde i alle tilstander
  (#2992, oppdragsgiver 15.12). Prikken er en fylt sirkel på 6 px i `--brand`, 6 px til høyre for
  navnet. Plassen står også uten uleste, så navnet og streken under står stille når siste
  uleste brev leses. Antallet («1 ulest») står for skjermleseren. Merket «Utkast» står usynlig i
  den valgte fanen, med plassen holdt av. Under 861 px er merket en penn i `--draft` med navnet
  «Utkast». Den første fanen heter «Forholdet» i alle bredder med vannrette faner, og det konkrete
  forholdet står i panelet som står (#2994). Fra 375 til 860 px står navnet, prikken og pennen alltid
  på én linje, så prikken og pennen aldri står alene under navnet; pennen kan gå inn i polstringen
  til høyre. Under 375 px og ved forstørret tekst kan innholdet i fanen brytes. Under 561 px har
  fanene de korte navnene fra brevtråden: «Forholdet», «Vederlaget» og «Fristen».
- **Overskriftene i saken**: sakens tittel er `h1`, i omslaget eller i raden under topplinja når
  panelet er felt inn. Siden for sporet er `h2`, tråden `h3` og radene i tråden `h4` (#1908).
- **To kolonner i saken.** Over 1180 px står brevet til høyre for brevtråden.
  Den første fanen i topplinjen heter «Forholdet». Hele betegnelsen står over tråden.
  Begge kolonnene er høyst `--varden-ark` brede. Mellomrommet på sporsiden følger
  vindusbredden (7 prosent, minst 48 og høyst 112 px). Ytterkanten på hver side er
  minst halvparten av dette. Ved 1440 px blir brevet omtrent 619 px bredt, med
  43 px marger og 531 px tekstbredde. Over arket står «Brev 2 av 2», piler for å bla i lesbare brev,
  PDF-nedlasting og fullskjerm. Når numrene har sprang, vises brevets nummer og plass
  i sporet hver for seg. «Sendt …» står ved plassen i tråden, utenfor arket, som dempet tekst
  uten ramme, så det ikke leses som en knapp ved ikonene
  ([LV-U102](../docs/plans/vedtak.md#lv-u102)). I raden står «Sendt herfra» under arket.
- **På smal skjerm** fortsetter den hvite arbeidsflaten helt ut til kantene.
  «Varsler og datoer» og «Tilknyttede krav» er lagt sammen i alle bredder.
  Akseptfristene står alltid synlig under «Varsler og datoer».
- **En seksjon som foldes, har overskriften utenfor knappen** (`varden/Fold.svelte`): overskriften
  har en knapp med `aria-expanded`, og hele hoderaden er treffflaten. VoiceOver i Safari flater ut
  en overskrift i `<summary>` (WCAG 1.3.1). Det gjelder «Tilknyttede krav», «Varslene» i
  vederlagskravet og forbeholdet i begge kravskjemaene. «Varsler og datoer» har ingen overskrift og beholder `<details>`.
- **Meldinger over arbeidet holder seg i midtpanelet.** En kvittering, en beskjed om saken eller
  kontrakten og «Knyttet til» øverst på siden har samme kanter som kolonnen med arbeidet, på siden
  for et spor, i skjemaet og i brevkontrollen, og går aldri inn over panelet til høyre.
  `--surface-inset` og `--canvas` er for like til å skille meldingen fra panelet. Meldingen har
  derfor `--surface-inset` på hvit arbeidsflate og `--surface` der siden ligger på `--canvas`, som
  i brevkontrollen. Brevet følger overskriften i arbeidet, så de to begynner på samme høyde også
  når en melding står over. På 1180 px og smalere, der kolonnene står under hverandre, fyller
  meldingen bredden (`Vardensak`, #3313).
- **Skjema og brevkontroll.** I skjemaet er mellomrommet 48 px. Skjemapanelet i
  `Arbeidsflate` kan bruke inntil 500 px (`--varden-skjemapanel`). I brevkontrollen står arket
  der skjemaet sto og panelet der oppsummeringen av utkastet sto, med samme bredde og
  mellomrommet fra sporsiden, så stegene «Skriv brevet» og «Kontroller og send» står på samme
  sted (oppdragsgiver 12.12, #2910). Brevet som leses ved siden av skjemaet, beholder
  arkbredden i skjemaet. Skriften i selve brevet følger fortsatt avsenderen.

Verdiene står på `:root` og `:root.dark` i `termino.css`. Klassen `.termino` står på
rotcontaineren i hver side og gir den Geist med like brede sifre.
[`fargetokens.test.ts`](../src/lib/fargetokens.test.ts) prøver dem, også utkastfargen og
feltkanten fra #1258.

- **Flatene skifter bare i lyshet**: `--canvas` under, `--surface` for innhold,
  `--surface-warm` for hover og tabellhoder, og `--surface-inset` for felt og innfelte
  områder. Valgt har `--surface-selected`.
- **Fire nivåer blekk.** `--ink` for verdier og overskrifter, `--ink-2` for etiketter
  ved verdier og støttetekst, `--ink-3` for metadata og `--ink-4` for dempet tekst. Alle fire nivåene
  holder 4,5:1 på flatene, så tekst dempes med et nivå og aldri med `opacity`.
  12 px i `--ink-3` er for metadata som referanse, dato og kilde. En virkning, som at en
  kravpost trekkes i brevet, og en opplysning som mangler, som en dato parten ikke har oppgitt,
  står i 14 px i `--ink-2` (#2703).
  [`fargetokens.test.ts`](../src/lib/fargetokens.test.ts) feiler under kravet for
  flatene den lister i `FLATER`, ikke for andre flater eller lokale overstyringer.
- **Kanter, ikke skygger.** Strukturen tegnes med `--rule`, `--rule-subtle` og
  `--rule-strong`. Overlegg og arket ved siden av brevtråden har en svak skygge (`--overlay-shadow-sm`).

## Typografi

Brevskriftene ble valgt 07.11 (oppdragsgiver), etter en sammenligning av fire brevskrifter, og
Geist i grensesnittet 18.12, etter en sammenligning med Oslo Sans, Figtree og Inter i løsningen.

- `--font-sans` (Geist) for grensesnittet, 14 px med linjehøyde 1,5
  som grunnlag. Inter er reserveskrift. Grensesnittet har da en annen skrift enn begge partenes
  brev. Fila er sjekket inn med lisensen i `src/lib/skrift/`. Overskriftene på 20 og
  24 px har i tillegg `--sperring-20` og `--sperring-24`.
- **Vektene** (oppdragsgiver 18.12): overskrifter fra 18 px har 700. Titler, etiketter og
  spørsmål på 12–16 px, valgt fane og beløpet som fremheves, har 600. Knapper, lenker tilbake og
  saksnummer har 500, og brødtekst og metadata 400. Fremhevet tekst i en setning har 600. Geist har ekte
  halvfet, så 600 og 700 er to trinn. Initialene i brukermenyen er det eneste unntaket, med 700
  på 13 px.
- **Tall i Geist med `tabular-nums`**, som `.termino` setter: beløp, dager, datoer og ID-er i grensesnittet står
  under hverandre og flytter seg ikke. I brevet står de i brevskriften, også med
  `tabular-nums`. Varden bruker ikke en egen tallskrift.
- **Kontraktsblankettene i #3156** ([LV-U112](../docs/plans/vedtak.md#lv-u112)) har
  felles profil uten logo, med IBM Plex Sans for begge parter. Organisasjon, kontraktsrolle
  og underskrifter identifiserer avsenderen. Eget brevhode viser prosjekt og kontrakt,
  «Brev» med full dokumentkode, dato og «Svarer på» når det finnes et brev å svare på.
  «Arkivsak» står i bunnteksten når den er oppgitt. Reglene for avsenderprofil, referansefelt
  og logo nedenfor gjelder ordinære brev. Endringsordre og forsering vurderes separat.
- **I ordinære brev følger brevskriften avsenderen.**
  Hele brevet står i avsenderens skrift: avsender, mottaker, referanser, tittel og tekst, med
  samme oppsett og vekter for begge parter. Stempelet «Sendt …» og linja under brevet er appens,
  står i skriften til grensesnittet og står utenfor arket ([LV-U26](../docs/plans/vedtak.md#lv-u26),
  [LV-U59](../docs/plans/vedtak.md#lv-u59), [LV-U101](../docs/plans/vedtak.md#lv-u101) og
  [LV-U102](../docs/plans/vedtak.md#lv-u102)).
  - Byggherrens brev står i Oslo Sans (`--font-brev-bh`) i 11 pt. Det er
    Oslo kommunes skrift, og lisensen gjelder bare Oslo kommunes egen kommunikasjon. Den
    brukes derfor aldri i totalentreprenørens brev. Filene hentes fra
    `@oslokommune/punkt-assets` og sjekkes ikke inn.
  - Totalentreprenørens brev står i IBM Plex Sans (`--font-brev`) i 11,5 pt
    ([LV-U101](../docs/plans/vedtak.md#lv-u101)). Plex står 5 % større enn Oslo Sans, så de
    ser like store ut: x-høyden er 0,516 em mot 0,530, og tegnene er 7 % smalere. Filene er sjekket
    inn med lisensen, i `server/skrift/` som woff og `src/lib/skrift/` som woff2, fordi pakken
    `@ibm/plex-sans` sender telemetri til IBM ved installasjonen. Et brev frosset med Source Serif 4 lastes ned med
    den ([LV-U58](../docs/plans/vedtak.md#lv-u58)).
  - Tegn brevskriften mangler, står i Noto Sans og Noto Sans Math
    ([LV-U26](../docs/plans/vedtak.md#lv-u26)).
  - Tittelen i brevet er 20 px for begge parter. Den dempede tittelen, når brevet leses ved
    siden av et utkast, har brødtekstens størrelse og vekt 600 (#1659).
  - Utdrag i brevtråden står i skriften til grensesnittet, 14 px. Andre sitater fra et brev står i
    avsenderens brevskrift og størrelse (#1659).
  - Begge brevskriftene har linjehøyde 1,6.
  - Brevskriftene står utenfor skalaen for grensesnittet: 11 pt hos byggherren og 11,5 pt hos
    totalentreprenøren, og størrelser i brevet som er relative til brevteksten (`em`), så de
    følger avsenderens skrift. Grensesnittet beholder 14 px (oppdragsgiver 14.12, #2928).
  - PDF-en som sendes, skal ha samme skrift og størrelse som forhåndsvisningen (#1652).
- **Referansene i brevhodet står på faste plasser i én linje**, som i Oslo kommunes brevmal:
  Deres ref., Vår ref. og Dato i hver sin kolonne, med ledeteksten over verdien, også på smal
  skjerm. Mangler Deres ref., står ledeteksten med tom verdi, så Dato alltid står øverst til høyre
  ([LV-U91](../docs/plans/vedtak.md#lv-u91)). Websak-nummeret
  står under Vår ref. hos byggherren og under Deres ref. hos totalentreprenøren, og ledeteksten får
  «(saksnr.)». Sakens kode står i tittelen og referansene, ikke i et eget felt. Avsenderen står i
  brevhodet ved logoen, mottakeren som organisasjon, «v/ navn» og part, og prosjektet dempet over
  tittelen ([LV-U90](../docs/plans/vedtak.md#lv-u90)).
- **Avsenderen står øverst til venstre** ([LV-U102](../docs/plans/vedtak.md#lv-u102)):
  organisasjonen fet i 17/11 em, og parten dempet under i 10/11 em. Logoen står øverst til høyre
  i byggherrens brev, omtrent 20 mm bred. Mottakerens organisasjon står fet. Nederst står en
  bunntekst under en tynn linje i 9/11 em: avsenderen, hos byggherren med «Oslo kommune» dempet
  under, postadressen og dokumentreferansen. PDF-en har bunnteksten på hver side med
  «Side x av y», merket som artefakt, så lesingen tilbake hopper over den.
- Hierarkiet bygges med vekt og blekknivå før størrelse.

## Avstand, mål og radius

- **4 px-rutenett** (`--spacing-1` til `--spacing-12`). Tett i sporoversikten og
  skjemaene, mer luft rundt brevteksten.
- **Rytmen i brevskjemaet** (#3142). Den første seksjonsoverskriften står 32 px under siste
  linje i hodet når ingenting står mellom, seksjonene har 24 px på hver side av hårlinja, og
  svarvalgene står 8 px under spørsmålet (`Utkastkort`, `Spoersmaal`, `Knapperad` og `Valg`).
  «Legg til kravpost» og «Legg til frist» er kompakte lenkeknapper (`kompakt` i `Knapp`) 12–16 px
  under posten, fordi den siste åpne posten ikke har luft under seg (`skjemaelementer.css`). «Legg til særskilt vederlagsjustering» er en
  egen seksjon med 12 px over og under linja, så ny post og særskilt justering holdes adskilt
  uten tomrom.
- **Faste mål har navn i `termino.css`**: hodet over hver seksjon på sporsiden
  (`--varden-seksjonshode`). Kolonnebreddene i postlinja i vederlagskravet står
  utenfor rutenettet, fordi de er tilpasset innholdet: oppgjørsformen, PNS og beløpet (#2913).
- **Smal skjerm:** støttekolonnen legges under arbeidet under 1180 px, og panelet over
  arbeidet under 860 px, som i prototypene (#1461).
  En tabell ruller ikke vannrett. Under 720 px står navnet på raden over verdiene sine, så alle
  kolonnene er synlige ([U-2 i BF-44](../docs/domenetabell/brukerforlop/BF-44.md#u-2)).
- **Radius betyr noe** (#1402). Knappene har 6 px (`--r-knapp`), som bokser inne i et kort,
  og en handling skilles med fyllet: `--brand` for primærhandlingen og ramme for den sekundære
  (oppdragsgiver 17.11, #2163, skissen
  [brevtraaden.html](../docs/design/prototyper/brevtraaden.html)). Kort har 6 px radius (`--r-kort`). Brevpanelet til høyre
  har rette hjørner og en svak skygge. Merker og stempler, som «Registrert»,
  «Inngår i EO-012» og «Sendt …», har 2 px (`--r-merke`), så de leses som merker på et
  dokument og ikke som knapper. Felt, valg og vedlegg har 4 px (`--r-felt`), og bokser
  inne i et kort 6 px (`--r-innfelt`). Tokenene står i `termino.css`.
- **Høyst tre nivåer av flater** (#1663): seksjonen har nummer og
  overskrift uten ramme, elementet er en rad med hårlinje, og feltet har bare sin egen kant.
  Ingen kort i kort. Hjemmelen står som dempet tekst til høyre på linja med overskriften i et
  skjema, ikke som et merke (`varden/Hjemmel.svelte`, oppdragsgiver 16.11).
  Blekket går til innholdet, ikke til beholderne.

## Farge som betyr noe

Varden har ingen statusfarger utenom `--danger` for feil, og flaten i brevtråden under. Den
doble ringen for enighet er form, ikke farge.
En ny farge brukes bare der en regel her eller et vedtak sier det. Den gjentar det teksten
sier, og står aldri alene. Før en ny farge prøves form og tekst (#1646).

- **Den doble ringen viser virksom enighet** mellom partene, slik kjernen utleder den, og bare i brevtråden: sammenfall
  mellom et krav og et svar, og et svar totalentreprenøren har godtatt. Begge radene i paret får
  en ytre ring i `--brand` rundt partssymbolet, 2 px med 3 px luft, og datolinja sier det i tekst: «godkjenner kravet
  i brev 5» og «godkjent i brev 6» ved sammenfall (oppdragsgiver 30.11, se «Brevene»), og
  «svaret godtatt i brev 5» og «godtar svaret i brev 4» ved aksept, med «avslaget» for «svaret» når svaret avslår (#3622). Ved aksept er paret svaret og
  aksepten, de samme brevene panelet viser, og kravet svaret gjaldt, er hvitt (oppdragsgiver
  02.12, #2582). Bare en virksom enighet får ring. Er den betinget, får kravet og svaret
  den aktive tonen, og vilkåret står i brevet (oppdragsgiver 30.11). Raden er hvit: grønt er
  handling og det som gjelder, og det partene er enige om, trer tilbake (oppdragsgiver 12.12,
  #2910, i stedet for den grønne flaten fra 30.11). Ringen erstatter haken til høyre i raden
  (oppdragsgiver 17.12, #3086): en hake er generisk, mens ringen får betydning av formen, fylt
  eller åpen, stiplet, delt eller dobbel. Skjermleseren får ordet fra datolinja etter
  avsenderen: «godkjent», «godtatt», og «enig» for forholdet. Står pekeren på ringen, fokus på
  tittelen i raden med ringen, eller pekeren eller fokus på en henvisning i datolinja, får
  symbolet på brevet det hører sammen med en lys kant (`--parfremheving`). Flaten og streken
  til venstre endres ikke, og det åpne brevet skifter ikke. Med to par i tråden er det
  henvisningene i datolinja som sier hvilke brev som hører sammen.
- **En lys Fjord-tone er det som gjelder**, bare i brevtråden: gjeldende krav eller
  påberopelse, gjeldende svar og et varsel som står alene. Datolinja sier «gjeldende …».
  Brevnummeret står i fet skrift i primærfargen. Gjeldende brev har en egen tone
  (`--flate-gjeldende`) som skiller seg fra valgt flate, hover og innfelte flater med minst 1,15,
  i lys og mørk modus (oppdragsgiver 13.12, #2912). Tonen er Fjord: 20 % av `--fjord` mot hvit
  i lys modus, og i mørk modus en like kjølig tone med samme lyshet som den grønne tonen hadde
  (oppdragsgiver 17.12, #3085). Den er kjøligere enn grønnfargen ved omtrent samme kontrast, fordi flaten også ligger
  på et avslag og ikke skal antyde et godt utfall
  ([notatet](../docs/design/prototyper/brevtraaden-v4.md#hvorfor-fjord-ble-valgt)). Det er ingen
  linjer mellom brevene, og forbindelsesstreken (`--traadstrek`) skiller seg fra hvit og gjeldende
  rad med minst 1,15 (#3088). Tekst og fokus prøves fortsatt mot selve brevflaten. Streken til venstre viser hvilket brev som er åpnet.

- **Utkast og interne ting** har `--draft`, `--draft-bg` og `--draft-border`, med
  stiplet kant. Det som ikke er sendt, skal aldri se sendt ut.
- **Fokus** vises med `--control-focus` og `--control-focus-ring`.
- **Treffet i søket i brevtråden** har `--soeketreff` og fet skrift, og skiller seg fra hvit og
  gjeldende rad med minst 1,15. **Kanten på sekundærknappen** ved sporet er `--knappekant-sekundaer`
  og holder 3:1 mot flaten (oppdragsgiver 13.12, #2912).
- **Svak rød i brevkontrollen** (`--danger-bg` med rød kant til venstre) står bare ved virkningen av
  en handling som ikke kan gjøres om, som «Trekk saken», og ikke ellers i flaten. Teksten
  sier selv at handlingen ikke kan gjøres om (`kanIkkeGjoeresOm` i `Brevkontroll`; #1615). Trekket av påberopelsen og av hele kravet bruker den (#2013).
- **Rød knapp** (`variant="fare"`) står bare i dialogen som bekrefter en handling som ikke kan
  gjøres om, som «Forkast utkast» i den nye versjonen av påberopelsen og i svarskjemaene for
  vederlaget og fristen (PR 1650, #1925).
- **En farge sier aldri det appen ikke kan slutte.** Ingen rødt for «for sent» og
  ingen farge for alvorlighet ved en frist. Vedtakene i [vedtaksfila](../docs/plans/vedtak.md)
  avgjør hva visningen kan si.

## Knapper, skjemaer og feilmeldinger

Bygger på rådene i Punkt om [plassering av knapper](https://punkt.oslo.kommune.no/latest/god-praksis/plassering-av-knapper/),
[gode feilmeldinger](https://punkt.oslo.kommune.no/latest/god-praksis/gode-feilmeldinger/),
[skjemadesign](https://punkt.oslo.kommune.no/latest/god-praksis/skjemadesign/) og
[deaktiverte knapper](https://punkt.oslo.kommune.no/latest/god-praksis/disabled-states/),
med egne ord (#1187). Hvilke handlinger som vises, og når en knapp er inaktiv, står
i [MM-U25](#mm-u25) og [MM-U32](#mm-u32). Tilgjengeligheten kontrolleres etter
[`uu-sjekk`](../.claude/skills/uu-sjekk/SKILL.md).

- **En lenkeknapp som åpenbart er en handling, er dempet** (`dempet` i `Knapp`): den står alene
  på en fast plass til høyre i en rad eller ved en overskrift og begynner med et verb, som
  «Send innlegg», «Send varsel» og «Endre» ved en kravpost. «Fjern posten» og «Trekk …» står fast
  til høyre i foten til den åpne posten, og «Godkjenn dagene som gjenstår» til høyre for overskriften
  «Fristforlengelse» i fristsvaret, med hjemmelen på linja under (#3142). «Legg til» har pluss
  foran og står også uten understrek til pekeren kommer. Den har primærfargen uten
  understrek og vanlig vekt, og får understreken ved pekeren og fokus. En lenke i løpende
  tekst, en lenke til en annen side og en handling under innholdet den gjelder, som «Korriger
  datoen», beholder understreken (oppdragsgiver 12.12, #2910). Det gjør også lenkene i en
  informasjonsflate, som «Gå til forholdet» i svaret på vederlag og
  frist mens påberopelsen ikke er besvart (`Svarskjema`, GR-U47, #3153).

- **Knappene i en gruppe står vannrett ved siden av hverandre**, venstrestilt, i
  rekkefølgen primær, sekundær, tertiær, også i dialoger. Er det ikke plass, for eksempel
  på smal skjerm, brytes de til neste linje i samme rekkefølge. Den visuelle rekkefølgen er
  den samme som i DOM-en, så tab-rekkefølgen følger den. Handlinger av et annet slag, som
  «Slett utkastet», står ikke i samme gruppe. I en dialog som ber om bekreftelse, står den
  røde knappen etter den trygge handlingen, som «Behold utkastet» før «Forkast utkast»
  (oppdragsgiver 27.11, #2493).
- **Knappeteksten sier hva som skjer**, med et verb i imperativ og helst høyst tre
  ord: «Send svar», ikke «OK». «Avbryt» betyr at ingenting lagres eller endres.
- **Feltene står under hverandre**, med label over feltet og hjelpeteksten under
  labelen. Labelen har ikke kolon, og plassholdertekst bærer aldri mening. Labelen har
  vekt 600 i `--ink` og brødtekstens størrelse, som spørsmålet over en gruppe valg, og
  hjelpeteksten 14 px i `--ink-3`. Det gjelder i alle skjemaene, også kravskjemaene
  (oppdragsgiver 16.11, #1925). Unntaket er punkter under en felles overskrift, som
  begrunnelsen per punkt i svarskjemaet: labelen er nedtonet, vekt 400 i `--ink-2`
  (`underordnet` i `varden/Feltetikett.svelte`, oppdragsgiver 16.11, #2059). Ved to
  til seks alternativer vises alle, ikke en nedtrekksliste. En nedtrekksliste passer
  først når alternativene er for mange til å vises. En lang liste med grupper, som de
  17 forholdene, får en egen velger med søk og grupper (#1492). Et tekstfelt over flere linjer
  er `Tekstomraade`, et datofelt `Datofelt`, og et tall eller en kort tekst på én linje
  `Linjefelt`, med samme oppbygning (#2119, #2150).
- **Bredden på feltet følger svaret det venter.** Et datofelt er om lag så bredt som
  en dato med kalenderikonet, og et nummer eller en dato for endringsordren har et
  kort felt. Løpende tekst, som en tittel eller en beskrivelse, har full bredde
  (#1492).
- **Valgene står under hverandre**, i kort med lik bredde, så de leses som en liste
  (#1492). Unntaket er to korte svar som speiler hverandre, som «Ja» og «Nei» eller
  «Ja» og «Nei, kravet er tapt». De står ved siden av hverandre. Lange svar, og svar
  med en forklaring per svar, står alltid under hverandre. «Ja» står før «Nei»
  (oppdragsgiver 17.11, #2163). I svaret på vederlagskravet og fristkravet, og i svaret på et
  varsel som står alene, står to eller tre korte svar i en knapperad (under), også tre svar
  (oppdragsgiver 16.12, #3016, #3018, #3022). Det gjør også oppgjørsformen i totalentreprenørens
  vederlagskrav (#3017), og svaret på påberopelsen, svaret på forespørselen etter punkt 33.6.2 i
  fristkravet, enhetsprisene i en kravpost, typen dokument og hvem som sendte korrespondansen
  (#3082). I et svar lagt til står valget om varselet, spesifiseringen og forespørselen også i
  knapperaden, med det tredje svaret «Ikke omtalt» (`varden/Kortsvar.svelte`, #3082). Med et
  fjerde svar, som «Begrunnelsen er ikke et svar», står svarene som kort under hverandre.
- **Knapperaden** (`varden/Knapperad.svelte`, variant A i skissen
  [vederlagssvar-knapper.html](../docs/design/prototyper/vederlagssvar-knapper.html),
  oppdragsgiver 16.12, #3016) er for to eller tre korte svar som utelukker hverandre, uten
  forklaring per svar: «Ja» og «Nei, kravet er tapt», «Ja», «Nei» og «Ikke omtalt», «Fast sum»,
  «Enhetspriser» og «Regningsarbeid», «Hele», «Deler» og «Ingenting», «Alle», «Noen» og «Ingen»,
  og «Enig», «Avslår» og «Frafaller pålegget» (#3082). Svarene er korte, og spørsmålet sier hva de
  gjelder: «Kan du beregne dagene nå?» har «Ja» og «Nei, ikke ennå». Rapporten bruker den også for
  kolonnene i tabellen, med tre valg og et fjerde fra 1260 px (U-3 i
  [BF-53](../docs/domenetabell/brukerforlop/BF-53.md#u-3), #3101). Et svar med mer enn en kort
  tilføyelse, et svar med komma inne i en lang setning eller en forklaring per svar
  står som kort under hverandre. Raden er et spor i `--knapperad-spor` med kant i
  `--control-border-color`, og det valgte svaret er en brikke i `--surface` med kant i
  `--ink`, ikke en fylt knapp. Teksten beholder vekten når svaret velges. Brikken toner
  inn ved første valg og glir til et nytt svar; med redusert bevegelse står den på plass.
  Valgene er radioknapper, så piltastene og skjermleseren virker som for en radiogruppe, og
  hver knapp er minst 44 px høy. En opplysning om svaret, som beløpet totalentreprenøren
  tilbyr, eller «Svaret er en endringsordre» under «Enig», står dempet under teksten i knappen, og
  navnet skjermleseren leser sier hva den er. Henvisningen til NS 8407 står dempet til høyre på
  linja med spørsmålet når raden ikke har en overskrift over seg, som «pkt. 34.3.2» ved
  «Enhetsprisene» (`hjemmel`, #3082).
  Mangler svaret, står feilmeldingen under raden, og raden står nøytral. På smal skjerm
  fyller raden bredden, og knappene har luft til sidene. Et ord deles ikke: får svarene ikke plass
  ved siden av hverandre, også med 200 % tekst, står de under hverandre i sporet, og brikken glir
  loddrett (#3041). Et tillegg til spørsmålet, som avkrysningen «Krev spesifisert tilbud» med
  «pkt. 34.2.1» dempet under oppgjørsformen, står rett under raden i samme gruppe, uten egen
  overskrift, og navnet skjermleseren leser har posten det gjelder.
- **Filterbrikkene** (`varden/Filterbrikker.svelte`, T-4 i
  [BF-53](../docs/domenetabell/brukerforlop/BF-53.md#t-4), #3101) viser bare noen av radene i en
  tabell, én brikke om gangen. De har radiusen til knappene, 44 px og antallet i 12 px etter navnet.
  Den valgte har `--surface-selected`, kant i `--ink` og `aria-pressed`, og et trykk til viser alt
  igjen. En setning under brikkene sier hvor mange rader som vises og hva filteret tar med.
- **Formen på et valg følger hva svaret betyr** (oppdragsgiver 17.11, #2163):
  - Har begge svarene virkning, og skal skjemaet ikke svare for parten, er valget radioknapper
    uten forhåndsvalg. Et eksempel er «Ble det varslet uten ugrunnet opphold?» i byggherrens svar
    på fristkravet.
  - Finnes det et normalsvar, er valget en setning med en lenke til unntaket (se «Normalsvaret
    er en setning, unntaket en lenke»).
  - Én bekreftelse er en avkrysning, som «Jeg har kontrollert brevet».
  - Et valg som åpner et felt, er radioknapper med feltet under det valgte svaret. Har valget et
    normalsvar, er det en lenke i stedet (se «Normalsvaret er en setning, unntaket en lenke»).
  - Mange alternativer får en velger med søk og grupper, som forholdene.
- **Et valgfritt felt har «Valgfri» til høyre på linja med labelen**, som dempet tekst i 14 px
  (`varden/Valgfri.svelte`, som `Feltetikett` og `Valg` bruker, oppdragsgiver 16.11). Får ordet
  ikke plass til høyre, står det rett etter det siste ordet i labelen (oppdragsgiver 23.12,
  #3338). Ordet står ikke i labelen, og skjermleseren leser «<label>, Valgfri». Obligatoriske felt har
  `aria-required="true"` uten synlig merke. Appen bruker bare denne ene merkingen.
- **Forbeholdet er den siste seksjonen i skjemaet**, i kravskjemaene og svarskjemaene for
  vederlag og frist, som i brevet ([LV-U74](../docs/plans/vedtak.md#lv-u74),
  [LV-U95](../docs/plans/vedtak.md#lv-u95), #2720). Seksjonen heter «Forbehold» med «Valgfri»,
  og feltet vokser med teksten (`varden/Forbehold.svelte`). I en ny kravversjon sier
  hjelpeteksten at standpunktet til svaret står her, og viser til «Godta svaret». Har brevet
  flere svar, står ett felt per svar under overskriften
  ([LV-U81](../docs/plans/vedtak.md#lv-u81)).
- **Én leselinje til du åpner** (#1663). En liste med redigerbare
  elementer, som kravpostene, svarene per post og de besvarte punktene i et skjema, vises som
  leselinjer med faste kolonner, og én leselinje viser det brevet kommer til å si om elementet.
  Ett element er åpent om gangen, som et skjema med etikett over felt og «Ferdig» i bunnen, og
  et ubesvart element står åpent til det er besvart. Lesing og redigering får hver sin form, og
  den rolige tilstanden er den som vises mest. Prototypen er
  [vederlagskrav-te-v3.html](../docs/design/prototyper/vederlagskrav-te-v3.html).
- **Henvisningen til NS 8407 står dempet ved overskriften** til et punkt i svaret på
  vederlagskravet og fristkravet (#3018), til høyre på linja som «pkt. 34.1.2», og ikke i overskriften, i
  spørsmålet om oppgjørsformen eller i svarene (`Hjemmel` i `Spoersmaal`, oppdragsgiver
  16.12, #3016). Skjermleseren leser den med overskriften. Panelet «Punktene i brevet» har
  henvisningen dempet ved navnet på punktet på samme måte, også på smal skjerm, og svarene i
  panelet og leselinjene har den ikke i parentes («Mener regningsarbeid»). Verbene står
  (#3021). Brevet har henvisningen i overskriften som før.
- **Datoene ved varselet står som rader** i svaret på vederlagskravet og fristkravet, og i
  kravskjemaene for vederlag og frist: navnet, datoen og kilden, og til slutt tiden brukt i
  kalenderdager (`varden/Datorader.svelte`, oppdragsgiver 16.12, #3016, #3017, #3018, #3019).
  Gjelder svaret et annet varsel enn kravet eller påberopelsen selv, står varselet som «Varslet»,
  og kravet eller påberopelsen har sin egen rad («Kravet sendt»). Tiden er da «Tid til varselet»
  (#3284).
  At datoen er oppgitt av totalentreprenøren, eller rettet i et brev, står i kilden: «oppgitt i
  brev n» i kravskjemaet og «oppgitt av totalentreprenøren i brev n» i svaret. Totalentreprenørens
  vederlagskrav har radene ved varselet etter punkt 34.1.2 uten kilde, med «Varsles» før brevet er
  sendt. Når varselet gis i brevet, står linja «Gis i dette brevet.» først, så radene med
  «Varsles», så virkningen. Svaret på et varsel som står alene har datoene som setninger til det
  er gjennomgått.
- **To vekter på et valg** (#1663). Kortet med ramme står for et
  standpunkt på seksjonsnivå med svar som ikke får plass i knapperaden, som svaret på
  forespørselen med «Begrunnelsen er ikke et svar». Inne i et åpent element er
  valget radio og tekst, og bare det valgte svaret får flaten `--surface-selected`. Et valg med
  én forklaring per alternativ står som kort under hverandre. Korte svar i svaret på
  vederlagskravet og fristkravet, og på et varsel, står i knapperaden, også i en åpen kravpost
  eller frist (#3016, #3018, #3022). Oppgjørsformen i totalentreprenørens vederlagskrav står i
  knapperaden, også i den særskilte posten (#3017).
- **Normalsvaret er en setning, unntaket en lenke** (#1663). Et spørsmål
  med et klart normalsvar stilles ikke som en radiogruppe. Setningen sier normalsvaret med
  hjemmelen, og en lenke åpner unntaket. Det første tilfellet er varslene etter punkt 34.3.3 og
  34.4 for en kravpost: «Gis i dette brevet.», med lenken «Varselet for P2 er gitt før». Ordene
  står i [språkfila](../docs/sprak.md#ordene-i-brevene-og-skjemaene), «Varselet i kravet»
  ([VS-U49](../docs/plans/vedtak.md#vs-u49) og [VS-U50](../docs/plans/vedtak.md#vs-u50)
  sier hva TE kan oppgi, ikke hvordan spørsmålet stilles). Varselet om fristforlengelse og
  varselet om vederlagsjustering som står alene, sendes som normalsvar, og lenken «Legg til et
  varsel du har sendt før» åpner feltene for korrespondansen. Lenken «Send varselet nå» tømmer
  dem igjen (#3082).
- **Leselinja for et svar med lag** (#1663) viser standpunktet i det første
  laget som gjelder elementet, uten etiketten «Prinsipalt». Lagene under står som dempede linjer
  som begynner med vilkåret i klarspråk. Hvert standpunkt står på sin egen linje.
  Det gjelder skjemaet, panelet «Punktene i brevet», «Kravet og svaret» og brevtråden.
  Lagnavnene «Prinsipalt», «Subsidiært» og «Videre subsidiært» brukes i brevet og
  brevkontrollen (#2182, oppdragsgiver 19.11), med unntaket for svaret på kravet om
  vederlagsjustering under. En innsigelse som rammer hele kravet, står én gang over
  tabellen og gjentas ikke per element. Summene per lag hører til panelet. Tabellen i brevet og
  panelet følger [OV-U73](../docs/plans/vedtak.md#ov-u73); leselinja er skjemaets.
- **Lagene i teksten i svaret på kravet om vederlagsjustering** (V13 og V14 i
  [prototypen for brevform C](../docs/design/prototyper/brevform-c.html), arbeidsvalget 07.12 i
  #2737). Brevet har ingen lagslinjer der. Påberoper byggherren at et varsel kom for sent, står
  følgen i samme setning, med hjemmelen i parentes sist (V8). Etter den sier en setning hvilke
  standpunkter nedenfor som er subsidiære: «Byggherrens standpunkter nedenfor er derfor videre
  subsidiære.», eller «Byggherrens standpunkt til P2 …» når innsigelsen bare rammer én kravpost
  ([OV-U117](../docs/plans/vedtak.md#ov-u117)). «Videre» og «uansett» står bare når en
  innsigelse foran gjør standpunktet subsidiært. Etter avslaget av forholdet står setningen om at
  det ikke er grunnlag for kravet, og at standpunktene nedenfor er subsidiære
  ([LV-U98](../docs/plans/vedtak.md#lv-u98)). Står varselet i kravet innledningen viser til,
  står «i kravet» og ikke brevet (V2). Svaret på forholdet og fristen og svaret på varselet har
  lagslinjene som før.
- **Tabellen over beløpene i svaret på kravet om vederlagsjustering** står i punktet «Beløpene»
  etter postene og før forbeholdet, også med én post eller ett lag (V6,
  [LV-U97](../docs/plans/vedtak.md#lv-u97)). Kolonnene er «Post», «Krevd» og én kolonne
  «Godkjent» per lag der et beløp står, med laget i overskriften («Godkjent videre
  subsidiært») når svaret har flere lag (V7). Raden er posten med betegnelse og beskrivelse. En
  post uten fast beløp har oppgjørsformen i cellene, «Regningsarbeid» eller «Enhetspriser», og
  ikke «0 kr» (V10). «Sum» står sist med minst to poster med beløp. Beløpet står ikke i en
  setning ved posten.
- **Tabellen i vederlagskravet** står under overskriften «Vederlagsjustering», etter setningen
  «Beløpene i brevet er eks. mva.», som står én gang i brevet (V12,
  [LV-U97](../docs/plans/vedtak.md#lv-u97) punkt 6). Kolonnene er «Post» og «Krevd», med samme
  celler som i svaret. Den særskilte vederlagsjusteringen og rigg og drift er rader. En kravpost
  med prisnummer har det i parentes i raden. En post med bare et tilbud har bare raden. En post
  etter en beregningsregel har sitt punkt under tabellen, med varselet og anslaget eller
  overslaget. Setningen om tilbudet etter punkt 34.2.1 står sist. Tabellen har navnet fra overskriften over den.
- **Feltet som er med i et valgt nøkkeltall i rapporten**, har `--surface-selected` og en strek på 2 px i
  `--ink` under, likt nøkkeltallet selv (T-3 i
  [BF-53](../docs/domenetabell/brukerforlop/BF-53.md#t-3), #3101). Et krav uten beløp og et varsel
  som vises uten å være med, sier det med ord. Regnestykket står på `--surface-inset` under nøkkeltallene, med sakene som lenker.
- **Valgene i en visning som bare leses, ligger i adressen** (T-6 i
  [BF-53](../docs/domenetabell/brukerforlop/BF-53.md#t-6), #3101): utvalget, søket, filteret,
  sorteringen, kolonnene og gruppene. Adressen har bare det som avviker fra standarden, og byttes uten
  et nytt steg i historikken. Tilbakeknappen fører fra en sak til raden leseren åpnet.
- **Ingen innrykk på forklaringer.** En forklaring eller begrunnelse står aldri med innrykk eller
  venstrelinje, i noe brev, verken i visningen eller i PDF-en: partens tekst under et punkt,
  beskrivelsen av en kravpost og byggherrens begrunnelse står i margen som resten av punktet
  (oppdragsgiver 11.12 i [#2857](https://github.com/khjohns/endringsmeldinger/issues/2857)).
- **Partens tekst under et punkt** står i margen. Har punktet låst tekst, står ledeteksten «Begrunnelse» over den, dempet og i halvfet (V4 i
  [prototypen for brevform C](../docs/design/prototyper/brevform-c.html)). Under overskriften
  «Begrunnelse» i kravet og i punktet «Forbehold» er overskriften og løsningens tekst ledeteksten
  (V11, [LV-U81](../docs/plans/vedtak.md#lv-u81)). Et brev uten punkter, som påberopelsen, har
  partens tekst som et vanlig avsnitt. Regelen er `partensTekst` i `kjerne/frosset/tekst.ts`.
- **Overskriften på punktet for en kravpost** i svaret er posten selv, med hjemmelen for kravet
  i parentes: «2. P1 Ny fundamentering (punkt 34.1.1)» (V5).
- **Hindringen i fristsvaret** står i laget kjernen gir den etter
  [KA-U84](../docs/plans/vedtak.md#ka-u84). Brevet viser vilkåret med henvisning til punktet
  om innsigelsen. Oversikten bruker vilkåret fra laget under «For alle fristene».
- **Feilmeldingen står rett under feltet** og sier hva som hindrer (`CLAUDE.md`,
  «Skriv etter hva teksten gjør»), med forslag til retting der appen kan gi det. Den
  forsvinner når feltet er rettet. Når kontrollen skjer, og hva som vises øverst i
  skjemaet, står i [MM-U32](#mm-u32). En feil fra serveren beklager og sier hva parten kan gjøre;
  en feil i utfyllingen går rett på sak. Ingen feilmelding i en egen dialog.
- **Skjemaelementene er tegnet av Varden** (oppdragsgiver 17.11, #2163, skissen
  [skjemaelementene.html](../docs/design/prototyper/skjemaelementene.html)). De er ekte
  `input`-elementer med `appearance: none`, så tastaturet og skjermleseren er nettleserens, og ingen
  komponent bruker `accent-color`.
  - Radioknappen er en ring på 20 px i `--ink-3`, som partene i tråden. Valgt er ringen i blekk med
    en prikk på 10 px.
  - Avkrysningen er en firkant på 20 px med hjørnene til stempelet (`--r-merke`). Krysset av er den
    fylt med blekk og har et hakk i flatefargen.
  - I et valgkort er hele kortet treffflaten, minst 44 px. Valgt kort har `--surface-selected` og
    kant på 1 px i blekk, og teksten beholder vekten, så den ikke flytter seg.
  - Et felt er minst 44 px, med kant i `--control-border`, som holder 3:1 mot flaten (WCAG 1.4.11), og `--ink-3` ved hover (oppdragsgiver 18.11). Et tall står til
    høyre med `tabular-nums`, og enheten står i en egen flate i `--surface-inset`.
  - Fokus er ringen i `--control-focus` rundt kortet eller feltet. Inaktivt er `--surface-inset`
    med `--ink-4`. Feil er kanten i `--danger`, med meldingen under feltet. En gruppe valgkort
    står nøytral, og meldingen står under valgene (oppdragsgiver 05.12, #2698).
  - Prikken og hakket kommer på 120 ms med ease-out, og ikke når brukeren har valgt redusert
    bevegelse.
- **Utseendet velges med tre valg:** «Lys», «Mørk» og «Som systemet», som radioknapper i
  brukermenyen, ikke en bryter eller et ikon alene, fordi valget har tre tilstander (oppdragsgiver
  17.11, #2163, #1451). Valget lagres i `koe-theme`, som `app.html` leser. «Som systemet» følger
  `prefers-color-scheme`, også når innstillingen endres mens siden er åpen.
  `toppen/Temavelger.svelte` viser «Utseende» i 14 px og det aktive valget under i 12 px i
  `--ink-3`. Til høyre står `Sun`, `Moon` og `SunMoon` fra Lucide i 16 px, med navnet på
  hvert valg på radioknappen. Sporet og brikken følger knapperaden. På berøringsskjerm
  er hver trefflate 44 × 44 px.
- **Meldingene har tre former** (oppdragsgiver 23.12, #3386, skissen
  [meldingene.html](../docs/design/prototyper/meldingene.html)):
  - **En status** sier at noe har skjedd, eller at noe er i veien nå. Den har ikon og
    overskrift, og overskriften er den første setningen (`tekst` i `Melding`). Den har hake når
    det gikk bra, og er rød når en feil eller en mangel stopper det brukeren gjør. Den leses opp
    når den kommer.
  - **En forklaring** forklarer det som står på siden. Den har ikke ikon, og har overskrift bare når
    den gjelder hele saken eller sakslisten, eller har to lenker. Den leses ikke opp av seg selv.
    Kommer den av det brukeren fyller ut, står den i en levende region som finnes fra før.
  - **Hele siden** står når innholdet ikke kunne hentes (`Lastefeil`). Den har ikke ikon eller
    rød kant, er venstrestilt og viser klokkeslettet for siste forsøk, ikke feilkoden.
  - **Handlingen er en lenke** til slutt i meldingen, etter teksten, og høyst to. Lista over det
    som mangler, har en lenke til hvert felt. Handlingen er en knapp bare når meldingen er hele
    siden eller hele listen. Ber teksten brukeren gjøre noe siden kan gjøre, har meldingen lenken.
    Står knappen rett ved meldingen fra før, gjentas den ikke.
  - **Flere meldinger:** Det som nettopp skjedde, er én melding, med det siste som skjedde som
    overskrift. To forklaringer på samme sted er én melding med et avsnitt til hver. En status og
    en forklaring slås ikke sammen: statusen står øverst, en feil først, med 8 px mellom, og
    teksten begynner på samme sted i begge (`underStatus`).
- **En feil har én form** (oppdragsgiver 17.11, #2163, skissen
  [feilmeldingene.html](../docs/design/prototyper/feilmeldingene.html)). Det gjelder lista over det
  som mangler og en sending som feiler:
  - Kanten til venstre og ikonet er i `--danger`. Flaten er nøytral. Ikonet gjør at fargen aldri
    står alene.
  - Tittelen i halvfet sier hva som skjedde, som «Brevet ble ikke sendt». Linja under sier hvorfor,
    og så hva parten kan gjøre, som en lenke eller et råd.
  - Visningen eier teksten for hver feilkode, og viser ikke serverens melding direkte.
  - Et usikkert utfall er ikke en feil. Kanten er i blekk, tittelen er «Vi vet ikke om brevet ble
    sendt», og knappen er «Prøv å sende igjen». Skjemaet for ny sak har egen tittel og tekst, om
    at saken kan være opprettet (U-12 i BF-05). Brevet har den stiplede kanten, men ikke stempelet
    «Utkast · ikke sendt», for det kan være sendt. Det vises i stedet for skjemaet til serveren har
    svart, også etter en ny lasting (#3748). Datoen i brevet er «Settes ved sending», og
    avkrysningen før sendingen vises ikke (#3670). På smal skjerm står meldingen i den faste linja
    rett over knappen (#3760).
  - Når brevet er sendt, står «Sendt <dato> kl. <tid>» over arket, ved lenken tilbake til saken
    ([LV-U102](../docs/plans/vedtak.md#lv-u102)). Kvitteringen står under den og over arket, så
    den synes uten å bla, og leveringen til Catenda står i samme melding (oppdragsgiver 23.12,
    #3386).
  - En sak som ikke kan hentes, står på arket, innenfor kantene til arbeidsflaten, uten rød kant og
    uten ikon, som i skissen (oppdragsgiver 18.11). Arket er hele siden, så tittelen bærer beskjeden.
    Kan saken ikke leses fordi den ikke finnes eller parten ikke har tilgang, sier siden begge
    deler, uten å skille dem, og har bare «Til sakslisten».

## Ordene i visningen

Ordene i brev og skjemaer står i [språkfila](../docs/sprak.md). Punktene her er flyttet fra
vedtaksregisteret (#1534).

- <a id="ov-u75"></a>**OV-U75** Visningen viser til bestemmelsene i NS 8407 med «punkt», for
  eksempel «punkt 33.4» og «jf. punkt 31.3». Der henvisningen står alene som merke, eller i en
  tabellcelle uten en setning rundt, står «pkt. 33.4». Skjermbredden avgjør ikke valget. Lover
  står med «§», for eksempel «avtaleloven § 4». Tekst parten skriver selv, endres ikke.
- <a id="ov-u87"></a>**OV-U87** Uttrykket «Kravet som gjelder» brukes ikke om forholdet. I
  oversiktene over vederlag og frist står det om den gjeldende versjonen av kravet. Hva forholdet
  heter i visningen, står i [U-9 i BF-05](../docs/domenetabell/brukerforlop/BF-05.md#u-9). Posten
  endrer ingen vedtak.
- **Visningen viser til et brev i saken i kortform**, med brevets nummer i saken: «brev 5»,
  «Siste: brev 5 fra byggherren». Merkingen og datoen står i brevhodet og i brevet selv, der brevteksten
  viser til et tidligere brev etter [LV-U53](../docs/plans/vedtak.md#lv-u53). Registrert
  korrespondanse uten nummer omtales som i brevteksten, med parten, typen og datoen (LV-U42).
  Datolinja i tråden har kortform («Brevtråden, versjon 3»).
  Tekstene står i `brevref` i `src/lib/components/varden/tekster/felles.ts` (#1631).

## Kravene, sporene og handlingene

Punktene her er flyttet fra vedtaksregisteret (#1534). Hvert punkt har ID-en fra registeret, og
i parentes vedtakene der den bindende setningen står, og de senere postene som har endret
punktet. Det juridiske står i vedtakene, ikke her.

- <a id="mm-u22"></a>**MM-U22** Hvert krav har én kort betegnelse fra en fast liste, som bare
  sier hvilket utsagn eller hvilken relasjon som foreligger, med partenes siste krav og svar og
  brevet under. Saken har ingen samlet betegnelse, unntatt når kravene er avgjort ([OV-U10](../docs/plans/vedtak.md#ov-u10)),
  avslaget på grunnlaget er godtatt (SK-01), grunnlaget er trukket ([GR-U5](../docs/plans/vedtak.md#gr-u5)) eller saken
  ikke er forstått ([MM-U2](../docs/plans/vedtak.md#mm-u2)). Lista står i [MM-U30](#mm-u30)
  (presiserer [OV-U3](../docs/plans/vedtak.md#ov-u3), OV-U10, GR-U5, MM-U2, [MM-U15](../docs/plans/vedtak.md#mm-u15) og [B-03 om dokumentet](../docs/plans/vedtak.md#b-03-dokument);
  snevret inn av [MM-U39](../docs/plans/vedtak.md#mm-u39)).
- <a id="mm-u30"></a>**MM-U30** Hvert spor har høyst én betegnelse, i denne rekkefølgen:
  «Trukket»; «Byggherren har bedt om spesifisert krav (punkt 33.6.2)» (bare frist, til
  forespørselen er besvart); «Svar ikke registrert»; «Byggherren har frafalt
  pålegget» (bare grunnlaget); «Sammenfall»; «Byggherren har svart»; «Varslet»; «Ingen varsel eller
  krav i saken» (bare vederlaget og fristen). «Byggherren har svart» står når byggherren har et
  gjeldende svar, og «Varslet» bare når totalentreprenøren har varslet og
  ikke krevd (oppdragsgiver 16.11 i #2017). «Ingen varsel eller krav i saken» står når
  totalentreprenøren ikke har sendt eller lagt til et varsel eller krav i sporet, også når kravene
  er avgjort, men ikke i en sak som er avsluttet eller stengt ([OV-U125](../docs/plans/vedtak.md#ov-u125)). Siden for
  sporet har den i hodet med linja om hva saken har, og siden for forholdet viser begge sporene
  med den (U-2 og U-6 i [BF-51](../docs/domenetabell/brukerforlop/BF-51.md)). Byggherrens resultat, enighetens virkning,
  innsigelser, protester og passivitet står i linja under. Ligger det et innlegg etter siste
  brev i sporet, står det i linja under, uten tolkning ([OV-U99](../docs/plans/vedtak.md#ov-u99)
  punkt 6). Et krav som er falt bort, har «Falt bort» ([MM-U78](../docs/plans/vedtak.md#mm-u78)), også på siden for saken (#3701). Er det trukket først, står
  «Trukket» ([MM-U80](../docs/plans/vedtak.md#mm-u80)). Presiserer [MM-U22](#mm-u22) og
  [MM-U24](#mm-u24) (snevret inn av [MM-U31](#mm-u31) og [MM-U37](../docs/plans/vedtak.md#mm-u37); presisert av
  [OV-U43](../docs/plans/vedtak.md#ov-u43)).
- <a id="mm-u31"></a>**MM-U31** Betegnelsen gjelder til forespørselen er besvart, og bare så lenge saken ikke er lukket. Etter et godtatt
  avslag viser fristen det som ellers foreligger, for eksempel «Varslet». Snevrer inn
  [MM-U30](#mm-u30), i samme retning som [MM-U24](#mm-u24) og SK-01 (snevret inn av
  [MM-U37](../docs/plans/vedtak.md#mm-u37)).
- <a id="mm-u24"></a>**MM-U24** Ved kravet står det som foreligger: et krav uten registrert svar
  fra byggherren, et svar TE ikke har godtatt (med akseptfristen), eller en aksept etter fristen
  uten registrert svar fra byggherren. Betegnelsene sier hvem som har sagt hva, og ikke hvem som
  skal handle. At en part kan svare, vises bare ved handlingen parten kan gjøre, for eksempel
  «Svar på kravet» ved brevet om kravet. Løsningen vet ikke hva partene har sagt i innlegg eller
  utenfor løsningen (oppdragsgiver 15.11; snevrer inn designdelen i
  [OV-U97](../docs/plans/vedtak.md#ov-u97)). Fristveiledningen står ved kravet, regnet fra sendingen. Visningen
  sier ikke at en part har plikt, at en frist er oversittet, eller at TE ikke har flere krav
  (presiserer [VS-U2](../docs/plans/vedtak.md#vs-u2), [VS-U97](../docs/plans/vedtak.md#vs-u97), [HF-U5](../docs/plans/vedtak.md#hf-u5), [LV-U7](../docs/plans/vedtak.md#lv-u7) og [OV-U4](../docs/plans/vedtak.md#ov-u4); bindende i
  [HF-U11](../docs/plans/vedtak.md#hf-u11) og [HF-U23](../docs/plans/vedtak.md#hf-u23); endret av [MM-U34](../docs/plans/vedtak.md#mm-u34)).
- <a id="mm-u23"></a>**MM-U23** Ved kravet står partenes standpunkter med part, dato og
  henvisning til brevet, for eksempel «Byggherren: varslet for sent», og hvert tall skal kunne finnes igjen
  i et brev. En vurdering løsningen gjør selv, vises bare der et vedtak krever det, og teksten
  sier da hva den bygger på, så den ikke leses som en parts standpunkt. At visningen aldri sier at
  et krav er prekludert, tapt eller avgjort, står i [VS-U3](../docs/plans/vedtak.md#vs-u3) og [HF-U11](../docs/plans/vedtak.md#hf-u11), og at løsningen
  ikke legger en vurdering i munnen på en part, i [MM-U33](../docs/plans/vedtak.md#mm-u33). Posten utvider [HF-U2](../docs/plans/vedtak.md#hf-u2) og
  presiserer [MM-U12](../docs/plans/vedtak.md#mm-u12) (opphevet av MM-U50) (lesningen 04.11 i
  [#1534](https://github.com/khjohns/endringsmeldinger/issues/1534#issuecomment-6623211248)).
- <a id="mm-u25"></a>**MM-U25** Visningen viser bare handlingene parten kan gjøre nå. Kan et krav
  ikke lenger endres, sier kravet det i én linje, med henvisning til utsagnet som hindrer. Der
  [OV-U2](../docs/plans/vedtak.md#ov-u2) og [MM-U2](../docs/plans/vedtak.md#mm-u2) krever det, sier saken at noe må sendes utenfor løsningen
  (presiserer [OV-U2](../docs/plans/vedtak.md#ov-u2) og MM-U2; presisert av [MM-U32](#mm-u32)).
- <a id="mm-u32"></a>**MM-U32** En handling parten kan gjøre nå, er alltid aktiv. Mangler noe i
  skjemaet, kontrolleres det når parten sender, og skjemaet sier ved feltet og øverst hva som
  mangler. En knapp er inaktiv bare mens en sending pågår (presiserer [MM-U25](#mm-u25)).
- <a id="mm-u40"></a>**MM-U40** Varden har ingen arbeidsliste. Siden for saken viser hvilke brev
  som er sendt, av hvem og når, og sier ikke hvem som skal handle (opphever [MM-U29](../docs/plans/vedtak.md#mm-u29)).
- <a id="gr-u30"></a>**GR-U30** TEs handling for å trekke påberopelsen av forholdet heter
  «Trekk saken» (oppdragsgiver 04.12 i [#1635](https://github.com/khjohns/endringsmeldinger/issues/1635#issuecomment-7402623735),
  erstatter «Trekk påberopelsen»).

## Mønstre

Komponentene som brukes to steder eller mer, står i [komponentkatalogen](komponenter.md), som
genereres av hodekommentaren i hver komponent (#2117). Se der før du bygger en ny komponent. En ny
felles komponent får en hodekommentar, og katalogen skrives på nytt med
`node src/lib/komponentkatalog.ts`. Verdiene står i komponenten. Her står beslutningene om hvordan
mønstrene virker.

### Handlingene i Varden

Avgjort i designrunde 1 (#1391). Komponentene står i
`src/lib/components/varden/`.

- **Visningen er handlingsorientert.** Det som ikke trengs for å sende et krav eller svare
  på det, står ikke der. Arbeidet har ingen overskrift med spornavnet: lesingen begynner
  med det siste brevet og menyen, og svaret med utkastkortet.
  Regelen om overskriften gjelder siden for forholdet. På sidene for vederlag og frist står
  overskriften uten hjemmel (oppdragsgiver 12.12 i #2911,
  [U-1 i BF-44](../docs/domenetabell/brukerforlop/BF-44.md#u-1) og
  [BF-45](../docs/domenetabell/brukerforlop/BF-45.md#u-1)).
- **Visningen sier det løsningen vet, ikke hvem som skal handle.** Den viser hvilke brev
  som er sendt eller registrert, av hvem og når, og at et svar ikke er registrert. Den sier
  aldri hvem som skal gjøre neste handling, som «Venter på byggherren» eller «Neste steg»,
  fordi løsningen ikke vet det (#1402).
- **Hvordan løsningen virker, forklares ikke ved feltene.** Setninger som «Teksten tolkes
  ikke» og «Innholdet vurderes ikke» står ikke i flaten. Slike forklaringer hører på en
  egen side om løsningen (#1402). Varden har ingen infotips, heller ikke som ikon i hodet på et
  skjema (oppdragsgiver 17.11, #2163). Setninger om hva
  løsningen ikke avgjør, som «Om varselet kom i tide, avgjør partene», står ikke i appen i det
  hele tatt (#1663: «slik informasjon kan
  fjernes. Høres generelt ikke hjemme i appen»).
- **Én primærhandling per skjerm** (`Knapp` med `variant="primaer"`). I skrivesteget i skjemaene
  i `Brevskjema` er det «Se brevet før sending», nederst i skjemaet etter forbeholdet, med
  «Forkast utkast» ved siden av. Panelet har ikke knappen, og det er ingen linje nederst i
  vinduet. Ny sak, den nye påberopelsen og brevene med én dato har knappen på samme sted (#3065).
  Foten (`Skjemafot`) har en tynn linje over seg som skiller skjemaet fra knappen, og punktet
  rett over foten har ingen egen linje (oppdragsgiver 17.12 i #3075). Steget
  «Kontroller og send» i stegviseren gjør det samme som knappen, så den som har rettet ett punkt
  øverst, slipper å rulle, men er ikke en primærknapp. I kontrollsteget står avkrysningen og
  sendeknappen i panelet (oppdragsgiver 16.12, #3020).
- **Høyre kolonne i et skjema har panelet med hovedlinjene og tidslinja under.** Svarskjemaet og
  kravskjemaene for vederlaget og fristen får rammen fra skallet `Brevskjema` (#2119). Skjemaene
  for forholdet, ny sak og den nye versjonen av påberopelsen, har eget livsløp og går ikke gjennom
  `Brevskjema`, men har samme uttrykk og panelramme (`Panelramme`) (#2946). Panelet
  sier hva brevet sier. Tidslinja har datoene, også dem parten fyller ut før brevet er
  sendt (`Tidslinje` med `utfylt`). Datoene står ikke i panelet. Panelet står fast. I
  skjemaet for ny sak står tidslinja også fast, rett under panelet, når begge får plass i
  vinduet. Ellers ruller den under panelet (#1492). Det skjemaet viser fra et annet brev, står i
  et lite kort mellom panelet og tidslinja (`stoettekort`), som svarene fra forrige brev i
  svaret på et varsel lagt til mellom to krav (oppdragsgiver 25.11 i #2358).
- **Unntak: den nye versjonen av påberopelsen.** Arbeidsflaten har to roller (PR 1650). Den gule
  arbeidsraden under erstattes av «Utkastet er brevet mens det skrives» når det bygges (#2178):
  - En gul arbeidsrad med stiplet kant over begge kolonnene følger rullingen, unntatt på 640 px
    og smalere, der den ligger fast (PR 1650) (`Utkastrad`):
    «Tilbake til forholdet», skilt fra resten med en linje, siden sakslisten er felt inn, «Utkast»,
    brevet som skrives («Brev 3 · Oppdatert påberopelse») og mottakeren under, og
    «Forhåndsvis brevet» ytterst til høyre, så handlingen står ved brevet den gjelder. Det gule er
    raden, ikke utkastet. Raden står øverst, der «Tilbake til utkastet» står i brevkontrollen.
  - Utkastet står til venstre, som i kravskjemaene (#2946): emnet,
    «Begrunnelse», som kreves og vokser med teksten, «Vedlegg» (`Filvalg`), som er valgfritt og
    starter tomt ([U-8 i BF-10](../docs/domenetabell/brukerforlop/BF-10.md#u-8)), og «Forkast
    utkast» nederst (`Forkastutkast`). Mangler begrunnelsen, står beskjeden rett under feltet, uten lista øverst,
    siden feltet er alene (PR 1650).
  - Brevene TE bygger på, står til høyre, i verktøylinja og arket fra sporsiden (`Brevpanel`),
    som i «Lesing ved siden av». Byggherrens svar er åpent fra start, og «oppdaterer påberopelsen i brev N» under
    tittelen åpner kravet. Når brevet er lukket, står panelrammen med stempelet og stegviseren
    (`Panelramme`, #2946) og tidslinja lagt sammen under. Mens brevet er åpent, står stegviseren
    og stempelet over arket (oppdragsgiver 18.12 i #3066).
  - Brevkontrollen heter «Kontroller og send» og har bare mottakeren, siden avsenderen er TE selv.
  - Mønsteret er oversikt › arbeidsflate › bekreft, og hvert område har bare det som trengs for
    formålet sitt: å velge handling, å skrive og å kontrollere brevet før sending. Det som står
    fast i en ny versjon, står på oversikten med veien til det som kan endre det: «Korriger
    datoen» ved datoen i brevtråden, og «Annen hjemmel eller endringsordre? Opprett ny sak →»
    under kortet «Det du kan gjøre nå», før tidslinja. At forholdet og endringsordren står fast,
    sier skjemaet for ny sak, der TE velger dem.
  - I brevkontrollen står virkningen under en egen overskrift, «Når du sender», når det er en.
- **En knapp er aldri sperret** ([MM-U32](#mm-u32)). Mangler noe, står det rett under feltet og i en
  liste øverst i skjemaet, med lenke til feltet, og fokus flyttes til lista. Beskjedene
  vises først når parten har prøvd, og forsvinner når feltet er rettet. Kjernens
  avvisning av et svar uten begrunnelse står ved begrunnelsen. `Knapp` er inaktiv bare
  mens en sending pågår. Det som hindrer at brevet kan lages, står under knappen og får fokus.
  Skjemaene får forsøket, hindringen og fokuset fra `sendeflyt.svelte.ts` (#2118).
  I svarskjemaene gir en lenke fra lista synlig fokus på valggruppen og viser seksjonsoverskriften
  sammen med gruppen når begge får plass (#2183).
- **«Forkast utkast»** er en lenkeknapp nederst i skjemaet, adskilt fra primærhandlingen.
  Den spør i en dialog (`Forkastutkast`) med «Behold utkastet» og en rød «Forkast utkast»
  (`Knapp` med `variant="fare"`) ved siden av hverandre, i alle skjemaene som blir et brev, også
  ny sak (oppdragsgiver 17.12 i #3075). Skjemaet for ny sak har en egen tittel og tekst i
  dialogen og de samme knappene (designvalget 17.11 i #2119). «Hører ikke til saken» ved et
  dokument bruker den samme dialogen med «Avbryt» (OV-U150 punkt 2, #3561). Rødt på en knapp står bare der handlingen ikke kan gjøres om, og teksten sier det
  (PR 1650, #1925, #2119).
- **Utkastene i en sak ligger i én liste** (oppdragsgiver 24.12, #3344). Hvert utkast har sin egen ID, som skjemaet,
  kortet, vedleggene, brevkontrollen og nettleserhistorikken viser til
  ([modell C i vurderingen](https://github.com/khjohns/endringsmeldinger/issues/3344#issuecomment-8010765738)).
  Listen skal lagres i nettleseren.
- **Et utkast som ikke lenger kan sendes**, står med grunnen til at det ikke kan sendes, og «Forkast utkast». Teksten
  kan kopieres (oppdragsgiver 24.12, #3344).
- **Brukeren skal bli i brevkontrollen mens brevet sendes** ([8 A, oppdragsgiver 2.1.2027](https://github.com/khjohns/endringsmeldinger/issues/3670#issuecomment-8301629589)),
  fra de trykker «Send», til serveren har svart. Det gjelder inne i en sak som i ny sak og ny endringsordre. Avvises brevet,
  ser brukeren grunnen med en gang og går tilbake til utkastet med alt de har skrevet. Svarer ikke serveren, kan de gå
  videre etter 30 sekunder. Kjent ulempe: De kan ikke lese andre brev eller begynne på noe annet mens brevet sendes. Det
  erstatter «Resten av saken kan brukes som vanlig» i
  [svaret 24.12](https://github.com/khjohns/endringsmeldinger/issues/3344#issuecomment-8022775899). Utkastet kan fortsatt ikke
  endres mens brevet sendes.
- **Utkastet er brevet mens det skrives** (oppdragsgiver 17.11, #2163, prototypen
  [utkastet-som-brev.html](../docs/design/prototyper/utkastet-som-brev.html)). Det gule er
  krympet til stempelet «Utkast · ikke sendt» i panelet, og arket har stiplet
  kant. Under 1181 px står stempelet ved stegviseren over arket. Det sendte brevet har «Sendt …»
  utenfor arket ([LV-U102](../docs/plans/vedtak.md#lv-u102)). I skjemaet har hodet tre linjer:
  brevnummeret («Brev 4», bare når utkastet har et nummer), tittelen uten saksnummeret, og en
  linje som fortsetter tittelen og sier hvilket brev utkastet gjelder («i brev 3 av 1. oktober
  2026», der brevnummeret åpner brevet ved siden av). Mottakeren står bare for skjermleseren, og
  referansen og datoen står i brevkontrollen, med hele brevhodet (oppdragsgiver 16.12, #3020,
  skissen [brevhodet-i-skjemaet.html](../docs/design/prototyper/brevhodet-i-skjemaet.html)). Seksjonene er punktene i brevet, med samme nummer, og et punkt uten arbeid
  står som én dempet linje. Unntaket er kravskjemaene for vederlaget og fristen, der skjemaet har
  en annen rekkefølge enn brevet, og svarskjemaene: der har seksjonene og panelet ikke numrene, og
  numrene står i brevet og brevkontrollen (svar 2 A i
  [#2697](https://github.com/khjohns/endringsmeldinger/issues/2697#issuecomment-7440855525), og
  oppdragsgiver 06.12 for svarskjemaene, svar A i #2719). I svaret på fristen har de skjemaets
  egne navn, fordi overskriften i blanketten gjelder hele delen (BL-17, #3163). Svaret på flere varsler i ett brev
  har fortsatt nummeret per varsel (U-8 i BF-37).
  Punktet som venter på svar, har blekkstreken til venstre, og
  spørsmålet har brødtekstens størrelse (oppdragsgiver 05.12, #2696). En åpen post har flaten
  `--surface-inset` uten egen strek, i alle skjemaene (oppdragsgiver 14.12 i #2949). Flaten, foten
  med «Ferdig» og «Legg til» som lenke står én gang, i `Brevskjema` (klassene
  `aapen-post`, `postfot` og `leggtil`), og hvert skjema har sin egen markup for posten (#2945). Skjemaet har ikke hilsenen og navnet. Brevkontrollen, brevet og PDF-en har dem (LV-U25, LV-U90, oppdragsgiver 16.12, #3020). «Tilbake» står over arket, på samme sted i
  skjemaet og brevkontrollen, og stegviseren («Skriv brevet», «Kontroller og send») øverst i
  panelet. Panelet med hovedlinjene heter «Punktene i brevet», og tidslinja står under det som
  før, selv om prototypen ikke viser den. Det erstatter det gule hodet på utkastkortet og arbeidsraden (`Utkastrad`) når det
  bygges.
- **Krav om vederlagsjustering.** På stor skjerm
  står skjemaet på hvit flate. «Punktene i brevet» med stegene og utkaststempelet har stiplet
  kant på den grågrønne flaten. Under 1181 px står stempelet og stegviseren over arket, og
  oppsummeringen etter feltene. Det gjør de også når et tidligere brev står ved siden av i
  stedet for panelet (#3020).
  Kravskjemaet for fristen og de seks svarskjemaene har samme ramme, tittel, panel og seksjoner,
  og panelrammen (`Panelramme`) (#2942, #2945, #2946). Skjemaene for forholdet har den samme, og
  panelet i ny sak er `Hovedlinjer`. Varslene i ett brev, innlegget og brevene med én dato har
  det samme uttrykket (#2947). Uttrykket er det eneste i skjemaene, og unntakene har en grunn:
  numrene i seksjonene, summene og fordelingen på PNS bare i vederlagskravet (`Kravsummer`,
  #2943), og én post alene i et svar uten «Ferdig» (#2948). Panelet i
  varslene er `Kravpunkter` med tittelen «Varslene» (U-9 i BF-37), med ett punkt per varsel, og et
  punkt i panelet åpner raden. `Hovedlinjer` er panelet med linjene brevet får, i ny sak og brevene
  med én dato. Brevene med én dato har «Forkast utkast» under sendeknappen på smal skjerm.
  «Legg til dokument» har panelrammen med «Legg til» og «Avbryt», uten
  stegviseren, og stempelet sier «Utkast · ikke lagt til», fordi registrering ikke
  er sending. Tittelen
  i ny sak er en overskrift på nivå 1 når saken ikke finnes. Svarskjemaene har ikke numrene i
  seksjonene, svaret på flere varsler i ett brev har nummeret per varsel, og én post alene i et
  svar har ingen «Ferdig». I panelet står linjene i et svar under tittelen, fordi standpunktene er
  setninger, mens verdiene i kravskjemaene står til høyre. «Ferdig» i en åpen post er primærknapp, og «Legg til» er en lenke med pluss,
  i begge kravskjemaene (oppdragsgiver 14.12 i #2942). «Ferdig» er primærknapp også i svarene,
  fordi en åpen post ser lik ut i alle skjemaene (#2949, #2945). «Endre» på en besvart post i
  et svar er dempet, som i kravskjemaene, og «Svar» på en ubesvart post er en vanlig lenke. På
  samme måte har en lukket post som ikke er fylt ut, «Fyll ut» som vanlig lenke i kravskjemaene og
  endringsordren, og en utfylt post har dempet «Endre» (oppdragsgiver 19.12 i #3143). En frist som
  står to ganger, er fylt ut. I
  fristsvaret står nummeret og navnet på fristen én gang per post: den åpne posten har
  overskriften fra brevet, og raden har navnet under «Frist» (#3142). Fristene står som poster i panelet, med
  nummeret, navnet og dagene, som kravpostene i vederlagskravet. En post i panelet åpner posten og
  flytter fokus til første felt, som «Endre». En trukket post åpnes ikke, og fokus går til «Angre».
  Hvert skjema åpner sine egne poster (oppdragsgiver 14.12 i #2949 og #2944).
  - Den åpne posten har betegnelse og beskrivelse som overskrift. Beløp og PNS står ved siden
    av hverandre når det er plass. Lukkede poster viser beløpet med «Overslag» eller «Anslag»
    under når det er en opplysning. Bare tilbud inngår i summen av faste beløp.
  - I oppsummeringen følger virkningen rett under den summen den gjelder. Beløpene er
    høyrestilt.
  - «Varslene» åpnes blant annet ved første krav og når det er varsler til en post.
    Uten noe varsel å vise faller delen og punktet i panelet bort (#3298).
    Et tomt forbehold er lagt sammen, i begge kravskjemaene (oppdragsgiver 14.12 i #2944) og i
    svarene på forholdet, vederlaget og fristen (#3142). Det åpnes fra panelet, og teksten står
    når det lukkes. Lenker
    til seksjonene åpner dem.
- **Brevkontrollen er lik for alle brevene** (oppdragsgiver 17.11, #2163, versjon 4 av prototypen).
  - Brevet står til venstre, med brevhodet og stempelet på samme sted som i skjemaet.
  - Panelet har stegviseren øverst, med «Kontroller og send» markert. Det har ingen egen
    overskrift og ikke merket «Utkast».
  - Under stegviseren står bare «Mottaker» og «Svarer på», fordi avsenderen er parten selv.
    Partene står uten «(BH)» og «(TE)».
  - «Punktene i brevet» har én linje per punkt, med samme nummer som brevet. Lista
    gjentar ikke brevteksten.
  - «Når du sender» står rett over avkrysningen, på `--surface-inset` uten strek, og med én
    påstand per setning. Det er der virkningen står, også den som før sto ved handlingen i tråden.
  - Legges svaret fram til godkjenning, står de samme setningene under «Når brevet er sendt», etter «Når du
    legger fram brevet» hos saksbehandleren og «Når du godkjenner» hos godkjenneren (KA-U87, #3743).
  - Sendeknappen sier hvem brevet sendes til, kort: «Send til totalentreprenøren».
- **Utkastet sier det selv.** Stempelet sier «Utkast · ikke sendt». Det sier ikke at
  brevet bare er synlig for teamet, fordi det er åpenbart for et utkast (oppdragsgiver 12.11 i
  #1663). Panelet med punktene og sendepanelet i brevkontrollen har ikke merket «Utkast» ved
  knappen (oppdragsgiver 17.11, #2163). Merket «Utkast» i panelet til venstre, og i sporraden der panelet er felt inn,
  vises bare når et annet spor er valgt, så statusen aldri står to steder samtidig. I fanene står
  det usynlig i den valgte fanen, så bredden ikke endres (#2992).
- **Lesing ved siden av** åpnes med brevnummeret i linja under tittelen, eller med brevet i
  raden i brevene med én dato. Brevet står i verktøylinja og arket fra sporsiden (`Brevpanel`):
  brevnummeret, «Sendt …», pilene, PDF og fullskjerm. Pilene blar i brevene i tråden på siden for
  sporet, og brevet lenken åpner, er med selv om det hører til et annet spor. Skjemaene har i
  tillegg «Lukk brevet» ytterst i verktøylinja. Sporsiden har ikke knappen (oppdragsgiver 18.12 i
  #3066). Mens brevet er åpent, står ikke panelet med punktene og tidslinja der, og stegviseren og
  stempelet står over arket. Under 1181 px står brevet i skjemaet, med den samme verktøylinja.
- **Handlingen står ved brevet den svarer på** på siden for forholdet, og på sidene for kravene
  når de bygges i oppsett B (U-16 i BF-44, #1898, #1906). Den står ved kravet når parten kan svare,
  og ved svaret når parten kan godta det eller sende en ny versjon. Hovedhandlingen er primærknappen,
  «Godta …» en sekundær knapp, og byggherrens «Send nytt svar» en lenkeknapp ved byggherrens
  eget svar, uten hjelpetekst (se «Brevene»). «Send innlegg» er en kompakt lenke i hodet til tråden, som «Legg til dokument» (BF-03, #1377). «Legg til
  dokument» er en lenke i hodet til tråden, uten hjelpetekst (R1-3 i #2180).
  **Som hovedregel står hver handling ved brevet den gjelder**, også de sjeldne: TEs
  «Oppdater kravet» før byggherrens svar ved TEs eget krav, «Be om antall dager» ved TEs varsel
  etter punkt 33.4, «Svar på forespørselen» ved forespørselen og forseringen ved byggherrens svar.
  Ved et brev er hovedhandlingen primærknappen og «Godta …» en sekundær knapp. Alt annet ved brevet
  er kompakte lenker, også lenkene ved datoen (oppdragsgiver 03.12 i #2591). Bare trekket står
  nederst, og alene har det ingen overskrift (oppdragsgiver 27.11 i #2477). Har handlingen ikke noe
  brev i tråden å stå ved, som det første kravet i et tomt spor, står den i kortet «Det du kan
  gjøre nå» over trekket. Varslene står ikke der. Sidene for vederlaget og fristen
  har tre deler: brevtråden er historikken, tidslinja «Varsler og datoer» rett under har varslene
  som er gitt, også i et krav, datoene partene har oppgitt og fristene, uten å gjenta tittelen på
  et brev, og blokken «Varsler du kan sende» har varslene totalentreprenøren kan sende. Et varsel
  heter etter hva det gjelder, med punktet i dempet skrift. Navnet står i 14 px med vanlig vekt i
  `--ink`, ikke som en overskrift, og punktet etter i `--ink-3`. Bare tittelen på blokken er halvfet
  (oppdragsgiver 12.12 i #2911). Byggherren ser tidslinja, ikke blokken.
  Siden for forholdet har tråden og tidslinja for hele saken, og ingen blokk (oppdragsgiver 03.12
  i #2593, [BF-52](../docs/domenetabell/brukerforlop/BF-52.md)). Et varsel sendt på annen måte legges til med «Legg til
  dokument» og har ingen egen rad (oppdragsgiver 03.12 i #2591). Reglene for primærhandlingen og lista gjelder som for kortet under. Unntaket er
  svaret på et varsel som står alene: hvert slikt varsel har svaret som primærknapp ved sitt eget
  brev, så siden kan ha én primærknapp per brev (oppdragsgiver 25.11 i #2360).
- **Kortet «Det du kan gjøre nå»** står øverst i høyre kolonne i lesingen av vederlaget og
  fristen, til sidene for kravene får oppsett B (#1906, #1900). Alle handlingene står synlige,
  uten panel (#1631). Det har høyst én primærhandling, med en linje om hva
  den gjør. Primærhandlingen er svaret på motpartens siste brev når det ikke er besvart. Etter
  byggherrens svar står TEs nye versjon («Oppdater påberopelse» i forholdet, «Oppdater kravet»
  ellers) og «Godta svaret» ved svaret med lik vekt, som sekundærknapper (oppdragsgiver 18.12 i
  #3087; før det var den nye versjonen primærhandlingen, #1649). Ellers har kortet ingen
  primærhandling, også når TE har korrigert datoen. Demoruta og den ekte saksruta har samme primærhandling. Er den ikke bygget i
  Varden, sier den at den ikke er bygget (#1636). «Trekk saken» står sist. «Godta svaret» går rett til brevkontrollen, der virkningen av aksepten står før sendingen.
  Innsigelsen om at et brev kom for sent står ikke i kortet: den hører hjemme i svaret på
  brevet eller i et innlegg, som ikke er bygget (PR 1650).
  Handlingene uten brev står i kortet som en åpen liste (`Brevtyper`), og trekket nederst i samme
  form, uten overskrift (#2477). Lista vises bare når kjernen tilbyr en handling
  ([MM-U25](#mm-u25)), og ikke mens et utkast er åpent. Hver rad har tittelen i halvfet, pil og
  skillelinjer. En linje under tittelen står bare der et vedtak krever den: virkningen av et trekk
  (GR-U5, KA-U22) og at forsering sendes som egen sak (OV-U2), som står under knappene ved
  byggherrens svar. Ellers står virkningen i skjemaet og i
  «Når du sender», også at svaret ikke kan godtas her når et nytt krav er sendt (MM-U34 punkt 1;
  D3 A 24.11, #2186). Handlingene for en dato i et brev, korrigeringen og kunnskapsdatoen, står som
  lenker i verktøylinja over brevet når det er åpent, ikke i raden og ikke i lista. Navnet sier
  hvilken dato: «Korriger når forholdet ble kjent», «Korriger når pålegget ble mottatt», «Oppgi når
  utgiftene ble kjent» og «Endre når utgiftene ble kjent». Mangler datoen, sier en melding i raden
  det, og meldingen åpner brevet og setter fokus på lenken (oppdragsgiver 18.12 i #3087; før det
  sto handlingen ved datoen i raden, #1615, #2186). «Rett datoen» står ved registreringen i høyre
  kolonne (U-5 i BF-50). En brevtype som ikke er bygget i Varden, har samme form og pil som de andre
  (#1646).
- **Brevene** står i en tråd, og tråden er den samme på sidene for forholdet, vederlaget og
  fristen. Sidene viser ulike brev: siden for forholdet viser alle brevene i saken, og siden for et
  krav brevene i sitt spor (oppdragsgiver 13.11, [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065#issuecomment-6861711203)). Partene skilles med form, ikke med farge: BH har
  fylt ring og TE åpen ring. Beskrivelsen og begrunnelsen kan være flere sider, så tråden viser
  de første tre linjene, og hele teksten står i brevet bak «Les brevet».
  Samme form gjelder på målestokken: totalentreprenørens mål er åpent og byggherrens er fylt,
  på samme skala med runde trinn ([U-2 i BF-44](../docs/domenetabell/brukerforlop/BF-44.md#u-2), #2182).
  Raden for brevet som vises ved siden av, har en strek til venstre, ikke bare en flate, og er merket som valgt for skjermleseren.
  Datoen og brevnummeret står i én dempet linje over tittelen i 12 px, som er størrelsen for metadata, i alle bredder. «Les brevet»
  står til høyre ved tittelen. Innholdet bruker hele bredden ved siden av
  ringen. Handlingene ved et brev står uten hjelpetekst: knappeteksten sier hva handlingen gjør,
  og virkningen står i brevkontrollen under «Når du sender». Standpunktene i en rad følger
  leselinja: det første laget leder, og lagene under er dempet og begynner med vilkåret
  (oppdragsgiver 17.11, #2163, skissen
  [brevtraaden.html](../docs/design/prototyper/brevtraaden.html); U-16 i BF-44 endres med dette).
  Under 1181 px åpnes brevet i raden, og knappen heter «Lukk brevet» (U-16 i BF-44). Rammen i
  høyre kolonne kan få fokus med tastaturet, fordi brevet ruller i den. Brevet i raden er ikke et
  eget tabstopp. Tråden har ingen rad for et svar som ikke er registrert: datolinja ved kravet
  sier «venter på svar», og byggherren svarer med knappen ved kravbrevet (oppdragsgiver 18.12,
  #3089). Det løsningen sier om saken under et brev, som at svaret står
  som det ble sendt, har formen for en melding om
  prøven (`Melding`), ikke formen for metadata. Form og tekst prøves før en ny farge
  (#1646).
- **Brevtråden, versjon 2** (oppdragsgiver 30.11, skissen
  [brevtraaden-v2.html](../docs/design/prototyper/brevtraaden-v2.html)). Formen over står med ringene, brevets
  egen tittel i Oslo Sans og streken ved brevet som vises. Forbindelsesstreken kom tilbake og
  linjene mellom radene gikk ut i #3088 (versjon 3 under).
  Overskriften er «Brevene i saken» for forholdet og «Brevene» for et krav.
  Skjermlesere får også rekkefølgen «nyeste først».
  - Når overskriften allerede navngir forholdet, heter den gjeldende påberopelsen
    «Totalentreprenørens påberopelse».
    Pålegg og brev med flere spor beholder den fulle tittelen. Brevet har alltid sin egen tittel.
  - **Kompakte rader.** Bare brevet som vises til høyre, er åpent, og når siden lastes, er det
    brevet som venter på parten. En lukket rad har datolinja, tittelen, antall vedlegg (versjon 3
    under) og akseptfristen med handlingene, som alltid står ved brevet de gjelder. Datoopplysningen med «ifølge …» står bare i det åpne brevet.
    Veiledningen om byggherrens svarfrist og om et sent svar (`varden/Svarveiledning.svelte`) står også bare i det
    åpne brevet: den første ved det siste kravet til byggherren har svart, den andre for totalentreprenøren
    ved byggherrens siste svar (oppdragsgiver 01.01 i #3417).
  - **Påberopelsen og svaret står i et kort under tråden**, ikke i raden: «Påberopelsen og
    svaret» på siden for forholdet, med samme form som «Kravet og svaret». Kortet har byggherrens
    standpunkter i svaret på den gjeldende påberopelsen som hele setninger, per lag med
    overskriften fra «Kravet og svaret», og «Det tidligere svaret» nederst. Det har ingen linje for
    totalentreprenøren, og begrunnelsen og beskrivelsen står bare i brevet. Gjelder svaret en eldre
    påberopelse, sier kortet at byggherren ikke har svart (oppdragsgiver 18.12 i
    [#3107](https://github.com/khjohns/endringsmeldinger/issues/3107#issuecomment-7839757461),
    skissen [paaberopelsen-og-svaret.html](../docs/design/prototyper/paaberopelsen-og-svaret.html)).
    Raden har ingen standpunkter eller utdrag, heller ikke på smal skjerm før et brev åpnes.
  - **Datolinja** begynner med brevnummeret i fast bredde, så numrene står under hverandre.
    Et dokument uten nummer begynner med «Lagt til». Hvert brev har kort dato med årstall,
    som «12. des. 2026». Det er ingen egne månedsrader. Linja sier hvordan
    brevet henger sammen med de andre: «svar på brev 5», «besvart i brev 6» og «oppdatert i brev
    5». Ved sammenfall sier den hva svaret gjør: «godkjenner kravet i brev 5» og «godkjent i brev
    6», og for forholdet «enig i påberopelsen i brev 1» og «byggherren er enig i brev 3». Ved en
    aksept sier den «svaret godtatt i brev 5» ved svaret og «godtar svaret i brev 4» ved aksepten, og
    «avslaget» i stedet for «svaret» når byggherren avslår forholdet eller hele kravet (#3622).
    Brevnummeret er en lenke til brevet.
  - **Ringen og flaten sier hvor brevet står** (se «Farge som betyr noe»): dobbel ring for en virksom enighet, det
    vil si et krav og et svar som faller sammen, eller et svar og aksepten av det, en lys Fjord-tone
    for det som gjelder, og hvit for resten. Det som gjelder, er gjeldende kravversjon
    og gjeldende svar ([domenetabellen](../docs/domenetabell/README.md#begreper)), og et varsel som
    står alene: uten krav og ikke trukket. Etter en virksom aksept er kravet hvitt: aksepten gjelder
    hele svaret (KA-U1), og ingenting i kravet står åpent ved siden av enigheten (#2582). Datolinja sier «gjeldende krav, besvart i brev 6», «gjeldende krav,
    venter på svar», «gjeldende svar på brev 5» og «gjeldende varsel», og for forholdet
    «gjeldende påberopelse, besvart i brev 2» (#2566). «Venter på svar» står bare når sporets
    betegnelse er «Svar ikke registrert» ([MM-U30](#mm-u30)). Er en
    endringsordre byggherrens siste svar, sier linja «gjeldende krav, besvart i endringsordre
    EO-1», og svaret i brevet er hvitt og heter «svar på brev 5» (#3728). Hvit betyr bare at brevet
    ikke står åpent lenger. Et varsel som er fulgt av et krav, har fortsatt virkning.
  - **Et brev som gjelder flere spor** ([MM-U10](../docs/plans/vedtak.md#mm-u10)): på siden for et
    spor får raden flaten for sporets del av brevet. I tråden for hele saken får raden den aktive
    tonen hvis noe i brevet gjelder, dobbel ring bare hvis alt i brevet som har en tilstand, faller
    sammen og enigheten er virksom, og ellers hvit. Datolinja sier det per spor, uten navnet på
    sporet, så linja ikke brytes: «enig i påberopelsen i brev 1 · gjeldende svar på brev 2».
    Kjernen gir tilstanden per spor, og visningen velger flaten etter denne rekkefølgen
    (oppdragsgiver 30.11). Tråden på siden for forholdet er tråden for hele saken (oppdragsgiver
    30.11 i #2560).
  - **Tittelen åpner brevet.** Knappen heter «Les brevet» for skjermleseren, og teksten står ikke
    i raden. «Lukk brevet» står ved tittelen når brevet står åpent i raden under 1181 px
    (oppdragsgiver 13.12 i [#2932](https://github.com/khjohns/endringsmeldinger/issues/2932#issuecomment-7680272403)).
  - **«ulest»** står i halvfet i datolinja til personen har åpnet brevet, uten prikk.
    Lesestatusen gjelder personen, ikke teamet, og brevet som åpnes når siden lastes, regnes som
    lest (oppdragsgiver 30.11). Brev fra egen side er aldri uleste.
  - **Akseptfristen** sier dagene som er igjen, uten farge: «Akseptfrist 3. november 2026, om 4
    dager». Etter fristen står bare datoen.
  - **Hodet** har «Send innlegg», «Legg til dokument» og en lupe for «Finn i brevene». En
    smal linje under hodet har «Tilbake til brev 6» etter et hopp med en lenke i tråden. Linja
    står bare når lenken trengs. Brevet som vises, har bare streken i raden (#2971).
  - **Søket** er et smalt felt under hodet med teller («1 av 2»), forrige, neste og lukk.
    Escape lukker, og fokus går tilbake til lupen. Det søker i titlene, brevnumrene, navnene på
    vedleggene og brevteksten. Et treff i teksten til et lukket brev gir én linje med utdraget,
    med ordet markert i en grå tone, ikke gul. Treffet du står på, har ramme i blekk, de andre en
    tynnere ramme.
  - **Tastaturet.** Én rad i tråden er tabstopp: brevet som vises. Piltastene går mellom radene,
    Home og End til første og siste rad, og Enter åpner brevet.
  - **Det samme utenfor tråden** (oppdragsgiver 30.11). Svarskjemaet sier hvilket krav det svarer
    på: «gjeldende krav i brev 5», og for forholdet «gjeldende påberopelse i brev 1». Skjemaet som oppdaterer kravet, viser «gjeldende svar på brev 5»
    i «Kravet og svaret». Akseptfristen sier dagene som er igjen overalt der den står: i skjemaet,
    ved «Godta svaret» og i panelet til venstre. Panelet viser «1 ulest» under sporet som har
    uleste brev, og de vannrette fanene viser prikken («Fanene som står vannrett»). Brevnummeret i «Forrige brev: … i brev 1» er en lenke som åpner brevet ved siden
    av skjemaet, med «Tilbake til utkastet». Flatene, søket og piltastene gjelder bare tråden.
  - Mobilvisningen er ikke avgjort.
- **Brevtråden, versjon 3** (oppdragsgiver 13.12 i
  [#2931](https://github.com/khjohns/endringsmeldinger/pull/2931#issuecomment-7679055457), prototypen
  [brevtraaden-registrert.html](../docs/design/prototyper/brevtraaden-registrert.html), bygget i #2932).
  Versjon 2 står der punktene under ikke sier noe annet.
  - **Raden svarer på hvem og når, hva, og hvor brevet står:** ringen og datolinja, tittelen, og
    relasjonen i datolinja med den doble ringen og flaten. Innholdet står i brevet i høyre kolonne. Beløp og
    standpunkter står ikke i raden, fordi et tall uten lagene kan leses feil, heller ikke på siden
    for forholdet (oppdragsgiver 18.12 i #3107).
  - **Tre ting står likevel i raden:** en handling parten kan gjøre nå, noe som avviker
    (akseptfristen med dagene som er igjen, «ulest», stanset levering, ulikt oppgitte datoer, en
    retting) og et søketreff. Leveringen står likt i alle tre sporene: et brev som ikke er bekreftet
    levert til Catenda, sier det også i lukket rad, og det åpne svaret med akseptfristen sier når det
    ble levert (oppdragsgiver 18.12 i
    [#3104](https://github.com/khjohns/endringsmeldinger/issues/3104#issuecomment-7839757729)). En knapp ved brevet handlingen gjelder, fører saken videre, og et
    nyere brev om noe annet flytter den ikke. En handling for en dato i brevet står i verktøylinja
    over brevet, og raden har en melding når datoen mangler (oppdragsgiver 18.12 i #3087). En dato
    parten har oppgitt, står i raden bare når den er korrigert, endret eller mangler. Ellers står den
    i brevet og i «Varsler og datoer» (oppdragsgiver 18.12 i #3108).
    En annen linje hører hjemme i høyre kolonne hvis leseren ikke ville valgt en annen rad eller
    handlet annerledes på grunn av den.
  - **Alle oppføringene har samme radform:** ring, datolinje, tittel i samme størrelse, og høyst
    én linje under tittelen om det som følger med. Typen skilles med tekst, ikke med egen
    oppstilling. En relasjon står i datolinja og aldri på egen linje: et innlegg har «innlegg,
    viser til brev 5» der.
  - **Kategorien står først i linja under tittelen**, i halvfet `--ink`: «Krav · e-post fra
    totalentreprenøren, sendt 28. september 2026». Høyre side av tittelraden er plassen
    for «Lukk brevet» under 1181 px. Fet skrift i `--brand` er fortsatt bare nummeret på brevet som gjelder.
  - **En rad viser antall vedlegg**, med et lite filikon, ikke filnavnene, også når brevet er åpent.
    Navnene står i høyre kolonne, og et søketreff i et filnavn gir linja med navnet. Et vedlegg som
    ikke er levert til Catenda, står med navnet i det åpne brevet, fordi brevet ikke viser
    leveringen. Beløpet og dagene i et krav står heller ikke i den åpne raden (oppdragsgiver 18.12
    i #3091, #3106).
  - **Et krav som også varsler**, sier det i datolinja med navnet fra titlene i tråden: «med varsel
    om vederlagsjustering», og ved et eldre krav som er varselet for en post, «med varsel om
    regningsarbeid» (oppdragsgiver 18.12 i #3091, #3109).
  - **Registrert korrespondanse er en lukket rad som de andre**, og tittelen åpner registreringene
    i høyre kolonne. Datolinja sier hvem som la den til. Arket har ikke brevhode og står i
    `--font-sans`, med merket «Registrert» der et brev har «Sendt …», så det ikke ligner et sendt
    brev. Det har «Sendt» med én rad per registrering, og vedleggene per registrering. Rettingene
    står der, ved det de retter, og ikke i raden. Innholdet står i
    [U-16 i BF-49](../docs/domenetabell/brukerforlop/BF-49.md#u-16).
  - **Ringen viser hvem som la oppføringen inn i saken.** For et brev sendt herfra er det
    avsenderen. For registrert korrespondanse er det siden som la den til, og avsenderen står i
    linja under tittelen. Har begge sider lagt den til, er ringen delt: halvt åpen og halvt fylt.
    Den står aldri uten «av begge sider» i datolinja.
  - **En henvisning til korrespondanse uten nummer har kortform i datolinja:** «besvart i e-post
    10. okt.», med tittelen når to har samme type og dag. Typen brev står med «av», «brev av 11. okt.»
    (oppdragsgiver 13.12 i [#2932](https://github.com/khjohns/endringsmeldinger/issues/2932#issuecomment-7680034436)). Brevteksten omtaler den som før
    (LV-U42).
  - **Pilene over arket** går gjennom alle oppføringene i tråden som vises, og arkhodet teller
    dem: «Brev 6 · 8 av 10» og «Dokument lagt til · 7 av 10». Over 1180 px står bare
    brevnummeret synlig, og telleren for skjermleseren (#3088).
  - **Forbindelsesstreken** (#3088, [skissen](../docs/design/prototyper/brevtraaden-v4.html)):
    en strek på 1 px i `--traadstrek` mellom symbolene binder oppføringene sammen, 5 px fra
    symbolet, så den ikke rører den doble ringen. Det er ingen vannrette linjer mellom brevene.
    Bare to streker står loddrett i tråden: forbindelsesstreken og streken ved åpent brev. Sitatet og
    informasjonen under tittelen har ingen venstrekant. Feil og kvittering beholder den. Søket filtrerer ikke tråden, så
    streken binder alltid hele historikken.
  - **Rytmen:** alle radene har 16 px over og under, åpne og lukkede, så raden ikke flytter seg når
    brevet åpnes. Datolinja står tett mot tittelen, nærmere enn neste brev.
  - **Datolinja brytes mellom hele ledd**, og en ny linje begynner aldri med skilletegnet: det
    skjules når leddet begynner en ny linje.
  - **En ny kravversjon** i vederlaget og fristen heter «Oppdatert krav om vederlagsjustering» og
    «Oppdatert krav om fristforlengelse» i tråden. Brevet selv har tittelen det ble sendt med.
  - **Et søketreff i tittelen** markeres i tittelen, uten utdragslinje. Ellers hentes utdraget fra én
    tekstdel om gangen, og et treff i et filnavn står med «Vedlegg:» og navnet alene.
- **Panelet til venstre** har sakens kode over tittelen, og sporene i to grupper:
  «Kontraktsforhold» med forholdet og «Krav» med vederlagsjusteringen og fristforlengelsen.
  Under navnet står det løsningen vet om sporet: om et svar er registrert eller godtatt, og siste
  brev eller akseptfristen, som i panel B. Betegnelsen står på siden for sporet (#1631).
- **Topplinja** er den fra sakslisten (#2987), med brukermenyen med initialene og navnet. Rollen
  står ikke der (#1631). «Nytt krav om endringsordre» står bare ved overskriften «Saker» i
  sakslisten, for TE, og ikke i topplinja, heller ikke i saken, skjemaene og brevkontrollen
  (#2992, i stedet for oppdragsgiver 13.11: «topplinja»).
- **En melding om prøven**, som at et svar ikke kan gis i Varden, har en kant i
  blekk (`--ink`) på `--surface-inset`, uten ikon («Meldingene har tre former»). Den er ikke gul, fordi gult betyr utkast, og
  ikke rød, fordi den ikke er en feil.
