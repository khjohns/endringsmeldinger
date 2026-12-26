---
name: leveranse
description: Leveranseprosedyren for implementering og refaktorering, med reglene for review og stoppregelen for funn. Brukes når en kodeoppgave starter, før akseptkriteriene skrives. Andre del, `klar.md` i samme mappe, leses når reviewet starter og før en PR meldes klar. Tredje del, `visning.md`, leses når diffen rører visningen. Rene dokumentendringer bruker bare de relevante kontrollene.
---

# Leveranse og vedlikehold

Hovedplanen beskriver målarkitektur, føringer og leveransekrav; vedtakene står i
vedtaksfila, og arbeidsrekkefølgen i samleissuet for arbeidet. Denne
prosedyren bestemmer hvordan en avgrenset oppgave leveres. Den brukes to ganger:
før kode endres, og før en PR meldes klar.

**Skillen har tre filer.** Denne fila leses før kode endres. [`klar.md`](klar.md) har
«Review og funn» og «Før en PR meldes klar», og leses først når reviewet starter.
[`visning.md`](visning.md) har ryddingen, designreviewet og `saksrute.ts`, og leses bare når
diffen rører visningen. Det som leses tidlig, sendes på nytt i hvert senere kall til modellen.

## Når en endring regnes som vesentlig

To krav har hver sin utløser. Filområdet er et eksempel, ikke utløseren.

- **Feilinnføring** (se `.claude/rules/tester.md`) kreves når endringen gir en
  endret tilgangsavgjørelse, statusovergang, beregningsregel, serialisering
  eller transaksjonsgaranti. Typiske steder er tilgangslaget,
  serverinngangene, reglene og utledningen i kjernen, hendelsesmodellene og
  lagrene. En
  kommentarendring eller ren flytting der utfallet er det samme, utløser det ikke.
- **Beslutningsansvar** kreves når tiltenkt atferd, en tolkning av NS 8407 eller
  godtatt restrisiko endres. En omstrukturering som beholder atferden, utløser
  det ikke.

## Før kode endres

- Les oppgaven, berørte vedtak i vedtaksfila og aktuelle regler i `.claude/rules/`.
  Bygger oppgaven på en uflettet PR: les den ved en bestemt commit, og oppgi
  avhengigheten i oppgaven eller PR-en. Skill vedtatt retning fra implementert
  atferd. En eldre PR-beskrivelse veier ikke tyngre enn et nyere vedtak.
- Les `.claude/rules/tester.md` **før** akseptkriteriene skrives, også om ingen
  testfil er åpnet ennå. Regelen lastes ellers først når en testfil åpnes.
