Du får {antall} brev mellom en totalentreprenør og en byggherre i en byggekontrakt etter NS 8407. Brevene hører ikke sammen. Les hvert for seg, og bygg svaret bare på det som står i brevet. Du har ikke tilgang til resten av saken. Bruk ikke det du vet om løsningen som har laget brevene, og let ikke etter andre kilder. Står ikke svaret i brevet, svarer du «kan ikke avgjøres». Det er et like nyttig svar som de andre.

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
