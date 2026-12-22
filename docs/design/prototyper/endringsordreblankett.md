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
| EB-17 | **PNS og begrunnelse står ved posten** når de er oppgitt. | Forslag, se spørsmål 4 |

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

## Til avklaring

Prototypen viser det anbefalte svaret. Ingenting her er vedtatt.

1. **Felles profil.** [LV-U112](../../plans/vedtak.md#lv-u112) gjelder varsler, krav og svar.
   Skal endringsordren ha samme profil, uten logo og med IBM Plex Sans?
   *Anbefalt:* ja. Da ser alle kontraktsblankettene like ut. LV-U112 må utvides.
2. **Pålegget når ingen av sakene gjelder en endring** (eksempel 4). Kjernen skriver alltid at
   byggherren pålegger endringen. Det står mot setningen om at byggherren ikke mener forholdet
   er en endring. BF-06 sier at det ikke finnes noe pålegg da.
   - A: Pålegget utgår når ingen av sakene gjelder en endring. Vil byggherren også pålegge noe,
     sendes det i en egen endringsordre.
   - B: Pålegget står alltid, som i dag.
   - C: Byggherren velger i skjemaet om endringsordren har et pålegg.

   *Anbefalt:* A. Løsningen vet hvilke saker det gjelder, og skjemaet får ikke et nytt spørsmål.
3. **Flere poster om samme frist** (eksempel 3). F1 gir 12 dager og F2 gir 3 dager til
   ferdigstillelse. Er forlengelsen da 15 dager?
   - A: Brevet sier at dagene ikke er lagt sammen, og viser til punkt 33.5.
   - B: Brevet sier ingenting om det.
   - C: Byggherren oppgir den samlede forlengelsen for hver frist.

   *Anbefalt:* A. Brevet svarer da ikke på spørsmålet, men skjuler det heller ikke. Byggherren
   kan gi ett svar ved å samle kravene i én post. C er klarest for partene, men endrer punkt 26
   i EO-U49.
4. **PNS og begrunnelse i posten**
   ([#3145](https://github.com/khjohns/endringsmeldinger/issues/3145)). Skal de stå i brevet,
   også begrunnelsen for et avslag?
   *Anbefalt:* ja, begge valgfrie. Del II krever at en endring deles på flere PNS-koder når én
   kode får mer enn 300 000 kr, og fakturaen følger endringsordren.
5. **Kodene til kravene.** LV-U88 punkt 9 legger kodene til brevene det svares på, i hodet. Med
   tre saker blir det tre til seks koder. Kan de stå i delen om sakene i stedet?
   *Anbefalt:* ja. Hodet viser da sakene, og kodene står ved saken de hører til.

## Før bygging

- Kjernen må få byggherrens tidligere svar på forholdet for hver sak (EB-5), og nummeret på
  kravposten i stedet for bare betegnelsen (EB-6). Ordlyden for tidligere svar finnes i
  [`ordlyd.ts` for forholdet](../../../kjerne/spor/forhold/ordlyd.ts).
- `utstedelse` i [`endringsordre.ts`](../../../kjerne/kommandoer/endringsordre.ts) sender ingen
  koder til brevene endringsordren svarer på. Det avhenger av spørsmål 5.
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
