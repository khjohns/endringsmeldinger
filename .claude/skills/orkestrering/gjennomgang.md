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
3. **Sikkerhetsinvariantene.** Legger PR-en til en serverinngang, en tabell eller en
   migrasjon, kontrollerer en subagent på standardmodellen hver sikkerhetsinvariant i
   `CLAUDE.md` mot koden før merge, uavhengig av `/code-review` i økta. Kontrollen
   spør katalogen i en egen base bygget fra migrasjonene, ikke bare filene.
4. Samle de åpne spørsmålene fra alle PR-ene og still dem etter «Spørsmål og vedtak».
5. Før svarene inn: vedtak i vedtaksregisteret etter «Spørsmål og vedtak», arbeidsvalg
   som kommentar i PR-en eller issuet. Ny oppfølging fra review følger stoppregelen for
   funn; annen ny oppfølging blir et nytt issue.
6. Kontroller CI på siste commit. Er den rød, finner subagenten `ci-logg` første
   feilende steg, og funnet sendes til økta som eier PR-en.
