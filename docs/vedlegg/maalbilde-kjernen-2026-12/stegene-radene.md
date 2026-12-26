# Radene hvert steg dekker

Til [byggestegene](byggestegene.md). Hver av de 1 972 radene i [registeret over særreglene](../../saerregler/README.md) står i ett steg: det første der regelen kan prøves i et forløp. Fordelingen er laget av `python3 proeven/moduler.py --skriv` av temaet i registeret, modulen regelen står i, delen av registeret, og til slutt ordene i regelen.

**Den er ikke lest rad for rad,** unntatt de 66 radene om godkjenningen og forseringen. 11 av dem er flyttet til et steg 26.12. Økta som bygger et steg, leser radene i steget før den begynner, og sier i issuet hvilke den flytter og hvorfor. Den kan flytte en rad til et senere steg, men ikke fjerne den. Steg 1a tar bare radene forløpet trenger, og steg 1b resten. En regel som gjelder flere spor, prøves i hvert av dem (`proeves` i registeret).

<!-- stegene -->

| Steget | Rader | Like | Endres | Faller | Spørsmål | Mangler eller delvis i modellen og prøven | Uten test |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Den første hele saken (1a og 1b) | 458 | 205 | 141 | 110 | 2 | 157 | 63 |
| 2. Dokumentene, datoene og den avsluttede saken | 201 | 79 | 79 | 43 | 0 | 116 | 35 |
| 3. Vederlaget | 353 | 153 | 121 | 78 | 1 | 124 | 73 |
| 4. Fristen | 129 | 56 | 44 | 29 | 0 | 43 | 15 |
| 5. Flere saker | 34 | 6 | 23 | 5 | 0 | 8 | 4 |
| 6. Endringsordren, fristdatoen og fullmakten | 123 | 76 | 40 | 3 | 4 | 105 | 25 |
| 7. Endringsordren på papir | 52 | 5 | 35 | 12 | 0 | 16 | 11 |
| 8. Bestridelsen, fradragene og rapporten | 237 | 151 | 76 | 10 | 0 | 224 | 39 |
| Serveren og basen, uten endring | 330 | 330 | 0 | 0 | 0 | 0 | 37 |
| Godkjenningen og forseringssaken | 55 | 32 | 19 | 3 | 1 | 1 | 18 |
| **Til sammen** | 1972 | 1093 | 578 | 293 | 8 | 794 | 320 |

<!-- /stegene -->

- **Steg 1 har mange rader fordi de felles reglene om sending, brevet og lesingen står der.** Forløpet i steg 1 trenger bare noen av dem. Tallet er et tak, ikke omfanget av den første leveransen.

## Radene uten et steg

Hver av dem har en ansvarlig og et tidspunkt. Orkestratoren oppretter issuene når målbildet er godkjent, og sier hvilken økt som har dem.

