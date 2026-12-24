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
  // Forholdet, trekk og lukking
  ['Godtakelsen virker bare så lenge byggherren står ved avslaget', 'et krav kommer tilbake uten et brev fra totalentreprenøren om det', 'omForholdet(s).filter((x) => x.dag <= g.dag)', 'omForholdet(s)'],
  ['Kravet faller bort når byggherren avslår forholdet', 'et krav blir borte med et brev fra byggherren', '.some((d) => etter(d, under, o)));', ".some((d) => etter(d, under, o))) || omForholdet(s).some((u) => u.svar === 'nei');"],
  ['Kravet står når avslaget godtas', 'et krav står når totalentreprenøren nettopp har godtatt avslaget', 'some((o) => ![k.dag,', 'some((o) => o.trekk && ![k.dag,'],
  ['Kravet står når påberopelsen trekkes', 'noe står når påberopelsen nettopp er trukket', 'some((o) => ![k.dag,', 'some((o) => !o.trekk && ![k.dag,'],
  ['Et krav sendt etter godtakelsen faller også bort', 'et nytt krav står ikke', 'some((o) => ![k.dag,', 'some((o) => !['],
  ['Kravet faller bort når påberopelsen utfylles', 'fasiten: ', '.some((d) => etter(d, under, o)));', '.some((d) => etter(d, under, o))) || under !== paaberopelsene(s)[0];'],
  ['En ny påberopelse samme dag som godtakelsen kommer først', 'fasiten: ', "dag > o.dag || (dag === o.dag && v?.paaNytt === true && v.dag === o.dag)", 'dag > o.dag'],
  ['Et ja etter godtakelsen åpner ikke saken', 'fasiten: ', "every((y) => y.dag < o.avslaget!.dag || y.svar === 'nei'));", 'every(() => !o.trekk));'],
  ['Et ja åpner også en trukket påberopelse', 'fasiten: ', "o.trekk)) return 'trukket';", "o.trekk)) return omForholdet(s).some((y) => y.svar === 'ja') ? 'godkjent' : 'trukket';"],
  ['Godtakelsen virker selv om byggherren alt hadde sagt ja', 'fasiten: ', '&& staarVed(y, svar))', ')'],
  ['Godtakelsen av et eldre avslag gjelder også den nye påberopelsen', 'fasiten: ', 'filter((o) => !etter(v.dag, v, o));', 'filter(() => true);'],
  ['Totalentreprenøren kan ikke godta et beløp etter at avslaget er godtatt', 'en enighet blir borte når en godtakelse av avslaget fra før den legges til', '(o.trekk ? [] : godtattDager(s, k.versjon, p.id))', '[]'],
  ['Et beløp kan godtas etter at påberopelsen er trukket', 'fasiten: ', '(o.trekk ? [] : godtattDager(s, k.versjon, p.id))', 'godtattDager(s, k.versjon, p.id)'],
  ['Godtas én kravpost, står hele kravet igjen', 'fasiten: ', '&& g.om.post === post && godtar', '&& godtar'],
  // Oppgjøret
  ['Et krav om tilbud kan godtas som et oppgjør', 'oppgjøret: ', "e === 'krever tilbud' ? null : ", ''],
  ['Kravet er ikke ferdig når en kravpost er uten beløp', 'oppgjøret: ', '(y.avklart === null ? [] : [y.avklart])', "(typeof y.avklart !== 'number' ? [] : [y.avklart])"],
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
