// De fem punktene som ikke var prøvd med alternativ C, og oppgavene over regningsarbeid (#3462). Forsøkskode.
import { alternativet, type Hendelse, type Rad } from './utkastet.ts';

type Ting =
  | { h: Hendelse; beloep?: number; godkjenner?: number }
  /** `medInnsigelsen`: Aksepten nevner innsigelsen. Det gir ikke enighet når svaret ikke nevner den og byggherren ikke har bekreftet den (svar 1.4, 23.12). */
  | { aksept: string; dag: string; medInnsigelsen?: boolean; iLoesningen?: boolean };
/** Når det ble kjent i løsningen, og hva som ble sagt. Datoen for utsagnet står i `dag`. */
type Steg = [registrert: string, ting: Ting];
const dagen = (t: Ting) => ('h' in t ? t.h.dag : t.dag);
/** Innsigelsene som står, også mens løsningen spør. */
const staar = (r: Rad[]) => r.filter((x) => /^(STÅR|SPØR) ./.test(x.utfall));

const UAVKLART = 'Innsigelsen vises';
/** Prinsipp 6. B er valgt: Enigheten står når et eldre brev legges til. A regner den på nytt, unntatt når totalentreprenøren har godtatt i løsningen. */
function enigheten(steg: Steg[], variant: 'A' | 'B' = 'B'): string {
  let staaende: string | null = null;
  let vist = 'Ikke enighet';
  for (const naa of new Set(steg.map((s) => s[0]))) {
    const kjent = steg.filter((s) => s[0] <= naa).map((s) => s[1]).sort((a, b) => (dagen(a) < dagen(b) ? -1 : dagen(a) > dagen(b) ? 1 : 0));
    let krav = NaN, godkjent = NaN;
    let nevnte: string[] = [];
    let enige: string | null = null;
    let uavklart = false;
    /** En aksept som ikke gir enighet før innsigelsen er gitt opp (prinsipp 6). */
    let venter: Extract<Ting, { aksept: string }> | null = null;
    for (let i = 0; i < kjent.length && !enige; i++) {
      const t = kjent[i];
      const aapne = staar(alternativet(kjent.slice(0, i + 1).flatMap((x) => ('h' in x ? [x.h] : []))));
      // Hver innsigelse som står, må være nevnt.
      const unevnt = aapne.some((x) => !nevnte.includes(x.gjelder));
      if ('aksept' in t) {
        if (unevnt) { uavklart = true; venter = t; continue; }
        const med = aapne.filter((x) => x.utfall.startsWith('STÅR')).map((x) => x.gjelder).join(' og ');
        enige = `Enighet fra ${t.dag} om svaret slik det står, ${godkjent}${med && `, med innsigelsen for ${med}`}`;
        if (t.iLoesningen) staaende ??= enige;
        uavklart = false;
      } else {
        if (t.beloep !== undefined) krav = t.beloep;
        if (t.h.art === 'svar') {
          const nevner = t.h.uttalelser.map((u) => u.post ?? u.gjelder ?? u.hjemmel);
          // Det byggherren sier i skjemaet når svaret legges til, gjelder sammen med svaret (prinsipp 4 og 6).
          if (t.godkjenner !== undefined) { godkjent = t.godkjenner; nevnte = nevner; } else if (!Number.isNaN(godkjent)) nevnte.push(...nevner);
        }
        uavklart = !Number.isNaN(godkjent) && aapne.some((x) => !nevnte.includes(x.gjelder));
        if (t.h.art === 'svar' && godkjent === krav && !aapne.length) enige = `Enighet fra ${t.h.dag} om ${godkjent}`;
        else if (t.h.art === 'svar' && venter && !aapne.length) enige = `Enighet fra ${t.h.dag} om svaret slik det står, ${godkjent}`;
        if (t.h.art === 'krav') venter = null;
      }
    }
    if (variant === 'B') staaende ??= enige;
    // Prinsipp 6: Innsigelsen vises ved enigheten, også når byggherren har svart at den står.
    const vedSidenAv = staaende !== null && !enige && staar(alternativet(kjent.flatMap((x) => ('h' in x ? [x.h] : [])))).length > 0;
    vist = `${staaende ?? enige ?? 'Ikke enighet'}${uavklart || vedSidenAv ? `. ${UAVKLART}` : ''}`;
  }
  return vist;
}

