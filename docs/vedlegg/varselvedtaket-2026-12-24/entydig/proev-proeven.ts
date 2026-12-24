// Legger inn én feil om gangen i modellen og viser hvilken prøve som fanger den (#3462).   node proev-proeven.ts
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const her = import.meta.dirname;
const SETT = ['enighet', 'versjoner', 'varsler', 'påberopelsen', 'følgene', 'fristen', 'den første modellen'];
/** Feilen, teksten prøven som skal fange den, må skrive, og byttet i `saken.ts`. */
const FEIL: [navn: string, fanges: string, fra: string, til: string][] = [
  // Varslene og beløpene
  ['En åpen innsigelse hindrer ikke at kravposten er avklart', 'avklart med en åpen innsigelse', "some((i) => i.status !== 'godtatt') ? null", 'some(() => false) ? null'],
  ['Av to utsagn fra samme dag gjelder det siste i lista', 'rekkefølgen brevene legges til i, betyr noe', 'x.filter((u) => u.dag === sisteDag(x));', 'x.filter((u) => u.dag === sisteDag(x)).slice(-1);'],
  ['Et beløp i samme brev som en innsigelse er ikke en godtakelse', 'ett eller to brev samme dag gir ulikt svar', 'const sagt = naa(svarene(s, q));', "const sagt = naa(svarene(s, q).filter((x) => 'varsel' in q || !slag(s, 'svarer').some((u) => 'varsel' in u.om && u.brev === x.brev)));"],
  ['En innsigelse hindrer at partene er enige om beløpet', 'det som er sagt om varselet, endrer beløpet partene er enige om', 'const sagt = naa(svarene(s, q));', "const sagt = slag(s, 'svarer').some((u) => 'varsel' in u.om && u.svar === 'nei') ? [] : naa(svarene(s, q));"],
  ['Å godta beløpet er også å godta innsigelsen', 'det som er sagt om beløpet, endrer innsigelsen eller spørsmålene', "some((g) => gjelder(g.om, q) && godtar(g, svar)", "some((g) => (gjelder(g.om, q) && godtar(g, svar).some((x) => staarVed(x, svar))) || ('varsel' in q && 'versjon' in g.om) && siste(svar)"],
  ['En innsigelse mot én kravpost gjelder alle', 'et utsagn om P1 endrer en annen kravpost', '(om.post === undefined || om.post === q.post)', 'true'],
  ['Kravet er avklart når byggherren ikke har svart', 'avklart uten at byggherren har sagt noe', 'sagt.length ? UAVKLART : null;', 'sagt.length ? UAVKLART : krevd;'],
  ['Innsigelsen faller bort når datoen for varselet rettes', 'det totalentreprenøren gjør, endrer byggherrens innsigelse', "slag(s, 'svarer').filter((u) => gjelder(u.om, q));", "slag(s, 'svarer').filter((u) => gjelder(u.om, q) && !('varsel' in q && slag(s, 'retter datoen').some((r) => r.dag >= u.dag)));"],
  ['Et svar på en eldre versjon gjelder også den nye', 'et svar på en eldre versjon betyr noe', 'om.versjon === q.versjon && om.post', 'om.post'],
  ['En godtakelse faller bort når byggherren gjentar svaret', 'det samme sagt én gang til gir et annet svar', 'y.dag < x.dag || y.svar === x.svar)', 'y.dag < x.dag || (y.dag === x.dag && y.svar === x.svar))'],
  ['Modellen svarer alltid «ikke avklart»', 'kravet er ikke avklart når byggherren sier ja til alt', 'avklart: verdi === UAVKLART ? null : verdi,', 'avklart: null,'],
  ['Et beløp som forutsetter en innsigelse, er aldri avklart', 'kravet er ikke avklart når totalentreprenøren godtar alt byggherren sier', 'tapt ? 0 : oppgjoeret(forSent)', 'tapt ? 0 : forSent.length ? null : oppgjoeret(forSent)'],
  ['En godtakelse står når byggherren endrer svaret', 'eksempler: ', 'y.dag < x.dag || y.svar === x.svar)', 'true)'],
  ['Et varsel som er rettet, gir ikke et spørsmål', 'eksempler: ', "u.varselbrev === v.split(':')[1])", 'false)'],
  ['Følgen er null også når kravet bare er begrenset', 'eksempler: ', "'34.3.3': 'begrenset'", "'34.3.3': 'tapt'"],
  ['34.4 er en vanlig innsigelse', 'moteksempler: ', "'34.4': 'ingen'", "'34.4': 'begrenset'"],
  ['Beløpet gjelder uansett hvilken innsigelse det forutsatte', 'moteksempler: ', 'sammeMengde(om.forutsetter, q.forutsetter)', '!om.forutsetter.length === !q.forutsetter.length'],
  ['Avsenderen kontrolleres ikke', 'moteksempler: ', "if ((u.fra === 'BH') !== ['svarer', 'gir endringsordre'].includes(u.hva)) return false;", ''],
  ['En godtakelse kan gjelde et svar som ikke var gitt', 'moteksempler: ', 'const da = svar.filter((x) => x.dag <= g.dag); return', 'const da = svar; return'],
  ['En godtakelse glemmes når byggherren har skiftet mening én gang', 'automat: ', 'godtar(g, svar).some((x) => staarVed(x, svar))', 'godtar(g, svar).some((x) => svar.every((y) => y.svar === x.svar))'],
  ['En godtakelse gjelder det byggherren sier nå, uansett hvilket svar den viser til', 'automat: ', 'return g.svaret ? da.filter((x) => x.brev === g.svaret) : siste(da);', 'return siste(da);'],
  // Forholdet, trekk og lukking
  ['Godtakelsen virker bare så lenge byggherren står ved avslaget', 'et krav kommer tilbake uten et brev fra totalentreprenøren om det', 'omForholdet(s).filter((x) => x.dag <= g.dag)', 'omForholdet(s)'],
  ['Kravet faller bort når byggherren avslår forholdet', 'et krav blir borte med et brev fra byggherren', '.every((d) => d <= o.dag));', ".every((d) => d <= o.dag)) || omForholdet(s).some((u) => u.svar === 'nei');"],
  ['Kravet står når avslaget godtas', 'et krav står når totalentreprenøren nettopp har godtatt avslaget', 'some((o) => under.every(', 'some((o) => o.trekk && under.every('],
  ['Kravet står når påberopelsen trekkes', 'noe står når påberopelsen nettopp er trukket', 'some((o) => under.every(', 'some((o) => !o.trekk && under.every('],
  ['Et krav sendt etter godtakelsen faller også bort', 'fasiten: ', '.every((d) => d <= o.dag));', '.every(() => true));'],
  ['Kravet faller bort når påberopelsen utfylles', 'fasiten: ', '.every((d) => d <= o.dag));', '.every((d) => d <= o.dag)) || !under.some((v) => paaberopelsene(s).includes(v));'],
  ['En ny påberopelse samme dag som godtakelsen er også gitt opp', 'fasiten: ', "v.dag < g.dag || v.versjon === til(x)", 'v.dag <= g.dag'],
  ['En utfylt påberopelse er ikke gitt opp når avslaget på den første godtas', 'fasiten: ', "v.dag < g.dag || v.versjon === til(x)", 'v.versjon === til(x)'],
  ['Den nye påberopelsen er gitt opp sammen med den gamle', 'fasiten: ', 'x.versjon === v.versjon || (v.dag <= x.dag && v.dag < o.dag)', 'true'],
  ['Den gamle påberopelsen står når den nye trekkes', 'fasiten: ', 'x.versjon === v.versjon || (v.dag <= x.dag && v.dag < o.dag)', 'x.versjon === v.versjon'],
  ['Et ja etter godtakelsen åpner ikke saken', 'fasiten: ', '&& staarVed(o.avslaget, omForholdet(s))', ''],
  ['Et ja åpner også en trukket påberopelse', 'fasiten: ', "gittOpp(v, o)))) return 'trukket';", "gittOpp(v, o)))) return omForholdet(s).some((y) => y.svar === 'ja') ? 'godkjent' : 'trukket';"],
  ['Godtakelsen virker selv om byggherren alt hadde sagt ja', 'fasiten: ', '&& gjelder(g.om, y.om) && staarVed(y, svar))', '&& gjelder(g.om, y.om))'],
  ['Et trekk i en e-post virker', 'fasiten: ', ' && !u.utenfor', ''],
  ['Totalentreprenøren kan ikke godta et beløp etter at avslaget er godtatt', 'en enighet blir borte når en godtakelse av avslaget fra før den legges til', '(o.trekk ? [] : godtattDager(s, k.versjon, p.id))', '[]'],
  ['Et beløp kan godtas etter at påberopelsen er trukket', 'fasiten: ', '(o.trekk ? [] : godtattDager(s, k.versjon, p.id))', 'godtattDager(s, k.versjon, p.id)'],
  ['Godtas én kravpost, står hele kravet igjen', 'fasiten: ', '&& g.om.post === post && godtar', '&& godtar'],
  // Oppgjøret
  ['Et krav om tilbud kan godtas som et oppgjør', 'oppgjøret: ', "e === 'krever tilbud' ? null : ", ''],
  ['Kravet er ikke ferdig når en kravpost er uten beløp', 'oppgjøret: ', 'id((y) => y.avklart === null)', "id((y) => typeof y.avklart !== 'number')"],
  ['Kravposten er avklart når byggherren krever et tilbud', 'oppgjøret: ', "e === 'krever tilbud' ? null", "e === 'krever tilbud' ? p.krevd"],
  ['Modellen sammenligner bare beløp', 'oppgjøret: ', 'return sagt[0] === krevd ||', "return sagt[0] === krevd || typeof krevd === 'string' ||"],
];
const mappe = mkdtempSync(join(tmpdir(), 'proev-'));
const node = (cwd: string, ...arg: string[]) => new Promise<string>((ok) => { execFile('node', arg, { cwd, maxBuffer: 1e8 }, (feil, ut, err) => ok(feil && !ut ? `KRASJ ${err.slice(0, 300)}` : ut)); });
async function proev([navn, fanges, fra, til]: (typeof FEIL)[number], nr: number, lengde: number): Promise<string> {
  const sted = join(mappe, `${nr}-${lengde}`);
  cpSync(her, sted, { recursive: true });
  const kilden = readFileSync(join(sted, 'saken.ts'), 'utf8');
  if (kilden.split(fra).length !== 2) return `FEIL I PRØVEN: finner ikke teksten én gang for «${navn}»`;
  writeFileSync(join(sted, 'saken.ts'), kilden.replace(fra, () => til));
  const ut = (await Promise.all([
    ...SETT.map((x) => node(sted, 'kjoer.ts', 'modellen.ts', 'modellen.ts', `${lengde}`, x)), node(sted, 'egenskaper.ts', '2', '2', 'B'),
    node(sted, 'eksempler.ts', 'modellen.ts').then((x) => x.replace(/^ {2}(\S)/gm, 'eksempler: $1')), node(sted, 'moteksempler.ts', 'modellen.ts').then((x) => x.replace(/^ {2}(\S)/gm, 'moteksempler: $1')),
    node(sted, 'hele.ts').then((x) => x.replace(/^FEIL/gm, 'fasiten: FEIL')), node(sted, 'oppgjoeret.ts').then((x) => x.replace(/^ {2}(\S)/gm, 'oppgjøret: $1')), node(sted, 'automat.ts', '3').then((x) => x.replace(/^ {2}(\S)/gm, 'automat: $1')),
  ])).join('\n');
  rmSync(sted, { recursive: true });
  if (ut.includes('KRASJ')) return `FEIL I KJØRINGEN: ${navn}: ${ut.slice(ut.indexOf('KRASJ'), ut.indexOf('KRASJ') + 300)}`;
  const fanget = ut.split('\n').some((l) => l.startsWith(fanges) || (/^ *\d+ \| /.test(l) && l.includes(fanges)));
  return fanget ? `fanget | ${navn} | ${fanges.replace(': ', '')}` : lengde < 3 ? proev([navn, fanges, fra, til], nr, 3) : `IKKE FANGET | ${navn} | ${fanges} | andre: ${ut.split('\n').filter((l) => /^ *\d+ \| |^(eksempler|moteksempler|fasiten|automat|oppgjøret): /.test(l)).slice(0, 4).join(' ; ').slice(0, 400)}`;
}
for (let i = 0; i < FEIL.length; i += 2) for (const l of await Promise.all(FEIL.slice(i, i + 2).map((f, j) => proev(f, i + j, 2)))) { console.log(l); if (!l.startsWith('fanget')) process.exitCode = 1; }
rmSync(mappe, { recursive: true, force: true });
