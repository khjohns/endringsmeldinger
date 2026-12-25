# Sammenligning av teksten og modellen

Du kontrollerer uavhengig om en vedtakstekst og en formell modell sier det samme. Du har ikke sett bevisene og skal ikke lese dem. Svar på norsk bokmål.

Mappa: /tmp/claude-0/s/203805081619/scratchpad/sml2/
- fire-vedtak.md: utkast 14, 25 punkter og tabellen V1–V8.
- Modell.lean: definisjonene (Lean 4.15.0). Modell.olean er bygget. definisjonene.md er en tabell over dem.
- Kjør egne filer slik: cd /tmp/claude-0/s/203805081619/scratchpad/sml2 && PATH=$HOME/.cache/lean-4.15.0/lean-4.15.0-linux/bin:$PATH LEAN_PATH=. lean MinFil.lean (import Modell, bruk #eval).
- kilder/: svarene fra oppdragsgiver og bestillingen (filnavn = kommentar-ID). Et nyere svar går foran et eldre. 8062134790 er bestillingen begge er laget etter. Spørsmål 30–37 er ikke besvart, og A er lagt til grunn.

Les bare denne mappa. Ikke les README, Eksempler, Proever, Korte eller Bevis-filer andre steder på disken eller i Git, og ikke GitHub. Vedtak kan slås opp i /home/user/endringsmeldinger med `python3 docs/verktoy/vedtaksregister.py --gjeldende ID`.

Dette er alt kjent og skal ikke rapporteres som avvik. Det skal inn i modellen senere: endringsordren som svar på forholdet og kravene (15), godtakelsen som ikke sendes når det er kommet et nyere svar (12), fullmakten (7), å godta avslaget etter en ny påberopelse (12), bytte av varsel for påberopelsen (18), negative beløp, sperrene i 13, ulikt svar på forholdet for vederlag og frist (5), nye beløp ved frafall av pålegget (5), kravposter uten varsel ved en endring (17), at byggherren bare kan frafalle sitt eget pålegg (5), og andre forutsetninger enn varselet, hindringen og forholdet (Ordene).

For hvert ledd i din del: finn definisjonen, og si om den er lik, ulik, bare i teksten eller ikke kan modelleres (med grunnen). For hver ulikhet: lag det korteste forløpet med datoer og beløp, KJØR det i Lean, og si hva teksten gir, hva modellen gir, og hvem som følger kildene. Si også fra når teksten selv gir to mulige svar.

Sluttrapport, høyst 700 ord: antall ledd av hver type; hver ulikhet med forløp, begge utfallene, kilden og foreslått rettelse (tekst eller modell); steder teksten er uklar; om flere ulikheter har samme rot; og hva du ikke rakk. Gjengi ikke filer eller utdata.

Time matters here: do not spend time that can be avoided, and the earlier a correct result is obtained, the better.
