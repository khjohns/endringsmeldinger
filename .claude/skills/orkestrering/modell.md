# Modell og innsats

Del av [orkestreringsskillen](SKILL.md). Leses når en økt opprettes med `create_session`.

- **Orkestratoren** skriver ikke kode og kjører på innsats `high`, ikke `xhigh`
  (#425). Startes den med `create_session`, får den `effort: "high"` der; ellers
  settes innsatsen i appen.
- **Arbeidsøktene** som bygger, reviewer, retter eller vurderer, går på standardmodellen med
  innsats `high`, og `medium` når arbeidet er nokså rett fram. Innsatsen settes i
  `create_session`; uten den får økta standardnivået, og innsatsen kan ikke endres mens økta
  kjører. Bestemt av oppdragsgiver 23.12 (#1065).
- **Mekaniske arbeidsøkter**, med rent mekanisk arbeid som infrastruktur, CI-bilder og
  ren flytting, kan gå på Haiku med innsats `high`, aldri en økt som rører kjernen,
  vedtak eller tilgang (#439). Modellen og innsatsen settes i `create_session`.
- **Merge-økta** ([merge-okt.md](merge-okt.md)) går på Sonnet med innsats `high`
  (oppdragsgiver 24.12, #1065).
- **Verktøyøkta** ([verktøyøkt-skillen](../verktoyokt/SKILL.md)) går på Sonnet med innsats
  `medium` (oppdragsgiver 25.12, #3462). Den kjører Codex og Gemini og vurderer ingenting.
