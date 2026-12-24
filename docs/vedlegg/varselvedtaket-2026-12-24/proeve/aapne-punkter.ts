// De fem punktene som ikke var prøvd med alternativ C, og oppgavene over regningsarbeid (#3462). Forsøkskode.
import { alternativet, type Rad } from './utkastet.ts';
import type { Hendelse } from './fasit.ts';

type Ting =
  | { h: Hendelse; beloep?: number; godkjenner?: number }
  /** `medInnsigelsen`: Aksepten sier at den også gjelder innsigelsen. Et svar som selv nevner den, er nok. */
  | { aksept: string; dag: string; medInnsigelsen?: boolean };
/** Når det ble kjent i løsningen, og hva som ble sagt. Datoen for utsagnet står i `dag`. */
type Steg = [registrert: string, ting: Ting];
const dagen = (t: Ting) => ('h' in t ? t.h.dag : t.dag);
const staar = (r: Rad[]) => r.filter((x) => x.utfall.startsWith('STÅR'));

/** Prinsipp 7. Enigheten fastsettes når den blir kjent, og et brev som legges til senere, endrer den ikke. */
function enigheten(steg: Steg[]): string {
  let kjent: Ting[] = [];
  let merknad = 'Ikke enige';
  for (const [registrert] of new Map(steg.map((s) => [s[0], s]))) {
    kjent = steg.filter((s) => s[0] <= registrert).map((s) => s[1]).sort((a, b) => (dagen(a) < dagen(b) ? -1 : dagen(a) > dagen(b) ? 1 : 0));
    let krav = NaN, godkjent = NaN;
    merknad = 'Ikke enige';
    for (let i = 0; i < kjent.length; i++) {
      const t = kjent[i];
      const saken = alternativet(kjent.slice(0, i + 1).flatMap((x) => ('h' in x ? [x.h] : [])));
      if ('aksept' in t) {
        const brevet = kjent.find((x) => 'h' in x && x.h.art === 'svar' && x.h.brev === t.aksept) as { h: Hendelse & { art: 'svar' } };
        const nevnt = brevet.h.uttalelser.length > 0;
        if (staar(saken).length && !nevnt && !t.medInnsigelsen) { merknad = 'Uklart: vis brevene, ikke enighet'; continue; }
        return `Enige fra ${t.dag} om svaret slik det står, ${godkjent}${staar(saken).length ? `, med innsigelsen for ${staar(saken).map((x) => x.gjelder).join(' og ')}` : ', uten innsigelse'}`;
      }
      if (t.beloep !== undefined) krav = t.beloep;
      if (t.godkjenner !== undefined) godkjent = t.godkjenner;
      if (t.h.art === 'svar' && godkjent === krav && !staar(saken).length) return `Enige fra ${t.h.dag} om ${godkjent}`;
    }
  }
  return merknad;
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

const forloep: [string, Steg[], string][] = [
  ['1a. E-posten godkjenner alt og nevner ikke varselet (IM-21)', [...start, epost()], 'Ikke enige'],
  ['1b. … og totalentreprenøren godtar 24.11 med innsigelsen (IM-26)', [...start, epost(), ['11-24', { aksept: 'e-post', dag: '11-24', medInnsigelsen: true }]], 'Enige fra 11-24 om svaret slik det står, 80, med innsigelsen for 34.1.2'],
  ['1c. … totalentreprenøren godtok i en e-post 21.11 som ikke nevner den (IM-27)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }]], 'Uklart: vis brevene, ikke enighet'],
  ['1d. … og byggherren gir den opp i et nytt svar 1.12 (IM-29)', [...start, epost(), ['11-23', { aksept: 'e-post', dag: '11-21' }], ['12-01', { h: svar('12-01', 'brev 5', null, [om('i tide')]) }]], 'Enige fra 12-01 om 80'],
  ['1e. Løsningen kjenner ingen innsigelse (IM-31)', [start[0], epost()], 'Enige fra 11-20 om 80'],
  ['1f. … og et brev av 2.11 med en innsigelse legges til 5.12 (IM-32)', [start[0], epost(), ['12-05', start[1][1]]], 'Enige fra 11-20 om 80'],
  ['5a. E-posten sier selv at innsigelsen er gitt opp (IM-24)', [...start, epost(80, [{ hjemmel: '34.1.2', varsel: null, iTide: true }])], 'Enige fra 11-20 om 80'],
  ['5b. Byggherren sier det først i løsningen 23.11 (IM-23, endret)', [...start, epost(), ['11-23', { h: svar('11-23', 'sagt i løsningen', null, [om('i tide')]) }]], 'Enige fra 11-23 om 80'],
  ['5c. Kravet er på 100. Et brev av 2.11 legges til 25.11, og innsigelsen gis opp (IM-33)', [['11-01', { h: vederlagskrav('11-01', 'K1', 'V1'), beloep: 100 }], epost(), ['11-25', start[1][1]], ['11-25', { h: svar('11-25', 'sagt i løsningen', null, [om('i tide')]) }]], 'Ikke enige'],
];
const toPoster = krav('11-01', 'K1', [['P1', 'V1', 'stein'], ['P2', 'V1', 'stein']]);
forloep.push(['2. E-posten nevner bare P1 og godtas 21.11. Byggherren svarer for P2 23.11 (IM-70 og IM-72)',
  [['11-01', { h: toPoster, beloep: 80 }], epost(80, [post('P1', 'for sent')]), ['11-23', { aksept: 'e-post', dag: '11-21' }], ['11-23', { h: svar('11-23', 'sagt i løsningen', 'K1', [post('P2', 'for sent')]) }]],
  'Enige fra 11-21 om svaret slik det står, 80, med innsigelsen for P1']);

let feil = 0;
const proev = (navn: string, fikk: string, ventet: string) => { if (fikk !== ventet) feil++; console.log(`${fikk === ventet ? 'ok  ' : 'FEIL'} ${navn}\n       ${fikk}${fikk === ventet ? '' : `\n       ventet: ${ventet}`}`); };
for (const [navn, steg, ventet] of forloep) proev(navn, enigheten(steg), ventet);

const utfall = (h: Hendelse[]) => alternativet(h).map((r) => `${r.gjelder}: ${r.utfall}`).join(', ');
const nevnt = [toPoster, svar('11-20', 'e-post', 'K1', [post('P1', 'for sent')])];
proev('2b. E-posten nevner bare P1: P2 må besvares med en gang', utfall(nevnt), 'P1: STÅR e-post, P2: SPØR');
const etterNei = [krav('10-16', 'K1', [['P1', 'V1#g', 'g'], ['P2', 'V1#g', 'g']]), svar('10-20', 'brev 20.10', 'K1', [post('P1', 'for sent'), post('P2', 'ikke')])];
const helt = [...etterNei, svar('10-26', 'brev 26.10', null, [{ hjemmel: '34.3.3', varsel: 'V1#g', iTide: false }])];
proev('4. Innsigelse mot varselet etter et nei for P2, og en ny P3 (IV-83)', utfall([...helt, krav('11-02', 'K2', [['P1', 'V1#g', 'g'], ['P2', 'V1#g', 'g'], ['P3', 'V1#g', 'g']])]), 'P1: STÅR brev 20.10, P2: STÅR brev 26.10, P3: STÅR brev 20.10');

// 3. Datoen for varselet rettes etter svaret. Rettingen er ikke et nytt varsel, så bare datoen på varselet endres.
for (const rettet of ['09-20', '10-14']) {
  const saken = (d: string) => [{ art: 'varsel', dag: d, id: 'V1' } as Hendelse, vederlagskrav('10-15', 'K1', 'V1'), svar('10-20', 'brev 2', 'K1', [{ hjemmel: '34.1.2', varsel: null, iTide: false }])];
  proev(`3. Datoen for varselet rettes fra 1.10 til ${rettet}`, utfall(saken(rettet)), utfall(saken('10-01')));
}
const iTide = [vederlagskrav('10-15', 'K1', 'V1'), svar('10-20', 'brev 2', 'K1', [{ hjemmel: '34.1.2', varsel: null, iTide: true }])];
proev('3b. «I tide», datoen rettes, og byggherren sier 1.11 at det likevel kom for sent', utfall([...iTide, svar('11-01', 'brev 4', null, [om('for sent')])]), '34.1.2: STÅR brev 4');

// Senere: ukeoppgavene etter punkt 30.3.1, der den andre kommer for sent, og byggherrens kontroll av den tredje.
const oppgaver = (dag: string, ...uker: string[]): Hendelse => ({ art: 'krav', spor: 'vederlag', dag, id: `K${dag}`, poster: [], felles: uker.map((u) => ({ hjemmel: '30.3.1' as any, varsel: `oppgave ${u}`, gjelder: `uke ${u}` })) });
const uke = [oppgaver('10-10', '1', '2'), svar('10-12', 'brev 2', 'K10-10', [{ hjemmel: '30.3.1', gjelder: 'uke 1', varsel: null, iTide: true }, { hjemmel: '30.3.1', gjelder: 'uke 2', varsel: null, iTide: false }]), oppgaver('10-17', '1', '2', '3')];
proev('Senere: tre ukeoppgaver, den andre for sent', utfall(uke), 'uke 1: -, uke 2: STÅR brev 2, uke 3: SPØR');
const kontroll: Hendelse[] = [{ art: 'krav', spor: 'forhold', dag: '11-10', id: 'kontrollen', poster: [], felles: [{ hjemmel: '30.3.2' as any, varsel: 'kontroll 3', gjelder: 'uke 3' }] }, svar('11-12', 'totalentreprenørens brev', null, [{ hjemmel: '30.3.2', varsel: 'kontroll 3', iTide: false }])];
proev('Senere: byggherren kontrollerer den tredje for sent, og totalentreprenøren sier fra', utfall(kontroll), 'uke 3: STÅR totalentreprenørens brev');
console.log(`\n${feil} feil`);