/** Prinsipp 6 i utkast 8: Alt leses etter datoen, og en åpen innsigelse gir «enige hvis varselet kom i tide». */
function utkast8(steg: Steg[]): string {
  const sagt = steg.map((s) => s[1]).sort((a, b) => (dagen(a) < dagen(b) ? -1 : dagen(a) > dagen(b) ? 1 : 0));
  let krav = NaN, godkjent = NaN, nevnte: string[] = [], siste: string[] = [];
  let enige: { sum: number; fra: string; aapne: string[]; godtatt: string[] } | null = null;
  for (let i = 0; i < sagt.length; i++) {
    const t = sagt[i];
    siste = staar(alternativet(sagt.slice(0, i + 1).flatMap((x) => ('h' in x ? [x.h] : [])))).map((x) => x.gjelder);
    if (enige?.aapne.length) {
      enige.aapne = enige.aapne.filter((x) => siste.includes(x));
      if (!enige.aapne.length) enige.fra = dagen(t);
    }
    if ('aksept' in t) {
      if (Number.isNaN(godkjent) || (enige && !enige.aapne.length)) continue;
      const godtatt = siste.filter((x) => t.medInnsigelsen || nevnte.includes(x));
      enige = { sum: godkjent, fra: t.dag, aapne: siste.filter((x) => !godtatt.includes(x)), godtatt };
      continue;
    }
    if (t.beloep !== undefined) krav = t.beloep;
    if (t.h.art !== 'svar' || t.godkjenner === undefined) continue;
    godkjent = t.godkjenner;
    nevnte = t.h.uttalelser.map((u) => u.post ?? u.gjelder ?? u.hjemmel);
    if (godkjent === krav && !enige) enige = { sum: godkjent, fra: t.h.dag, aapne: siste, godtatt: [] };
  }
  if (!enige) return 'Ikke enighet';
  return `${enige.aapne.length ? `Enige om ${enige.sum} hvis varselet kom i tide` : `Avklart fra ${enige.fra}, ${enige.sum}`}${enige.godtatt.length ? `, og innsigelsen for ${enige.godtatt.join(' og ')} er godtatt` : ''}`;
}

const krav = (dag: string, id: string, poster: [string, string, string?][], hjemmel: '34.3.3' | '34.4' = '34.3.3'): Hendelse =>
  ({ art: 'krav', spor: 'vederlag', dag, id, poster: poster.map(([p, varsel, grunn]) => ({ id: p, hjemmel, valg: { varsel }, grunn })) });
const vederlagskrav = (dag: string, id: string, varsel: string): Hendelse =>
  ({ art: 'krav', spor: 'vederlag', dag, id, poster: [], felles: [{ hjemmel: '34.1.2', varsel }] });
const svar = (dag: string, brev: string, k: string | null, uttalelser: any[]): Hendelse => ({ art: 'svar', dag, lagtTil: false, brev, krav: k, uttalelser });
const om = (sier: 'for sent' | 'i tide', hjemmel = '34.1.2') => ({ hjemmel, varsel: 'V1', iTide: sier === 'i tide' });
const post = (p: string, sier: 'for sent' | 'ikke') => ({ hjemmel: '34.3.3', post: p, varsel: null, iTide: sier === 'ikke' });

// Varsel V1, krav på 80 000 kr og innsigelse 2. november. E-posten av 20. november legges til 23. november.
const start: Steg[] = [
  ['11-01', { h: vederlagskrav('11-01', 'K1', 'V1'), beloep: 80 }],
  ['11-02', { h: svar('11-02', 'brev 2', null, [om('for sent')]) }],
];
const epost = (godkjenner = 80, uttalelser: any[] = []): Steg => ['11-23', { h: svar('11-20', 'e-post', 'K1', uttalelser), godkjenner }];