| Radene | Antall | Ansvarlig | Når |
| --- | --- | --- | --- |
| **Serveren og basen, uten endring,** med en test som er navngitt | 222 | Økta som endrer koden regelen står i. CI viser at testen er grønn | I hver PR, og samlet i steg 9 |
| Det samme, men bare testfila er ført: D1 48–49, 82, 92, 99–101, 105 · D2 1, 3, 5–7, 9, 12–13, 15–21, 25–27, 33, 42–43, 45, 54, 63, 66, 68, 70, 77–78, 80, 84, 86, 89–91, 96, 99–100 · SL 2, 5, 22, 42, 46, 53 · SR 7, 19, 25, 31, 38, 40, 42, 45, 47–48, 61, 84, 89, 120, 122, 138–139, 152, 156 | 71 | Økta for «Prøver av skriveveien i basen», i [forarbeidet](byggestegene.md#kan-starte-før-målbildet-er-godkjent). Den fører navnet på testen, eller skriver den som mangler | Før steg 1b |
| Det samme, uten test: D1 40, 46, 94, 110 · SR 10, 26–27, 30, 36, 91, 107, 121, 127–128, 131–134, 144, 148–151, 174–178, 180–182, 185–186, 188–189, 198, 201 | 37 | Økta for «Tester for radene uten test», i forarbeidet | Før steg 2 |
| **Godkjenningen, del A:** D1 55, 65–73, 75–80 · D2 24, 35–37 · SR 66–79, 183–184, 199 | 37 | #818, etter [delene](byggestegene.md#godkjenningen-818) | Før forløpet i steg 1a |
| Del B: D1 35 · SR 33, 191 | 3 | #818 | Før steg 1b er ferdig |
| Del C: D1 74 · SR 53, 58, 63, 190 | 5 | #818 | Før steg 3 er ferdig |
| Del D: D1 88 · SR 65 | 2 | #818. D1-88 er et spørsmål om hva som skjer når satsen endres, og avgjøres der | Før steg 4 er ferdig |
| Del E: SR 192–193 | 2 | #818 | Før steg 6 er ferdig |
| Del G: D1 29 · SR 194 | 2 | #818 | Før steg 9 |
| Del H: SR 195–197 | 3 | Eget issue under #818. Dagens løsning har det heller ikke | Issuet finnes før steg 9. Orkestratoren avgjør milepælen |
| **Forseringssaken:** EB 150 | 1 | Eget issue. Dagens løsning har den heller ikke | Som del H |

**De 8 radene som er spørsmål,** avgjøres i steget de står i. For en rad som faller, er kravet en test som viser at regelen er borte, eller en grunn til at det ikke trengs.

**Registeret slettes ikke i steg 10** før sammenhengen mellom hver regel og prøven av den finnes et annet sted.

## Radene

<!-- radene -->

### Steg 1: Den første hele saken (1a og 1b) (458)

**D1** 1, 6, 9, 14–17, 23, 25–26, 34, 37, 39, 53, 102, 107 · **D2** 39, 88 · **EB** 66 · **FH** 11–17, 19–23, 28–31, 33–49, 51–52, 54, 56–69, 71, 73–79, 88–91, 94–96, 98, 101–102, 111, 113–116, 119–126, 133–136 · **KO** 1, 8–9, 11, 13, 17–18, 20–21, 25, 34, 44–50, 52, 54–55, 57, 59–66, 68–69, 72–76, 78–83, 85–88, 92–94, 96–98, 106–107, 109–111, 116, 119, 121–123, 147, 152, 154, 170–175, 178–182 · **LF** 1–19, 21, 24, 26, 33, 41–42, 59–61, 68, 87, 93, 95–97, 101, 106, 110–113, 115–117, 120, 122–123, 127–129, 131–133, 135–136, 138–143, 145, 150, 153 · **SK** 1–7, 9–10, 12–14, 16–21, 23–25, 27–29, 32–34, 37–38, 45–48, 52–53, 55–60, 63–73, 88–90, 94–100, 109–118, 120, 123, 125–133, 136–137, 139, 144–145, 147, 152–155, 158–159, 161–164, 183 · **SL** 11, 15, 36 · **SR** 21, 87, 136, 159–162, 165, 168, 170, 172–173, 200 · **TK** 1–2, 4–7, 9–15, 18–21, 24, 32, 35–36, 38, 41, 43–46, 49, 53, 62–63, 68, 72, 74, 77–79, 81, 84, 91, 93–94, 96, 116–117, 123, 127, 129, 132, 134, 136, 140, 142, 151–152 · **UT** 1–2, 4, 9–12, 15, 17, 20, 24–25, 27–28, 31, 35, 40–41, 44–46, 48–52, 56–57, 71–74, 79, 86, 90, 113, 116–117, 120, 127, 129–130, 134

### Steg 2: Dokumentene, datoene og den avsluttede saken (201)

**D1** 5, 27, 32, 52, 63 · **D2** 32 · **FH** 24–27, 32, 80–86 · **FT** 74–75 · **KO** 2–3, 7, 12, 19, 35, 41, 51, 84, 99–105, 112, 124–146, 148–151, 160–167, 183 · **LF** 20, 22–23, 30–32, 35–40, 43–45, 47–49, 52, 54, 57, 65–67, 69–71, 118–119, 130, 137 · **SK** 15, 35–36, 42–44, 51, 61–62, 74–78, 81–86, 107, 119, 151, 156, 160, 165–171, 173–182, 184–187 · **SR** 2, 23–24, 171 · **TK** 3, 8, 58, 64–67, 69–71, 75–76, 85, 97, 122, 154 · **UT** 36–37, 59, 83–85, 114, 119, 132–133, 135–136 · **VK** 27–29, 31, 33, 104–105, 108–111 · **VT** 66–69, 86, 90–91, 116

### Steg 3: Vederlaget (353)

**D1** 106, 109 · **D2** 44 · **EB** 27, 111–114, 116 · **KO** 22–24, 26–28, 30–33, 36–40, 53, 56, 58, 67, 70, 77, 89, 91, 95, 108, 118, 120, 153, 155, 159, 168, 184–185 · **LF** 53, 55–56, 72–73, 91–92, 94, 98–100, 102–103, 107, 109, 114, 124–126, 144, 146–149 · **SK** 8, 22, 30–31, 41, 49–50, 91–93, 134–135, 138, 146, 148–150 · **SR** 163, 166, 169 · **TK** 17, 22–23, 26, 31, 33–34, 37, 39, 47–48, 52, 55–57, 60–61, 80, 82, 92, 118–121, 124–125, 141, 143–145, 148, 150 · **UT** 3, 5–8, 13–14, 16, 18–19, 21–23, 26, 29–30, 32–33, 39, 42–43, 47, 55, 76–77, 95–96, 121, 123–124, 126, 128, 131, 138 · **VK** 1–8, 10–11, 13–19, 21–25, 30, 32, 41–54, 57–74, 76, 79–103, 106–107, 113–123 · **VT** 1–37, 39–61, 70–73, 75–77, 80–85, 87–89, 92–98, 100–115, 117–120, 130–132

### Steg 4: Fristen (129)

**FT** 1–3, 8–10, 13–17, 19–27, 29–33, 36–38, 40–73, 76–79, 98–99, 106–117, 121–125 · **KO** 5, 14–16, 29, 42–43, 71, 90, 113–115, 117 · **LF** 63–64, 104–105 · **SK** 26, 140–143, 157 · **SR** 82, 164, 167, 179 · **TK** 25, 27, 29–30, 50–51, 59, 88–90, 131, 133, 137 · **UT** 64, 81, 91, 115

### Steg 5: Flere saker (34)

**D1** 3–4, 12–13, 41–42, 56, 103 · **EB** 10 · **FH** 10, 72, 87 · **FT** 18, 39, 90, 93 · **LF** 46, 58, 62, 152 · **SK** 104, 106, 172 · **SR** 6, 20 · **TK** 54, 73, 135, 153 · **UT** 122, 125, 137 · **VK** 20, 26

### Steg 6: Endringsordren, fristdatoen og fullmakten (123)

**D1** 30, 87 · **EB** 1–9, 12–14, 16, 19–20, 22–26, 28–37, 63, 65, 67–68, 110, 115, 117, 140 · **FH** 50, 104–105, 108, 117–118 · **FT** 4–7, 11–12, 80–89, 92, 94–96 · **KO** 4, 6, 176–177 · **LF** 25, 28, 74–75, 77–81, 83, 90, 108, 121, 134, 151 · **SK** 79–80, 101–103, 105, 108, 121–122, 124 · **SR** 43, 51, 55, 62, 187 · **TK** 16, 83, 86, 95, 100–109, 126, 128 · **UT** 75, 78, 92 · **VK** 9, 75 · **VT** 74, 99

### Steg 7: Endringsordren på papir (52)

**D1** 11, 33, 43–45, 47, 59–60, 85, 97 · **D2** 38, 47 · **EB** 11, 15, 17–18, 62, 151 · **FH** 3, 5, 9, 53, 99–100, 103, 110, 112 · **FT** 91 · **KO** 10, 156–158 · **LF** 27, 50–51, 76, 84 · **SK** 39–40 · **SL** 4, 21, 25, 30, 38 · **SR** 29, 49 · **TK** 98, 146–147, 149 · **UT** 82, 118

### Steg 8: Bestridelsen, fradragene og rapporten (237)

**D1** 108 · **EB** 21, 38–61, 64, 69–109, 118–139, 141–149, 152–153 · **FH** 1–2, 4, 6–8, 18, 55, 70, 92–93, 97, 106–107, 109, 127–132 · **FT** 28, 34–35, 97, 100–105, 118–120 · **KO** 169 · **LF** 29, 34, 82, 85–86, 88–89, 154 · **SK** 11, 54, 87 · **SR** 28, 95 · **TK** 28, 40, 42, 87, 99, 110–115, 130, 138–139 · **UT** 34, 38, 53–54, 58, 60–63, 65–70, 80, 87–89, 93–94, 97–112 · **VK** 12, 34–40, 55–56, 77–78, 112 · **VT** 38, 62–65, 78–79, 121–129, 133–140

### Serveren og basen, uten endring (330)

**D1** 2, 7–8, 10, 18–22, 24, 28, 31, 36, 38, 40, 46, 48–51, 54, 57–58, 61–62, 64, 81–84, 86, 89–96, 98–101, 104–105, 110 · **D2** 1–23, 25–31, 33–34, 40–43, 45–46, 48–87, 89–102 · **SL** 1–3, 5–10, 12–14, 16–20, 22–24, 26–29, 31–35, 37, 39–64 · **SR** 1, 3–5, 7–19, 22, 25–27, 30–32, 34–42, 44–48, 50, 52, 54, 56–57, 59–61, 64, 80–81, 83–86, 88–94, 96–135, 137–158, 174–178, 180–182, 185–186, 188–189, 198, 201

### Godkjenningen og forseringssaken (55)

**D1** 29, 35, 55, 65–80, 88 · **D2** 24, 35–37 · **EB** 150 · **SR** 33, 53, 58, 63, 65–79, 183–184, 190–197, 199

<!-- /radene -->
