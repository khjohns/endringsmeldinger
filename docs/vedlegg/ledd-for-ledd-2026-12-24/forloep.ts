/** Forløpene og ventet svar, skrevet av fasiten før kjernen og modellen ble åpnet (#3462). */

export type Verdi = number | string | Record<string, number | string>;
export interface Sjekk {
  /** Etter hvilket steg det sjekkes. */
  etter: number;
  spor: "forholdet" | "vederlag" | "frist" | "saken";
  /** Det som gjelder uten forutsetning etter byggherrens siste svar. null: ingenting gjelder uten forutsetning. */
  naa?: Verdi | null;
  /** Subsidiært: verdien, og leddene over som må holde. */
  hvis?: { verdi: Verdi; forutsetter: string[] }[];
  /** Ordene løsningen kan vise om kravet. */
  vises?: string[];
  /** Ventet svar som ikke er et tall eller et ord. */
  ventet?: string;
}
export interface Forloep {
  id: string;
  navn: string;
  steg: string[];
  sjekk: Sjekk[];
  kilde: string;
}

const L = "leddene.png";
const T = "paa-tvers.png";
const sub = (verdi: Verdi, ...forutsetter: string[]) => ({ verdi, forutsetter });
const s = (etter: number, spor: Sjekk["spor"], r: Omit<Sjekk, "etter" | "spor">): Sjekk => ({ etter, spor, ...r });

