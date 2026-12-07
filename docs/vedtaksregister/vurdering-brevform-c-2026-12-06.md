# Brevform C: beløpene i tabell, følgen av innsigelsen og «i tide»

Utkast til vedtak etter sparringen og prototypen i #2731, 06.12. Prototypen er
[`brevform-c.html`](../design/prototyper/brevform-c.html), versjon 4 i commit fb3cf30 på grenen
`claude/brevform-c-2731`. Ingenting her er vedtatt før det er ført i registeret.

Oppdragsgiver 06.12, ordrett: «Merk at ordlyd er design; kun budskapet er vedtak». Utkastet sier
derfor bare budskapet. Ordlyden i prototypen er design og står under «Design».

## Spørsmålene og svarene, ordrett

Spørsmålene ble stilt i økta for prototypen, ikke med spørsmålsverktøyet.

**V2, V3 og V10** (stilt 06.12):

> 1. **V2: brevreferansen til varselet.** Skal den gå ut når varselet står i brevet innledningen viser til («varselet om vederlagsjustering i kravet»)?
>    - A: Ja, men referansen står når varselet er gitt i et annet brev. Dette anbefaler jeg.
>    - B: Behold full referanse hver gang.
> 2. **V3: følgesetningen etter innsigelsen.** «Byggherren godkjenner etter dette ikke noe beløp …» er budskapet i LV-U85 punkt 9, som gjelder når svaret ikke har tabell. Kan setningen gå ut fordi tabellen viser 0 kr i laget?
>    - A: Ja, og punkt 9 endres ved vedtak. Dette anbefaler jeg.
>    - B: Behold setningen ved siden av tabellen.
> 3. **V10: celler uten beløp.**
>    - A: En post uten fast beløp har et ord i cellen («Regningsarbeid», «Avslått»), mens en post med beløp har «0 kr» i samme lag, som i dag. Raden «Sum» står bare med minst to poster med beløp. Dette anbefaler jeg.
>    - B: Poster uten beløp står utenfor tabellen.

Svar: «A, A, A»

**Lagene** (oppdragsgiver 06.12, ordrett):

> Ellers: i praksis skriver man aldri lag slik brevet gjør det her. Man skriver feks at BH mener forholdet ikke er BHs risiko, og mener dermed det ikke foreligger noe grunnlag for krav om vederlagsjustering. BHs standpunkt i det følgende er dermed subsidiær.
>
> (Hvis subsiær)
>
> BH gjør videre gjeldende at varsel om vederlagsjustering er fremsatt for sent. TE har dermed uansett tapt retten til å kreve vederlagsjustering. De enkelte kravpostene nedenfor er dermed vurdert videre subsidiært.
>
> Osv

**S1–S3** (stilt 06.12, etter orkestratorens vurdering):

> **S1. Følgen av et manglende eller sent varsel om regningsarbeid (punkt 34.4).** OV-U115 punkt 11 sier at løsningen ikke avgjør hvilken virkning et manglende eller sent varsel har. I prototypen står det derfor en gul plassholder ved P2.
> - **A:** Løsningen skriver ingen følgesetning. Byggherren sier følgen selv i begrunnelsen, som i eksempelet: «Byggherren fikk ikke varsel før pumpingen startet, og har ikke kunnet kontrollere timene.»
> - **B:** Løsningen skriver en fast følgesetning, med ordlyd du gir.
>
> Jeg anbefaler A, fordi den følger OV-U115 punkt 11. Ulempen er det orkestratoren peker på: står ikke begrunnelsen der, får leseren ikke vite hva innsigelsen gjør.
>
> **S2. Punktet «Byggherren gjør ikke gjeldende at varselet kom for sent (NS 8407 punkt 32.2)».** I dag står det i brevet hver gang byggherren svarer «i tide» i skjemaet. LV-U84 punkt 16 krever bare at standpunktet nevner varselet når det står i brevet.
> - **A:** Punktet står ikke i brevet. At byggherren ikke påberoper for sent varsel, sier seg selv.
> - **B:** Punktet står, som i dag.
>
> Jeg anbefaler A. Men det er et rettsspørsmål om det betyr noe at byggherren uttrykkelig sier at varselet kom i tide, ut over at byggherren ikke påberoper noe. Derfor spør jeg i stedet for å velge.
>
> **S3. Én post uten tabell.** Orkestratoren foreslår at et svar med én post sier beløpet i en setning: «Byggherren godkjenner subsidiært 60 000 kr av de krevde 100 000 kr.»
> - **A:** Tabellen står alltid, som du valgte i V3. Prototypen viser dette.
> - **B:** En setning når svaret har én post, og tabell fra to poster.
>
> Jeg anbefaler A. Brevene får da én form, og kolonnen «Krevd» står likt i kravet og svaret.

Svar, ordrett, med ett svar per linje:

> B - ordlyden tar vi senere. Men noe ala at godkjente kostnader er dermed begrenset til hva BH måtte forstå, jf kap/pkt om regningsarbeid.
>
> A
>
> A

## Hva som er vedtak, og hva som er design

Etter testen i vedtaksskillen:

| Svar | Klasse | Hvorfor |
| --- | --- | --- |
| V3 A og S3 A | vedtak (E1) | Beløpet meddeles i tabellen og ikke i en setning. Det endrer hva brevet meddeler etter LV-U85 punkt 9 og 10 |
| V10 A | design, med budskapet i E1 punkt 4 | At posten står uten beløp og ikke regnes med, er budskapet. Ordet i cellen er design |
| Lagene og S1 B | vedtak (E2) | Svaret meddeler følgen byggherren gjør gjeldende for hver innsigelse. Lagene i teksten er design; budskapet i LV-U85 punkt 2 står |
| S2 A | vedtak (E3) | Et «i tide» som ikke står i brevet, er ikke meddelt (MM-U60 punkt 7), og VS-U96 punkt 8, 10 og 12 gir det virkning |
| V2 A | design | LV-U53 er design. Budskapet i LV-U84 punkt 16, at standpunktet nevner varselet, står |

## Utkastet

### E1 Beløpene i tabell

1. Byggherrens svar på et krav om justering av vederlaget meddeler beløpene i en tabell, også når
   svaret har én kravpost eller ett lag. Tabellen er en del av brevteksten.
2. Tabellen viser for hver kravpost det krevde beløpet fra kravet og beløpet byggherren godkjenner,
   og sier hvilket lag beløpet står i. Står beløpet for en kravpost i flere lag, viser tabellen
   hvert av dem.
3. Svaret gjentar ikke beløpene i en setning ved kravposten.
4. En kravpost uten fast beløp står i tabellen uten beløp og regnes ikke med i summen.
5. I et lag der en innsigelse rammer kravposten, framgår det av innsigelsen og følgen etter E2 at
   byggherren ikke godkjenner noe beløp.
6. Totalentreprenørens krav meddeler de krevde beløpene i samme form.

Forhold: endrer LV-U85 punkt 9 og 10. I tråd med MM-U60 punkt 7.

### E2 Følgen av innsigelsen

1. Påberoper byggherren at et varsel om vederlagsjustering ikke ble gitt eller kom for sent,
   meddeler svaret i samme setning følgen byggherren gjør gjeldende for kravet eller kravposten.
   Følgen er byggherrens standpunkt. Løsningen avgjør ikke om den inntrer.
2. Følgen er:
   - etter punkt 34.1.2: at totalentreprenøren har tapt retten til å kreve vederlagsjustering;
   - etter punkt 34.1.3 tredje ledd: at totalentreprenøren har tapt retten til å påberope seg
     påløpte utgifter (OV-U115 punkt 23);
   - etter punkt 34.3.3 første ledd: at totalentreprenøren bare har krav på slik justering av
     enhetsprisen som byggherren måtte forstå at forholdet ville føre til (OV-U115 punkt 23);
   - etter punkt 34.4: at kostnadene byggherren godkjenner for kravposten, er begrenset til det
     byggherren måtte forstå. Bestemmelsen om regningsarbeid det vises til, avklares med ordlyden.
3. Avslår byggherren forholdet, meddeler svaret på kravet om vederlagsjustering at det etter
   byggherrens syn ikke er grunnlag for kravet.
4. Brevet sier etter følgen hvilke standpunkter som er subsidiære, og hvilke innsigelser de
   forutsetter ikke fører fram (LV-U85 punkt 2).

Forhold: presiserer OV-U115 punkt 11 og 23. I tråd med LV-U85 punkt 2.

### E3 «I tide»

Alternativene, fordi S2 ikke sa noe om en påberopelse byggherren har gjort før:

- **E3 A (anbefalt):** Byggherrens standpunkt om at et varsel kom i tide, meddeles ikke i brevet
  når byggherren ikke tidligere har påberopt at varselet kom for sent. Har byggherren påberopt det
  før, meddeler brevet at byggherren gir påberopelsen opp (VS-U96 punkt 10). Forhold: endrer
  VS-U96 punkt 8 og LV-U84 punkt 16 for et standpunkt uten påberopelse før.
- **E3 B:** Byggherrens standpunkt om at et varsel kom i tide, meddeles aldri i brevet, heller ikke
  når byggherren gir opp en påberopelse fra før. Forhold: endrer VS-U96 punkt 8, 10 og 12 og
  LV-U84 punkt 16.

## Design

Dette føres ikke i registeret. Det står i prototypen og føres i systemfila når brevformen bygges:
lagene i teksten med «subsidiære» og «videre» (V13), to kolonner i tabellen med laget i overskriften
(V7), ordet i cellen for en post uten fast beløp (V10), brevreferansen til varselet (V2), ledeteksten
«Begrunnelse» (V4), overskriftene (V5), punktet «Beløpene» (V6), hjemmelen sist (V8) og
ordlyden i V9, V11, V12, V14 og V15.

Ny ordlyd for setningen om fast sum (V15) gjør brevet til en bestemt rettslig handling. Den tas i
bruk først når en uavhengig kontroll har prøvd den mot budskapet i OV-U115 (svaret 1 A i
[vurderingen av ordlyd](vurdering-ordlyd-2026-11-14.md#svaret)).
