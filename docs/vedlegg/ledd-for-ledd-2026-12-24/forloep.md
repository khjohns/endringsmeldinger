# Forløpene ledd for ledd

Skrevet 24.12 av bildene og svarene i #3462, før kjernen og modellen ble åpnet. T01 og T02 er lagt til etterpå. Fila lages av [`forloep.ts`](forloep.ts) med [`skriv.ts`](skriv.ts).

TE er totalentreprenøren og BH er byggherren. Datoene er i 2027. «Nå» er det som gjelder uten forutsetning etter byggherrens siste svar. «Hvis» er det som gjelder når leddene over holder.

Det er 62 forløp. V1x2 betyr at ledd 1 og ledd 2 for vederlaget er omstridt samtidig, og F det samme for fristen.

## E01: Pålegg, alt godkjent

1. 1.2 BH gir et pålegg
2. 3.2 TE varsler det som endring
3. 10.2 TE krever fast sum 500 000 kr og 10 dager
4. 20.2 BH godkjenner forholdet, 500 000 kr og 10 dager, uten innsigelser

- **Etter steg 4, vederlag:** nå 500 000 kr; vises som sammenfall.
- **Etter steg 4, frist:** nå 10 dager; vises som sammenfall; 10 dager er «ikke i en endringsordre ennå».

Kilde: paa-tvers.png, «Sammenfall» og «Endringsordren».

## E02: Pålegg varslet for sent, og heller ingen endring

1. 1.2 BH gir et pålegg
2. 1.4 TE varsler det som endring og krever fast sum 500 000 kr
3. 10.4 BH: varselet kom for sent (32.2), og subsidiært er pålegget ingen endring. Subsidiært 300 000 kr
4. 20.4 BH gir opp at varselet kom for sent, og avslår fortsatt forholdet
5. 1.5 BH godkjenner forholdet

- **Etter steg 3, vederlag:** nå 0 kr; 300 000 kr hvis varselet eller svaret etter 32.2 kom i tide og forholdet gir rett; vises som subsidiært.
- **Etter steg 4, vederlag:** nå 0 kr; 300 000 kr hvis forholdet gir rett.
- **Etter steg 5, vederlag:** nå 300 000 kr; vises som godkjent i en del.

Kilde: leddene.png, ledd 1 «Pålegg».

## E04: Svikt, varslet for sent for vederlaget

1. 1.2 TE oppdager en svikt
2. 1.4 TE varsler og krever fast sum 500 000 kr og 10 dager
3. 10.4 BH godkjenner forholdet. Vederlag: varselet kom for sent (34.1.2), subsidiært 500 000 kr. Frist: 10 dager, ingen innsigelse

- **Etter steg 3, vederlag:** nå 0 kr; 500 000 kr hvis varselet eller svaret etter 34.1.2 kom i tide; vises som subsidiært; ikke sammenfall.
- **Etter steg 3, frist:** nå 10 dager; vises som sammenfall.

Kilde: leddene.png, vederlag ledd 2: hele vederlaget, ikke dagene.

## E05: Et annet forhold byggherren har risikoen for

1. 1.2 TE varsler et annet forhold enn pålegg og svikt
2. 5.2 TE krever fast sum 100 000 kr
3. 10.2 BH godkjenner forholdet og 60 000 kr

- **Etter steg 3, vederlag:** nå 60 000 kr; vises som godkjent i en del; innsigelsen etter 34.1.2 finnes, den etter 32.2 finnes ikke.

Kilde: leddene.png, ledd 1 «Svikt og annet» og vederlag ledd 2.

## E06: Force majeure

1. 1.2 TE varsler force majeure
2. 5.2 TE krever 10 dager
3. 10.2 BH godkjenner forholdet og 10 dager

- **Etter steg 3, frist:** nå 10 dager; vises som sammenfall.
- **Etter steg 3, vederlag:** forsinkelsen gir ikke penger.

Kilde: leddene.png, ledd 1 «Force majeure». Bildet sier at det ikke kan registreres i dag.

## E07: Byggherren frafaller pålegget

1. 1.2 BH gir et pålegg
2. 3.2 TE varsler det som endring
3. 10.2 TE krever fast sum 80 000 kr for utført arbeid
4. 15.2 BH avslår forholdet og godkjenner subsidiært 80 000 kr
5. 20.2 BH frafaller pålegget

- **Etter steg 4, vederlag:** nå 0 kr; 80 000 kr hvis forholdet gir rett; vises som sammenfall, under forutsetning.
- **Etter steg 5, vederlag:** nå 80 000 kr; vises som sammenfall; kravet for utført arbeid lever, og står ikke lenger under forutsetning.

Kilde: leddene.png, ledd 1 «Frafall»; KA-U88 punkt 12.

## E09: Regningsarbeid varslet for sent

1. 3.2 TE varsler et pålegg som endring
2. 10.2 TE krever regningsarbeid
3. 20.2 BH godkjenner forholdet og regningsarbeid, og sier at varselet før arbeidet startet, kom for sent (34.4)

