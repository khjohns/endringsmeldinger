# Bestilling: les brevene uten fasit

For Gemini og Codex. Del 3 i prøven av brevene mot modellen ([#3498](https://github.com/khjohns/endringsmeldinger/issues/3498)).

**Oppdraget:** Du leser brev som en part i en byggekontrakt får, og sier hva de betyr. De 36 brevene og spørsmålene står i `brevene.md`.

1. Hver modell leser hvert brev bare én gang, i en ny samtale. Er 36 brev for mange på én gang, kan ulike brev fordeles på flere samtaler. Gi leseren bare teksten i fila, og la den ikke lese repoet, vedtakene, issuet eller denne mappa ellers. Det gjelder også `README.md` og skriptene i mappa over, som sier hva prøven har funnet.
2. Leseren svarer med bare JSON-lista fila ber om. Spør ikke om igjen, og rett ikke svaret.
3. Lagre svaret som det er, i `gemini.json` eller `codex.json`, og send det til orkestratoren. Skriv hvilken modell og hvilken innsats som er brukt.
4. Skriv ikke noe i repoet, og kommenter ikke i issuet.

**Etterpå, av orkestratoren:** Fasiten ligger ikke på grenen. Den lages med `utvalg.ts`, og svarene sammenlignes med `python3 bestilling.py les <utvalget> gemini.json`, etter kommandoene i `README.md` i mappa over. Resultatet settes ved siden av runde 2 i tabellen der. Det viktigste er feltet `uklart` og de brevene der leserne svarer ulikt.
