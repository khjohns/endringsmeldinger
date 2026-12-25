# Les brevene og svar

Du får 36 brev mellom en totalentreprenør og en byggherre i en byggekontrakt etter NS 8407. Brevene hører ikke sammen. Les hvert for seg, og bygg svaret bare på det som står i brevet. Du har ikke tilgang til resten av saken. Bruk ikke det du vet om løsningen som har laget brevene, og let ikke etter andre kilder. Står ikke svaret i brevet, svarer du «kan ikke avgjøres». Det er et like nyttig svar som de andre.

Svar med én JSON-liste og ingenting annet, med ett objekt for hvert brev, i samme rekkefølge.

**Brev av typen `svar`** er fra byggherren:

```json
{
  "id": "T00",
  "forholdet": "godkjent | avslått | pålegget frafalt | ikke besvart",
  "varsel_32_2_for_sent": "ja | nei",
  "krav": [
    {
      "gjelder": "vederlag | fristforlengelse",
      "punkter": ["33.4"],
      "poster": [{ "innsigelsene_foerer_frem": "", "ingen_foerer_frem": "" }],
      "godtar": [""],
      "betinget_av_forholdet": "ja | nei | kan ikke avgjøres",
      "enige_allerede": "ja | nei | kan ikke avgjøres"
    }
  ],
  "uklart": ""
}
```

- `forholdet`: byggherrens svar på forholdet i dette brevet. Viser brevet bare til et tidligere svar, eller sier det ikke noe, er det «ikke besvart». `varsel_32_2_for_sent` er «ja» når byggherren i dette brevet gjør gjeldende at varselet etter punkt 32.2 kom for sent.
- `krav`: ett objekt for hvert krav brevet svarer på. Listen er tom når brevet bare gjelder forholdet.
- `punkter`: bestemmelsene i de innsigelsene byggherren gjør gjeldende i dette brevet mot kravet, når brevet sier hva innsigelsen fører til. Ta dem med også når de ikke endrer tallet. Bruk `ikke hindret` når byggherren mener at forholdet ikke har hindret fremdriften. Ta ikke med uenigheten om forholdet, om beløpet, om dagene eller om oppgjørsformen, eller innsigelser byggherren gir opp. Mener byggherren at en annen oppgjørsform gjelder, er den verdien i `poster`. Har byggherren en innsigelse uten at brevet sier hva den fører til, skriver du den i `uklart`.
- `poster`: én for hver kravpost eller frist, i samme rekkefølge som i brevet. Legg til grunn at forholdet gir grunnlag for kravet. `innsigelsene_foerer_frem` er det totalentreprenøren får etter brevet hvis alle innsigelsene i `punkter` fører frem. `ingen_foerer_frem` er det de får hvis ingen av dem fører frem. Uten innsigelser er de like.
- `godtar`: totalentreprenøren svarer bare «Totalentreprenøren godtar byggherrens svar på kravet». Hva er partene da enige om for hver post?
- `betinget_av_forholdet`: «ja» når det partene da er enige om, bare gjelder hvis det også blir avklart at forholdet gir grunnlag for kravet. Er de enige om at totalentreprenøren ikke får noe, skriver du «nei».
- `enige_allerede`: «ja» når partene er enige om hele dette kravet med dette brevet, uten at totalentreprenøren svarer. Skriv «ja» også når enigheten er betinget av forholdet.
- `uklart`: høyst to setninger om det i brevet som kan leses på mer enn én måte, eller som mangler. Tomt når det ikke er noe.

**Brev av typen `godtar`** er fra totalentreprenøren, noen ganger med byggherrens brev foran:

```json
{ "id": "T00", "godtar": [""], "betinget_av_forholdet": "ja | nei | kan ikke avgjøres", "uklart": "" }
```

- `godtar`: hva partene er enige om for hver kravpost etter totalentreprenørens brev. `betinget_av_forholdet` og `uklart` er som over.