- **Etter steg 3, vederlag:** nå regningsarbeid; innsigelsen vises uten følge. Kravet er ikke 0, og det er ikke sammenfall.

Kilde: leddene.png, vederlag ledd 4: kontrakten sier ingen følge; paa-tvers.png, «Sammenfall»; OV-U115 punkt 11 og 25.

## E10: Sammenfall uten beløp

1. 3.2 TE varsler et pålegg som endring
2. 10.2 TE krever oppgjør etter enhetspriser
3. 20.2 BH godkjenner forholdet og enhetspriser, uten innsigelser

- **Etter steg 3, vederlag:** nå enhetspriser; vises som sammenfall; ikke noe beløp, heller ikke 0 kr.

Kilde: leddene.png, vederlag ledd 5 «Ellers».

## E11: Justert enhetspris varslet for sent

1. 3.2 TE varsler et pålegg som endring
2. 1.5 TE krever justerte enhetspriser
3. 10.5 BH godkjenner forholdet og oppgjørsformen. Varselet kom for sent (34.3.3)

- **Etter steg 3, vederlag:** nå justerte enhetspriser, så langt byggherren måtte forstå; justerte enhetspriser hvis varselet eller svaret etter 34.3.3 kom i tide; vises som subsidiært; retten er begrenset, ikke tapt.

Kilde: leddene.png, vederlag ledd 4 «Justert pris»; LV-U98 punkt 2.

## E12: Tapt produktivitet varslet for sent rammer én kravpost

1. 3.2 TE varsler et pålegg som endring
2. 1.5 TE krever fast sum 400 000 kr for arbeidet og 200 000 kr for tapt produktivitet
3. 10.5 BH godkjenner forholdet og 400 000 kr. Særskilt varsel kom for sent (34.1.3): 50 000 kr, subsidiært 200 000 kr
4. 15.5 BH vil også si at varselet etter 34.1.2 kom for sent

- **Etter steg 3, vederlag:** nå arbeidet: 400 000 kr, produktivitet: 50 000 kr; produktivitet: 200 000 kr hvis varselet eller svaret etter 34.1.3 kom i tide; vises som subsidiært; arbeidet er ikke rammet.
- **Etter steg 4, vederlag:** innsigelsen etter 34.1.2 finnes ikke her, fordi forholdet er en endring.

Kilde: leddene.png, vederlag ledd 2 og 3; OV-U89 punkt 8 og 13.

## E13: Forespørselen besvares med dager

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber TE om dagene (33.6.2)
3. 10.3 TE krever 20 dager
4. 20.3 BH vil si at dagene kom for sent etter 33.6.1

- **Etter steg 4, frist:** innsigelsen etter 33.6.1 finnes ikke her.

Kilde: leddene.png, frist ledd 3 «Dager oppgitt»; VS-U88 punkt 6.

## E14: Forespørselen besvares ikke

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber TE om dagene (33.6.2)
3. 1.6 TE har ikke svart

- **Etter steg 3, frist:** løsningen viser forespørselen med datoen og at den ikke er besvart. Den sier ikke selv at dagene er tapt.

Kilde: paa-tvers.png, «Løsningen avgjør ikke»; VS-U88 punkt 4.

## E15: Flere kravposter

1. 3.2 TE varsler et pålegg som endring
2. 10.2 TE krever A: fast sum 100 000 kr, B: fast sum 200 000 kr, C: enhetspriser
3. 20.2 BH godkjenner forholdet, A med 100 000 kr, B med 150 000 kr og C
4. 1.3 TE godtar svaret

- **Etter steg 3, vederlag:** nå A: 100 000 kr, B: 150 000 kr, C: enhetspriser; vises som godkjent i en del; ikke sammenfall for kravet.
- **Etter steg 4, vederlag:** nå A: 100 000 kr, B: 150 000 kr, C: enhetspriser; vises som godtatt.

Kilde: leddene.png, vederlag ledd 4 og 5 «én kravpost»; paa-tvers.png, «Godtatt».

## E16: Flere frister

1. 3.2 TE varsler en svikt og krever 10 dager for ferdigstillelse og 5 dager for en delfrist
2. 20.2 BH godkjenner forholdet, 10 dager for ferdigstillelse og 0 for delfristen
3. 1.3 TE godtar svaret

- **Etter steg 2, frist:** nå ferdig: 10 dager, delfrist: 0 dager; vises som godkjent i en del.
- **Etter steg 3, frist:** nå ferdig: 10 dager, delfrist: 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 6 «hver frist»; paa-tvers.png, «Godtatt».

## E17: Byggherren har ikke svart på forholdet, men godkjent beløpet

1. 3.2 TE varsler et pålegg som endring
2. 10.2 TE krever fast sum 250 000 kr og 10 dager
3. 20.2 BH godkjenner 250 000 kr og 10 dager, og svarer ikke på forholdet
4. 1.3 BH avslår forholdet