/** Byggherren svarer i skjemaet når e-posten legges til. */
const denStaar: Steg = ['11-23', { h: svar('11-23', 'sagt i skjemaet', null, [om('for sent')]) }];
const forloep: [string, Steg[], string][] = [
  ['1a. E-posten godkjenner alt og nevner ikke varselet. Totalentreprenøren legger den til', [...start, epost()], 'Ikke enighet. Innsigelsen vises'],
  ['1a2. Byggherren legger den til og svarer at innsigelsen står (IM-21)', [...start, epost(), denStaar], 'Ikke enighet'],
  ['1a3. … og totalentreprenøren godtar svaret 24.11 (IM-26)', [...start, epost(), denStaar, ['11-24', { aksept: 'e-post', dag: '11-24' }]], 'Enighet fra 11-24 om svaret slik det står, 80, med innsigelsen for 34.1.2'],
  ['1a4. … men totalentreprenøren godtok alt 21.11 uten å nevne den (IM-27)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }], denStaar], 'Ikke enighet'],
  ['1b. … og aksepten av 21.11 nevner innsigelsen (IM-27, Codex 7)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21', medInnsigelsen: true }], denStaar], 'Ikke enighet'],
  ['1b2. … og totalentreprenøren godtar på nytt 24.11', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21', medInnsigelsen: true }], denStaar, ['11-24', { aksept: 'e-post', dag: '11-24', iLoesningen: true }]], 'Enighet fra 11-24 om svaret slik det står, 80, med innsigelsen for 34.1.2'],
  ['1b3. Kravet er på 100, e-posten godtar 80, aksepten er fra 21.11, og innsigelsen gis opp 1.12', [['11-01', { h: vederlagskrav('11-01', 'K1', 'V1'), beloep: 100 }], start[1], epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }], ['12-01', { h: svar('12-01', 'brev 5', null, [om('i tide')]) }]], 'Enighet fra 12-01 om svaret slik det står, 80'],
  ['1c. … totalentreprenøren godtok i en e-post 21.11 som ikke nevner den (IM-27)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }]], 'Ikke enighet. Innsigelsen vises'],
  ['1d. … og byggherren gir den opp i et nytt svar 1.12 (IM-29)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }], ['12-01', { h: svar('12-01', 'brev 5', null, [om('i tide')]) }]], 'Enighet fra 12-01 om 80'],
  ['1e. Løsningen kjenner ingen innsigelse (IM-31)', [start[0], epost()], 'Enighet fra 11-20 om 80'],
  ['1f. … og et brev av 2.11 med en innsigelse legges til 5.12 (IM-32)', [start[0], epost(), ['12-05', start[1][1]]], 'Enighet fra 11-20 om 80. Innsigelsen vises'],
  ['1g. … og byggherren svarer at innsigelsen står (IM-32, prinsipp 4)', [start[0], epost(), ['12-05', start[1][1]], ['12-05', { h: svar('12-05', 'sagt i skjemaet', null, [om('for sent')]) }]], 'Enighet fra 11-20 om 80. Innsigelsen vises'],
  ['5a. E-posten sier selv at innsigelsen er gitt opp (IM-24)', [...start, epost(80, [{ hjemmel: '34.1.2', varsel: null, iTide: true }])], 'Enighet fra 11-20 om 80'],
  ['5b. Byggherren sier det først i løsningen 23.11 (IM-23, endret)', [...start, epost(), ['11-23', { h: svar('11-23', 'sagt i løsningen', null, [om('i tide')]) }]], 'Enighet fra 11-23 om 80'],
  ['5c. Kravet er på 100. Et brev av 2.11 legges til 25.11, og innsigelsen gis opp (IM-33)', [['11-01', { h: vederlagskrav('11-01', 'K1', 'V1'), beloep: 100 }], epost(), ['11-25', start[1][1]], ['11-25', { h: svar('11-25', 'sagt i løsningen', null, [om('i tide')]) }]], 'Ikke enighet'],
];
const toPoster = krav('11-01', 'K1', [['P1', 'V1', 'stein'], ['P2', 'V1', 'stein']]);
forloep.push(['2. E-posten nevner bare P1 og godtas 21.11. Byggherren svarer for P2 23.11 (IM-70 og IM-72)',
  [['11-01', { h: toPoster, beloep: 80 }], epost(80, [post('P1', 'for sent')]), ['11-23', { aksept: 'e-post', dag: '11-21' }], ['11-23', { h: svar('11-23', 'sagt i løsningen', 'K1', [post('P2', 'for sent')]) }]],
  'Enighet fra 11-21 om svaret slik det står, 80, med innsigelsen for P1']);

let feil = 0;
const proev = (navn: string, fikk: string, ventet: string) => { if (fikk !== ventet) feil++; console.log(`${fikk === ventet ? 'ok  ' : 'FEIL'} ${navn}\n       ${fikk}${fikk === ventet ? '' : `\n       ventet: ${ventet}`}`); };
if (process.argv[2] === 'utkast8') {
  for (const [navn, steg, ventet] of forloep) console.log(`${navn}\n    7: ${ventet}\n    8: ${utkast8(steg)}`);
  process.exit(0);
}
for (const [navn, steg, ventet] of forloep) proev(navn, enigheten(steg), ventet);

const utfall = (h: Hendelse[]) => alternativet(h).map((r) => `${r.gjelder}: ${r.utfall}`).join(', ');
const nevnt = [toPoster, svar('11-20', 'e-post', 'K1', [post('P1', 'for sent')])];
proev('2b. E-posten nevner bare P1: løsningen spør om P2', utfall(nevnt), 'P1: STÅR e-post, P2: SPØR');
const etterNei = [krav('10-16', 'K1', [['P1', 'V1#g', 'g'], ['P2', 'V1#g', 'g']]), svar('10-20', 'brev 20.10', 'K1', [post('P1', 'for sent'), post('P2', 'ikke')])];
const helt = [...etterNei, svar('10-26', 'brev 26.10', null, [{ hjemmel: '34.3.3', varsel: 'V1#g', iTide: false }])];
proev('4. Innsigelse mot varselet etter et nei for P2, og en ny P3 (IV-83)', utfall([...helt, krav('11-02', 'K2', [['P1', 'V1#g', 'g'], ['P2', 'V1#g', 'g'], ['P3', 'V1#g', 'g']])]), 'P1: STÅR brev 20.10, P2: -, P3: SPØR');

// 3. Datoen for varselet rettes etter svaret. Løsningen spør, og svaret fra før vises så lenge.
const rettet: Hendelse = { art: 'rettet dato', dag: '10-25', varsel: 'V1' };
const enSak = (iTide: boolean): Hendelse[] => [vederlagskrav('10-15', 'K1', 'V1'), svar('10-20', 'brev 2', 'K1', [{ hjemmel: '34.1.2', varsel: null, iTide }])];
proev('3a. For sent, og datoen rettes', utfall([...enSak(false), rettet]), '34.1.2: SPØR brev 2');
proev('3b. … byggherren sier at innsigelsen står', utfall([...enSak(false), rettet, svar('11-01', 'brev 4', null, [om('for sent')])]), '34.1.2: STÅR brev 2');
proev('3c. I tide, datoen rettes, og byggherren sier for sent 1.11', utfall([...enSak(true), rettet, svar('11-01', 'brev 4', null, [om('for sent')])]), '34.1.2: STÅR brev 4');

// Funnene fra Codex og Fable.
const E = '34.3.3';
const aOgB = [krav('02-01', 'K1', [['P1', 'A', 'stein']]), svar('02-05', 'brev om A', 'K1', [post('P1', 'for sent')]), svar('03-03', 'brev om B', null, [{ hjemmel: E, varsel: 'B#stein', iTide: true }])];
const flyttet = [...aOgB, krav('03-20', 'K2', [['P1', 'B', 'stein']])];
proev('Fable 1. P1 flyttes fra A (for sent) til B (i tide)', utfall(flyttet), 'P1: SPØR brev om A');
proev('… og byggherren sier at B kom i tide også for P1', utfall([...flyttet, svar('03-24', 'brev 6', 'K2', [post('P1', 'ikke')])]), 'P1: -');
proev('… og P1 flyttes tilbake til A', utfall([...flyttet, svar('03-24', 'brev 6', 'K2', [post('P1', 'ikke')]), krav('04-01', 'K3', [['P1', 'A', 'stein']])]), 'P1: SPØR brev om A');
const tilbake = (varsel: string): Hendelse[] => [vederlagskrav('02-22', 'K1', 'V1'), svar('03-01', 'brev 2', 'K1', [{ hjemmel: '34.1.2', varsel: null, iTide: false }]), { art: 'trekk av påberopelsen', dag: '04-01' }, vederlagskrav('04-10', 'K2', varsel)];
proev('Fable 3 og Codex 6. Ny påberopelse med det gamle varselet: løsningen spør', utfall(tilbake('V1')), '34.1.2: SPØR brev 2');
proev('… og byggherren sier at innsigelsen står', utfall([...tilbake('V1'), svar('04-15', 'brev 5', 'K2', [{ hjemmel: '34.1.2', varsel: null, iTide: false }])]), '34.1.2: STÅR brev 2');
proev('… og med et nytt varsel', utfall(tilbake('K2')), '34.1.2: SPØR brev 2');
proev('Codex 2. Innsigelsen gjentas uten å nevne P2, og P3 er ny', utfall([...helt, krav('11-02', 'K2', [['P1', 'V1#g', 'g'], ['P2', 'V1#g', 'g'], ['P3', 'V1#g', 'g']]), svar('11-05', 'brev 5.11', 'K2', [post('P1', 'for sent'), post('P2', 'ikke'), post('P3', 'for sent')])]), 'P1: STÅR brev 20.10, P2: -, P3: STÅR brev 5.11');
proev('Codex 5. To grunner i ett brev, innsigelse bare mot adkomsten, og P2 bygger på mengden', utfall([krav('07-03', 'K1', [['P1', 'B', 'adkomst']]), svar('07-05', 'brev 2', 'K1', [post('P1', 'for sent')]), krav('07-12', 'K2', [['P1', 'B', 'adkomst'], ['P2', 'B', 'mengde']])]), 'P1: STÅR brev 2, P2: SPØR');
const begge = [krav('07-03', 'K1', [['P1', 'B', 'adkomst'], ['P1', 'B', 'mengde']]), svar('07-05', 'brev 2', null, [{ hjemmel: E, varsel: 'B#adkomst', iTide: false }, { hjemmel: E, varsel: 'B#mengde', iTide: true }])];
proev('… og P1 bygger på begge grunnene', utfall(begge), 'P1: STÅR brev 2, P1: -');
proev('Flyttet fra A (i tide) til B (for sent): byggherren svarer for P1', utfall([krav('02-01', 'K1', [['P1', 'A', 'stein']]), svar('02-05', 'brev 2', 'K1', [post('P1', 'ikke')]), svar('03-03', 'brev 3', null, [{ hjemmel: E, varsel: 'B#stein', iTide: false }]), krav('03-20', 'K2', [['P1', 'B', 'stein']])]), 'P1: SPØR brev 3');
proev('Flyttet fra A (for sent) til B (for sent): begge innsigelsene gjelder så lenge', utfall([krav('02-01', 'K1', [['P1', 'A', 'stein']]), svar('02-05', 'brev 2', 'K1', [post('P1', 'for sent')]), svar('03-03', 'brev 3', null, [{ hjemmel: E, varsel: 'B#stein', iTide: false }]), krav('03-20', 'K2', [['P1', 'B', 'stein']])]), 'P1: SPØR brev 2 og brev 3');
// Et brev om to grunner, der det ikke går fram hva det gjelder. Uten forbeholdet rammer innsigelsen P2, som kan være varslet i tide.
proev('Ukjent grunn: innsigelse for P1, og P2 er ny', utfall([krav('04-20', 'K1', [['P1', 'V1']]), svar('04-25', 'brev 2', 'K1', [post('P1', 'for sent')]), krav('05-04', 'K2', [['P1', 'V1'], ['P2', 'V1']])]), 'P1: STÅR brev 2, P2: SPØR');
// Andre runde fra Fable og Codex, mot utkast 3.
const toSteg = [...aOgB, krav('03-19', 'K2', [['P1', 'A', 'stein'], ['P1', 'B', 'stein']])];
proev('Fable A og Codex 2. B legges til for P1', utfall(toSteg), 'P1: STÅR brev om A, P1: SPØR');
proev('… og A tas bort dagen etter', utfall([...toSteg, krav('03-20', 'K3', [['P1', 'B', 'stein']])]), 'P1: SPØR brev om A');
proev('Fable A. Byggherren svarer på B mens A står, og så tas A bort', utfall([...toSteg, svar('03-22', 'brev 7', null, [{ hjemmel: E, varsel: 'B#stein', iTide: true }]), krav('04-05', 'K3', [['P1', 'B', 'stein']])]), 'P1: SPØR brev om A');
proev('Fable B. P1 flyttes til B, datoen for B rettes, og svaret nevner ikke P1', utfall([...flyttet, { art: 'rettet dato', dag: '03-22', varsel: 'B' }, svar('03-24', 'brev 6', null, [{ hjemmel: E, varsel: 'B#stein', iTide: true }])]), 'P1: SPØR brev om A');
const avgrenset = [krav('06-02', 'K1', [['P1', 'A', 'g'], ['P2', 'A', 'g']]), svar('06-09', 'brev 2', 'K1', [post('P1', 'for sent'), post('P2', 'ikke')])];
proev('Codex 5. Datoen rettes, og byggherren svarer bare for P1', utfall([...avgrenset, { art: 'rettet dato', dag: '06-15', varsel: 'A' }, svar('06-16', 'brev 4', 'K1', [post('P1', 'for sent')])]), 'P1: STÅR brev 2, P2: SPØR');
proev('Codex 1. Innsigelsen utvides til P2', utfall([krav('02-01', 'K1', [['P1', 'A', 'g'], ['P2', 'A', 'g']]), svar('02-05', 'brev 2', 'K1', [post('P1', 'for sent')]), svar('02-12', 'brev 3', 'K1', [post('P2', 'for sent')])]), 'P1: STÅR brev 2, P2: STÅR brev 3');
const toVarsler: Steg[] = [['09-01', { h: krav('09-01', 'K1', [['P1', 'A', 'a'], ['P2', 'B', 'b']]), beloep: 100 }], ['09-02', { h: svar('09-02', 'brev 2', 'K1', [post('P1', 'for sent')]) }], ['09-05', { h: svar('09-05', 'brev 3', 'K1', [post('P2', 'for sent')]), godkjenner: 100 }]];
proev('Codex 7. Svaret nevner bare en av to innsigelser', enigheten([...toVarsler, ['09-06', { aksept: 'brev 3', dag: '09-06' }]]), 'Ikke enighet. Innsigelsen vises');
const gittOpp: Steg = ['12-02', { h: svar('12-01', 'brev 5', null, [om('i tide')]) }];
proev('Codex 8. Innsigelsen legges til først', enigheten([start[0], start[1], epost(), gittOpp]), 'Enighet fra 12-01 om 80');
proev('Codex 8. Godtakelsen legges til først', enigheten([start[0], epost(), ['11-25', start[1][1]], gittOpp]), 'Enighet fra 11-20 om 80');
proev('E. Totalentreprenøren har godtatt i løsningen, og et eldre brev legges til', enigheten([[ '11-01', { h: vederlagskrav('11-01', 'K1', 'V1'), beloep: 100 }], epost(), ['11-24', { aksept: 'e-post', dag: '11-24', iLoesningen: true }], ['12-05', start[1][1]]]), 'Enighet fra 11-24 om svaret slik det står, 80. Innsigelsen vises');
// Valg 4 A, forkastet: Her ville enigheten avhengt av tre unntak til (valg-3-og-4.md).
proev('Valg 4 A. Et eldre brev med en innsigelse legges til etter enigheten', enigheten([start[0], epost(), ['12-05', start[1][1]]], 'A'), 'Ikke enighet. Innsigelsen vises');
// Alt samtidig: to grunner, en avgrenset innsigelse, en rettet dato og en flytting.
const alt: Hendelse[] = [
  krav('07-03', 'K1', [['P1', 'V1', 'stein'], ['P2', 'V1', 'stein'], ['P3', 'V1', 'vinter']]),
  svar('07-05', 'brev 2', 'K1', [post('P1', 'for sent'), post('P2', 'ikke'), post('P3', 'ikke')]),
  svar('07-06', 'brev 3', null, [{ hjemmel: E, varsel: 'V2#stein', iTide: true }]),
];
proev('Samtidig 1. Avgrenset innsigelse, P1 flyttes til V2, og P4 er ny på stein', utfall([...alt, krav('07-12', 'K2', [['P1', 'V2', 'stein'], ['P2', 'V1', 'stein'], ['P3', 'V1', 'vinter'], ['P4', 'V1', 'stein']])]), 'P1: SPØR brev 2, P2: -, P3: -, P4: SPØR');
proev('Samtidig 2. … og datoen for V1 rettes', utfall([...alt, krav('07-12', 'K2', [['P1', 'V2', 'stein'], ['P2', 'V1', 'stein'], ['P3', 'V1', 'vinter'], ['P4', 'V1', 'stein']]), { art: 'rettet dato', dag: '07-14', varsel: 'V1' }]), 'P1: SPØR brev 2, P2: SPØR, P3: SPØR, P4: SPØR');

// Prinsipp 4: hva byggherren må svare på når byggherren legger til et svar som ikke nevner noe varsel.
const maaSvare = (h: Hendelse[]) => {
  const rader = alternativet(h);
  /** En innsigelse mot det samme varselet, også for en annen kravpost. */
  const mot = (r: Rad) => rader.some((x) => x.varsel === r.varsel && x.hjemmel === r.hjemmel && x.utfall.startsWith('STÅR'));
  return rader.map((r) => `${r.gjelder}: ${/ ./.test(r.utfall) ? 'svarer, «Den står» fylt ut' : r.utfall === 'SPØR' && mot(r) ? 'svarer' : r.utfall === '-' ? 'svart fra før' : 'kan være ubesvart'}`).join(', ');
};
proev('2a. En innsigelse som står', maaSvare([vederlagskrav('11-01', 'K1', 'V1'), (start[1][1] as { h: Hendelse }).h]), '34.1.2: svarer, «Den står» fylt ut');
proev('2a. Aldri noen innsigelse (VS-U119)', maaSvare([vederlagskrav('11-01', 'K1', 'V1')]), '34.1.2: kan være ubesvart');
proev('2a. Innsigelse for P1. P2 bygger på det samme varselet, og P3 på et varsel uten svar', maaSvare([krav('07-03', 'K1', [['P1', 'V1', 'stein'], ['P2', 'V1', 'stein'], ['P3', 'V2', 'vinter']]), svar('07-05', 'brev 2', 'K1', [post('P1', 'for sent')])]), 'P1: svarer, «Den står» fylt ut, P2: svarer, P3: kan være ubesvart');
proev('2a. P1 er flyttet fra A (for sent) til B (i tide)', maaSvare(flyttet), 'P1: svarer, «Den står» fylt ut');

// Senere: ukeoppgavene etter punkt 30.3.1, der den andre kommer for sent, og byggherrens kontroll av den tredje.
const oppgaver = (dag: string, ...uker: string[]): Hendelse => ({ art: 'krav', spor: 'vederlag', dag, id: `K${dag}`, poster: [], felles: uker.map((u) => ({ hjemmel: '30.3.1' as any, varsel: `oppgave ${u}`, gjelder: `uke ${u}` })) });
const uke = [oppgaver('10-10', '1', '2'), svar('10-12', 'brev 2', 'K10-10', [{ hjemmel: '30.3.1', gjelder: 'uke 1', varsel: null, iTide: true }, { hjemmel: '30.3.1', gjelder: 'uke 2', varsel: null, iTide: false }]), oppgaver('10-17', '1', '2', '3')];
proev('Senere: tre ukeoppgaver, den andre for sent', utfall(uke), 'uke 1: -, uke 2: STÅR brev 2, uke 3: SPØR');
const kontroll: Hendelse[] = [{ art: 'krav', spor: 'forhold', dag: '11-10', id: 'kontrollen', poster: [], felles: [{ hjemmel: '30.3.2' as any, varsel: 'kontroll 3', gjelder: 'uke 3' }] }, svar('11-12', 'totalentreprenørens brev', null, [{ hjemmel: '30.3.2', varsel: 'kontroll 3', iTide: false }])];
proev('Senere: byggherren kontrollerer den tredje for sent, og totalentreprenøren sier fra', utfall(kontroll), 'uke 3: STÅR totalentreprenørens brev');

// Utkast 7: funnene fra Codex om utkast 6.
const beggeVarsler = [krav('03-01', 'K1', [['P1', 'A', 'g'], ['P1', 'B', 'g']]), svar('03-05', 'brev 2', null, [{ hjemmel: E, varsel: 'A#g', iTide: false }, { hjemmel: E, varsel: 'B#g', iTide: true }])];
proev('Utkast 6, funn 3. P1 bygger på A og B, datoen for A rettes, og byggherren svarer bare om B', utfall([...beggeVarsler, { art: 'rettet dato', dag: '04-04', varsel: 'A' }, svar('04-05', 'brev 3', null, [{ hjemmel: E, varsel: 'B#g', post: 'P1', iTide: true }])]), 'P1: SPØR brev 2, P1: -');
const etter344 = [krav('10-01', 'K1', [['P1', 'V1', undefined]], '34.4'), svar('10-02', 'brev 2', 'K1', [{ hjemmel: '34.4', post: 'P1', varsel: null, iTide: false }]), vederlagskrav('10-10', 'K2', 'V1')];
// NYTT: Byggherren har ikke svart på varselet etter denne bestemmelsen, og ingen innsigelse gjelder.
proev('Utkast 6, funn 2. Merknaden etter 34.4 følger ikke med til 34.1.2', utfall(etter344), '34.1.2: NYTT');
proev('Utkast 6, funn 5. Innsigelsen gjentas uten å være gitt opp', utfall([vederlagskrav('02-22', 'K1', 'V1'), svar('03-01', 'brev 2', null, [om('for sent')]), svar('04-15', 'brev 4', null, [om('for sent')])]), '34.1.2: STÅR brev 2');
proev('… og etter at byggherren har sagt «i tide»', utfall([vederlagskrav('02-22', 'K1', 'V1'), svar('03-01', 'brev 2', null, [om('for sent')]), svar('03-10', 'brev 3', null, [om('i tide')]), svar('04-15', 'brev 4', null, [om('for sent')])]), '34.1.2: STÅR brev 4');
console.log(`\n${feil} feil`);