**Verdiene** skrives slik: `400000 kr`, `10 dager`, `regning`, `kontraktens enhetspriser`, `justerte enhetspriser`, `justerte enhetspriser med begrensning` (når byggherren bare godtar den justeringen de måtte forstå) eller `kan ikke avgjøres`. Får totalentreprenøren ingenting, skriver du `0 kr` eller `0 dager`, også når kravposten ikke har et beløp.

## T01, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Manglende medvirkning eller leveranser fra byggherren (punkt 22) | Byggherren har risikoen for forholdet.
2 Vederlagsjustering | 500 000 kr | 500 000 kr
3 Fristforlengelse | Ferdigstillelse 14 dager | 14 dager
1 Forholdet
Byggherrens svar Byggherren har risikoen for forholdet (NS 8407 punkt 22, jf. punkt 34.1.2).
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
2 Vederlagsjustering
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 500 000 kr
3 Fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse 14 dager
```

## T02, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Vilkår for fristforlengelse
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 2. november 2026.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Kravet om antall dager punkt 33.6.1 Byggherren gir opp innsigelsen i brev 3 av 2. november 2026 og gjør ikke gjeldende at kravet om antall dager kom for sent.
3 Fristforlengelse
Frist | Krevd | Godkjent
Ferdigstillelse | 14 dager | 10 dager
Tett bygg | 5 dager | 5 dager
```

## T03, type `godtar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 4 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Innsigelser mot hele kravet
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.
3 Vederlagsjustering
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 400 000 kr

----- Svaret fra totalentreprenøren -----

Brev: K201-KOE-017-06  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T04, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Varsel om fristforlengelse
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 2. november 2026.
Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i brev 2 av 31. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.
3 Vilkår for fristforlengelse
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem.
Årsakssammenheng punkt 33.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.
4 Fristforlengelse
Del 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem og forholdet har hindret fremdriften (del 3).
Frist | Krevd | Subsidiært*
Ferdigstillelse | 14 dager | 0 dager
Tett bygg | 5 dager | 0 dager
* Hvis varselet etter punkt 33.4 kom i tide (del 2) og forholdet har hindret fremdriften (del 3).
```

## T05, type `godtar`

```text
Brev: K201-KOE-017-06  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T06, type `svar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 4 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Innsigelser mot hele kravet
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 31. oktober 2026.
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.
3 Vederlagsjustering
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 400 000 kr
```

## T07, type `godtar`

```text
Brev: K201-KOE-017-07  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T08, type `svar`

```text
Brev: K201-KOE-017-08  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar Byggherren avslår kravet om vederlagsjustering. I brev 5 av 2. november 2026 bestred byggherren å ha risikoen for forholdet. Byggherren mener derfor at det ikke er grunnlag for kravet.
2 Innsigelser mot hele kravet
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 6 av 2. november 2026.
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor uansett er tapt.
3 Vederlagsjustering
Del 3 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 400 000 kr
```

## T09, type `svar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Vilkår for fristforlengelse
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 31. oktober 2026.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Kravet om antall dager punkt 33.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.
3 Fristforlengelse
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse 6 dager
Godkjent fristforlengelse hvis kravet om antall dager kom i tide 14 dager
```

## T10, type `svar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på påberopelse av irregulær endring i sak KOE-17

1 Forholdet
Varselet punkt 32.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.
Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 ikke fører frem.
Byggherrens svar Byggherren avslår kravet på endringsordre (NS 8407 punkt 32.3 første ledd b).
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
```

## T11, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Irregulær endring (punkt 32.1) | Svaret er en endringsordre.
2 Vederlagsjustering | 500 000 kr | 400 000 kr
4 Fristforlengelse | Ferdigstillelse 14 dager | 14 dager hvis varselet etter punkt 33.4 kom i tide
1 Forholdet
Byggherrens svar Svaret er en endringsordre etter NS 8407 punkt 32.3 første ledd a, jf. punkt 31.3. Byggherren krever at endringen utføres slik pålegget er beskrevet i totalentreprenørens krav i brev 1 av 2. oktober 2026: «Totalentreprenørens begrunnelse.».
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
2 Vederlagsjustering
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 400 000 kr
3 Varsel om fristforlengelse
Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i brev 3 av 3. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.
4 Fristforlengelse
Del 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 3) ikke fører frem.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse hvis varselet etter punkt 33.4 kom i tide 14 dager
```