- **Etter steg 3, vederlag:** nå ikke noe uten forutsetning; 250 000 kr hvis forholdet gir rett; vises som sammenfall, under forutsetning.
- **Etter steg 3, frist:** nå ikke noe uten forutsetning; 10 dager hvis forholdet gir rett; vises som sammenfall, under forutsetning.
- **Etter steg 4, vederlag:** nå 0 kr; 250 000 kr hvis forholdet gir rett; vises som sammenfall, under forutsetning.

Kilde: leddene.png, innledningen; paa-tvers.png, «under forutsetning».

## E18: Byggherren svarer ikke

1. 1.2 BH gir et pålegg
2. 3.2 TE varsler det som endring, og krever justerte enhetspriser og 10 dager
3. 1.6 BH har ikke svart på noe

- **Etter steg 3, forholdet:** vises som venter på svar; løsningen sier ikke selv at pålegget er en endring.
- **Etter steg 3, vederlag:** vises som venter på svar.
- **Etter steg 3, frist:** vises som venter på svar; løsningen sier ikke selv at innsigelsene er tapt.

Kilde: paa-tvers.png, «Kom byggherrens svar i tide?» og «Løsningen avgjør ikke».

## E19: Totalentreprenøren mener at byggherrens svar kom for sent

1. 3.2 TE varsler en svikt og krever 20 dager
2. 1.6 BH godkjenner forholdet og 5 dager
3. 5.6 TE sier at svaret på dagene kom for sent (33.7)

- **Etter steg 3, frist:** nå 5 dager; vises som godkjent i en del; TE kan si det, og det vises. Løsningen gjør ikke 5 dager om til 20.

Kilde: paa-tvers.png, «Dagene» og «Likt for begge parter».

## V1x2: Forholdet og varselet om vederlag

1. 1.4 TE varsler en svikt og krever fast sum 500 000 kr
2. 10.4 BH avslår forholdet. Varselet kom for sent (34.1.2). Subsidiært 300 000 kr
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for steg 3) TE godtar svaret på vederlaget, ikke avslaget på forholdet

- **Etter steg 2, vederlag:** nå 0 kr; 300 000 kr hvis forholdet gir rett og varselet eller svaret etter 34.1.2 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå 0 kr; 300 000 kr hvis varselet eller svaret etter 34.1.2 kom i tide; vises som subsidiært.
- **Etter steg 4, vederlag:** nå 0 kr; vises som godtatt, under forutsetning; innsigelsen er med i det TE godtok: 0 kr også om forholdet gir rett.

Kilde: leddene.png, innledningen; paa-tvers.png, «En innsigelse mot et varsel»; KA-U88 punkt 6 og 7.

## V1x3: Forholdet og særskilt varsel

1. 1.4 TE varsler et pålegg som endring og krever fast sum 200 000 kr for tapt produktivitet
2. 10.4 BH avslår forholdet. Særskilt varsel kom for sent (34.1.3): 50 000 kr, ellers 200 000 kr
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget

- **Etter steg 2, vederlag:** nå 0 kr; 50 000 kr hvis forholdet gir rett; 200 000 kr hvis forholdet gir rett og varselet eller svaret etter 34.1.3 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå 50 000 kr; 200 000 kr hvis varselet eller svaret etter 34.1.3 kom i tide.
- **Etter steg 4, vederlag:** nå 0 kr; 50 000 kr hvis forholdet gir rett; vises som godtatt, under forutsetning.

Kilde: leddene.png, ledd 1 og vederlag ledd 3; OV-U89 punkt 8; KA-U88 punkt 7.

## V1x4: Forholdet og regnemåten

1. 1.4 TE varsler et pålegg som endring og krever enhetspriser
2. 10.4 BH avslår forholdet og mener subsidiært regningsarbeid
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget

- **Etter steg 2, vederlag:** nå 0 kr; regningsarbeid hvis forholdet gir rett; vises som subsidiært.
- **Etter steg 3, vederlag:** nå regningsarbeid; ikke sammenfall.
- **Etter steg 4, vederlag:** nå 0 kr; regningsarbeid hvis forholdet gir rett; vises som godtatt, under forutsetning.

Kilde: leddene.png, innledningen; paa-tvers.png, «under forutsetning».

## V1x5: Forholdet og beløpet

1. 1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr
2. 10.4 BH avslår forholdet, subsidiært 300 000 kr
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget
5. 20.4 (i stedet for 3) TE godtar avslaget på forholdet, ikke beløpet

- **Etter steg 2, vederlag:** nå 0 kr; 300 000 kr hvis forholdet gir rett; vises som subsidiært.
- **Etter steg 3, vederlag:** nå 300 000 kr; vises som godkjent i en del.
- **Etter steg 4, vederlag:** nå 0 kr; 300 000 kr hvis forholdet gir rett; vises som godtatt, under forutsetning.
- **Etter steg 5, vederlag:** nå 0 kr; kravet faller bort og venter ikke på noe.

Kilde: paa-tvers.png, «under forutsetning» og «Nei til forholdet godtas».

## V2x3: De to varslene om vederlag

