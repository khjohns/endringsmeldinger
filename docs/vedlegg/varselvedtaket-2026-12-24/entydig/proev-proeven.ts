// Legger inn én feil om gangen i modellen og viser hvilken prøve som fanger den (#3462).   node proev-proeven.ts
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EGENSKAPER as ORD } from './egenskaper.ts';

const her = import.meta.dirname;
const EGENSKAPER = new Set<string>(Object.values(ORD));
const SETT = ['enighet', 'versjoner', 'varsler', 'påberopelsen', 'følgene', 'fristen', 'den første modellen'];
/** Feilen, teksten prøven som skal fange den, må skrive, og byttet i `saken.ts`. */
const FEIL: [navn: string, fanges: string, fra: string, til: string][] = [
  // Varslene og beløpene
  ['En åpen innsigelse hindrer ikke at kravposten er avklart', 'avklart med en åpen innsigelse', "some((i) => i.status !== 'godtatt') ? null", 'some(() => false) ? null'],
  ['En åpen innsigelse hindrer at en tapt kravpost er avklart', 'moteksempler: ', "const verdi = tapt ? 0 : Object.values(innsigelser).some((i) => i.status !== 'godtatt') ? null :", "const verdi = Object.values(innsigelser).some((i) => i.status !== 'godtatt') ? null : tapt ? 0 :"],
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
  ['Et beløp som forutsetter en innsigelse, er aldri avklart', 'kravet er ikke avklart når totalentreprenøren godtar alt byggherren sier', '? null : oppgjoeret(forSent);', '? null : forSent.length ? null : oppgjoeret(forSent);'],
  ['En godtakelse står når byggherren endrer svaret', 'eksempler: ', 'y.dag < x.dag || y.svar === x.svar)', 'true)'],
  ['Et varsel som er rettet, gir ikke et spørsmål', 'eksempler: ', "u.varselbrev === v.split(':')[1])", 'false)'],
  ['Følgen er null også når kravet bare er begrenset', 'eksempler: ', "'34.3.3': 'begrenset'", "'34.3.3': 'tapt'"],
  ['34.4 er en vanlig innsigelse', 'moteksempler: ', "'34.4': 'ingen'", "'34.4': 'begrenset'"],
  ['Beløpet gjelder uansett hvilken innsigelse det forutsatte', 'moteksempler: ', 'sammeMengde(om.forutsetter, q.forutsetter ?? [])', '!om.forutsetter.length === !q.forutsetter?.length'],
  ['Avsenderen kontrolleres ikke', 'moteksempler: ', "if ((u.fra === 'BH') !== ['svarer', 'gir endringsordre'].includes(u.hva)) return false;", ''],
  ['En godtakelse kan gjelde et svar som ikke var gitt', 'moteksempler: ', 'const da = svar.filter((x) => x.dag <= g.dag); return', 'const da = svar; return'],
  ['En godtakelse glemmes når byggherren har skiftet mening én gang', 'automat: ', 'godtar(g, svar).some((x) => staarVed(x, svar))', 'godtar(g, svar).some((x) => svar.every((y) => y.svar === x.svar))'],
  ['En godtakelse gjelder det byggherren sier nå, uansett hvilket svar den viser til', 'automat: ', 'return g.svaret ? da.filter((x) => x.brev === g.svaret) : siste(da);', 'return siste(da);'],
  // Forholdet, trekk og lukking
  ['Godtakelsen virker bare så lenge byggherren står ved avslaget', 'et krav kommer tilbake uten et brev fra totalentreprenøren om det', 'omForholdet(s).filter((x) => x.dag <= g.dag)', 'omForholdet(s)'],
  ['Kravet faller bort når byggherren avslår forholdet', 'et krav blir borte med et brev fra byggherren', '  Math.max(-Infinity, ...oppgitt(s)', "  Math.max(-Infinity, ...omForholdet(s).filter((y) => y.svar === 'nei' && y.dag >= u.dag).map((y) => y.dag), ...oppgitt(s)"],
  ['Kravet står når avslaget godtas', 'et krav står når totalentreprenøren nettopp har godtatt avslaget', 'oppgitt(s).filter((o) => u.dag < o.dag ||', 'oppgitt(s).filter((o) => o.trekk).filter((o) => u.dag < o.dag ||'],
  ['Kravet står når påberopelsen trekkes', 'noe står når påberopelsen nettopp er trukket', 'oppgitt(s).filter((o) => u.dag < o.dag ||', 'oppgitt(s).filter((o) => !o.trekk).filter((o) => u.dag < o.dag ||'],
  ['Et krav sendt etter godtakelsen faller også bort', 'fasiten: ', 'oppgitt(s).filter((o) => u.dag < o.dag ||', 'oppgitt(s).filter((o) => true ||'],
  ['Kravet faller bort når påberopelsen utfylles', 'fasiten: ', '  Math.max(-Infinity, ...oppgitt(s)', '  Math.max(-Infinity, ...paaberopelsene(s).filter((v) => v.dag > u.dag).map((v) => v.dag), ...oppgitt(s)'],
  ['En ny påberopelse samme dag som godtakelsen er også gitt opp', 'fasiten: ', 'v.versjon === o.gjelder || v.dag < o.dag;', 'v.dag <= o.dag;'],
  ['En utfylt påberopelse er ikke gitt opp når avslaget på den første godtas', 'fasiten: ', 'v.versjon === o.gjelder || v.dag < o.dag;', 'v.versjon === o.gjelder;'],
  ['Den nye påberopelsen er gitt opp sammen med den gamle', 'fasiten: ', 'v.versjon === o.gjelder || v.dag < o.dag;', 'true;'],
  ['Et krav fra samme dag som en ny påberopelse faller bort', 'fasiten: ', '(u.dag === o.dag && !slag(s, \'påberoper\').some((v) => v.dag === o.dag && !gittOpp(v, o)))', 'u.dag === o.dag'],
  ['Av to påberopelser fra samme dag gjelder den første', 'fasiten: ', '  if (staar.length > 1) return UAVKLART;\n', ''],
  ['Et ja etter godtakelsen åpner ikke saken', 'fasiten: ', '&& staarVed(o.avslaget, omForholdet(s))', ''],
  ['Et ja åpner også en trukket påberopelse', 'fasiten: ', "gittOpp(v, o)))) return 'trukket';", "gittOpp(v, o)))) return omForholdet(s).some((y) => y.svar === 'ja') ? 'godkjent' : 'trukket';"],
  ['Godtakelsen virker selv om byggherren alt hadde sagt ja', 'fasiten: ', '&& gjelder(g.om, y.om) && staarVed(y, svar))', '&& gjelder(g.om, y.om))'],
  ['Et trekk i en e-post virker', 'fasiten: ', ' && !u.utenfor', ''],
  ['Totalentreprenøren kan ikke godta et beløp etter at avslaget er godtatt', 'en enighet blir borte når en godtakelse av avslaget fra før den legges til', '(o.trekk ? Infinity : o.dag)', 'Infinity'],
  ['Et beløp kan godtas etter at påberopelsen er trukket', 'fasiten: ', '(o.trekk ? Infinity : o.dag)', 'o.dag'],
  ['Et beløp kan godtas etter at kravet er trukket', 'moteksempler: ', 'trukket.has(k.versjon) ? Infinity', "trukket.has(k.versjon) ? slag(s, 'trekker').find((x) => x.versjon === k.versjon)!.dag"],
  ['Avkallet stryker ikke svarene fra før det', 'moteksempler: ', "!(u.hva === 'svarer' && 'versjon' in u.om && u.dag <= til.get(u.om.versjon)!)", "!(u.hva === 'svarer' && 'versjon' in u.om && til.get(u.om.versjon) === Infinity)"],
  ['Kravet kommer tilbake når et beløp godtas etter avkallet', 'noe som ble krevd, svart eller godtatt om et krav før avkallet, betyr noe etterpå', '.map((p) => ({ ...p, krevd: null }))', ''],
  ['Det siste kravet teller også når det er fra før avkallet', 'moteksempler: ', 'return poster.length || til.get(u.versjon) === Infinity ?', 'return true ?'],
  ['Det forrige kravet kommer tilbake når det siste trekkes', 'moteksempler: ', 'return poster.length || til.get(u.versjon) === Infinity ?', 'return poster.length ?'],
  ['Avkallet stryker også godtatte innsigelser', 'moteksempler: ', 's.filter((u) => !(u.hva === \'svarer\'', 's.filter((u) => !(u.hva === \'godtar\' && \'varsel\' in u.om && oppgitt(s).some((o) => u.dag <= o.dag)) && !(u.hva === \'svarer\''],
  ['Et varsel fra før avkallet holder saken åpen', 'fasiten: ', " && !(u.hva === 'varsler' && u.dag <= stroeketTil(s, u))", ''],
  ['Et beløp er avklart selv om forholdet er omstridt', 'fasiten: ', "avklart = rett === 'ja'", 'avklart = true'],
  ['Et godtatt beløp etter avkallet åpner saken', 'et subsidiært svar som godtas etter avkallet, åpner saken eller blir avklart', 'Object.values(k.krevd).some((y) => y !== null)', 'true'],
  ['Dagene regnes med i fristen når partene er enige om avslaget', 'fasiten: ', "iFristen: rett === 'nei' ? 0 : enige", 'iFristen: enige'],
  ['Dagene regnes ikke med mens forholdet er omstridt', 'fasiten: ', "iFristen: rett === 'nei' ? 0 : enige", "iFristen: rett === 'ja' ? enige : 0"],
  ['En innsigelse etter 32.2 hindrer ikke at forholdet er avklart', 'fasiten: ', "|| frafalt) && !innsigelser.length ? 'ja'", "|| frafalt) ? 'ja'"],
  ['Et frafall gjelder ikke en ny påberopelse', 'fasiten: ', '.includes(f) || frafalt)', '.includes(f))'],
  ['Byggherrens svar er ukjent når varselet kom for sent', 'fasiten: ', 'tapHvis ? [0] : ', ''],
  ['Et varsel uten et krav holder ikke saken åpen', 'fasiten: ', " || slag(s, 'varsler').length > 0", ''],
  ['Endringsordren er bare et flagg ved siden av kravene', 'fasiten: ', 'if (ordren) return', 'if (ordren && !oppgitt(s).length) return'],
  ['Godtas én kravpost, står hele kravet igjen', 'fasiten: ', 'g.om.versjon === versjon && g.om.post === post', 'g.om.versjon === versjon'],
  // Oppgjøret
  ['Et krav om tilbud kan godtas som et oppgjør', 'oppgjøret: ', "e === 'krever tilbud' ? null : ", ''],
  ['Kravet er ikke ferdig når en kravpost er uten beløp', 'oppgjøret: ', 'id((y) => y.avklart === null)', "id((y) => typeof y.avklart !== 'number')"],
  ['Kravposten er avklart når byggherren krever et tilbud', 'oppgjøret: ', "e === 'krever tilbud' ? null", "e === 'krever tilbud' ? p.krevd"],
  ['En oppgjørsform må gjentas for det tilfellet at varselet kom for sent', 'oppgjøret: ', '(!om.forutsetter || sammeMengde(om.forutsetter, q.forutsetter ?? []))', 'sammeMengde(om.forutsetter ?? [], q.forutsetter ?? [])'],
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
  // Bare prøven som skal fange feilen, kjøres. Den skriver navnet på seg selv foran det den fant.
  const PROEVER: Record<string, [string, ...string[]]> = { 'eksempler: ': ['eksempler.ts', 'modellen.ts'], 'moteksempler: ': ['moteksempler.ts', 'modellen.ts'], 'fasiten: ': ['hele.ts'], 'oppgjøret: ': ['oppgjoeret.ts'], 'automat: ': ['automat.ts', '3'] };
  const valgt = PROEVER[fanges];
  const ut = valgt ? (await node(sted, ...valgt)).replace(fanges === 'fasiten: ' ? /^(?=FEIL)/gm : /^ {2}(?=\S)/gm, fanges)
    : EGENSKAPER.has(fanges) ? await node(sted, 'egenskaper.ts', '2', '2')
    : (await Promise.all(SETT.map((x) => node(sted, 'kjoer.ts', 'modellen.ts', 'modellen.ts', `${lengde}`, x)))).join('\n');
  rmSync(sted, { recursive: true });
  if (ut.includes('KRASJ')) return `FEIL I KJØRINGEN: ${navn}: ${ut.slice(ut.indexOf('KRASJ'), ut.indexOf('KRASJ') + 300)}`;
  const fanget = ut.split('\n').some((l) => l.startsWith(fanges) || (/^ *\d+ \| /.test(l) && l.includes(fanges)));
  return fanget ? `fanget | ${navn} | ${fanges.replace(': ', '')}` : lengde < 3 ? proev([navn, fanges, fra, til], nr, 3) : `IKKE FANGET | ${navn} | ${fanges} | andre: ${ut.split('\n').filter((l) => /^ *\d+ \| |^(eksempler|moteksempler|fasiten|automat|oppgjøret): /.test(l)).slice(0, 4).join(' ; ').slice(0, 400)}`;
}
// Fire om gangen, og svarene i den rekkefølgen feilene står.
const svar: string[] = [], koe = FEIL.map((f, i) => [f, i] as const);
await Promise.all([1, 2, 3, 4].map(async () => { for (let x = koe.shift(); x; x = koe.shift()) svar[x[1]] = await proev(x[0], x[1], 2); }));
for (const l of svar) { console.log(l); if (!l.startsWith('fanget')) process.exitCode = 1; }
rmSync(mappe, { recursive: true, force: true });