/** Hvert ledd for seg. */
const enkelt: Forloep[] = [
  {
    id: "E01", navn: "Pålegg, alt godkjent",
    steg: ["1.2 BH gir et pålegg", "3.2 TE varsler det som endring", "10.2 TE krever fast sum 500 000 kr og 10 dager", "20.2 BH godkjenner forholdet, 500 000 kr og 10 dager, uten innsigelser"],
    sjekk: [s(4, "vederlag", { naa: 500000, vises: ["sammenfall"] }), s(4, "frist", { naa: 10, vises: ["sammenfall"], ventet: "10 dager er «ikke i en endringsordre ennå»" })],
    kilde: `${T}, «Sammenfall» og «Endringsordren»`,
  },
  {
    id: "E02", navn: "Pålegg varslet for sent, og heller ingen endring",
    steg: ["1.2 BH gir et pålegg", "1.4 TE varsler det som endring og krever fast sum 500 000 kr", "10.4 BH: varselet kom for sent (32.2), og subsidiært er pålegget ingen endring. Subsidiært 300 000 kr", "20.4 BH gir opp at varselet kom for sent, og avslår fortsatt forholdet", "1.5 BH godkjenner forholdet"],
    sjekk: [s(3, "vederlag", { naa: 0, hvis: [sub(300000, "32.2", "forholdet")], vises: ["subsidiært"] }), s(4, "vederlag", { naa: 0, hvis: [sub(300000, "forholdet")] }), s(5, "vederlag", { naa: 300000, vises: ["godkjent i en del"] })],
    kilde: `${L}, ledd 1 «Pålegg»`,
  },
  {
    id: "E04", navn: "Svikt, varslet for sent for vederlaget",
    steg: ["1.2 TE oppdager en svikt", "1.4 TE varsler og krever fast sum 500 000 kr og 10 dager", "10.4 BH godkjenner forholdet. Vederlag: varselet kom for sent (34.1.2), subsidiært 500 000 kr. Frist: 10 dager, ingen innsigelse"],
    sjekk: [s(3, "vederlag", { naa: 0, hvis: [sub(500000, "34.1.2")], vises: ["subsidiært"], ventet: "ikke sammenfall" }), s(3, "frist", { naa: 10, vises: ["sammenfall"] })],
    kilde: `${L}, vederlag ledd 2: hele vederlaget, ikke dagene`,
  },
  {
    id: "E05", navn: "Et annet forhold byggherren har risikoen for",
    steg: ["1.2 TE varsler et annet forhold enn pålegg og svikt", "5.2 TE krever fast sum 100 000 kr", "10.2 BH godkjenner forholdet og 60 000 kr"],
    sjekk: [s(3, "vederlag", { naa: 60000, vises: ["godkjent i en del"], ventet: "innsigelsen etter 34.1.2 finnes, den etter 32.2 finnes ikke" })],
    kilde: `${L}, ledd 1 «Svikt og annet» og vederlag ledd 2`,
  },
  {
    id: "E06", navn: "Force majeure",
    steg: ["1.2 TE varsler force majeure", "5.2 TE krever 10 dager", "10.2 BH godkjenner forholdet og 10 dager"],
    sjekk: [s(3, "frist", { naa: 10, vises: ["sammenfall"] }), s(3, "vederlag", { ventet: "forsinkelsen gir ikke penger" })],
    kilde: `${L}, ledd 1 «Force majeure». Bildet sier at det ikke kan registreres i dag`,
  },
  {
    id: "E07", navn: "Byggherren frafaller pålegget",
    steg: ["1.2 BH gir et pålegg", "3.2 TE varsler det som endring", "10.2 TE krever fast sum 80 000 kr for utført arbeid", "15.2 BH avslår forholdet og godkjenner subsidiært 80 000 kr", "20.2 BH frafaller pålegget"],
    sjekk: [s(4, "vederlag", { naa: 0, hvis: [sub(80000, "forholdet")], vises: ["sammenfall", "under forutsetning"] }), s(5, "vederlag", { naa: 80000, vises: ["sammenfall"], ventet: "kravet for utført arbeid lever, og står ikke lenger under forutsetning" })],
    kilde: `${L}, ledd 1 «Frafall»; KA-U88 punkt 12`,
  },
  {
    id: "E09", navn: "Regningsarbeid varslet for sent",
    steg: ["3.2 TE varsler et pålegg som endring", "10.2 TE krever regningsarbeid", "20.2 BH godkjenner forholdet og regningsarbeid, og sier at varselet før arbeidet startet, kom for sent (34.4)"],
    sjekk: [s(3, "vederlag", { naa: "regningsarbeid", ventet: "innsigelsen vises uten følge. Kravet er ikke 0, og det er ikke sammenfall" })],
    kilde: `${L}, vederlag ledd 4: kontrakten sier ingen følge; ${T}, «Sammenfall»; OV-U115 punkt 11 og 25`,
  },
  {
    id: "E10", navn: "Sammenfall uten beløp",
    steg: ["3.2 TE varsler et pålegg som endring", "10.2 TE krever oppgjør etter enhetspriser", "20.2 BH godkjenner forholdet og enhetspriser, uten innsigelser"],
    sjekk: [s(3, "vederlag", { naa: "enhetspriser", vises: ["sammenfall"], ventet: "ikke noe beløp, heller ikke 0 kr" })],
    kilde: `${L}, vederlag ledd 5 «Ellers»`,
  },
  {
    id: "E11", navn: "Justert enhetspris varslet for sent",
    steg: ["3.2 TE varsler et pålegg som endring", "1.5 TE krever justerte enhetspriser", "10.5 BH godkjenner forholdet og oppgjørsformen. Varselet kom for sent (34.3.3)"],
    sjekk: [s(3, "vederlag", { naa: "justerte enhetspriser, så langt byggherren måtte forstå", hvis: [sub("justerte enhetspriser", "34.3.3")], vises: ["subsidiært"], ventet: "retten er begrenset, ikke tapt" })],
    kilde: `${L}, vederlag ledd 4 «Justert pris»; LV-U98 punkt 2`,
  },
  {
    id: "E12", navn: "Tapt produktivitet varslet for sent rammer én kravpost",
    steg: ["3.2 TE varsler et pålegg som endring", "1.5 TE krever fast sum 400 000 kr for arbeidet og 200 000 kr for tapt produktivitet", "10.5 BH godkjenner forholdet og 400 000 kr. Særskilt varsel kom for sent (34.1.3): 50 000 kr, subsidiært 200 000 kr", "15.5 BH vil også si at varselet etter 34.1.2 kom for sent"],
    sjekk: [s(3, "vederlag", { naa: { arbeidet: 400000, produktivitet: 50000 }, hvis: [sub({ produktivitet: 200000 }, "34.1.3")], vises: ["subsidiært"], ventet: "arbeidet er ikke rammet" }), s(4, "vederlag", { ventet: "innsigelsen etter 34.1.2 finnes ikke her, fordi forholdet er en endring" })],
    kilde: `${L}, vederlag ledd 2 og 3; OV-U89 punkt 8 og 13`,
  },
  {
    id: "E13", navn: "Forespørselen besvares med dager",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber TE om dagene (33.6.2)", "10.3 TE krever 20 dager", "20.3 BH vil si at dagene kom for sent etter 33.6.1"],
    sjekk: [s(4, "frist", { ventet: "innsigelsen etter 33.6.1 finnes ikke her" })],
    kilde: `${L}, frist ledd 3 «Dager oppgitt»; VS-U88 punkt 6`,
  },
  {
    id: "E14", navn: "Forespørselen besvares ikke",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber TE om dagene (33.6.2)", "1.6 TE har ikke svart"],
    sjekk: [s(3, "frist", { ventet: "løsningen viser forespørselen med datoen og at den ikke er besvart. Den sier ikke selv at dagene er tapt" })],
    kilde: `${T}, «Løsningen avgjør ikke»; VS-U88 punkt 4`,
  },
  {
    id: "E15", navn: "Flere kravposter",
    steg: ["3.2 TE varsler et pålegg som endring", "10.2 TE krever A: fast sum 100 000 kr, B: fast sum 200 000 kr, C: enhetspriser", "20.2 BH godkjenner forholdet, A med 100 000 kr, B med 150 000 kr og C", "1.3 TE godtar svaret"],
    sjekk: [s(3, "vederlag", { naa: { A: 100000, B: 150000, C: "enhetspriser" }, vises: ["godkjent i en del"], ventet: "ikke sammenfall for kravet" }), s(4, "vederlag", { naa: { A: 100000, B: 150000, C: "enhetspriser" }, vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 4 og 5 «én kravpost»; ${T}, «Godtatt»`,
  },
  {
    id: "E16", navn: "Flere frister",
    steg: ["3.2 TE varsler en svikt og krever 10 dager for ferdigstillelse og 5 dager for en delfrist", "20.2 BH godkjenner forholdet, 10 dager for ferdigstillelse og 0 for delfristen", "1.3 TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: { ferdig: 10, delfrist: 0 }, vises: ["godkjent i en del"] }), s(3, "frist", { naa: { ferdig: 10, delfrist: 0 }, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 6 «hver frist»; ${T}, «Godtatt»`,
  },
  {
    id: "E17", navn: "Byggherren har ikke svart på forholdet, men godkjent beløpet",
    steg: ["3.2 TE varsler et pålegg som endring", "10.2 TE krever fast sum 250 000 kr og 10 dager", "20.2 BH godkjenner 250 000 kr og 10 dager, og svarer ikke på forholdet", "1.3 BH avslår forholdet"],
    sjekk: [s(3, "vederlag", { naa: null, hvis: [sub(250000, "forholdet")], vises: ["sammenfall", "under forutsetning"] }), s(3, "frist", { naa: null, hvis: [sub(10, "forholdet")], vises: ["sammenfall", "under forutsetning"] }), s(4, "vederlag", { naa: 0, hvis: [sub(250000, "forholdet")], vises: ["sammenfall", "under forutsetning"] })],
    kilde: `${L}, innledningen; ${T}, «under forutsetning»`,
  },
  {
    id: "E18", navn: "Byggherren svarer ikke",
    steg: ["1.2 BH gir et pålegg", "3.2 TE varsler det som endring, og krever justerte enhetspriser og 10 dager", "1.6 BH har ikke svart på noe"],
    sjekk: [s(3, "forholdet", { vises: ["venter på svar"], ventet: "løsningen sier ikke selv at pålegget er en endring" }), s(3, "vederlag", { vises: ["venter på svar"] }), s(3, "frist", { vises: ["venter på svar"], ventet: "løsningen sier ikke selv at innsigelsene er tapt" })],
    kilde: `${T}, «Kom byggherrens svar i tide?» og «Løsningen avgjør ikke»`,
  },
  {
    id: "E19", navn: "Totalentreprenøren mener at byggherrens svar kom for sent",
    steg: ["3.2 TE varsler en svikt og krever 20 dager", "1.6 BH godkjenner forholdet og 5 dager", "5.6 TE sier at svaret på dagene kom for sent (33.7)"],
    sjekk: [s(3, "frist", { naa: 5, vises: ["godkjent i en del"], ventet: "TE kan si det, og det vises. Løsningen gjør ikke 5 dager om til 20" })],
    kilde: `${T}, «Dagene» og «Likt for begge parter»`,
  },
];

/** To ledd omstridt samtidig. b: det øverste løses. c: totalentreprenøren godtar det ene. */
const par: Forloep[] = [
  {
    id: "V1x2", navn: "Forholdet og varselet om vederlag",
    steg: ["1.4 TE varsler en svikt og krever fast sum 500 000 kr", "10.4 BH avslår forholdet. Varselet kom for sent (34.1.2). Subsidiært 300 000 kr", "20.4 BH godkjenner forholdet", "20.4 (i stedet for steg 3) TE godtar svaret på vederlaget, ikke avslaget på forholdet"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub(300000, "forholdet", "34.1.2")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: 0, hvis: [sub(300000, "34.1.2")], vises: ["subsidiært"] }), s(4, "vederlag", { naa: 0, vises: ["godtatt", "under forutsetning"], ventet: "innsigelsen er med i det TE godtok: 0 kr også om forholdet gir rett" })],
    kilde: `${L}, innledningen; ${T}, «En innsigelse mot et varsel»; KA-U88 punkt 6 og 7`,
  },
  {
    id: "V1x3", navn: "Forholdet og særskilt varsel",
    steg: ["1.4 TE varsler et pålegg som endring og krever fast sum 200 000 kr for tapt produktivitet", "10.4 BH avslår forholdet. Særskilt varsel kom for sent (34.1.3): 50 000 kr, ellers 200 000 kr", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub(50000, "forholdet"), sub(200000, "forholdet", "34.1.3")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: 50000, hvis: [sub(200000, "34.1.3")] }), s(4, "vederlag", { naa: 0, hvis: [sub(50000, "forholdet")], vises: ["godtatt", "under forutsetning"] })],
    kilde: `${L}, ledd 1 og vederlag ledd 3; OV-U89 punkt 8; KA-U88 punkt 7`,
  },
  {
    id: "V1x4", navn: "Forholdet og regnemåten",
    steg: ["1.4 TE varsler et pålegg som endring og krever enhetspriser", "10.4 BH avslår forholdet og mener subsidiært regningsarbeid", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub("regningsarbeid", "forholdet")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: "regningsarbeid", ventet: "ikke sammenfall" }), s(4, "vederlag", { naa: 0, hvis: [sub("regningsarbeid", "forholdet")], vises: ["godtatt", "under forutsetning"] })],
    kilde: `${L}, innledningen; ${T}, «under forutsetning»`,
  },
  {
    id: "V1x5", navn: "Forholdet og beløpet",
    steg: ["1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr", "10.4 BH avslår forholdet, subsidiært 300 000 kr", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på vederlaget, ikke avslaget", "20.4 (i stedet for 3) TE godtar avslaget på forholdet, ikke beløpet"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub(300000, "forholdet")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: 300000, vises: ["godkjent i en del"] }), s(4, "vederlag", { naa: 0, hvis: [sub(300000, "forholdet")], vises: ["godtatt", "under forutsetning"] }), s(5, "vederlag", { naa: 0, ventet: "kravet faller bort og venter ikke på noe" })],
    kilde: `${T}, «under forutsetning» og «Nei til forholdet godtas»`,
  },
  {
    id: "V2x3", navn: "De to varslene om vederlag",
    steg: ["1.4 TE varsler en svikt og krever fast sum 400 000 kr for arbeidet og 200 000 kr for tapt produktivitet", "10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2), og det særskilte også (34.1.3). Subsidiært 300 000 kr og 50 000 kr, og videre 200 000 kr", "20.4 BH gir opp innsigelsen etter 34.1.2", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: { arbeidet: 0, produktivitet: 0 }, hvis: [sub({ arbeidet: 300000, produktivitet: 50000 }, "34.1.2"), sub({ produktivitet: 200000 }, "34.1.2", "34.1.3")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: { arbeidet: 300000, produktivitet: 50000 }, hvis: [sub({ produktivitet: 200000 }, "34.1.3")] }), s(4, "vederlag", { naa: { arbeidet: 0, produktivitet: 0 }, vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 2 og 3; OV-U89 punkt 12`,
  },
  {
    id: "V2x4", navn: "Varselet og regnemåten",
    steg: ["1.4 TE varsler en svikt og krever enhetspriser", "10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2). Subsidiært regningsarbeid", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub("regningsarbeid", "34.1.2")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: "regningsarbeid" }), s(4, "vederlag", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 2 og 4; OV-U115 punkt 8`,
  },
  {
    id: "V2x5", navn: "Varselet og beløpet",
    steg: ["1.4 TE varsler en svikt og krever fast sum 500 000 kr", "10.4 BH godkjenner forholdet. Varselet kom for sent (34.1.2). Subsidiært 300 000 kr", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: 0, hvis: [sub(300000, "34.1.2")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: 300000, vises: ["godkjent i en del"] }), s(4, "vederlag", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 2 og 5; KA-U88 punkt 7`,
  },
  {
    id: "V3x4", navn: "Særskilt varsel og regnemåten",
    steg: ["1.4 TE varsler et pålegg som endring og krever enhetspriser for tapt produktivitet", "10.4 BH godkjenner forholdet. Særskilt varsel kom for sent (34.1.3). Mener regningsarbeid", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: "regningsarbeid, uten utgiftene som alt var påløpt", hvis: [sub("regningsarbeid", "34.1.3")], vises: ["subsidiært"], ventet: "kravet er ikke 0" }), s(3, "vederlag", { naa: "regningsarbeid" }), s(4, "vederlag", { naa: "regningsarbeid, uten utgiftene som alt var påløpt", vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 3 og 4; OV-U115 punkt 23`,
  },
  {
    id: "V3x5", navn: "Særskilt varsel og beløpet",
    steg: ["1.4 TE varsler et pålegg som endring og krever fast sum 200 000 kr for tapt produktivitet", "10.4 BH godkjenner forholdet. Særskilt varsel kom for sent (34.1.3): 50 000 kr, ellers 120 000 kr", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: 50000, hvis: [sub(120000, "34.1.3")], vises: ["subsidiært"] }), s(3, "vederlag", { naa: 120000, vises: ["godkjent i en del"] }), s(4, "vederlag", { naa: 50000, vises: ["godtatt"] })],
    kilde: `${L}, vederlag ledd 3 og 5; OV-U89 punkt 8`,
  },
  {
    id: "V4x5", navn: "Regnemåten og beløpet",
    steg: ["1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr", "10.4 BH godkjenner forholdet, men ikke fast sum. Mener enhetspriser", "20.4 BH godkjenner fast sum med 300 000 kr", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "vederlag", { naa: "enhetspriser", ventet: "BH har ikke tatt stilling til beløpet: verken 0 kr eller 500 000 kr" }), s(3, "vederlag", { naa: 300000, vises: ["godkjent i en del"] }), s(4, "vederlag", { naa: "enhetspriser", vises: ["godtatt"], ventet: "ikke noe beløp" })],
    kilde: `${L}, vederlag ledd 4 og 5; OV-U115 punkt 24`,
  },
  {
    id: "F1x2", navn: "Forholdet og varselet om fristforlengelse",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH avslår forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "forholdet", "33.4")], vises: ["subsidiært"] }), s(3, "frist", { naa: 0, hvis: [sub(10, "33.4")] }), s(4, "frist", { naa: 0, vises: ["godtatt", "under forutsetning"], ventet: "0 dager også om forholdet gir rett" })],
    kilde: `${L}, ledd 1 og frist ledd 2; KA-U88 punkt 7`,
  },
  {
    id: "F1x3", navn: "Forholdet og forespørselen",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber om dagene (33.6.2)", "1.5 TE krever 20 dager", "10.5 BH avslår forholdet. Svaret på forespørselen kom for sent. Subsidiært 10 dager", "20.5 BH godkjenner forholdet", "20.5 (i stedet for 5) TE godtar svaret på fristen, ikke avslaget"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(10, "forholdet", "33.6.2")], vises: ["subsidiært"] }), s(5, "frist", { naa: 0, hvis: [sub(10, "33.6.2")] }), s(6, "frist", { naa: 0, vises: ["godtatt", "under forutsetning"] })],
    kilde: `${L}, ledd 1 og frist ledd 3; VS-U88 punkt 4 og 16`,
  },
  {
    id: "F1x4", navn: "Forholdet og hindringen",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH avslår forholdet, og arbeidet ble ikke hindret. Subsidiært 10 dager", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "forholdet", "hindringen")], vises: ["subsidiært"] }), s(3, "frist", { naa: 0, hvis: [sub(10, "hindringen")] }), s(4, "frist", { naa: 0, vises: ["godtatt", "under forutsetning"] })],
    kilde: `${L}, ledd 1 og frist ledd 4; VS-U88 punkt 16 og 17`,
  },
  {
    id: "F1x5", navn: "Forholdet og når dagene kom",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH avslår forholdet. Dagene kom for sent (33.6.1): 5 dager måtte BH forstå, ellers 20", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(5, "forholdet"), sub(20, "forholdet", "33.6.1")], vises: ["subsidiært"] }), s(3, "frist", { naa: 5, hvis: [sub(20, "33.6.1")] }), s(4, "frist", { naa: 0, hvis: [sub(5, "forholdet")], vises: ["godtatt", "under forutsetning"] })],
    kilde: `${L}, ledd 1 og frist ledd 5; VS-U88 punkt 1`,
  },
  {
    id: "F1x6", navn: "Forholdet og antall dager",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH avslår forholdet, subsidiært 10 dager", "20.4 BH godkjenner forholdet", "20.4 (i stedet for 3) TE godtar svaret på fristen, ikke avslaget", "20.4 (i stedet for 3) TE godtar avslaget på forholdet, ikke dagene"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "forholdet")], vises: ["subsidiært"] }), s(3, "frist", { naa: 10, vises: ["godkjent i en del"] }), s(4, "frist", { naa: 0, hvis: [sub(10, "forholdet")], vises: ["godtatt", "under forutsetning"], ventet: "dagene endrer ikke fristen i andre saker" }), s(5, "frist", { naa: 0, ventet: "kravet faller bort og venter ikke på noe" })],
    kilde: `${T}, «under forutsetning», «Nei til forholdet godtas» og «Endringsordren»`,
  },
  {
    id: "F2x3", navn: "Varselet og forespørselen",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber om dagene (33.6.2)", "1.5 TE krever 20 dager", "10.5 BH godkjenner forholdet. Varselet kom for sent (33.4), og svaret på forespørselen også. Subsidiært 10 dager", "20.5 BH gir opp innsigelsen etter 33.4", "20.5 (i stedet for 5) TE godtar svaret"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(10, "33.4", "33.6.2")], vises: ["subsidiært"] }), s(5, "frist", { naa: 0, hvis: [sub(10, "33.6.2")] }), s(6, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 2 og 3; VS-U88 punkt 16`,
  },
  {
    id: "F2x4", navn: "Varselet og hindringen",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Varselet kom for sent (33.4), og arbeidet ble ikke hindret. Subsidiært 10 dager", "20.4 BH gir opp innsigelsen etter 33.4", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "33.4", "hindringen")], vises: ["subsidiært"] }), s(3, "frist", { naa: 0, hvis: [sub(10, "hindringen")] }), s(4, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 2 og 4; VS-U88 punkt 16`,
  },
  {
    id: "F2x5", navn: "Varselet og når dagene kom",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Varselet kom for sent (33.4), og dagene også (33.6.1): 5 dager, ellers 20", "20.4 BH gir opp innsigelsen etter 33.4", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(5, "33.4"), sub(20, "33.4", "33.6.1")], vises: ["subsidiært"] }), s(3, "frist", { naa: 5, hvis: [sub(20, "33.6.1")] }), s(4, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 2 og 5; VS-U88 punkt 2 og 16`,
  },
  {
    id: "F2x6", navn: "Varselet og antall dager",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "33.4")], vises: ["subsidiært"] }), s(3, "frist", { naa: 10, vises: ["godkjent i en del"] }), s(4, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${T}, «Subsidiært»; KA-U88 punkt 7`,
  },
  {
    id: "F3x4", navn: "Forespørselen og hindringen",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber om dagene (33.6.2)", "1.5 TE krever 20 dager", "10.5 BH godkjenner forholdet. Svaret på forespørselen kom for sent, og arbeidet ble ikke hindret. Subsidiært 10 dager", "20.5 BH gir opp innsigelsen etter 33.6.2", "20.5 (i stedet for 5) TE godtar svaret"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(10, "33.6.2", "hindringen")], vises: ["subsidiært"] }), s(5, "frist", { naa: 0, hvis: [sub(10, "hindringen")] }), s(6, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 3 og 4; VS-U88 punkt 16`,
  },
  {
    id: "F3x5", navn: "En begrunnelse på forespørselen, og så dager for sent",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber om dagene (33.6.2)", "1.5 TE begrunner hvorfor dagene ikke kan beregnes", "1.8 TE krever 20 dager", "10.8 BH godkjenner forholdet. Begrunnelsen kom for sent (33.6.2), og dagene også (33.6.1): 5 dager, ellers 20", "20.8 BH gir opp innsigelsen etter 33.6.2", "20.8 (i stedet for 6) TE godtar svaret"],
    sjekk: [s(5, "frist", { naa: 0, hvis: [sub(5, "33.6.2"), sub(20, "33.6.2", "33.6.1")], vises: ["subsidiært"] }), s(6, "frist", { naa: 5, hvis: [sub(20, "33.6.1")] }), s(7, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 3 og 5; VS-U88 punkt 7–10`,
  },
  {
    id: "F3x6", navn: "Forespørselen og antall dager",
    steg: ["1.2 TE varsler en svikt og fristforlengelse", "1.3 BH ber om dagene (33.6.2)", "1.5 TE krever 20 dager", "10.5 BH godkjenner forholdet. Svaret på forespørselen kom for sent. Subsidiært 10 dager", "20.5 BH gir opp innsigelsen", "20.5 (i stedet for 5) TE godtar svaret"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(10, "33.6.2")], vises: ["subsidiært"] }), s(5, "frist", { naa: 10, vises: ["godkjent i en del"] }), s(6, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 3 og 6`,
  },
  {
    id: "F4x5", navn: "Hindringen og når dagene kom",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Arbeidet ble ikke hindret, og dagene kom for sent (33.6.1): 5 dager, ellers 20", "20.4 BH godtar at arbeidet ble hindret", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(5, "hindringen"), sub(20, "hindringen", "33.6.1")], vises: ["subsidiært"] }), s(3, "frist", { naa: 5, hvis: [sub(20, "33.6.1")] }), s(4, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 4 og 5; VS-U88 punkt 16`,
  },
  {
    id: "F4x6", navn: "Hindringen og antall dager",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Arbeidet ble ikke hindret. Subsidiært 10 dager", "20.4 BH godtar at arbeidet ble hindret", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 0, hvis: [sub(10, "hindringen")], vises: ["subsidiært"] }), s(3, "frist", { naa: 10, vises: ["godkjent i en del"] }), s(4, "frist", { naa: 0, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 4 og 6`,
  },
  {
    id: "F5x6", navn: "Når dagene kom, og antall dager",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Dagene kom for sent (33.6.1): 5 dager, ellers 10", "20.4 BH gir opp innsigelsen", "20.4 (i stedet for 3) TE godtar svaret"],
    sjekk: [s(2, "frist", { naa: 5, hvis: [sub(10, "33.6.1")], vises: ["subsidiært"] }), s(3, "frist", { naa: 10, vises: ["godkjent i en del"] }), s(4, "frist", { naa: 5, vises: ["godtatt"] })],
    kilde: `${L}, frist ledd 5 og 6; VS-U88 punkt 1`,
  },
];

/** Det som endres underveis, og endringsordren. */
const endres: Forloep[] = [
  {
    id: "N01", navn: "Nytt krav etter et sammenfall",
    steg: ["3.2 TE varsler et pålegg som endring og krever fast sum 300 000 kr", "10.2 BH godkjenner forholdet og 300 000 kr", "1.3 TE krever fast sum 450 000 kr"],
    sjekk: [s(3, "vederlag", { vises: ["venter på svar"], ventet: "sammenfallet om 300 000 kr vises fortsatt. 450 000 kr er ikke godkjent" })],
    kilde: `${T}, «Nytt krav»`,
  },
  {
    id: "N02", navn: "Nytt svar",
    steg: ["3.2 TE varsler et pålegg som endring og krever fast sum 500 000 kr", "10.2 BH godkjenner forholdet og 300 000 kr", "20.2 TE godtar svaret", "1.3 BH godkjenner 200 000 kr"],
    sjekk: [s(4, "vederlag", { naa: 200000, vises: ["godkjent i en del"], ventet: "svaret om 300 000 kr vises fortsatt, med at TE godtok det" })],
    kilde: `${T}, «Nytt svar»; KA-U88 punkt 13`,
  },
  {
    id: "N03", navn: "Innsigelse etter et sammenfall",
    steg: ["3.2 TE varsler en svikt og krever 10 dager", "10.2 BH godkjenner forholdet og 10 dager", "1.3 BH: varselet kom for sent (33.4), subsidiært 10 dager"],
    sjekk: [s(3, "frist", { hvis: [sub(10, "33.4")], ventet: "sammenfallet fra 10.2 vises fortsatt, og innsigelsen fra 1.3 vises. Fristen er uendret, siden ingen endringsordre er sendt. Hva som gjelder nå: spørsmål S1" })],
    kilde: "svar 2 fra oppdragsgiver 24.12, og forslaget om endringsordren",
  },
  {
    id: "N04", navn: "Innsigelsen står mot det nye kravet",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "10.4 BH godkjenner forholdet. Varselet kom for sent (33.4). Subsidiært 10 dager", "1.5 TE krever 30 dager", "10.5 BH godkjenner 15 dager og sier ikke noe om varselet", "20.5 BH gir opp innsigelsen"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(15, "33.4")], vises: ["subsidiært"] }), s(5, "frist", { naa: 15, vises: ["godkjent i en del"] })],
    kilde: `${T}, «En innsigelse mot et varsel»: taushet er ikke nok`,
  },
  {
    id: "N05", navn: "Innsigelsen kom før kravet",
    steg: ["1.4 TE varsler en svikt og fristforlengelse, uten dager", "5.4 BH: varselet kom for sent (33.4)", "1.5 TE krever 20 dager", "10.5 BH godkjenner forholdet og 20 dager, og sier ikke noe om varselet"],
    sjekk: [s(4, "frist", { naa: 0, hvis: [sub(20, "33.4")], vises: ["subsidiært"], ventet: "ikke sammenfall" })],
    kilde: `${T}, «En innsigelse mot et varsel»`,
  },
  {
    id: "N06", navn: "Et eldre svar legges til",
    steg: ["3.2 TE varsler et pålegg som endring og krever fast sum 500 000 kr", "20.2 BH godkjenner forholdet og 300 000 kr", "1.3 BHs svar fra 10.2 om 100 000 kr legges til"],
    sjekk: [s(3, "vederlag", { naa: 300000, vises: ["godkjent i en del"], ventet: "svaret fra 10.2 vises på sin dato og er ikke det siste" })],
    kilde: `${T}, «Et eldre brev legges til»`,
  },
  {
    id: "N07", navn: "Et eldre krav legges til",
    steg: ["3.2 TE varsler et pålegg som endring", "20.2 TE krever fast sum 500 000 kr", "25.2 BH godkjenner forholdet og 500 000 kr", "1.3 TEs krav fra 10.2 om 400 000 kr legges til"],
    sjekk: [s(4, "vederlag", { naa: 500000, vises: ["sammenfall"], ventet: "venter ikke på nytt svar" })],
    kilde: `${T}, «Et eldre brev legges til»`,
  },
  {
    id: "N08", navn: "En eldre innsigelse legges til",
    steg: ["1.4 TE varsler en svikt og krever 20 dager", "20.4 BH godkjenner forholdet og 10 dager", "1.5 BHs svar fra 5.4 legges til: varselet kom for sent (33.4), 0 dager"],
    sjekk: [s(3, "frist", { naa: 0, hvis: [sub(10, "33.4")], vises: ["subsidiært"], ventet: "innsigelsen gjelder fra 5.4 og er ikke gitt opp" })],
    kilde: `${T}, «Et eldre brev legges til» og «En innsigelse mot et varsel»`,
  },
  {
    id: "N09", navn: "Kravet trekkes",
    steg: ["3.2 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager", "10.2 BH godkjenner forholdet, 300 000 kr og 10 dager", "20.2 TE trekker vederlagskravet"],
    sjekk: [s(3, "vederlag", { naa: 0, vises: ["trukket"] }), s(3, "frist", { naa: 10, vises: ["sammenfall"] })],
    kilde: `${T}, «Trukket»`,
  },
  {
    id: "N10", navn: "En kravpost og en frist trekkes",
    steg: ["3.2 TE varsler et pålegg som endring", "10.2 TE krever A: fast sum 100 000 kr og B: fast sum 200 000 kr, og 10 dager for ferdigstillelse og 5 for en delfrist", "20.2 TE sender nytt krav uten B og uten delfristen, og sier at de trekkes", "1.3 BH godkjenner forholdet, 100 000 kr og 10 dager"],
    sjekk: [s(4, "vederlag", { naa: { A: 100000 }, vises: ["sammenfall"] }), s(4, "frist", { naa: { ferdig: 10 }, vises: ["sammenfall"] })],
    kilde: `OV-U115 punkt 21; VS-U88 punkt 14`,
  },
  {
    id: "N11", navn: "Nei til forholdet godtas, og det påberopes på nytt",
    steg: ["3.2 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager", "10.2 BH avslår forholdet, subsidiært 500 000 kr og 10 dager", "20.2 TE godtar avslaget på forholdet", "1.3 TE påberoper forholdet på nytt"],
    sjekk: [s(3, "vederlag", { naa: 0, ventet: "faller bort" }), s(3, "frist", { naa: 0, ventet: "faller bort" }), s(4, "forholdet", { vises: ["venter på svar"], ventet: "løsningen tar imot det" })],
    kilde: `${T}, «Nei til forholdet godtas»`,
  },
  {
    id: "N12", navn: "Byggherren snur om forholdet",
    steg: ["3.2 TE varsler en svikt og krever fast sum 250 000 kr", "10.2 BH godkjenner forholdet og 250 000 kr", "1.3 BH avslår forholdet"],
    sjekk: [s(2, "vederlag", { naa: 250000, vises: ["sammenfall"] }), s(3, "vederlag", { naa: 0, hvis: [sub(250000, "forholdet")], vises: ["sammenfall", "under forutsetning"] })],
    kilde: `${T}, «Nytt svar» og «under forutsetning»`,
  },
  {
    id: "N13", navn: "Avslag på beløpet godtas",
    steg: ["3.2 TE varsler en svikt og krever fast sum 250 000 kr", "10.2 BH godkjenner forholdet og 0 kr", "20.2 TE godtar svaret"],
    sjekk: [s(3, "vederlag", { naa: 0, vises: ["godtatt"] }), s(3, "forholdet", { ventet: "forholdet er fortsatt godkjent" })],
    kilde: `${T}, «Godtatt»`,
  },
  {
    id: "X01", navn: "Fristen endres først med endringsordren",
    steg: ["3.2 TE varsler en svikt og krever 10 dager", "10.2 BH godkjenner forholdet og 10 dager", "1.3 BH sender endringsordre med 10 dager", "5.3 TE vil sende nytt krav, og BH nytt svar"],
    sjekk: [s(2, "saken", { ventet: "fristen etter utsendte endringsordrer: uendret. 10 dager vises som «ikke i en endringsordre ennå»" }), s(3, "saken", { ventet: "fristen etter utsendte endringsordrer: 10 dager senere" }), s(4, "saken", { ventet: "stengt: verken kravet eller svaret tas imot i denne saken" })],
    kilde: `${T}, «Endringsordren» og «Etterpå»; svaret «enig» 24.12`,
  },
  {
    id: "X02", navn: "Dager under forutsetning flytter ikke fristen",
    steg: ["3.2 TE varsler en svikt og krever 10 dager", "10.2 BH avslår forholdet og godkjenner subsidiært 10 dager", "1.3 TE sender et fristkrav i en annen sak"],
    sjekk: [s(3, "saken", { ventet: "den nye datoen i den andre saken regnes uten de 10 dagene" })],
    kilde: "forslaget 24.12 om endringsordren",
  },
  {
    id: "X04", navn: "Uenig i en post i endringsordren",
    steg: ["1.3 BH sender endringsordre med en post på 300 000 kr", "10.3 TE starter en ny sak om posten og krever 500 000 kr", "1.4 BH vil si at varselet om endring kom for sent (32.2)"],
    sjekk: [s(2, "vederlag", { ventet: "kravet måles mot posten: uenigheten er 200 000 kr, ikke 500 000 kr" }), s(3, "forholdet", { ventet: "innsigelsen etter 32.2 finnes ikke her: en endringsordre trenger ikke det varselet" })],
    kilde: `${T}, «Uenig i en post»; ${L}, ledd 1 «Endringsordre»`,
  },
  {
    id: "X05", navn: "Nei til dager kan gi forsering",
    steg: ["3.2 TE varsler en svikt og krever 20 dager", "10.2 BH godkjenner forholdet og 5 dager", "20.2 TE velger å forsere"],
    sjekk: [s(3, "frist", { ventet: "TE kan gjøre det uten å vente på en endringsordre" })],
    kilde: `${L}, «Nei til dager kan gi penger»: ikke bygget; svaret «enig» 24.12`,
  },
  {
    id: "X06", navn: "Dager gir penger",
    steg: ["3.2 TE varsler en svikt, og krever 20 dager og rigg og drift for 20 dager med 200 000 kr", "10.2 BH godkjenner forholdet, 10 dager og 100 000 kr for rigg og drift"],
    sjekk: [s(2, "vederlag", { naa: { rigg: 100000 }, vises: ["godkjent i en del"], ventet: "beløpet regnes av dagene" })],
    kilde: `${L}, «Dager gir penger»: ikke bygget`,
  },
];