1. 1.4 TE varsler en svikt og krever fast sum 400 000 kr for arbeidet og 200 000 kr for tapt produktivitet
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2), og det særskilte også (34.1.3). Subsidiært 300 000 kr og 50 000 kr, og videre 200 000 kr
3. 20.4 BH gir opp innsigelsen etter 34.1.2
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå arbeidet: 0 kr, produktivitet: 0 kr; arbeidet: 300 000 kr, produktivitet: 50 000 kr hvis varselet eller svaret etter 34.1.2 kom i tide; produktivitet: 200 000 kr hvis varselet eller svaret etter 34.1.2 kom i tide og varselet eller svaret etter 34.1.3 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå arbeidet: 300 000 kr, produktivitet: 50 000 kr; produktivitet: 200 000 kr hvis varselet eller svaret etter 34.1.3 kom i tide.
- **Etter steg 4, vederlag:** nå arbeidet: 0 kr, produktivitet: 0 kr; vises som godtatt.

Kilde: leddene.png, vederlag ledd 2 og 3; OV-U89 punkt 12.

## V2x4: Varselet og regnemåten

1. 1.4 TE varsler en svikt og krever enhetspriser
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2). Subsidiært regningsarbeid
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå 0 kr; regningsarbeid hvis varselet eller svaret etter 34.1.2 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå regningsarbeid.
- **Etter steg 4, vederlag:** nå 0 kr; vises som godtatt.

Kilde: leddene.png, vederlag ledd 2 og 4; OV-U115 punkt 8.

## V2x5: Varselet og beløpet

1. 1.4 TE varsler en svikt og krever fast sum 500 000 kr
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2). Subsidiært 300 000 kr
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå 0 kr; 300 000 kr hvis varselet eller svaret etter 34.1.2 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå 300 000 kr; vises som godkjent i en del.
- **Etter steg 4, vederlag:** nå 0 kr; vises som godtatt.

Kilde: leddene.png, vederlag ledd 2 og 5; KA-U88 punkt 7.

## V3x4: Særskilt varsel og regnemåten

1. 1.4 TE varsler et pålegg som endring og krever enhetspriser for tapt produktivitet
2. 10.4 BH godkjenner forholdet. Særskilt varsel kom for sent (34.1.3). Mener regningsarbeid
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå regningsarbeid, uten utgiftene som alt var påløpt; regningsarbeid hvis varselet eller svaret etter 34.1.3 kom i tide; vises som subsidiært; kravet er ikke 0.
- **Etter steg 3, vederlag:** nå regningsarbeid.
- **Etter steg 4, vederlag:** nå regningsarbeid, uten utgiftene som alt var påløpt; vises som godtatt.

Kilde: leddene.png, vederlag ledd 3 og 4; OV-U115 punkt 23.

## V3x5: Særskilt varsel og beløpet

1. 1.4 TE varsler et pålegg som endring og krever fast sum 200 000 kr for tapt produktivitet
2. 10.4 BH godkjenner forholdet. Særskilt varsel kom for sent (34.1.3): 50 000 kr, ellers 120 000 kr
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå 50 000 kr; 120 000 kr hvis varselet eller svaret etter 34.1.3 kom i tide; vises som subsidiært.
- **Etter steg 3, vederlag:** nå 120 000 kr; vises som godkjent i en del.
- **Etter steg 4, vederlag:** nå 50 000 kr; vises som godtatt.

Kilde: leddene.png, vederlag ledd 3 og 5; OV-U89 punkt 8.

## V4x5: Regnemåten og beløpet

1. 1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr
2. 10.4 BH godkjenner forholdet, men ikke fast sum. Mener enhetspriser
3. 20.4 BH godkjenner fast sum med 300 000 kr
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, vederlag:** nå enhetspriser; BH har ikke tatt stilling til beløpet: verken 0 kr eller 500 000 kr.
- **Etter steg 3, vederlag:** nå 300 000 kr; vises som godkjent i en del.
- **Etter steg 4, vederlag:** nå enhetspriser; vises som godtatt; ikke noe beløp.

Kilde: leddene.png, vederlag ledd 4 og 5; OV-U115 punkt 24.

## F1x2: Forholdet og varselet om fristforlengelse

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH avslår forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis forholdet gir rett og varselet eller svaret etter 33.4 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.4 kom i tide.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt, under forutsetning; 0 dager også om forholdet gir rett.

Kilde: leddene.png, ledd 1 og frist ledd 2; KA-U88 punkt 7.

## F1x3: Forholdet og forespørselen

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber om dagene (33.6.2)
3. 1.5 TE krever 20 dager
4. 10.5 BH avslår forholdet. Svaret på forespørselen kom for sent. Subsidiært 10 dager
5. 20.5 BH godkjenner forholdet
6. 20.5 (i stedet for 5) TE godtar svaret på fristen, ikke avslaget

- **Etter steg 4, frist:** nå 0 dager; 10 dager hvis forholdet gir rett og varselet eller svaret etter 33.6.2 kom i tide; vises som subsidiært.
- **Etter steg 5, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.6.2 kom i tide.
- **Etter steg 6, frist:** nå 0 dager; vises som godtatt, under forutsetning.

Kilde: leddene.png, ledd 1 og frist ledd 3; VS-U88 punkt 4 og 16.

