/**
 * Leser svaret ut av teksten i en blankett, og ikke av noe annet. Fila importerer ikke kjernen. En setning den ikke kjenner, gir en
 * feil, så en ny ordlyd må føres inn her før prøven blir grønn. Prøvekode, ikke produksjon.
 */
export type Lest = {
  /** Det brevet svarer om forholdet, og `null` når det ikke svarer. */
  forholdet: { svar: string; forSent: boolean } | null;
  /** Hva svaret på kravet forutsetter om forholdet: innsigelsene mot det, eller at det ikke er besvart. */
  forbeholdOmForholdet: string[];
  vederlaget: { krevd: string; svar: string[] }[] | null;
  fristen: { krevd: string; svar: string[] }[] | null;
  /** Feil i brevet sett for seg selv: tabellen og teksten sier ulike tall, eller et vilkår mangler. */
  indreFeil: string[];
};

const tall = (s: string) => Number(s.replaceAll(' ', ''));
const kr = (s: string) => `${tall(s)} kr`;
const FORM: Record<string, string> = {
  Regningsarbeid: 'regning',
  Enhetspriser: 'kontraktens enhetspriser',
  'Tilbud kreves': 'ber om tilbud',
};
/** Vilkårene slik de står ved et tall eller i en forutsetning. */
const VILKAAR: [RegExp, string][] = [
  [/byggherren har risikoen/, 'forholdet'],
  [/pålegget innebærer en endring/, 'forholdet'],
  [/avslaget i del 1 ikke/, 'forholdet'],
  [/og avslaget i del 1 ikke/, 'forholdet'],
  [/innsigelsene i del 1 og 2 ikke/, 'forholdet'],
  [/varsel(et)? etter punkt 32\.2/, '32.2'],
  [/varsel(et)? etter punkt 33\.4/, '33.4'],
  [/(svaret|svar) på forespørselen etter punkt 33\.6\.2/, '33.6.2'],
  [/forholdet har hindret fremdriften/, 'ikke hindret'],
  [/varsel(et)? etter punkt 34\.1\.2/, '34.1.2'],
  [/innsigelsene i del 1 og 2 ikke/, '34.1.2'],
  [/varselet etter punkt 34\.1\.3/, '34.1.3'],
];
const vilkaarene = (s: string) => [...new Set(VILKAAR.filter(([r]) => r.test(s)).map(([, v]) => v))];