/** Lagt til etter at kjernen og modellen var åpnet: det første fordi en feilinnføring ikke ble oppdaget, det andre etter lesing av kjernen. */
const tillegg: Forloep[] = [
  {
    id: 'T01',
    navn: 'Pålegget er en endring, men varselet kom for sent',
    steg: ['1.4 TE varsler et pålegg som endring og krever fast sum 500 000 kr', '10.4 BH: varselet kom for sent (32.2). Ellers er pålegget en endring. Subsidiært 500 000 kr', '20.4 BH gir opp innsigelsen'],
    sjekk: [s(2, 'vederlag', { naa: 0, hvis: [sub(500000, '32.2')], vises: ['sammenfall', 'under forutsetning'] }), s(3, 'vederlag', { naa: 500000, vises: ['sammenfall'] })],
    kilde: `${L}, ledd 1 «Pålegg»`,
  },
  {
    id: 'T02',
    navn: 'En del er godkjent, og forholdet er ikke besvart',
    steg: ['1.4 TE varsler et pålegg som endring, og krever fast sum 500 000 kr og 10 dager', '10.4 BH godkjenner 300 000 kr og 5 dager, og svarer ikke på forholdet'],
    sjekk: [s(2, 'vederlag', { naa: null, hvis: [sub(300000, 'forholdet')], ventet: 'vises ikke som godkjent uten forutsetning' }), s(2, 'saken', { ventet: 'de 5 dagene flytter ikke fristen' })],
    kilde: `${L}, innledningen; ${T}, «Endringsordren»`,
  },
];