## F1x4: Forholdet og hindringen

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH avslår forholdet, og arbeidet ble ikke hindret. Subsidiært 10 dager
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis forholdet gir rett og arbeidet ble hindret; vises som subsidiært.
- **Etter steg 3, frist:** nå 0 dager; 10 dager hvis arbeidet ble hindret.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt, under forutsetning.

Kilde: leddene.png, ledd 1 og frist ledd 4; VS-U88 punkt 16 og 17.

## F1x5: Forholdet og når dagene kom

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH avslår forholdet. Dagene kom for sent (33.6.1): 5 dager måtte BH forstå, ellers 20
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget

- **Etter steg 2, frist:** nå 0 dager; 5 dager hvis forholdet gir rett; 20 dager hvis forholdet gir rett og varselet eller svaret etter 33.6.1 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 5 dager; 20 dager hvis varselet eller svaret etter 33.6.1 kom i tide.
- **Etter steg 4, frist:** nå 0 dager; 5 dager hvis forholdet gir rett; vises som godtatt, under forutsetning.

Kilde: leddene.png, ledd 1 og frist ledd 5; VS-U88 punkt 1.

## F1x6: Forholdet og antall dager

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH avslår forholdet, subsidiært 10 dager
3. 20.4 BH godkjenner forholdet
4. 20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget
5. 20.4 (i stedet for 3) TE godtar avslaget på forholdet, ikke dagene

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis forholdet gir rett; vises som subsidiært.
- **Etter steg 3, frist:** nå 10 dager; vises som godkjent i en del.
- **Etter steg 4, frist:** nå 0 dager; 10 dager hvis forholdet gir rett; vises som godtatt, under forutsetning; dagene endrer ikke fristen i andre saker.
- **Etter steg 5, frist:** nå 0 dager; kravet faller bort og venter ikke på noe.

Kilde: paa-tvers.png, «under forutsetning», «Nei til forholdet godtas» og «Endringsordren».

## F2x3: Varselet og forespørselen

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber om dagene (33.6.2)
3. 1.5 TE krever 20 dager
4. 10.5 BH godkjenner forholdet. Varselet kom for sent (33.4), og svaret på forespørselen også. Subsidiært 10 dager
5. 20.5 BH gir opp innsigelsen etter 33.4
6. 20.5 (i stedet for 5) TE godtar svaret

- **Etter steg 4, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.4 kom i tide og varselet eller svaret etter 33.6.2 kom i tide; vises som subsidiært.
- **Etter steg 5, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.6.2 kom i tide.
- **Etter steg 6, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 2 og 3; VS-U88 punkt 16.

## F2x4: Varselet og hindringen

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (33.4), og arbeidet ble ikke hindret. Subsidiært 10 dager
3. 20.4 BH gir opp innsigelsen etter 33.4
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.4 kom i tide og arbeidet ble hindret; vises som subsidiært.
- **Etter steg 3, frist:** nå 0 dager; 10 dager hvis arbeidet ble hindret.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 2 og 4; VS-U88 punkt 16.

## F2x5: Varselet og når dagene kom

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (33.4), og dagene også (33.6.1): 5 dager, ellers 20
3. 20.4 BH gir opp innsigelsen etter 33.4
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 0 dager; 5 dager hvis varselet eller svaret etter 33.4 kom i tide; 20 dager hvis varselet eller svaret etter 33.4 kom i tide og varselet eller svaret etter 33.6.1 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 5 dager; 20 dager hvis varselet eller svaret etter 33.6.1 kom i tide.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 2 og 5; VS-U88 punkt 2 og 16.

## F2x6: Varselet og antall dager

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.4 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 10 dager; vises som godkjent i en del.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt.

Kilde: paa-tvers.png, «Subsidiært»; KA-U88 punkt 7.

## F3x4: Forespørselen og hindringen

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber om dagene (33.6.2)
3. 1.5 TE krever 20 dager
4. 10.5 BH godkjenner forholdet. Svaret på forespørselen kom for sent, og arbeidet ble ikke hindret. Subsidiært 10 dager
5. 20.5 BH gir opp innsigelsen etter 33.6.2
6. 20.5 (i stedet for 5) TE godtar svaret

- **Etter steg 4, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.6.2 kom i tide og arbeidet ble hindret; vises som subsidiært.
- **Etter steg 5, frist:** nå 0 dager; 10 dager hvis arbeidet ble hindret.
- **Etter steg 6, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 3 og 4; VS-U88 punkt 16.

## F3x5: En begrunnelse på forespørselen, og så dager for sent

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber om dagene (33.6.2)
3. 1.5 TE begrunner hvorfor dagene ikke kan beregnes
4. 1.8 TE krever 20 dager
5. 10.8 BH godkjenner forholdet. Begrunnelsen kom for sent (33.6.2), og dagene også (33.6.1): 5 dager, ellers 20
6. 20.8 BH gir opp innsigelsen etter 33.6.2
7. 20.8 (i stedet for 6) TE godtar svaret

