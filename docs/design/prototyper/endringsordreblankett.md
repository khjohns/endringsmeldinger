# Endringsordreblanketten – reglene for formen

Byggherrens endringsordre i en EO-sak. Prototypen er
[`endringsordreblankett.html`](endringsordreblankett.html), versjon 1. Den er et utkast og er
ikke godkjent. Formen på brevet med endringsordren er avgrenset hit fra
[#3156](https://github.com/khjohns/endringsmeldinger/issues/3156) (svar 7 A i
[#3172](https://github.com/khjohns/endringsmeldinger/issues/3172)).

Blanketten bygger på [brevblanketten](brevblankett.md). BL-2, BL-8, BL-9 og BL-12 til BL-20
gjelder også her. Reglene under (EB) sier hva som er eget for endringsordren. Prototypen
gjelder brevet. Skjemaet, godkjenningen og registreringen av en endringsordre sendt utenfor
løsningen står i [BF-06](../../domenetabell/brukerforlop/BF-06.md).

**Hvem den er for.** Totalentreprenøren skal se hva som skal gjøres, hva det gir og hvilke krav
som er besvart. Etter kontraktsgrunnlaget Del II, «Godkjente endrings- og tilleggsarbeider»,
skal den signerte endringsordren også ligge ved fakturaen, og hver endringsordre faktureres for
seg. Brevet må derfor kunne leses uten saken. Hver post er én linje fakturaen kan kontrolleres
mot.

## Tilstandene

| Anker | Hva den viser |
| --- | --- |
| [`#uten-sak`](endringsordreblankett.html#uten-sak) | Ingen KOE-sak, fast sum og et fradrag |
| [`#en-sak`](endringsordreblankett.html#en-sak) | Én sak med én post. Fortsetter eksempel 1 i brevblanketten |
| [`#flere-saker`](endringsordreblankett.html#flere-saker) | Tre saker, alle oppgjørsformene unntatt justerte enhetspriser, samlede poster, et avslag og en post som gjengir en enighet |
| [`#ikke-endring`](endringsordreblankett.html#ikke-endring) | Bare forhold som ikke er en endring: én sak med poster og én uten |
| [`#erstatter`](endringsordreblankett.html#erstatter) | Poster og et avslag som erstatter bestridte utsagn i EO-14 |
| [`#utsnitt`](endringsordreblankett.html#utsnitt) | A fradrag uten beløp, B 0 kr og 0 dager ved siden av et avslag, C to poster som erstatter én, D særskilt vederlagsjustering |

## Reglene

| ID | Regel | Grunnlag |
| --- | --- | --- |
| EB-1 | **Pålegget først, så sakene, vederlaget og fristen.** Brevet har ikke noe sammendrag. Postene står én gang. | EO-U49 punkt 17 og 20, LV-U108 |
| EB-2 | **Pålegget og beskrivelsen leses som én setning** i én rute. Endringsordren har én beskrivelse, også for flere saker, og den viser ikke til totalentreprenørens krav. | EO-U49 punkt 17 og 20 |
| EB-3 | **Konsekvensene hører til endringen** og står i samme rute. Er spørsmålet ikke besvart, står de ikke. | BF-06 |
| EB-4 | **«Omfatter» i hodet viser sakene.** Uten KOE-sak står feltet ikke. Kodene til kravene står i delen om sakene. | EO-U49 punkt 5 og 20, LV-U88 punkt 9 |
| EB-5 | **Hver sak har én blokk** med påberopelsen, kravet og én opplysning om forholdet: byggherrens tidligere svar med kilde, at byggherren er enig nå, eller den faste teksten i EB-14. | EO-U49 punkt 19, BL-20 |
| EB-6 | **Hver post har én blokk.** Nummeret, det posten gjelder, kravposten den svarer på, oppgjørsformen med punktet og beløpet står i samme rad. Overslag, begrunnelse og det posten erstatter, står rett under. Posten gjentas ikke i en egen rute. | EO-U49 punkt 23 |
| EB-7 | **«Krevd» står ikke.** Endringsordren gir et tilbud, og en post kan svare på flere krav med ulik oppgjørsform. | U-33 i BF-06, KA-U91 |
| EB-8 | **Uten beløp står oppgjøret i beløpskolonnen:** «Etter enhetspriser» eller «Etter regning». Et overslag står under posten som en opplysning. Anslaget for fullmakten står aldri i brevet. | EO-U49 punkt 24, GFK-U35 |
| EB-9 | **Summen gjelder postene med fast beløp**, og brevet navngir postene som ikke er med. Den står bare når minst to poster har beløp. Den står ikke når en post erstatter en annen, fordi samlet beløp og tillegg da gir hver sin sum. | EO-U64, EO-U59 |
| EB-10 | **Én setning sier at postene er byggherrens tilbud.** Gjengir en post en enighet, sier posten det selv, og setningen navngir de andre. | EO-U49 punkt 21, EO-U52 |
| EB-11 | **Hvert krav har en post eller et avslag.** Avslagene står i en egen rute uten beløp. En post på 0 kr eller 0 dager står i tabellen med tallet. | EO-U46, EO-U48, EO-U49 punkt 69 og 70 |
| EB-12 | **Et fradrag har eget nummer og sier at det er et fradrag.** Beløpet har minustegn. Uten beløp står «Fradrag etter enhetspriser». | GFK-U37, GFK-U38 |
| EB-13 | **Hver forlengelse navngir fristen.** Dagene i flere poster legges ikke sammen, og brevet sier det. | EO-U49 punkt 26 |
| EB-14 | **Et forhold som ikke er en endring, har den faste teksten.** Den nevner bare det saken har poster for. | EO-U22, EO-U47 |
| EB-15 | **En post som erstatter en annen, viser samlet beløp og tillegg** når tillegget kan regnes. Erstatter flere poster samme utsagn, står tillegget på en egen linje. Et fradrag som står, sier at det ikke er et nytt fradrag. | EO-U57, EO-U61, EO-U63 |
| EB-16 | **Alltid to underskrifter hos byggherren, og ikke noe felt for totalentreprenøren.** Totalentreprenøren godtar ikke en endringsordre, og et tomt felt ville sett ut som en mangel. | EO-U49 punkt 3, EO-U40 |
| EB-17 | **PNS og begrunnelse står ved posten** når de er oppgitt. | Oppdragsgiver 22.12, #3145 |

Postens navn er kravpostens betegnelse når posten svarer på én kravpost. Svarer den på flere,
skriver byggherren hva posten gjelder, og hver kravpost står under med betegnelsen sin. En post
om fristen har tittelen til saken.

## Vedtakene

Slått opp 22.12.2026 med `vedtaksregister.py --gjeldende`.
[EO-U49](../../plans/vedtak.md#eo-u49) er samlevedtaket som gjelder. EO-U34, EO-U38 og EO-U39
er opphevet av det. EO-U50 til EO-U52, EO-U56 til EO-U61, EO-U63 og EO-U64 er føyd til siden.

**[Skissen v12](endringsordre-v12.html) er foreldet for brevet.** Der kan et krav stå med
«Ingen post». Etter EO-U48 stopper sendingen til hvert krav har en post eller er avslått.
Skissen har heller ikke avslag, tillegg eller den faste teksten for forhold som ikke er en
endring.

## Ordene som skiller seg fra kjernen

Kjernens tekst står i `ENDRINGSORDRENS_ORD` i
[`ordlyd.ts`](../../../kjerne/frosset/ordlyd.ts).

| I kjernen | I blanketten | Hvorfor |
| --- | --- | --- |
| Byggherren pålegger totalentreprenøren endringen som er beskrevet her, etter NS 8407 punkt 31.3. | Byggherren pålegger totalentreprenøren følgende endring (NS 8407 punkt 31.3): | Setningen fører rett inn i beskrivelsen. |
| Endringen har konsekvenser for SHA og annet. | Endringen har konsekvenser for SHA. Den har også andre konsekvenser. | «Konsekvenser for annet» sier ikke noe. |
| Postene er byggherrens tilbud, unntatt en post som gjengir en enighet. | F1 er byggherrens tilbud. | Leseren slipper å lete etter unntaket. |
| Posten erstatter V1 i endringsordre EO-14, som totalentreprenøren bestrider i KOE-41. | V1 i endringsordre EO-14. | Delen om sakene sier hva KOE-41 bestrider. |
| et avslag i endringsordre EO-14 | avslaget på KOE-34 P3 i endringsordre EO-14 | En endringsordre kan ha flere avslag. |

## Avklart 22.12.2026

Oppdragsgivers svar på spørsmålene i versjon 1. Svarene er ikke ført i vedtaksregisteret ennå.

| Spørsmål | Svar | Føres |
| --- | --- | --- |
| Skal endringsordren ha samme profil som de andre blankettene, uten logo og med IBM Plex Sans? | «Ja» | Vedtak som utvider [LV-U112](../../plans/vedtak.md#lv-u112) |
| Skal pålegget utgå når ingen av sakene gjelder en endring? Et eventuelt pålegg sendes da i en egen endringsordre. | «Enig» | Vedtak som presiserer punkt 17 og 19 i [EO-U49](../../plans/vedtak.md#eo-u49). Kjernen skriver alltid pålegget i dag |
| Skal PNS og begrunnelse stå ved posten, begge valgfrie, også begrunnelsen for et avslag? | «ja» | [#3145](https://github.com/khjohns/endringsmeldinger/issues/3145) |
| Kan kodene til kravene stå ved hver sak i stedet for i hodet? | «ja» | Vedtak som presiserer punkt 9 i [LV-U88](../../plans/vedtak.md#lv-u88) |

## Til avklaring

**Flere poster om samme frist** (eksempel 3). F1 gir 12 dager og F2 gir 3 dager til
ferdigstillelse. Oppdragsgiver spurte 22.12 om det er mulig, siden et krav ikke kan ha samme
frist to ganger.

Det er mulig, lest ut av `postene` i [`poster.ts`](../../../kjerne/kommandoer/poster.ts) og ikke
kjørt. Kjernen avviser samme frist to ganger i én post og samme krav i to poster. Den avviser
ikke samme frist i to poster. Tre KOE-saker kan ha hvert sitt krav om ferdigstillelsen. En post
som gjengir en enighet, kan dessuten bare gjelde én sak (EO-U52), så den må stå for seg når
endringsordren også har andre krav om samme frist.

- A: Brevet sier at dagene ikke er lagt sammen, og viser til punkt 33.5. Prototypen viser dette.
- B: Brevet sier ingenting om det.
- C: Byggherren oppgir den samlede forlengelsen for hver frist. Det endrer punkt 26 i EO-U49.
- D: En frist kan bare stå i én post i endringsordren. Byggherren må da samle kravene, og posten
  er byggherrens tilbud også når partene er enige om dagene i en av sakene. Det endrer hva
  EO-U52 kan brukes til.

*Anbefalt:* A.

## Før bygging

- Kjernen må få byggherrens tidligere svar på forholdet for hver sak (EB-5), og nummeret på
  kravposten i stedet for bare betegnelsen (EB-6). Ordlyden for tidligere svar finnes i
  [`ordlyd.ts` for forholdet](../../../kjerne/spor/forhold/ordlyd.ts).
- `utstedelse` i [`endringsordre.ts`](../../../kjerne/kommandoer/endringsordre.ts) sender ingen
  koder til brevene endringsordren svarer på. Kodene skal stå ved hver sak (EB-4).
- Oppbygningen fryses sammen med teksten, som i brevblanketten
  ([hva som fryses](brevblankett.md#hva-som-fryses-ved-sending)). Et beløp må ikke kunne bytte
  post uten at brevkontrollen oppdager det.
- Overskriften på et avslag har kravet det gjelder, fordi ruten kan havne først på en side.
- Ikke vist: en sak uten kode, en endringsordre etter at byggherren har frafalt pålegget
  (punkt 32.3 første ledd c), og en rute som er høyere enn en side.

## Kontroll

Prøvd 22.12.2026 i Chromium fra 360 til 1440 px uten vannrett rulling, og på A4 med og uten
stillinger. Begge utskriftene har 11 sider. axe (WCAG 2.1 A og AA) fant ingen brudd på 1440 og
390 px. Sidene ble sett på A4 og eksempel 3 på 390 px. Prototypen er ikke prøvd på brukere, og
ingen uavhengig kontroll mot vedtakene er gjort.
