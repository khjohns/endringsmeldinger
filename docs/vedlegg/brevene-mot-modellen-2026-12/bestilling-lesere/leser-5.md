# Les brevene og svar

Du får 6 brev mellom en totalentreprenør og en byggherre i en byggekontrakt etter NS 8407. Brevene hører ikke sammen. Les hvert for seg, og bygg svaret bare på det som står i brevet. Du har ikke tilgang til resten av saken. Bruk ikke det du vet om løsningen som har laget brevene, og let ikke etter andre kilder. Står ikke svaret i brevet, svarer du «kan ikke avgjøres». Det er et like nyttig svar som de andre.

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

## T05, type `godtar`

```text
Brev: K201-KOE-017-06  Dato: 4. november 2026
Fra: Totalentreprenøren  Til: byggherren
Tittel: Aksept av svaret i sak KOE-17

Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.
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