- **Etter steg 5, frist:** nå 0 dager; 5 dager hvis varselet eller svaret etter 33.6.2 kom i tide; 20 dager hvis varselet eller svaret etter 33.6.2 kom i tide og varselet eller svaret etter 33.6.1 kom i tide; vises som subsidiært.
- **Etter steg 6, frist:** nå 5 dager; 20 dager hvis varselet eller svaret etter 33.6.1 kom i tide.
- **Etter steg 7, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 3 og 5; VS-U88 punkt 7–10.

## F3x6: Forespørselen og antall dager

1. 1.2 TE varsler en svikt og fristforlengelse
2. 1.3 BH ber om dagene (33.6.2)
3. 1.5 TE krever 20 dager
4. 10.5 BH godkjenner forholdet. Svaret på forespørselen kom for sent. Subsidiært 10 dager
5. 20.5 BH gir opp innsigelsen
6. 20.5 (i stedet for 5) TE godtar svaret

- **Etter steg 4, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.6.2 kom i tide; vises som subsidiært.
- **Etter steg 5, frist:** nå 10 dager; vises som godkjent i en del.
- **Etter steg 6, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 3 og 6.

## F4x5: Hindringen og når dagene kom

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Arbeidet ble ikke hindret, og dagene kom for sent (33.6.1): 5 dager, ellers 20
3. 20.4 BH godtar at arbeidet ble hindret
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 0 dager; 5 dager hvis arbeidet ble hindret; 20 dager hvis arbeidet ble hindret og varselet eller svaret etter 33.6.1 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 5 dager; 20 dager hvis varselet eller svaret etter 33.6.1 kom i tide.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 4 og 5; VS-U88 punkt 16.

## F4x6: Hindringen og antall dager

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Arbeidet ble ikke hindret. Subsidiært 10 dager
3. 20.4 BH godtar at arbeidet ble hindret
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 0 dager; 10 dager hvis arbeidet ble hindret; vises som subsidiært.
- **Etter steg 3, frist:** nå 10 dager; vises som godkjent i en del.
- **Etter steg 4, frist:** nå 0 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 4 og 6.

## F5x6: Når dagene kom, og antall dager

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Dagene kom for sent (33.6.1): 5 dager, ellers 10
3. 20.4 BH gir opp innsigelsen
4. 20.4 (i stedet for 3) TE godtar svaret

- **Etter steg 2, frist:** nå 5 dager; 10 dager hvis varselet eller svaret etter 33.6.1 kom i tide; vises som subsidiært.
- **Etter steg 3, frist:** nå 10 dager; vises som godkjent i en del.
- **Etter steg 4, frist:** nå 5 dager; vises som godtatt.

Kilde: leddene.png, frist ledd 5 og 6; VS-U88 punkt 1.

## N01: Nytt krav etter et sammenfall

1. 3.2 TE varsler et pålegg som endring og krever fast sum 300 000 kr
2. 10.2 BH godkjenner forholdet og 300 000 kr
3. 1.3 TE krever fast sum 450 000 kr

- **Etter steg 3, vederlag:** vises som venter på svar; sammenfallet om 300 000 kr vises fortsatt. 450 000 kr er ikke godkjent.

Kilde: paa-tvers.png, «Nytt krav».

## N02: Nytt svar

1. 3.2 TE varsler et pålegg som endring og krever fast sum 500 000 kr
2. 10.2 BH godkjenner forholdet og 300 000 kr
3. 20.2 TE godtar svaret
4. 1.3 BH godkjenner 200 000 kr

- **Etter steg 4, vederlag:** nå 200 000 kr; vises som godkjent i en del; svaret om 300 000 kr vises fortsatt, med at TE godtok det.

Kilde: paa-tvers.png, «Nytt svar»; KA-U88 punkt 13.

## N03: Innsigelse etter et sammenfall

1. 3.2 TE varsler en svikt og krever 10 dager
2. 10.2 BH godkjenner forholdet og 10 dager
3. 1.3 BH: varselet kom for sent (33.4), subsidiært 10 dager

- **Etter steg 3, frist:** 10 dager hvis varselet eller svaret etter 33.4 kom i tide; sammenfallet fra 10.2 vises fortsatt, og innsigelsen fra 1.3 vises. Fristen er uendret, siden ingen endringsordre er sendt. Hva som gjelder nå: spørsmål S1.

Kilde: svar 2 fra oppdragsgiver 24.12, og forslaget om endringsordren.

## N04: Innsigelsen står mot det nye kravet

1. 1.4 TE varsler en svikt og krever 20 dager
2. 10.4 BH godkjenner forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager
3. 1.5 TE krever 30 dager
4. 10.5 BH godkjenner 15 dager og sier ikke noe om varselet
5. 20.5 BH gir opp innsigelsen

- **Etter steg 4, frist:** nå 0 dager; 15 dager hvis varselet eller svaret etter 33.4 kom i tide; vises som subsidiært.
- **Etter steg 5, frist:** nå 15 dager; vises som godkjent i en del.

Kilde: paa-tvers.png, «En innsigelse mot et varsel»: taushet er ikke nok.