- Viser issuet til en bestilling fra designsløyfa, er bestillingen akseptkriteriene, og
  et avvik fra den vises som uferdig arbeid eller et nytt valg
  ([brukerforlop](../brukerforlop/SKILL.md#overgangen-til-bygging)).
- Skriv konkrete akseptkriterier i det eksisterende issuet. En liten oppgave uten
  issue får dem i arbeidsplanen, og de tas med i PR-beskrivelsen. Hvert kriterium
  beskriver input eller forløp, forventet resultat eller avvisning, kilden til
  forventningen og testlaget som skal bevise det. «Tester grønne» er ikke nok
  som akseptkriterium.
- Bygger oppgaven en del av den nye kjernen, er radene for delen i
  [registeret over særreglene](../../../docs/saerregler/oversikt.md) med i
  akseptkriteriene. Før testen i `bygget` på raden i samme PR.
- Avgjør hvor den berørte domeneregelen eller kontrakten skal eies, og kartlegg
  kallerne og inngangene som berøres. Skriv hva som skal fjernes og hva som må
  bestå. Skal atferden være uendret, skriv hvilke observerbare resultater som
  skal bevares. Ved begrepsendring: følg språkregelen i `CLAUDE.md`. Les
  `.claude/rules/dokumentasjon.md` for å avgjøre hva som trenger varig
  dokumentasjon.
- Bygger oppgaven frontend mot TS-kjernen, er brukerforløpet for flyten
  utgangspunktet, ikke den gamle frontenden (#1065).
  Skriv i akseptkriteriene hvilket forløp og hvilke steg oppgaven bærer. Finnes
  det ikke noe forløp for flyten, skriver du hva brukeren skal kunne gjøre, med
  vedtaket eller issuet som grunn. Reglene hentes fra kjernen og prøves mot
  vedtakene og bevis-sakene, ikke mot den gamle koden.
- Bygger oppgaven en ny handling eller betegnelse, finnes raden i
  [handlingsregisteret](../../../docs/datamodell/handlinger.toml) før koden endres, og en
  handling utover grunnsettet har vedtaket [OV-U97](../../../docs/plans/vedtak.md#ov-u97)
  krever. Mangler raden eller vedtaket, stanser byggingen av den delen.
- Endrer oppgaven visningen, følg [interface-design-skillen](../interface-design/SKILL.md) og
  [systemfila](../../../.interface-design/system.md). Ryddingen og reviewet av visningen
  står i [visning.md](visning.md).
- Avklar bare uavklart tiltenkt atferd med oppdragsgiver. Tekniske valg innenfor
  oppgaven avgjør du selv. En uløst domenebeslutning blokkerer bare den
  implementeringen den gjelder.
- Utløser endringen beslutningsansvar: oppgi GitHub-brukeren eller den entydig
  ansvarlige rollen som kan godkjenne tiltenkt atferd og godta restrisikoen, i
  oppgaven eller PR-en. Det er et menneskelig ansvar. Modulens tekniske eier eller
  agentrevieweren kan ikke bære det. Gjeldende vedtak og fullmakter gjelder, og
  arbeid som allerede er autorisert, trenger ingen ny godkjenning.

## Under implementering

- Én sammenhengende endring per PR. Skill atferdsendring fra mekanisk flytting
  der det gjør reviewet lettere å etterprøve. Ingen uvedkommende opprydding.
- Legg regelen der den er avtalt å eies, og bare der: én regel har ett hjem i koden,
  ikke en kopi eller en annen form i et annet lag. Ingen ny juridisk slutning i visning,
  brevtekst eller adapter. Felles kode erstatter ikke servervalidering eller
  tilgangskontroll. Nye pakker og abstraksjoner krever et konkret behov i
  oppgaven, ikke hypotetiske framtidige brukere.
- Når en modulgrense etableres eller endres: håndhev de forbudte avhengighetene
  med lint eller en arkitekturtest i CI. Vis at minst ett representativt forbudt
  importforsøk gir feil, og fjern forsøket etterpå. En tekstvakt som bare
  kjenner igjen én stavemåte, er ikke nok. Må kontrollen utsettes, får den et
  issue og omtales som uprøvd, ikke som håndhevet.
- En migrering har én autoritativ skrivesti per kommando. Fjern erstattet kode,
  utdaterte tester og konfigurasjon når de ikke trengs lenger, men behold
  domenebevis og nødvendig bakoverkompatibilitet med historikken (unntaket står i B-17). Midlertidig
  dobbeltkode eller adapter får et koblet issue med ansvarlig, berørte filer og et
  observerbart fjerningskriterium. «Ryddes senere» holder ikke.
- **Trengs særregelen fortsatt?** Før du bygger en rad fra
  [registeret over særreglene](../../../docs/saerregler/README.md), spør hva parten skal
  bruke regelen til, og om den følger av et prinsipp eller en annen regel. Følger den, blir
  den en test og ikke egen kode. Verner den mot noe formatet gjør umulig, faller den. Skriv
  utfallet og grunnen i raden. Endrer det utfallet for en part, eller er den om tilgang,
  sikkerhet eller lagring, spør du orkestratoren før den fjernes (oppdragsgiver 26.12, #3498).
- Oppheves, endres eller snevres et vedtak inn, fjernes koden som bare fantes for
  den gamle regelen: grenen, feilkoden, meldingen, hjelpefunksjonen, feltet i
  `LESBART`, testene og bevis-sakene som bare beviser den, og radene i
  domenetabellen. Bevisene for det som fortsatt gjelder, beholdes. Vakten for
  vedtakshenvisninger finner bare en ID til et opphevet vedtak, ikke kode uten ID
  og ikke et vedtak som er endret. Søk derfor etter atferden, koden og tekstene,
  og skriv i PR-en hvilke søk du gjorde og hva som ble fjernet. Synlig tekst og
  rester utenfor oppdraget føres i issuet som eier dem.

- Data uten type leses gjennom én typet tilgang, ikke med en typekonvertering hos hver
  kaller. En type eller en union utledes av én kilde, ikke skrevet på nytt ved siden av.

## Refaktorering

Gjelder når kode flyttes eller deles uten at atferden skal endres (#1695).

- Ren flytting i egen PR, adskilt fra ny logikk. Delingen gjøres først, så diffen for den
  nye logikken bare viser logikken.
- Del flyttingen i commits som er grønne hver for seg, med de samme sjekkene som for
  PR-en. En typeendring eller annen omskriving kommer i en egen commit etter flyttingen,
  eller i en egen PR når den er mer enn en typeendring.
- Bevis uendret atferd: testene er grønne uten endrede forventninger, og de
  representative feilinnføringene for koden som er flyttet, oppdager fortsatt feilen.
  Snapshots og genererte filer som endres, endres bare der versjonen står.
- Oppdater importene hos kallerne i stedet for å eksportere på nytt fra den gamle
  modulen. Gir delingen en sirkel i importene, flyttes funksjonen til den eneste
  kalleren, eller blir der den brukes.
- En funksjon med mange grener deles etter art (sporet, kommandotypen) bak samme
  signatur. Rekkefølgen på kontroller som kan kaste, beholdes, fordi feltet i feilen kan
  være synlig for brukeren.
- Skriv i PR-en hvor hver flyttet funksjon står nå, og avvikene fra planen i issuet.

## Vedlikeholds- og driftsverktøy

- Et nytt eller vesentlig endret verktøy har et konkret formål, en ansvarlig for
  vedlikeholdet, dokumenterte avhengigheter, kjørekommando, forventet resultat og
  egnet verifikasjon. Bruk den eksisterende oppskriften eller verktøyets
  hjelpetekst. Det trengs ingen egen rapport.
- Kontroller som kan gjentas, kjører i CI med både et gyldig tilfelle og et
  representativt avvik. Et verktøy mot ekstern drift trenger ikke kjøres mot det
  levende systemet i CI. Prøv kontrollogikken isolert, og skriv hva bare en
  autorisert driftskjøring kan bevise.
- Et engangsverktøy fjernes når oppgaven er avsluttet, eller merkes som historisk
  bevis med formål og hva det ble kontrollert mot. Migrasjoner som er tatt i
  bruk, og nødvendige gjenopprettingsverktøy beholdes. Et eksisterende skript
  vurderes etter bruk og verifikasjon, ikke etter alder. Kontroller behov og
  konsumenter før sletting. Et verktøy for død kode gir kandidater, ikke bevis
  for at noe kan slettes.