## T12, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 50 000 kr
 | Sum med fast beløp | 380 000 kr | 50 000 kr
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel om justerte enhetspriser punkt 34.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til.
Svaret nedenfor for P3 gjelder bare dersom varselet etter punkt 34.3.3 kom i tide.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 50 000 kr
```

## T13, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | Enhetspriser
P2 | Utpumping | Etter regning | Enhetspriser
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 80 000 kr
 | Sum med fast beløp | 380 000 kr | 80 000 kr
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren aksepterer ikke tilbudet (punkt 34.2.2 første ledd) og mener at kontraktens enhetspriser er anvendelige for P1 (punkt 34.3.1). Enhetspriser
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar ikke regningsarbeid og mener at kontraktens enhetspriser er anvendelige for P2 (punkt 34.3.1). Enhetspriser
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 80 000 kr
```

## T14, type `svar`

```text
Brev: K201-KOE-017-07  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Vilkår for fristforlengelse
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 6 av 2. november 2026.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Kravet om antall dager punkt 33.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.
3 Fristforlengelse
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse 6 dager
Godkjent fristforlengelse hvis kravet om antall dager kom i tide 14 dager
```

## T15, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Varsel om fristforlengelse
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 2. november 2026.
Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i brev 2 av 31. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.
3 Vilkår for fristforlengelse
Del 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Kravet om antall dager punkt 33.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.
4 Fristforlengelse
Frist | Krevd | Subsidiært* | Subsidiært**
Ferdigstillelse | 14 dager | 0 dager | 0 dager
Tett bygg | 5 dager | 0 dager | 0 dager
* Hvis varselet etter punkt 33.4 kom i tide (del 2), med begrensningen i punkt 33.6.1.
** Hvis i tillegg kravet om antall dager kom i tide (del 3).
```

## T16, type `svar`

```text
Brev: K201-KOE-017-03  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | Enhetspriser
P2 | Utpumping | Etter regning | Enhetspriser
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 80 000 kr
 | Sum med fast beløp | 380 000 kr | 80 000 kr
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren aksepterer ikke tilbudet (punkt 34.2.2 første ledd) og mener at kontraktens enhetspriser er anvendelige for P1 (punkt 34.3.1). Enhetspriser
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar ikke regningsarbeid og mener at kontraktens enhetspriser er anvendelige for P2 (punkt 34.3.1). Enhetspriser
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Justering av enhetsprisene punkt 34.3.2 Byggherren bestrider at enhetsprisene skal justeres og mener at P3 skal gjøres opp etter kontraktens enhetspriser.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 80 000 kr
```

## T17, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Innsigelser mot hele kravet
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.
3 Vederlagsjustering
Del 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
Nr. | Kravpost | Krevd | Hvis varselet etter punkt 34.1.2 kom i tide
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Enhetspriser
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 0 kr*
 | Sum med fast beløp | 380 000 kr | 0 kr
* 50 000 kr hvis også varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen i del 4.
4 De enkelte kravpostene
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar ikke regningsarbeid og mener at kontraktens enhetspriser er anvendelige for P2 (punkt 34.3.1). Enhetspriser
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Justering av enhetsprisene punkt 34.3.2 Byggherren bestrider at enhetsprisene skal justeres og mener at P3 skal gjøres opp etter kontraktens enhetspriser.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent og at totalentreprenøren derfor uansett har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet. Byggherren godkjenner etter dette: 0 kr
Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide og varselet etter punkt 34.1.3 kom i tide 50 000 kr
```