## N05: Innsigelsen kom før kravet

1. 1.4 TE varsler en svikt og fristforlengelse, uten dager
2. 5.4 BH: varselet kom for sent (33.4)
3. 1.5 TE krever 20 dager
4. 10.5 BH godkjenner forholdet og 20 dager, og sier ikke noe om varselet

- **Etter steg 4, frist:** nå 0 dager; 20 dager hvis varselet eller svaret etter 33.4 kom i tide; vises som subsidiært; ikke sammenfall.

Kilde: paa-tvers.png, «En innsigelse mot et varsel».

## N06: Et eldre svar legges til

1. 3.2 TE varsler et pålegg som endring og krever fast sum 500 000 kr
2. 20.2 BH godkjenner forholdet og 300 000 kr
3. 1.3 BHs svar fra 10.2 om 100 000 kr legges til

- **Etter steg 3, vederlag:** nå 300 000 kr; vises som godkjent i en del; svaret fra 10.2 vises på sin dato og er ikke det siste.

Kilde: paa-tvers.png, «Et eldre brev legges til».

## N07: Et eldre krav legges til

1. 3.2 TE varsler et pålegg som endring
2. 20.2 TE krever fast sum 500 000 kr
3. 25.2 BH godkjenner forholdet og 500 000 kr
4. 1.3 TEs krav fra 10.2 om 400 000 kr legges til

- **Etter steg 4, vederlag:** nå 500 000 kr; vises som sammenfall; venter ikke på nytt svar.

Kilde: paa-tvers.png, «Et eldre brev legges til».

## N08: En eldre innsigelse legges til

1. 1.4 TE varsler en svikt og krever 20 dager
2. 20.4 BH godkjenner forholdet og 10 dager
3. 1.5 BHs svar fra 5.4 legges til: varselet kom for sent (33.4), 0 dager

- **Etter steg 3, frist:** nå 0 dager; 10 dager hvis varselet eller svaret etter 33.4 kom i tide; vises som subsidiært; innsigelsen gjelder fra 5.4 og er ikke gitt opp.

Kilde: paa-tvers.png, «Et eldre brev legges til» og «En innsigelse mot et varsel».

## N09: Kravet trekkes

1. 3.2 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager
2. 10.2 BH godkjenner forholdet, 300 000 kr og 10 dager
3. 20.2 TE trekker vederlagskravet

- **Etter steg 3, vederlag:** nå 0 kr; vises som trukket.
- **Etter steg 3, frist:** nå 10 dager; vises som sammenfall.

Kilde: paa-tvers.png, «Trukket».

## N10: En kravpost og en frist trekkes

1. 3.2 TE varsler et pålegg som endring
2. 10.2 TE krever A: fast sum 100 000 kr og B: fast sum 200 000 kr, og 10 dager for ferdigstillelse og 5 for en delfrist
3. 20.2 TE sender nytt krav uten B og uten delfristen, og sier at de trekkes
4. 1.3 BH godkjenner forholdet, 100 000 kr og 10 dager

- **Etter steg 4, vederlag:** nå A: 100 000 kr; vises som sammenfall.
- **Etter steg 4, frist:** nå ferdig: 10 dager; vises som sammenfall.

Kilde: OV-U115 punkt 21; VS-U88 punkt 14.

## N11: Nei til forholdet godtas, og det påberopes på nytt

1. 3.2 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager
2. 10.2 BH avslår forholdet, subsidiært 500 000 kr og 10 dager
3. 20.2 TE godtar avslaget på forholdet
4. 1.3 TE påberoper forholdet på nytt

- **Etter steg 3, vederlag:** nå 0 kr; faller bort.
- **Etter steg 3, frist:** nå 0 dager; faller bort.
- **Etter steg 4, forholdet:** vises som venter på svar; løsningen tar imot det.

Kilde: paa-tvers.png, «Nei til forholdet godtas».

## N12: Byggherren snur om forholdet

1. 3.2 TE varsler en svikt og krever fast sum 250 000 kr
2. 10.2 BH godkjenner forholdet og 250 000 kr
3. 1.3 BH avslår forholdet

- **Etter steg 2, vederlag:** nå 250 000 kr; vises som sammenfall.
- **Etter steg 3, vederlag:** nå 0 kr; 250 000 kr hvis forholdet gir rett; vises som sammenfall, under forutsetning.

Kilde: paa-tvers.png, «Nytt svar» og «under forutsetning».

## N13: Avslag på beløpet godtas

1. 3.2 TE varsler en svikt og krever fast sum 250 000 kr
2. 10.2 BH godkjenner forholdet og 0 kr
3. 20.2 TE godtar svaret

- **Etter steg 3, vederlag:** nå 0 kr; vises som godtatt.
- **Etter steg 3, forholdet:** forholdet er fortsatt godkjent.

Kilde: paa-tvers.png, «Godtatt».

## X01: Fristen endres først med endringsordren

1. 3.2 TE varsler en svikt og krever 10 dager
2. 10.2 BH godkjenner forholdet og 10 dager
3. 1.3 BH sender endringsordre med 10 dager
4. 5.3 TE vil sende nytt krav, og BH nytt svar

