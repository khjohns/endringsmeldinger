# Brevblanketten – reglene for formen

Påberopelser, varsler, krav, forespørsler og svar mellom partene.
Prototypen er [`brevblankett.html`](brevblankett.html), versjon 10. Åpne den lokalt fra
grenen slik at nettleseren finner skriftfilene i `src/lib/skrift`.
«Vis sporbarhet» viser reglene på elementene. «Vis stillinger» legger til
eksempelstillinger under navnene. Utgangspunktet er bare navn.
Ved A4-utskrift begynner hvert brev på en ny side. Hver side viser dokumentkoden
og «Side x av y» for det enkelte brevet. Tilstand 6 viser bare utsnitt uten brevnummer
og sidetall. Bruk JavaScript for automatisk nummerering og oppdeling i sider.

HTML-filen og denne regelfilen er sammen fasit for utformingen og ordlyden i de
viste tilfellene i [#3156](https://github.com/khjohns/endringsmeldinger/issues/3156).
Eksemplene viser ulike forløp. Eksempel 8 bygger på første brev i eksempel 7.
A og B i eksempel 8 og 12 er alternativer. Samme nummer kan derfor forekomme flere ganger.
Oppdater begge filer i samme commit når ordlyd, oppstilling eller regler endres. Prøv
hver endring på smal skjerm og i utskrift med og uten stillinger.

Versjon 10 i [#3167](https://github.com/khjohns/endringsmeldinger/pull/3167) utvider
BL-1–BL-13 med BL-14–BL-27. Byggeissuene #3160–#3166 viser delvis til eldre
versjoner og overskrifter. Bruk gjeldende regler og eksempler her. Formelle vedtak
føres i vedtaksregisteret. Prototypen viser ikke hva som er ferdig bygget i appen.

## Tilstandene

| Anker | Hva den viser |
| --- | --- |
| [`#enkelt-krav`](brevblankett.html#enkelt-krav) | Én kravpost, hele beløpet godkjent som fast sum, ingen innsigelser |
| [`#vederlag-ubesvart`](brevblankett.html#vederlag-ubesvart) | Tre kravposter og en særskilt post, forholdet er ubesvart, innsigelser mot to poster |
| [`#vederlag-felles-innsigelse`](brevblankett.html#vederlag-felles-innsigelse) | Samme poster, avslått forhold og sent varsel etter punkt 34.1.2 |
| [`#frist`](brevblankett.html#frist) | To frister i én tabell med begrunnelse per frist. Kravet om antall dager kom for sent. |
| [`#samlet-svar`](brevblankett.html#samlet-svar) | Forholdet, vederlaget og fristen i ett svar (#3155) |
| [`#regningsarbeid`](brevblankett.html#regningsarbeid) | Regningsarbeid: varselet etter punkt 34.4 uten følgesetning (A), og oppgavene etter punkt 30.3.1 (B) |
| [7 Påberopelsen](brevblankett.html#forhold) og [svaret](brevblankett.html#svar-forhold) | Manglende medvirkning. Bare forholdet avgjøres. |
| [8 Rene varsler](brevblankett.html#rene-varsler) | [A Vederlag](brevblankett.html#varsel-vederlag) eller [B Frist](brevblankett.html#varsel-frist), uten beløp eller dager. |
| [9 Ny versjon](brevblankett.html#ny-versjon) | Kravet i brev 5 erstatter det i brev 3. Byggherrens svar i brev 4 står i hodet. |
| [10 Samlet brev](brevblankett.html#samlet-krav) | Påberopelse, to varsler og to krav i første brev fra totalentreprenøren (#3155). |
| [11 Tre nivåer av innsigelser](brevblankett.html#flere-innsigelser) | Risiko, varsel og spesifisering. To alternative svar per frist. |
| [12 Forespørsel](brevblankett.html#foresporsel) | [A Krav med dager](brevblankett.html#svar-dager) eller [B Begrunnelse for manglende grunnlag](brevblankett.html#svar-grunnlag) etter punkt 33.6.2. |

## Reglene

| ID | Regel |
| --- | --- |
| BL-1 | **Hver kravpost og hver frist skal kunne identifiseres.** Bruk samme postnummer og navn eller fristbetegnelse som i kravet. En egen svarrute gjentar kravlinjen med det krevde og eventuell oppgjørsform. Se BL-5 om når tabellraden er nok. |
| BL-2 | **Bare det som er valgt, står.** Blanketten har ingen avkrysningsruter og ingen tomme felt. Standpunktet står i halvfet først i feltet. |
| BL-3 | **Si hva det subsidiære svaret forutsetter.** Bruk en «Hvis …»-rad under innsigelsen eller en «Hvis …»-kolonne i tabellen. «Subsidiært*» med forklarende fotnote brukes bare når flere innsigelser ligger bak ([LV-U107](../../plans/vedtak.md#lv-u107)). |
| BL-4 | **En innsigelse som rammer hele kravet, har en egen seksjon** før tallene. Én rute sier at resten bare gjelder dersom innsigelsene ikke fører frem. Hver post har da bare sine egne innsigelser. |
| BL-5 | **Ved flere frister står dagene i én tabell.** Vis «Krevd» og svaret per frist. Sett byggherrens egne begrunnelser under tabellen og fotnotene, med samme fristnavn og rekkefølge. Unngå egne ruter som bare gjentar tall og vilkår. Behold ruter for selvstendige standpunkter om blant annet oppgjør og varsler i vederlaget. Ved én frist eller post står tallene i ruten alene. Se [tall og begrunnelser](#tall-og-begrunnelser) og [LV-U108](../../plans/vedtak.md#lv-u108). |
| BL-6 | **Ingen beløp der følgen er at kravet er tapt.** Et beløp eller et antall dager står bare der avsenderen selv har oppgitt det (LV-U108). |
| BL-7 | **Følgen av en innsigelse står som en setning i feltet**, som avsenderens standpunkt. I en egen rute står et eventuelt tall til høyre. Ved flere frister viser tabellen hvilke dager følgen gir for hver frist. Har raden ikke noe tall, går teksten helt ut. |
| BL-8 | **Partens egne ord står i egne felt med ledetekst**, skilt fra det løsningen setter inn. Forbehold er en egen seksjon sist. |
| BL-9 | **Begge parter bruker IBM Plex Sans** i svart, hvitt og grått uten logo. Dokumentene bruker samme oppsett for krav og svar. Avsenderen fremgår av «Fra» og underskriften. |
| BL-10 | **Forbeholdet om ubesvart forhold står i en egen rute først** i svaret, før standpunktene og tallene ([GR-U45](../../plans/vedtak.md#gr-u45)). Det sier at standpunktene gjelder under forutsetning av at forholdet gir grunnlag for kravet, og sier ikke at byggherren ikke har svart ([GR-U43](../../plans/vedtak.md#gr-u43)). |
| BL-11 | **Et samlet brev har ruten «Sammendrag» øverst** og så én seksjon per spor. Når byggherren avslår forholdet, står den felles forutsetningen for de øvrige svarene ved avslaget. |
| BL-12 | **Ordlyden ligger tett på kontraktsteksten.** Ledetekstene og følgesetningene bruker ordene i NS 8407, og sier ikke mer enn bestemmelsen. |
| BL-13 | **Blanketten sier bare følgen når kontrakten fastsetter den.** Varselet etter punkt 34.4 står uten følgesetning, «Hvis …»-rad og beløp, og byggherren sier selv i begrunnelsen hva byggherren gjør gjeldende ([LV-U109](../../plans/vedtak.md#lv-u109)). Oppgavene etter punkt 30.3.1 har følgen i tredje ledd, beløpet etter begrensningen og en «Hvis …»-rad ([OV-U141](../../plans/vedtak.md#ov-u141)). |
| BL-14 | **Prosjektnavn og kontrakt står over tittelen.** Tittelen har sakens kode. «Sak» viser kode og emne. «Brev» viser brevets dokumentkode. Dato, «Fra» og «Til» står i samme rute. «Svarer på» viser motpartens berørte brev i nummerrekkefølge med type, dokumentkode og dato. Et varsel som bestrides får egen linje hvis det står i et annet brev enn kravet. En forespørsel har verken «Svarer på» eller «Gjelder» ([VS-U181](../../plans/vedtak.md#vs-u181)). |
| BL-15 | **Underskriften viser hvem som står bak brevet.** Svar med intern godkjenning viser «Utarbeidet av» og «Godkjent av» under organisasjonsnavnet. Godkjenneren står som avsender. «Dokumentet er elektronisk godkjent» vises bare ved slik godkjenning. Prototypen viser én underskriver for totalentreprenøren. Saksbehandlerens telefon står ved navnet når den finnes. Stilling vises bare når den er oppgitt. |
| BL-16 | **Vedlegg og kopi følger underskriften** når de finnes. Kopimottakere står med navn og organisasjon. Bunnteksten viser avsenderens organisasjon og postadresse, «Arkivsak» for byggherrens saksnummer i Websak og brevets dokumentkode. Sendetidspunktet hører til i løsningen utenfor arket. |
| BL-17 | **Delene nummereres fortløpende i hvert brev.** Hvert nummer får fast plass foran overskriften. Interne henvisninger bruker «del» og henter nummeret fra overskriften, også i «Sammendrag». «Punkt» viser til kontrakten. Sammendrag, underskrift, vedlegg og kopi har ingen delnumre. |
| BL-18 | **Overskriften navngir emnet.** Begge parter bruker «Forholdet», «Vederlagsjustering» og «Fristforlengelse». Bruk «Varsler» ved flere varsler, «Varsel om fristforlengelse» ved et slikt enkeltvarsel og «Vilkår for fristforlengelse» om vilkårene. «Innsigelser mot hele kravet» skilles fra «De enkelte kravpostene». Forutsetningene for svaret står fortsatt før tallene. |
| BL-19 | **Det fremgår hvem som gjør hva og når.** Nye erklæringer står i presens, også når svaret er subsidiært. Tidligere handlinger står i preteritum med henvisning. «Fastholder» og «endrer» krever dekning både i et tidligere brev og i det parten uttrykkelig sier nå. Løsningen skriver dem ikke av seg selv i forespørselen ([VS-U181](../../plans/vedtak.md#vs-u181)). Tabellene kan bruke korte svar når parten er tydelig. |
| BL-20 | **Kilden må gjelde samme spørsmål.** Skill mellom brevet det svares på og kilden til et tidligere standpunkt. Bruk «brev 2» og dato i teksten når nummeret er entydig i saken. Behold full dokumentkode og dato i «Svarer på». Bruk full referanse ved tvil og den registrerte referansen for brev uten nummer. For eksterne brev brukes avsenderens merking, ellers part, brevtype og dato. Mangler kilden, skal blanketten ikke påstå at parten har tatt standpunkt tidligere. |
| BL-21 | **Godkjenning av fast sum gjelder beløpet og forbeholdene i svaret.** Brevet betegner ikke tilbudet som akseptert, heller ikke ved fullt beløp (KA-U87 punkt 8). Når byggherren ikke aksepterer tilbudet, angis oppgjørsformen byggherren mener gjelder. Det oppgis ikke noe godkjent beløp for posten (OV-U115 punkt 24). |
| BL-22 | **Én verdi per svarrad i en egen rute.** Den grå kravlinjen viser «Krevd» og beløpet eller antall dager. Svarraden viser «Godkjent beløp» eller «Godkjent fristforlengelse», eventuell forutsetning og verdien én gang til høyre. En uttrykkelig null beholdes. Ved flere frister gjelder BL-5. |
| BL-23 | **Påberopelse, svar på forholdet og rene varsler kan stå alene.** Oppgi forholdet, hjemlene og de relevante datoene. Svar bare på det som er til behandling. Et rent varsel sier hvilket krav parten varsler, uten tall, tom kravtabell eller erklæring om et tallfestet krav. |
| BL-24 | **Vis hva som erstattes.** En ny kravversjon identifiserer totalentreprenørens forrige krav i teksten. «Svarer på» viser byggherrens gjeldende svar på akkurat den versjonen ved sending, hvis det finnes. Behold nummeret på videreførte poster. Vis det nye kravet i sin helhet. En ny versjon av påberopelsen nevner brevet med den forrige versjonen, men sier ikke at noe erstattes ([LV-U119](../../plans/vedtak.md#lv-u119)). |
| BL-25 | **Samle brevet, behold delene.** Sammendraget viser bare de delene totalentreprenøren sender. Legg et samtidig varsel sammen med kravet det gjelder. Oppgi beregning og begrunnelse for beløp og dager hver for seg. |
| BL-26 | **Forespørselen viser begge svarmåtene, svarfristen og følgen av manglende svar.** Forespørselen viser bare til tidligere innsigelser når byggherren selv skriver det. Teksten står ordrett under «Byggherrens begrunnelse», og uten tekst er feltet borte ([VS-U181](../../plans/vedtak.md#vs-u181)). Den som sender forespørselen, underskriver alene. Svaret viser til forespørselen og angir enten begrunnede dager per frist eller hvorfor grunnlaget mangler. |
| BL-27 | **Flere innsigelser må kunne leses i rekkefølge.** Si hvilke forutsetninger som gjelder de neste delene. Ved flere subsidiære tallkolonner forklarer hver fotnote hvilke innsigelser som må falle bort for at kolonnen skal gjelde. I en egen rute navngir «Hvis …»-raden den aktuelle forutsetningen. |

## Tall og begrunnelser

BL-5 gjelder svaret. Når en tabell har flere rader, får den en ekstra svarkolonne
hvis parten har oppgitt to tall for flere av radene. Gjelder det andre tallet bare
én rad, settes det i en fotnote til den raden sammen med vilkåret. Alle vilkår
må kunne leses av tabellen, fotnotene og eventuelle felles forutsetninger i brevet.

- **Flere frister** (4 og 11). Knytt begrunnelsen til fristens ID og vis den under
  fristens navn. Behold ordlyden, også om parten selv nevner dager i friteksten.
  Utelat tomme begrunnelser og hele begrunnelsesfeltet når ingen er oppgitt.
  En felles begrunnelse for en innsigelse står fortsatt ved innsigelsen. Dagene
  for ulike frister summeres aldri ([KA-U74](../../plans/vedtak.md#ka-u74)).
- **Én frist** (5). Behold den ene ruten med krav, svar og begrunnelse.
  Sammendraget i et samlet brev følger BL-11.
- **Vederlag** (2 og 3). Behold ruter med selvstendig innhold. Eksempelvis
  viser P2 både standpunktet til regningsarbeid og innsigelsen mot varselet.
  En ren gjentakelse av en tabellrad utgår også her.

Ved bygging i #3163 erstatter «Fristforlengelse» den tidligere overskriften
«Svaret i dager». Eksempel 4 og 11 erstatter beskrivelsen av én rute per frist.
Ved kontroll og frysing i #3160 og gjengivelse i #3165 og #3166 må tabellraden,
vilkårene og begrunnelsen fortsatt kunne knyttes til samme frist, også når bare
én av to frister har en begrunnelse eller et alternativt tall.

## Erklæringer i versjon 10

[Kilde og erklæringsform i kjernen (#3168)](https://github.com/khjohns/endringsmeldinger/issues/3168)
gjelder alle tre spor. Kontroller sak, versjon og spørsmål, herunder hvilken post,
frist eller hvilket varsel standpunktet gjelder. To like svar er ikke i seg selv
en erklæring om at parten fastholder det første. Et endret tall alene viser heller
ikke at parten uttrykkelig endrer et tidligere standpunkt.

| Situasjon | Eksempel på ordlyd |
| --- | --- |
| Nytt standpunkt | Byggherren aksepterer ikke tilbudet. |
| Tidligere handling | I brev 2 av 27. oktober 2026 ga byggherren endringsordre for flytting av slukene. |
| Uttrykkelig opprettholdelse, skrevet av parten | Byggherren fastholder innsigelsen i brev 3 av 9. oktober 2026 … |
| Uttrykkelig endring | Byggherren endrer standpunktet i brev 3 av 8. oktober 2026 og godtar nå regningsarbeid for P3. |

I eksempel 12 viser byggherren selv til innsigelsen i begrunnelsen. De to siste formuleringene i tabellen illustrerer mulige ordlyder.

- I eksempel 1 ga byggherren endringsordre i brev 2. I brev 4 godkjenner
  byggherren oppgjør som fast sum med hele det krevde beløpet.
- I eksempel 2 kommer tilbudet for P3 fra totalentreprenøren i brev 2. Byggherren
  tar stilling til oppgjørsformen i brev 3. Det er ingen tidligere avvisning å vise til.
  Samme presens brukes i det subsidiære svaret på P3 i eksempel 3 og P2 i eksempel 5.
- I eksempel 2 og 4 gjelder svaret bare dersom forholdet gir grunnlag for kravet.
  I eksempel 4 skilles det tidligere varselet etter punkt 33.4 fra kravet om antall dager
  etter punkt 33.6.1. Kravet har fristens navn og dagene, uten datoen (KA-U77).
- I eksempel 3 og 5 bestrider byggherren å ha risikoen for forholdet. I eksempel 5
  nevner tittelen begge kravene som besvares. Ett vilkår er nok i sammendraget
  og tallradene her, «hvis byggherren har risikoen».
- I eksempel 6 A gjelder innsigelsen tidspunktet for varselet. I 6 B gjelder den
  hvor ofte oppgavene ble levert. Bare den siste ruten oppgir en kontraktsfestet følge.
- I eksempel 7 påberoper totalentreprenøren seg manglende medvirkning. Byggherren
  har risikoen. Det er ingen endringsordre. Eksempel 8 viser alternative varsler
  etter samme påberopelse, før byggherren har svart.
- I eksempel 9 kommer henvisningene fra koblingen mellom kravversjonene og svaret
  på den erstattede versjonen. Et mellomliggende innlegg endrer ingen av dem.
- I eksempel 10 står begge varsler sammen med hvert sitt krav. Sammendraget i
  totalentreprenørens brev har ingen kolonne for byggherrens svar.
- I eksempel 11 er risikoen bestridt i brev 2. Svaret gjentar det med brevet det sto i, uten
  en ny begrunnelse for forholdet (LV-U41, #2145). Varselet i brev 3 og kravet i brev 4
  besvares nå. Ved avslag på forholdet eller tap etter punkt 33.4 er det ingen godkjente dager
  å vise. Hvis begge innsigelsene faller bort, begrenser punkt 33.6.1 svaret til
  3 og 0 dager. Faller også den innsigelsen bort, godkjenner byggherren 6 dager
  for hver frist. Byggherren har uttrykkelig oppgitt 0 dager for D2 i den første svarkolonnen.
- I eksempel 12 er forespørselen ingen ny avgjørelse om varselet. Byggherren har skrevet
  begrunnelsen selv, og brevet har ikke noe fast forbehold (VS-U181). Forespørselen går utenom
  intern godkjenning. Bare alternativ A er et spesifisert krav. Der skal byggherren
  svare etter punkt 33.7 og kan ikke innvende at fristen i punkt 33.6.1 er oversittet.
  Ved B gjelder punkt 33.6.1 videre. Ikke utled av manglende svar alene at kravet
  er tapt i løsningen. Se [BF-47 D-1–7](../../domenetabell/brukerforlop/BF-47.md).

## Ordene som er lagt på kontraktsteksten

| Sted | I blanketten | Kontrakten |
| --- | --- | --- |
| Varselet etter punkt 34.1.2 | «Byggherren gjør gjeldende at varselet kom for sent …» | Punkt 34.1.2 annet ledd |
| Særskilt varsel | «tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet» | Punkt 34.1.3 tredje ledd |
| Tilbud | «Spesifisert tilbud». «Byggherren aksepterer ikke tilbudet» står bare når byggherren ikke tar stilling til beløpet (OV-U115 punkt 24) | Punkt 34.2.1 og 34.2.2 |
| Enhetspriser | «kontraktens enhetspriser er anvendelige» | Punkt 34.3.1 |
| Regningsarbeid | «det ikke foreligger anvendelige enhetspriser», «totalentreprenøren ikke varslet før arbeidet ble igangsatt» | Punkt 34.4 |
| Fristen | «Årsakssammenheng», «forholdet har hindret fremdriften» | Punkt 33.1 |
| Kravet om antall dager | «Byggherren gjør gjeldende at kravet om antall dager kom for sent.» | Punkt 33.6.1 |
| Påberopelse | «Totalentreprenøren påberoper …» med grunnlaget og begge følgehenvisningene | Punkt 22 eller 24.1, jf. punkt 33.1 b og 34.1.2 |
| Fristvarsel | «Totalentreprenøren varsler krav om fristforlengelse» | Punkt 33.4 |
| Forespørsel og svar | «uten ugrunnet opphold etter mottak» gjelder begge svarmåter | Punkt 33.6.2 |

## Omfanget

Oppdragsgiver 20.12: blankettformen gjelder krav, varsler og svar i alle tre spor, også
samlet brev etter #3155. Innlegg og annen fri korrespondanse står som vanlige brev.
Registreringsbrevet i #3171 følger den ordinære brevprofilen (LV-U110 og LV-U111).
Endringsordren og forseringen vurderes for seg. Utkastet for endringsordren står i
[endringsordreblankett.md](endringsordreblankett.md).

## Vedtakene

Oppdragsgiver svarte 20.12 på seks spørsmål om blanketten. Spørsmålene og svaret står
ordrett i #3158.

- [LV-U107](../../plans/vedtak.md#lv-u107): brevet sier forutsetningen, ikke laget (BL-3
  og BL-4).
- [LV-U108](../../plans/vedtak.md#lv-u108): tall bare der parten har oppgitt dem (BL-5 og
  BL-6).
- [LV-U109](../../plans/vedtak.md#lv-u109): varselet etter punkt 34.4 står uten følge, og
  begrunnelsen er valgfri (BL-13).
- [OV-U141](../../plans/vedtak.md#ov-u141): innsigelsen etter punkt 30.3.1, fra kravet om
  påløpt beløp er vedtatt (BL-13).
- [GR-U45](../../plans/vedtak.md#gr-u45): forbeholdet om ubesvart forhold står først
  (BL-10).
- [KA-U87 punkt 8](../../plans/vedtak.md#ka-u87) gjelder både fullt og avvikende beløp.
  Blanketten sier «Byggherren godkjenner oppgjør som fast sum med beløpet og
  forbeholdene som fremgår av svaret.» Se også [OV-U115 punkt 24](../../plans/vedtak.md#ov-u115).
- Oppstillingen ellers (ruter, rader, tabell og fotnoter) er design etter
  [vedtaksskillen](../../../.claude/skills/vedtak/SKILL.md), «Ordlyden i visningen og
  brevene», og erstatter oppstillingen i brevform C (#2731) for brevtypene i omfanget.

## Typografi og utskrift i versjon 10

Overskrifter og standpunkter står i IBM Plex Sans SemiBold (600), ledetekster og
tallkolonner i Medium (500) og brødtekst i Regular (400). Skriftfilene følger
[IBMs utgave](https://github.com/IBM/plex/tree/master/packages/plex-sans/fonts/complete/woff2)
og [lisensen i prosjektet](../../../src/lib/skrift/IBMPlexSans-OFL.txt).
En strek skiller underskriften fra innholdet. Navnet på organisasjonen står på hvit bunn.

Prototypen fordeler rutene på A4-sider ved utskrift. Tabellen og fotnotene holdes
sammen med eventuelle fristbegrunnelser. Underskriften følger siste rute. En enkelt rute som er høyere enn
en hel side, er ikke dekket av eksemplene.

## Hode og underskrift i versjon 10

Prototypen viser forslaget i #3156. [LV-U88](../../plans/vedtak.md#samlevedtak-brevhodet)
ligger til grunn for opplysningene i hodet. På blanketten brukes «Brev» og «Svarer på»
i stedet for «Vår ref.» og «Deres ref.». Arkivsaken står i bunnteksten.
Felles skrift og fravær av logo gjelder blankettene. Ordinære brev beholder sin profil.
Se LV-U112 i [#3169](https://github.com/khjohns/endringsmeldinger/pull/3169).
BL-20 avgrenser kortformen som et designunntak fra [LV-U53](../../plans/vedtak.md#lv-u53)
inne i blankettens tekst. Full merking gjelder ellers. Endringene gjelder nye brev.
Behold teksten og opplysningene som ble låst ved sending for eldre brev.

Byggherrens to navn følger [GFK-U34](../../plans/vedtak.md#samlevedtak-godkjenningskjeden-2).
Brukeren kan selv oppgi stillingen. Manglende stilling hindrer ikke sending
([LV-U65](../../plans/vedtak.md#lv-u65)). Navn og eventuell stilling lagres med
brevet ved sending. Prototypen viser resultatet med oppdiktede data.

## Uavklart

- **Kravet om påløpt beløp.** Raden i `#regningsarbeid` B gjelder først når #1434 er avgjort.
- **Punkt 34.1.3 tredje ledd.** Blanketten sier ikke hvilke utgifter som er «påløpt».
  Byggherren begrunner grensen selv.
- **Sidebrudd i appens PDF.** En innsigelse, følgen og begrunnelsen må holdes sammen.

## Hva som fryses ved sending

Hele det godkjente brevet bevares. I en blankett er også plasseringen av en verdi
i en bestemt rad og kolonne en del av det avsenderen sier. «6 dager» under
«Hvis kravet kom i tide» må aldri leses som en ubetinget godkjenning.

| Tidspunkt | Det som skal bevares eller kontrolleres |
| --- | --- |
| Brevkontroll | Sammenlign det avsenderen fikk se med brevet serveren lager, også fritekst, rekkefølge, kilder og koblingen mellom frist eller post, verdi, vilkår, fotnote og begrunnelse. Opplysninger som først fastsettes ved sending, som faktisk sendingsdato, følger egne regler. |
| Sending | Frys tekst og meningsbærende oppbygning sammen. Ta med faste ord, hode, referanser, dato slik den skrives, delnumre, sammendrag, tabeller, forbehold, underskrifter, kopi, vedleggsoversikt og bunntekst der de finnes. Bevar det som skal leveres, med vedlegg og brevprofil, i leveringsoppdraget i samme transaksjon som hendelsen. |
| Levering | Lag dokumentet av det frosne oppdraget. Bevar leveringsfilen fra første generering for levering. Nye forsøk bruker samme fil. Forsøk, feil og kvitteringer dokumenteres separat. |

Den låste teksten og oppbygningen skal stemme overens. Partens egen tekst bevares
ordrett og atskilt fra den faste teksten. Løsningens vurdering ved sending bevares
for seg. Den er ikke en erklæring fra parten. Et sendt brev skal kunne leses uten
dagens maltekster, prosjektopplysninger eller senere standpunkter i saken.

Linjeskift på mobil og avstand mellom ruter kan følge visningen. De må ikke endre
leserekkefølge eller tilhørighet. Ved nedlasting før leveringsfilen finnes, lages
PDF-en av det frosne oppdraget. Når den finnes, returneres den lagrede filen
([#2785](https://github.com/khjohns/endringsmeldinger/pull/2785)).

Grunnlaget er [LV-U87 punkt 3–8](../../plans/vedtak.md#samlevedtak-brevet),
[LV-U88](../../plans/vedtak.md#samlevedtak-brevhodet),
[LV-U100](../../plans/vedtak.md#lv-u100), [MM-U58](../../plans/vedtak.md#mm-u58)
og [MM-U60](../../plans/vedtak.md#samlevedtak-sendte-brev-2), inkludert MM-U57.

## Kontroller ved bygging

- **#3160, #3164 og #3168.** Prøv at forhåndsvisning og sendt brev bevarer
  samme kobling mellom frist, antall dager, vilkår, kilde og begrunnelse. Bytt
  begrunnelsene mellom to frister i en negativ test. Et slikt avvik skal oppdages
  selv om tallene er like. #3160 fastlegger formatet og kontrollerer samsvaret.
- **#3163 og #3165.** Prøv både én og flere frister. Siste frist er aldri en sumrad.
  Prøv også at søk i brevtråden finner fristnavn, fotnoter og begrunnelser.
  Bruk alle tolv eksemplene her når en eldre beskrivelse viser til de første seks.
- **#3166.** Les den genererte PDF-en tilbake og kontroller radrekkefølgen og
  vilkårene. Prøv en begrunnelse som går over et sideskift. Fristnavnet må
  følge teksten. Prøv nedlasting både før og etter første levering og et nytt
  leveringsforsøk. Nettleserutskriften her dekker bare de viste tekstlengdene.

## Utprøving av [#3159](https://github.com/khjohns/endringsmeldinger/issues/3159)

Versjon 10 har 12 eksempler, 19 hele brev og to par utsnitt i eksempel 6.
Prøvd i Chromium fra 360 til 1540 px, inkludert 390 px, og med og uten
stillinger på A4. Begge utskriftene har 28 sider. Eksempel 7–12 er på side 17–28.

- På 390 px ble siste bokstav i «Vederlagsjustering» i sammendraget i eksempel 10
  stående alene. Ordet kan nå deles etter «vederlags».
  I tabellene holdes postnummeret og hvert tall med enhet samlet ved linjeskift.
  Det samme gjelder beløp i begrunnelsen i eksempel 9. Velgeren øverst gir plass til
  alle eksemplene. Brevene følger hverandre i én kolonne på smal skjerm.
- På A4 skjøv avstanden før svarene i eksempel 12 første bunntekst over på en
  egen side. Avstanden gjelder nå bare på skjerm. Forespørselen og hvert av
  svarene fyller én side hver. Bokstavene A og B tilhører visningen utenfor brevet.
- I eksempel 4 står hele svaret på én side, også med stillinger.
- I eksempel 10 følger underskriften fristkravet på side 2. I eksempel 11 holdes
  fristtabellen, begge fotnotene og begrunnelsene sammen på side 2. Sidetallene
  begynner på nytt for hvert brev.
- Kortformen i BL-20 gjelder bare entydige henvisninger i teksten. Eksempel 11
  og 12 viser hvorfor tidligere varsler også kan trenge full merking i hodet.
  Endret oppstilling i BL-22–27 endrer ingen rettsvirkning. Se LV-U84, LV-U88,
  LV-U107, LV-U108 og VS-U88.

Endringsordre og forsering vurderes separat etter avgrensningen i #3156.