## T18, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar Byggherren avslår kravet om vederlagsjustering. I brev 3 av 31. oktober 2026 bestred byggherren å ha risikoen for forholdet. Byggherren mener derfor at det ikke er grunnlag for kravet.
2 Innsigelser mot hele kravet
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor uansett er tapt.
3 Vederlagsjustering
Del 3 og 4 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
Nr. | Kravpost | Krevd | Subsidiært*
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 20 000 kr**
 | Sum med fast beløp | 380 000 kr | 20 000 kr
* Hvis innsigelsene i del 1 og 2 ikke fører frem.
** 80 000 kr hvis også varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen i del 4.
4 De enkelte kravpostene
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel om justerte enhetspriser punkt 34.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor uansett bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til.
Svaret nedenfor for P3 gjelder bare dersom varselet etter punkt 34.3.3 kom i tide.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent og at totalentreprenøren derfor uansett har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet. Byggherren godkjenner etter dette: 20 000 kr
Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 80 000 kr
```

## T19, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 kom for sent. I brev 3 av 31. oktober 2026 svarte byggherren at pålegget innebærer en endring.
2 Vederlagsjustering
Del 2 gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 (del 1) ikke fører frem.
Nr. | Kravpost | Krevd | Hvis varselet etter punkt 32.2 kom i tide
P1 | Omprosjektering | 300 000 kr | 300 000 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 32.2 kom i tide 300 000 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
```

## T20, type `godtar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Innsigelser mot hele kravet
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 31. oktober 2026.
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent, jf. innsigelsen i brev 4 av 31. oktober 2026, og at kravet på vederlagsjustering derfor er tapt.
3 Vederlagsjustering
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 400 000 kr

----- Svaret fra totalentreprenøren -----

Brev: K201-KOE-017-06  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T21, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 ga byggherren endringsordre for forholdet.
2 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | 300 000 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 300 000 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
```

## T22, type `godtar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 4 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Vederlagsjustering
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 31. oktober 2026.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 400 000 kr

----- Svaret fra totalentreprenøren -----

Brev: K201-KOE-017-07  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T23, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Tidligere svar I brev 2 av 3. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Vilkår for fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
3 Fristforlengelse
Frist | Krevd | Godkjent
Ferdigstillelse | 14 dager | 14 dager
Tett bygg | 5 dager | 5 dager
```

## T24, type `godtar`

```text
Brev: K201-KOE-017-06  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
```

## T25, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Varsel om vederlagsjustering
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 31. oktober 2026.
Varselet punkt 34.1.2 annet ledd Byggherren gir opp innsigelsen i brev 3 av 31. oktober 2026 og gjør ikke gjeldende at varselet kom for sent.
3 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 0 kr*
 | Sum med fast beløp | 380 000 kr | 0 kr
* 50 000 kr hvis varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen nedenfor.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent, jf. innsigelsen i brev 3 av 31. oktober 2026, og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet. Byggherren godkjenner etter dette: 0 kr
Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 50 000 kr
```

## T26, type `svar`

```text
Brev: K201-KOE-017-05  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på påberopelse av manglende medvirkning eller leveranser fra byggherren i sak KOE-17

1 Forholdet
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 4 av 2. november 2026.
Byggherren bestrider å ha risikoen for forholdet (NS 8407 punkt 22, jf. punkt 34.1.2).
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
```

## T27, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 2. november 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Vilkår for fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.
3 Kravet om antall dager
Del 3 og 4 gjelder bare dersom forholdet har hindret fremdriften (del 2).
Kravet om antall dager punkt 33.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.
4 Fristforlengelse
Frist | Krevd | Subsidiært* | Subsidiært**
Ferdigstillelse | 14 dager | 0 dager | 0 dager
Tett bygg | 5 dager | 0 dager | 0 dager
* Hvis forholdet har hindret fremdriften (del 2), med begrensningen i punkt 33.6.1.
** Hvis i tillegg kravet om antall dager kom i tide (del 3).
```

## T28, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Irregulær endring (punkt 32.1) | Byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).
2 Vederlagsjustering | 500 000 kr | 500 000 kr
3 Fristforlengelse | Ferdigstillelse 14 dager | 14 dager
1 Forholdet
Byggherrens svar Byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
2 Vederlagsjustering
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 500 000 kr
3 Fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse 14 dager
```