- **Etter steg 2, saken:** fristen etter utsendte endringsordrer: uendret. 10 dager vises som «ikke i en endringsordre ennå».
- **Etter steg 3, saken:** fristen etter utsendte endringsordrer: 10 dager senere.
- **Etter steg 4, saken:** stengt: verken kravet eller svaret tas imot i denne saken.

Kilde: paa-tvers.png, «Endringsordren» og «Etterpå»; svaret «enig» 24.12.

## X02: Dager under forutsetning flytter ikke fristen

1. 3.2 TE varsler en svikt og krever 10 dager
2. 10.2 BH avslår forholdet og godkjenner subsidiært 10 dager
3. 1.3 TE sender et fristkrav i en annen sak

- **Etter steg 3, saken:** den nye datoen i den andre saken regnes uten de 10 dagene.

Kilde: forslaget 24.12 om endringsordren.

## X04: Uenig i en post i endringsordren

1. 1.3 BH sender endringsordre med en post på 300 000 kr
2. 10.3 TE starter en ny sak om posten og krever 500 000 kr
3. 1.4 BH vil si at varselet om endring kom for sent (32.2)

- **Etter steg 2, vederlag:** kravet måles mot posten: uenigheten er 200 000 kr, ikke 500 000 kr.
- **Etter steg 3, forholdet:** innsigelsen etter 32.2 finnes ikke her: en endringsordre trenger ikke det varselet.

Kilde: paa-tvers.png, «Uenig i en post»; leddene.png, ledd 1 «Endringsordre».

## X05: Nei til dager kan gi forsering

1. 3.2 TE varsler en svikt og krever 20 dager
2. 10.2 BH godkjenner forholdet og 5 dager
3. 20.2 TE velger å forsere

- **Etter steg 3, frist:** TE kan gjøre det uten å vente på en endringsordre.

Kilde: leddene.png, «Nei til dager kan gi penger»: ikke bygget; svaret «enig» 24.12.

## X06: Dager gir penger

1. 3.2 TE varsler en svikt, og krever 20 dager og rigg og drift for 20 dager med 200 000 kr
2. 10.2 BH godkjenner forholdet, 10 dager og 100 000 kr for rigg og drift

- **Etter steg 2, vederlag:** nå rigg: 100 000 kr; vises som godkjent i en del; beløpet regnes av dagene.

Kilde: leddene.png, «Dager gir penger»: ikke bygget.

## T01: Pålegget er en endring, men varselet kom for sent

1. 1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr
2. 10.4 BH: varselet kom for sent (32.2). Ellers er pålegget en endring. Subsidiært 500 000 kr
3. 20.4 BH gir opp innsigelsen

- **Etter steg 2, vederlag:** nå 0 kr; 500 000 kr hvis varselet eller svaret etter 32.2 kom i tide; vises som sammenfall, under forutsetning.
- **Etter steg 3, vederlag:** nå 500 000 kr; vises som sammenfall.

Kilde: leddene.png, ledd 1 «Pålegg».

## T02: En del er godkjent, og forholdet er ikke besvart

1. 1.4 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager
2. 10.4 BH godkjenner 300 000 kr og 5 dager, og svarer ikke på forholdet

- **Etter steg 2, vederlag:** nå ikke noe uten forutsetning; 300 000 kr hvis forholdet gir rett; vises ikke som godkjent uten forutsetning.
- **Etter steg 2, saken:** de 5 dagene flytter ikke fristen.

Kilde: leddene.png, innledningen; paa-tvers.png, «Endringsordren».

## Spørsmål fasiten ikke svarer på

- **S1.** Byggherren godkjenner 10 dager uten innsigelser, og sier senere at varselet kom for sent. Sammenfallet vises fortsatt. Er byggherrens svar nå 0 dager og subsidiært 10, eller står de 10 dagene fordi de kom først i tid? «Byggherrens siste svar gjelder» og «først i tid» trekker hver sin vei (N03).
- **S2.** Totalentreprenøren godtar nei til forholdet og påberoper det på nytt. Gjelder de gamle kravene og svarene om vederlag og frist igjen, eller må de sendes på nytt (N11)?
- **S3.** Totalentreprenøren svarer aldri på forespørselen og sender ikke noe krav. Skal byggherren kunne si i løsningen at dagene er tapt, når det ikke finnes et krav å svare på (E14)?
- **S4.** Justert enhetspris er varslet for sent. Skal byggherren oppgi tall for justeringen byggherren måtte forstå, slik byggherren gjør med dagene, eller er teksten nok (E11)?
- **S5.** Ledd 6 for fristen sier at tidligere varslede forhold regnes med. Skal løsningen vise noe om det, eller er det bare et argument partene skriver i begrunnelsen? Forløpene prøver det ikke.
- **S6.** Byggherren sender en endringsordre med færre dager enn byggherren har godkjent uten innsigelser. Vises resten fortsatt som «ikke i en endringsordre ennå» når saken er stengt? Forløpene prøver det ikke.
