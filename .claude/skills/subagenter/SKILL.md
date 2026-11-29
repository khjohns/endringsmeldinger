---
name: subagenter
description: Hvordan en subagent bestilles i endringsmeldinger, med eksempler på når den brukes, hva hovedtråden leser, modellen, størrelsen og bestillingen. Når en subagent brukes, står i CLAUDE.md. Brukes når en subagent skal startes med Agent-verktøyet, i alle økter, også en direkte økt som ikke er orkestrert.
---

# Subagenter

En subagent brukes bare når den sparer mer enn den koster, i alle økter (`CLAUDE.md`,
«Arbeidsform»). Den betaler grunnkonteksten på nytt og leverer et sammendrag som kan miste
det ordrette. Bruk en i tre tilfeller:

- **Store rådata, kort svar:** en CI-logg, fullt testutdata eller et søk over mange filer.
- **Uavhengig kontroll** som ikke skal farges av det økta tror.
- **Parallelt arbeid:** flere uavhengige spørsmål som kan gå samtidig.

Ellers gjør økta det selv: et oppslag på under om lag fem verktøykall med et lite svar, og
innsamling et skript eller `gh api` kan gjøre. Her står også hvordan subagenten bestilles.

- **Eksempler på de tre tilfellene.** Store rådata: en CI-logg (`ci-logg`), fullt
  testutdata, et søk over hele registeret, transkripsjonene i forbruksskillen. Uavhengig
  kontroll: diffen mot bestillingen (`diffkontroll`), sikkerhetsinvariantene før merge
  («Gjennomgang av hver PR» i
  [orkestreringsskillen](../orkestrering/SKILL.md#gjennomgang-av-hver-pr)) og
  kontrollene i [vedtaksskillen](../vedtak/SKILL.md). Episodene der kontrollen endret
  utfallet, står i episodefilene for [orkestreringen](../orkestrering/episoder.md) og
  [vedtakene](../vedtak/episoder.md).
- **Eksempler på det økta gjør selv.** Én post eller kjede i vedtaksregisteret
  (`vedtaksregister.py --vis` og `--kjede`), et `grep -c` og én funksjon. Tekstene til
  postene, `folge`-kjedene, radene i `KJENTE_FORHOLD_TIL_OPPHEVET`, henvisningene i koden
  og telling samles med skriptet, ikke av en modell. Orkestratoren leser likevel ikke kode
  eller differ selv ([orkestreringsskillen, punkt 1](../orkestrering/SKILL.md#1-kartlegg-før-du-fordeler)).
- **Hva hovedtråden leser.** Økta leser ikke store filer selv: hele `vedtak.md` eller
  `vedtak.toml`, store vurderingsfiler og store logger. Den slår opp postene den skal
  sitere, ordrett med skriptet. Det en subagent har lest, leser ikke økta på nytt. Skal en
  rapport kontrolleres, gjør en ny subagent det (#1065).
- **Modell.** Mekaniske kontroller går på `model: "haiku"` med `effort: "medium"`, eller
  `"high"` når kontrollen har flere steg. Det gjelder polling av CI,
  sammenligning med skript av kolonner, ankre og tokens, lenkekontroll
  og kontroll av at en diff bare inneholder de bestilte endringene. Kontroll av juss, vedtak og kode og det som krever skjønn går på
  standardmodellen: prøving av alternativene mot vedtakene, forslaget og spørsmålene.
  En agent i `.claude/agents/`, som `ci-logg` og `diffkontroll`, har modellen og
  innsatsen i sin egen definisjon.
- **Størrelse og deling.** En subagent får et arbeid som trenger lite fra resten av økta
  og gir et kort resultat tilbake, for eksempel én fil, én gruppe bevis-saker eller ett
  spørsmål. Arbeidet deles etter konteksten, ikke etter typen problem. En subagent tar det
  som kan leses for seg, i en kontekst som kastes etterpå. Henger delene tett sammen, gjør
  økta arbeidet selv, eller det blir en egen økt, fordi hver overlevering mister noe av
  det økta vet. Uavhengige subagenter startes i samme melding, så de går parallelt. Ingen
  subagent venter på noe utenfor seg selv (#1065,
  [artikkelen fra Anthropic](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop)).
- **Hurtigbufferen.** En subagent har sin egen hurtigbuffer, og den varer i fem minutter
  etter forrige kall, også i økter der hovedsamtalen har en time
  ([hurtigbufferen i Claude Code](https://code.claude.com/docs/en/prompt-caching#subagents-and-the-cache)).
  En subagent som venter lenger, på CI, en lang testkjøring eller noe annet, leser
  hele konteksten på nytt til full pris. Ventingen gjøres derfor i økta med en
  bakgrunnskommando, ikke i subagenten. En fork (`subagent_type: "fork"`) arver
  samtalen og leser øktas buffer fra første kall. Den er billigere når oppgaven trenger
  det økta vet, men passer ikke til uavhengig kontroll, fordi den arver det økta tror.
- **Bestillingen** sier nøyaktig hva som skal gjøres eller kontrolleres, hva sluttrapporten
  skal inneholde, og at den ikke gjengir filer, differ eller testutdata. Trenger økta en tekst ordrett, ber bestillingen om ID og sted,
  og økta slår opp teksten selv. Bestillingen har også med setningen «Time matters here: do not spend time that can be avoided, and the earlier a correct result is obtained, the better.», ordrett og på engelsk, for bedre balanse mellom grundighet og tid (kilde: Claude Code 2.1.299, #779).
