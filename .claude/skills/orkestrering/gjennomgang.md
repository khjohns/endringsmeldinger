# Gjennomgang av hver PR

Del av [orkestreringsskillen](SKILL.md). Leses når en PR er klar til gjennomgang, og før merge.

1. Les PR-beskrivelsen. Mangler den noe arbeidsøkt-skillen krever, hent de siste
   meldingene fra økta (`list_events` med `kinds: ["assistant"]` og lav `limit`). Skal
   diffen vurderes ut over reviewet økta har kjørt, leser en subagent den og leverer
   konklusjon og funn.
2. Funn som verken er rettet, ført eller avvist etter stoppregelen for funn i
   leveranseskillen, kontrolleres og meldes. Skal funnet rettes i PR-en, sendes det
   til økta som eier den. Ellers føres det i PR-ens samleissue, eller i issuet for
   samme rotårsak når det finnes. Er økta ved grensen sin, fører orkestratoren funnene
   i samleissuet selv og sender dem ikke til økta. Et funn økta har tilskrevet testmiljøet, sjekkes før det
   avskrives.
3. **Sikkerhetsinvariantene.** Har PR-en en ny serverinngang, tabell eller migrasjon
   uten at den alt har fått security review etter
   [leveranseskillen](../leveranse/klar.md#review-og-funn), kontrollerer en subagent på
   standardmodellen hver sikkerhetsinvariant i `CLAUDE.md` mot koden — og mot katalogen i
   en egen base bygget fra migrasjonene når diffen har en tabell eller migrasjon — før
   merge. Én sikkerhetskontroll per PR (oppdragsgiver 10.12, #2832).
4. Samle de åpne spørsmålene fra alle PR-ene og still dem etter
   [vedtaksskillen](../vedtak/SKILL.md).
5. Før svarene inn: vedtak i vedtaksregisteret etter [vedtaks-PR-kravene](../vedtak/vedtaks-pr.md),
   arbeidsvalg som kommentar i PR-en eller issuet. Ny oppfølging fra review følger
   stoppregelen for funn; annen ny oppfølging blir et nytt issue.
6. Kontroller CI på siste commit. Er den rød, finner subagenten `ci-logg` første
   feilende steg, og funnet sendes til økta som eier PR-en.
