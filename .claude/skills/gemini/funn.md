# Funn fra `/code-review`

Del av [gemini-skillen](SKILL.md). Leses når funnene fra `/code-review` skal vurderes.


Gemini vurderer funnene etter stoppregelen og retter dem som skal rettes i PR-en. Claude
kontrollerer vurderingen og gjør det som skjer på GitHub. Stoppregelen og utfallene står i
[leveranseskillen, «Review og funn»](../leveranse/klar.md#review-og-funn), og bare der.

1. **Bestillingen** har funnene ordrett fra `/code-review`, og diffen PR-en gjelder
   (`git diff main...HEAD`). Den har også de åpne `review-oppfølging`-issuene med sjekklistene,
   hentet med `gh api`, siden Gemini ikke kan søke selv. Gemini leser «Review og funn» i
   leveranseskillen og [vedtaksskillen](../vedtak/SKILL.md). Har Gemini skrevet koden, fortsetter
   samtalen med `--conversation <id>`. Da har den konteksten, slik leveranseskillen forutsetter
   for byggeøkta. Bestillingen sier hva issuet skal oppnå, og ber Gemini holde hver retting mot
   det. Foreslår et funn flere løsninger, er den første ikke nødvendigvis riktig. I runde 1 i
   #2256 ble tre av fire rettinger tilbakeført, fordi de fulgte forslaget mot målet i issuet.
2. **Gemini svarer etter et skjema med én rad per funn**: prioriteten P0–P3, utfallet
   (rettet, avvist, krav i issue, spørsmål eller oppfølgingsissue), begrunnelsen etter stoppregelen og commiten for et
   rettet funn. For de andre utfallene har raden teksten som skal stå i PR-en eller issuet. Hvert
   rettet funn får sin egen commit.
3. **Gemini svarer ikke selv på et spørsmål som krever en avgjørelse fra oppdragsgiver.** Et
   funn som krever et vedtak, et designvalg eller en tolkning, får utfallet «spørsmål». Det
   rettes ikke, og en bestemmelse eller et vedtak ikke sier, blir ikke tolket.
4. **Claude kontrollerer vurderingen**: hver rad mot stoppregelen, særlig «avvist» og
   «spørsmål». Et avvist funn som er P0 eller P1, rettes eller føres videre, og P0–P2
   prøves med `funnprove` før de rettes. Claude ser også
   at ingen test er svekket eller hoppet over for å bli grønn (`--stat`, og diffen i testfilene).
5. **Claude gjør det som skjer på GitHub**: tabellen «Funn og utfall», kommentarene i issuene,
   oppfølgingsissuet og spørsmålene, etter leveranseskillen og
   [GitHub-skillen](../github/SKILL.md). Et domenespørsmål stilles etter vedtaksskillen.
6. **Kontrollen av rettingene** kjøres én gang, som `/code-review` på rettingsdiffen, på
   nivået leveranseskillen sier. Funnene fra kontrollen følger leveranseskillen. Ingen ny runde
   med vurdering hos Gemini.