export function lesSvaret(blankett: string): Lest {
  const linjer = blankett.split('\n').filter((l) => l.trim() !== '');
  const ut: Lest = { forholdet: null, forbeholdOmForholdet: [], vederlaget: null, fristen: null, indreFeil: [] };
  const innsigelser: { spor: string; hva: string }[] = [];
  const forutsetning = new Map<number, string[]>();
  let spes = false;
  type Post = { spor: string; krevd: string; navn: string; hvis: string[]; ellers?: string; merknad?: string; vilkaar?: string[]; del: number; begrenset?: number };
  const poster: Post[] = [];
  const tabell = new Map<string, { krevd: string; celler: string[]; hode: string[] }>();
  const fotnoter = new Map<string, string>();
  let hode: string[] = [];
  let del = 0;
  let hopp = false;
  const sluttAvForhold = () => poster.at(-1)!;
  for (const l of linjer) {
    const o = /^(\d+) ([A-ZÆØÅ][^\t]*)$/.exec(l);
    if (o && !/ kr$/.test(l)) {
      del = +o[1]!;
      hopp = o[2] === 'Forbehold' || o[2] === 'Forespørselen';
      const kjent = /ederlagsjustering|hele kravet|kravpostene|rist|dager|forespørselen/.test(o[2]!);
      if (!kjent && !hopp && o[2] !== 'Forholdet') throw new Error(`Ukjent del: ${l}`);
      continue;
    }
    if (hopp || l === 'Byggherrens begrunnelse' || l === 'Byggherrens begrunnelse.' || l === 'Sammendrag') continue;
    if (/^Del\tTotal/.test(l) || /^\d \S.*\t.*\t/.test(l)) continue; // sammendraget prøves for seg
    if (/^(Dette er byggherrens nye svar|Tidligere svar |Svaret på forholdet gjelder bare|Byggherren avslår kravet på endringsordre|Byggherren bestrider|Byggherren har risikoen|Byggherren frafaller|Byggherrens svar |Svaret er en endringsordre|Varselet punkt 32\.2)/.test(l)) {
      if (/^Dette er/.test(l) || /^Svaret på forholdet/.test(l)) continue;
      if (/^Varselet punkt 32\.2/.test(l)) {
        if (/gjør gjeldende/.test(l)) ut.forholdet = { svar: ut.forholdet?.svar ?? '?', forSent: true };
        continue;
      }
      if (/nedenfor gjelder bare dersom forholdet gir grunnlag/.test(l)) ut.forbeholdOmForholdet = ['ubesvart'];
      else if (/I brev \d+ av/.test(l)) {
        if (/etter punkt 32\.2 kom for sent/.test(l)) ut.forbeholdOmForholdet.push('32.2');
        if (/bestred|avslo byggherren/.test(l)) ut.forbeholdOmForholdet.push('forholdet');
        if (/Byggherrens svar .*(bestred|avslo)/.test(l) && !/avslår (derfor )?krave/.test(l)) ut.indreFeil.push(`avslaget sies ikke: ${l}`);
      } else {
        const svar = /avslår kravet på endringsordre|bestrider/.test(l)
          ? 'avslaatt'
          : /frafaller/.test(l)
            ? 'frafalt'
            : /risikoen|endringsordre etter|innebærer en endring/.test(l)
              ? 'godkjent'
              : null;
        if (!svar) throw new Error(`Ukjent setning om forholdet: ${l}`);
        ut.forholdet = { svar, forSent: ut.forholdet?.forSent ?? false };
        if (svar === 'avslaatt') ut.forbeholdOmForholdet.push('forholdet');
      }
      continue;
    }
    let m: RegExpExecArray | null;
    if ((m = /^Del ([\d, og]+) gjelder bare dersom (.*)$/.exec(l))) {
      for (const n of m[1]!.match(/\d+/g)!) forutsetning.set(+n, vilkaarene(m[2]!));
    } else if (/^Varselet punkt 34\.1\.2/.test(l)) {
      if (/gjør gjeldende .*tapt/.test(l)) innsigelser.push({ spor: 'vederlaget', hva: '34.1.2' });
      else if (!/gir opp/.test(l)) throw new Error(l);
    } else if (/^Varselet punkt 33\.4/.test(l)) {
      if (/gjør gjeldende .*tapt/.test(l)) innsigelser.push({ spor: 'fristen', hva: '33.4' });
      else if (!/gir opp|gjør ikke gjeldende/.test(l)) throw new Error(l);
    } else if (/^Svaret punkt 33\.6\.2/.test(l)) {
      if (/gjør gjeldende .*tapt/.test(l)) innsigelser.push({ spor: 'fristen', hva: '33.6.2' });
      else if (!/gir opp|gjør ikke gjeldende/.test(l)) throw new Error(l);
    } else if (/^Årsakssammenheng/.test(l)) {
      if (/legger ikke til grunn/.test(l)) innsigelser.push({ spor: 'fristen', hva: 'ikke hindret' });
      else if (!/legger til grunn at/.test(l)) throw new Error(l);
    } else if (/^Kravet om antall dager punkt 33\.6\.1/.test(l)) {
      if (/gjør gjeldende .*måtte forstå/.test(l)) spes = true;
      else if (!/gir opp/.test(l)) throw new Error(l);
    } else if (/^(Nr\.|Frist)\t/.test(l)) hode = l.split('\t');
    else if ((m = /^(P\d|)\t?(.*)\t(Spesifisert tilbud|Regningsarbeid|Justerte enhetspriser)\t(.*)$/.exec(l)))
      poster.push({
        spor: 'vederlaget',
        navn: m[1] || 'særskilt',
        krevd: /kr/.test(m[4]!) ? kr(m[4]!.replace(/Krevd | kr/g, '')) : m[3] === 'Regningsarbeid' ? 'regning' : 'justerte enhetspriser',
        hvis: [],
        del,
      });
    else if ((m = /^([^\t]+)\tKrevd (\d+) dager$/.exec(l))) poster.push({ spor: 'fristen', navn: m[1]!, krevd: `${m[2]} dager`, hvis: [], del });
    else if (/^Oppgjør /.test(l)) {
      const p = sluttAvForhold();
      if (/godkjenner oppgjør som fast sum|godtar oppgjør etter kontraktens/.test(l)) continue;
      if (/krever at totalentreprenøren gir et spesifisert tilbud/.test(l)) p.ellers = 'ber om tilbud';
      else if (/anvendelige for/.test(l)) p.ellers = 'kontraktens enhetspriser';
      else if (/skal gjøres opp som regningsarbeid|godtar regningsarbeid/.test(l)) p.ellers = 'regning';
      else throw new Error(l);
    } else if (/^Varsel før oppstart/.test(l)) {
      if (/gjør gjeldende/.test(l)) sluttAvForhold().merknad = 'merknad 34.4 → uten følge';
    } else if (/^Varsel om justerte enhetspriser/.test(l)) {
      if (/gjør gjeldende/.test(l)) sluttAvForhold().hvis.push('34.3.3 → justerte enhetspriser med begrensning');
    } else if (/^Justering av enhetsprisene/.test(l))
      sluttAvForhold().ellers = /godtar at enhetsprisene justeres/.test(l) ? 'justerte enhetspriser' : 'kontraktens enhetspriser';
    else if ((m = /^Særskilt varsel punkt 34\.1\.3 .*gjør gjeldende .*Byggherren godkjenner etter dette: ([\d ]+) kr$/.exec(l))) {
      sluttAvForhold().hvis.push(`34.1.3 → ${kr(m[1]!)}`);
      sluttAvForhold().begrenset = tall(m[1]!);
    } else if (/^Særskilt varsel .*gir opp/.test(l) || /^Svaret nedenfor for /.test(l)) continue;
    else if ((m = /^Godkjent (beløp|fristforlengelse)( hvis .*?)? ([\d ]+) (kr|dager)$/.exec(l))) {
      const p = sluttAvForhold();
      const v = `${tall(m[3]!)} ${m[4]}`;
      if (m[2]?.includes('kravet om antall dager')) p.ellers = v;
      else if (spes && m[4] === 'dager') p.hvis.push(`33.6.1 → ${v}`);
      else p.ellers = v;
      if (m[2]) p.vilkaar = vilkaarene(m[2]);
    } else if ((m = /^(\*+) (.*)$/.exec(l))) fotnoter.set(m[1]!, m[2]!);
    else if (/\t/.test(l)) {
      const c = l.split('\t');
      const frist = hode[0] === 'Frist';
      const navn = frist ? c[0]! : c[0]! || (c[1]!.startsWith('Sum') ? 'sum' : 'særskilt');
      tabell.set(navn, { krevd: c[frist ? 1 : 2]!, celler: c.slice(frist ? 2 : 3), hode: hode.slice(frist ? 2 : 3) });
      if (frist) {
        const [a, b] = c.slice(2).map((x) => x.replace(/\*+$/, ''));
        const note = /\*\*$/.test(c[2]!) ? /^(\d+ dager)/.exec(fotnoter.get('**') ?? '')?.[1] : undefined;
        poster.push({
          spor: 'fristen',
          navn,
          krevd: c[1]!,
          hvis: spes ? [`33.6.1 → ${a}`] : [],
          ellers: spes ? (b ?? note ?? `fotnote:${c[2]}`) : a!,
          del,
        });
      }
    } else throw new Error(`Ukjent setning: ${l}`);
  }
  // Fotnoten under tabellen kommer etter raden. En rad uten «**» har det samme tallet i begge tilfellene.
  for (const p of poster)
    if (p.ellers?.startsWith('fotnote:'))
      p.ellers = p.ellers.endsWith('**') ? (/^(\d+ dager)/.exec(fotnoter.get('**') ?? '')?.[1] ?? '?') : p.hvis[0]!.split(' → ')[1]!;
  for (const slag of ['vederlaget', 'fristen'] as const) {
    const felles = innsigelser.filter((i) => i.spor === slag).map((i) => `${i.hva} → ${slag === 'fristen' ? '0 dager' : '0 kr'}`);
    const mine = poster.filter((p) => p.spor === slag);
    if (mine.length)
      ut[slag] = mine.map((p) => ({
        krevd: p.krevd,
        svar: [...felles, ...p.hvis, `ellers → ${p.ellers}`, ...(p.merknad ? [p.merknad] : [])],
      }));
  }

  // Vilkårene ved tallet og i forutsetningen skal være innsigelsene i brevet.
  if (ut.forholdet?.forSent) ut.forbeholdOmForholdet.push('32.2');
  for (const p of poster) {
    const ventet = new Set([
      ...ut.forbeholdOmForholdet.filter((x) => x !== 'ubesvart'),
      ...innsigelser.filter((i) => i.spor === p.spor).map((i) => i.hva),
    ]);
    const sagt = new Set([...(p.vilkaar ?? []), ...(forutsetning.get(p.del) ?? [])]);
    if (p.begrenset !== undefined) sagt.delete('34.1.3');
    if ([...ventet].some((x) => !sagt.has(x)) || [...sagt].some((x) => !ventet.has(x)))
      ut.indreFeil.push(`vilkårene for ${p.navn}: sagt ${[...sagt].sort()}, innsigelsene ${[...ventet].sort()}`);
  }
  // Tabellen og delen for kravposten skal si det samme.
  for (const p of poster.filter((x) => x.spor === 'vederlaget')) {
      const t = tabell.get(p.navn);
      if (!t) continue;
      const celle = t.celler[0]!.replace(/\*+$/, '');
      const v = / kr$/.test(celle) ? kr(celle.slice(0, -3)) : FORM[celle];
      const sagt = p.begrenset !== undefined ? `${p.begrenset} kr` : p.ellers;
      if (v !== sagt) ut.indreFeil.push(`tabellen for ${p.navn === 'særskilt' ? p.navn : 'kravposten'} sier «${celle}», og delen under sier «${sagt}»`);
    }
  return ut;
}