## T29, type `svar`

```text
Brev: K201-KOE-017-05  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på påberopelse av irregulær endring i sak KOE-17

1 Forholdet
Varselet punkt 32.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.
Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 ikke fører frem.
Byggherrens svar Byggherren er enig i at pålegget innebærer en endring.
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
```

## T30, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Irregulær endring (punkt 32.1) | Byggherren gjør gjeldende at varselet etter punkt 32.2 kom for sent. Hvis varselet kom i tide: Byggherren er enig i at pålegget innebærer en endring.
2 Vederlagsjustering | 500 000 kr | 500 000 kr hvis varselet etter punkt 32.2 kom i tide
3 Fristforlengelse | Ferdigstillelse 14 dager | 14 dager hvis varselet etter punkt 32.2 kom i tide
1 Forholdet
Varselet punkt 32.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.
Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 ikke fører frem.
Byggherrens svar Byggherren er enig i at pålegget innebærer en endring.
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
Del 2 og 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 i del 1 ikke fører frem.
2 Vederlagsjustering
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 32.2 kom i tide 500 000 kr
3 Fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse hvis varselet etter punkt 32.2 kom i tide 14 dager
```

## T31, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Irregulær endring (punkt 32.1) | Byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).
3 Fristforlengelse | Ferdigstillelse 14 dager | 10 dager hvis varselet etter punkt 33.4 kom i tide
1 Forholdet
Byggherrens svar Byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
2 Varsel om fristforlengelse
Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i brev 3 av 3. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.
3 Fristforlengelse
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem.
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse hvis varselet etter punkt 33.4 kom i tide 10 dager
```

## T32, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 2. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 31. oktober 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Innsigelser mot hele kravet
Varselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.
3 Vederlagsjustering
Del 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.
Nr. | Kravpost | Krevd | Hvis varselet etter punkt 34.1.2 kom i tide
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 50 000 kr
 | Sum med fast beløp | 380 000 kr | 50 000 kr
4 De enkelte kravpostene
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel om justerte enhetspriser punkt 34.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor uansett bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til.
Svaret nedenfor for P3 gjelder bare dersom varselet etter punkt 34.3.3 kom i tide.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.2 kom i tide 50 000 kr
```

## T33, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering og fristforlengelse i sak KOE-17

Sammendrag
Del | Totalentreprenørens krav | Byggherrens svar
1 Forholdet | Irregulær endring (punkt 32.1) | Byggherren avslår kravet på endringsordre (NS 8407 punkt 32.3 første ledd b).
2 Vederlagsjustering | 500 000 kr | 500 000 kr hvis pålegget innebærer en endring
3 Fristforlengelse | Ferdigstillelse 14 dager | 14 dager hvis pålegget innebærer en endring
1 Forholdet
Byggherrens svar Byggherren avslår kravet på endringsordre (NS 8407 punkt 32.3 første ledd b) og derfor også kravene om vederlagsjustering og fristforlengelse.
Byggherrens begrunnelse
(Begrunnelsen er utelatt.)
Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem.
2 Vederlagsjustering
P1 | Omprosjektering | Spesifisert tilbud | Krevd 500 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis pålegget innebærer en endring 500 000 kr
3 Fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger til grunn at forholdet har hindret fremdriften.
Ferdigstillelse | Krevd 14 dager
Godkjent fristforlengelse hvis pålegget innebærer en endring 14 dager
```

## T34, type `svar`

