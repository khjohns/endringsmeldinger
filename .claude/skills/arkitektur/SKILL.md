---
name: arkitektur
description: Hvordan en vurdering av arkitekturen eller modellen gjøres i endringsmeldinger når et tema gir mange spørsmål, unntak eller funn. Tegnene på at problemet ligger dypere, trinnene fra symptom til anbefaling, spørsmålene som hjelper en å tenke utenfor dagens modell, og hvordan resultatet legges fram. Brukes av orkestratoren og øktene når samme tema gir flere spørsmål til oppdragsgiver, når en regel trenger stadig nye unntak, og når oppdragsgiver ber om at et problem løftes.
---

# Vurdering av arkitekturen

Fører noe til mange spørsmål, håndterer modellen kanskje problemet dårlig. Da vurderes
roten før det neste spørsmålet stilles (oppdragsgiver 22.12 og 23.12, #1065).

**Skillen er et utgangspunkt og ikke en fasit.** Trinnene virket én gang, i #3314. Hopp
over, bytt om eller finn på andre når problemet krever det, og si hva du gjorde. Svaret kan
være at dagens modell er riktig, at spørsmålet er feil stilt, eller at begrepet ikke trengs.

## Tegnene

- Det samme temaet gir et nytt spørsmål til oppdragsgiver for tredje gang.
- En regel får et unntak til, eller to regler gir ulikt svar på det samme forløpet.
- Review eller sparring finner stadig nye moteksempler mot den samme teksten.
- Løsningen må gjette hva en part mente, eller avgjør noe kontrakten overlater til partene.
- Brukeren må gå en omvei, for eksempel starte en ny sak for å rette en feil.

Ett tegn er ikke nok til en full vurdering. Et enkelt valg stilles som et vanlig spørsmål
etter [vedtaksskillen](../vedtak/SKILL.md).

## Trinnene

1. **Finn det som finnes fra før:** det grunnleggende oppdragsgiver har sagt, tidligere
   tegninger og fasiten. Gi øktene svarene ordrett med spørsmålet, ikke et sammendrag
   (#3462).
2. **Samle symptomene.** List spørsmålene, unntakene og issuene om temaet. Vent med å
   stille dem, og si til oppdragsgiver hvilke som venter. Arbeid som ikke berøres, fortsetter.
3. **Finn roten.** Les hvordan begrepet er sagt i kontrakten, i vedtakene og i koden, hver
   for seg. Hva har partene sagt, og hva har løsningen utledet? Se om årsaken er modellen,
   eller om spørsmålene er valg kontrakten uansett lar stå åpne.
4. **Løft spørsmålet ett nivå.** «Lukker en eldre aksept saken?» ble til «Hva betyr det at en
   sak er lukket?». Bruk spørsmålene under.
5. **Sett opp minst tre modeller:** dagens, én der begrepet eller sperren ikke finnes, og én
   til. Beskriv hver med én setning.
6. **Prøv modellene mot 8–10 forløp** med datoer og beløp. Ta med en part som angrer, en
   feil, noe som legges til i ettertid, samme dag, og et forsøk på å omgå en frist. Si hva
   hver part tjener, taper og ser.
7. **La noen uten forkunnskap prøve den.** En annen modell gjennom
   [verktøyøkta](../verktoyokt/SKILL.md) får spørsmålet og modellene, men ikke anbefalingen.
   Flere lesere er [ulike språkmodeller](../vedtak/kontroller.md).
   En kort dobbeltsjekk er ofte nok. Bruk full sparring når valget er dyrt å endre. Hviler
   svaret på NS 8407, kontrolleres ordlyden for seg. Funnene er påstander til de er
   kontrollert mot kilden.
8. **Snevre inn.** Vedta bare det som er nytt, og vis til vedtakene som står. En generell
   regel som gjentar andre vedtak, får moteksempler fra dem.
9. **Legg det fram kort:** anbefalingen, et eksempel, det sterkeste argumentet mot, hva det
   koster hver part, hvilke spørsmål som faller bort, og hvilke tidligere svar det endrer.
   Tabellene ligger i issuet. Si hva som ikke er kontrollert.

## Tenk utenfor dagens modell

- Hva skjer hvis begrepet ikke finnes? Hvem savner det?
- Er dette noe løsningen må avgjøre, eller kan den vise hva partene har sagt?
- Hva ville partene gjort med brev og e-post?
- Hindrer regelen det den skal hindre, eller flytter den det bare et annet sted?
- Kan parten si det uttrykkelig, i stedet for at løsningen utleder det?
- Hva ville vi valgt uten koden og vedtakene som finnes? Til den første reelle hendelsen er
  skrevet (B-17), kan begge endres.
- Hvilken antakelse deler alle modellene? Prøv en som ikke har den.

## Når den stopper

Vurderingen er ferdig når to uavhengige gjennomganger peker samme vei, eller når uenigheten
er klar nok til at oppdragsgiver kan velge. Gir en ny runde bare detaljer, legges
forslaget fram. Et vedtak, også ett oppdragsgiver nylig har gitt, kan endres, men det sies
uttrykkelig.

## Eksempelet

[#3314](https://github.com/khjohns/endringsmeldinger/issues/3314): fire spørsmål om bestridte
poster og eldre aksepter ble til to regler. Den første versjonen var for bred, og Codex og
Gemini fant forløp der den ga feil svar. Da oppdragsgiver ba om å løfte spørsmålet, viste
det seg at sperren i en lukket sak var roten til flere av dem.