export const forloepene: Forloep[] = [...enkelt, ...par, ...endres, ...tillegg];

export const sporsmaal: [string, string][] = [
  ["S1", "Byggherren godkjenner 10 dager uten innsigelser, og sier senere at varselet kom for sent. Sammenfallet vises fortsatt. Er byggherrens svar nå 0 dager og subsidiært 10, eller står de 10 dagene fordi de kom først i tid? «Byggherrens siste svar gjelder» og «først i tid» trekker hver sin vei (N03)."],
  ["S2", "Totalentreprenøren godtar nei til forholdet og påberoper det på nytt. Gjelder de gamle kravene og svarene om vederlag og frist igjen, eller må de sendes på nytt (N11)?"],
  ["S3", "Totalentreprenøren svarer aldri på forespørselen og sender ikke noe krav. Skal byggherren kunne si i løsningen at dagene er tapt, når det ikke finnes et krav å svare på (E14)?"],
  ["S4", "Justert enhetspris er varslet for sent. Skal byggherren oppgi tall for justeringen byggherren måtte forstå, slik byggherren gjør med dagene, eller er teksten nok (E11)?"],
  ["S5", "Ledd 6 for fristen sier at tidligere varslede forhold regnes med. Skal løsningen vise noe om det, eller er det bare et argument partene skriver i begrunnelsen? Forløpene prøver det ikke."],
  ["S6", "Byggherren sender en endringsordre med færre dager enn byggherren har godkjent uten innsigelser. Vises resten fortsatt som «ikke i en endringsordre ennå» når saken er stengt? Forløpene prøver det ikke."],
];