```text
Brev: K201-KOE-017-03  Dato: 31. oktober 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om vederlagsjustering i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Vederlagsjustering
Nr. | Kravpost | Krevd | Godkjent
P1 | Omprosjektering | 300 000 kr | 0 kr
P2 | Utpumping | Etter regning | Regningsarbeid
P3 | Ekstra armering | Etter enhetspriser | Enhetspriser
 | Nedsatt produktivitet eller forstyrrelser på annet arbeid | 80 000 kr | 20 000 kr*
 | Sum med fast beløp | 380 000 kr | 20 000 kr
* 80 000 kr hvis varselet etter punkt 34.1.3 kom i tide. Se den særskilte vederlagsjusteringen nedenfor.
P1 | Omprosjektering | Spesifisert tilbud | Krevd 300 000 kr
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp 0 kr
P2 | Utpumping | Regningsarbeid | Etter regning
Oppgjør Byggherren godtar regningsarbeid. Byggherren er enig i at det ikke foreligger anvendelige enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.
P3 | Ekstra armering | Justerte enhetspriser | Etter enhetspriser
Oppgjør Byggherren godtar oppgjør etter kontraktens enhetspriser. Godkjenningen omfatter ikke mengder, priser, kostnader eller beløp.
Varsel om justerte enhetspriser punkt 34.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til.
Svaret nedenfor for P3 gjelder bare dersom varselet etter punkt 34.3.3 kom i tide.
Justering av enhetsprisene punkt 34.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.
Nedsatt produktivitet eller forstyrrelser på annet arbeid Særskilt vederlagsjustering, punkt 34.1.3 annet ledd | Spesifisert tilbud | Krevd 80 000 kr
Særskilt varsel punkt 34.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet. Byggherren godkjenner etter dette: 20 000 kr
Svaret nedenfor for den særskilte vederlagsjusteringen gjelder bare dersom varselet etter punkt 34.1.3 kom i tide.
Oppgjør Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.
Godkjent beløp hvis varselet etter punkt 34.1.3 kom i tide 80 000 kr
```

## T35, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.
2 Kravet om antall dager
Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 2. november 2026.
Kravet om antall dager punkt 33.6.1 Byggherren gir opp innsigelsen i brev 3 av 2. november 2026 og gjør ikke gjeldende at kravet om antall dager kom for sent.
3 Vilkår for fristforlengelse
Årsakssammenheng punkt 33.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.
4 Fristforlengelse
Del 4 gjelder bare dersom forholdet har hindret fremdriften (del 3).
Frist | Krevd | Hvis forholdet har hindret fremdriften
Ferdigstillelse | 14 dager | 0 dager
Tett bygg | 5 dager | 0 dager
```

## T36, type `svar`

```text
Brev: K201-KOE-017-04  Dato: 4. november 2026
Fra: Byggherren  Til: totalentreprenøren
Tittel: Svar på krav om fristforlengelse i sak KOE-17

1 Forholdet
Tidligere svar I brev 3 av 2. november 2026 svarte byggherren at byggherren har risikoen for forholdet.
2 Varsel om fristforlengelse
Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i brev 2 av 31. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.
3 Vilkår for fristforlengelse
Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem.
Årsakssammenheng punkt 33.1 Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet. Byggherren avslår derfor kravet om fristforlengelse.
4 Kravet om antall dager
Del 4 og 5 gjelder bare dersom innsigelsen om for sent varsel etter punkt 33.4 (del 2) ikke fører frem og forholdet har hindret fremdriften (del 3).
Kravet om antall dager punkt 33.6.1 Byggherren gjør gjeldende at kravet om antall dager kom for sent. Byggherren mener derfor at totalentreprenøren bare har krav på den fristforlengelsen byggherren måtte forstå at totalentreprenøren hadde krav på.
5 Fristforlengelse
Frist | Krevd | Subsidiært*
Ferdigstillelse | 14 dager | 6 dager**
Tett bygg | 5 dager | 0 dager
* Hvis varselet etter punkt 33.4 kom i tide (del 2) og forholdet har hindret fremdriften (del 3), med begrensningen i punkt 33.6.1.
** 10 dager hvis i tillegg kravet om antall dager kom i tide (del 4). Antallet dager for den andre fristen er da det samme.
```
