import { vederlagsvarsleneI, erKravetSelv } from '../spor/vederlag/format.ts';
/**
 * Delene i et brev i blankettform (#3160): leserekkefølgen den låste teksten og gjengivelsen lages
 * av, det leseren prøver i dem (MM-U2), og kildene de viser til (#3168). Reglene for formen, BL-1
 * til BL-27, står i `docs/design/prototyper/brevblankett.md`.
 */

import { varselpunkt } from './varselendringer.ts';
import type {
  Avsnitt,
  Blankett,
  Blankettcelle,
  Blankettkolonne,
  Blankettledd,
  Blankettrad,
  Blankettradrute,
  Blankettramme,
  Blankettrute,
  Dokument,
  LagtTil,
  Kilde,
} from '../typer.ts';

/** Punktet med sammendraget, først i et samlet brev. Det gjelder brevet, ikke ett element (BL-11). */
export const SAMMENDRAGET = 'sammendrag';

/** En linje i vedleggslisten etter underskriften (BL-16). */
export const vedleggslinje = (filnavn: string, indeks: number) => `${indeks + 1} ${filnavn}`;

type Blankettavsnitt = Avsnitt & { oppbygning: Blankett };
type Tabellen = Extract<Blankettrute, { art: 'tabell' }>;

const iBlankettform = (a: Avsnitt): a is Blankettavsnitt => a.oppbygning?.art === 'blankett';

/** Teksten i leddene, som én sammenhengende tekst. */
export const tekstenILeddene = (ledd: readonly Blankettledd[]): string =>
  ledd.map((l) => (l.art === 'delhenvisning' ? String(l.del) : l.tekst)).join('');

/** Tallet i en celle i sammendraget, med navnet foran. */
export interface Tallet {
  navn: Blankettledd[];
  tall: Blankettledd;
}

/**
 * Tallet i en celle i sammendraget av kravene (BL-11), som står til høyre med navnet på fristen
 * foran, eller `null` når cellen har flere tall eller mer etter tallet.
 */
export function talletISammendraget(ledd: readonly Blankettledd[]): Tallet | null {
  const erTall = (l: Blankettledd) => l.art === 'beloep' || l.art === 'dager';
  const tall = ledd.at(-1);
  return tall && erTall(tall) && ledd.filter(erTall).length === 1
    ? { navn: ledd.slice(0, -1), tall }
    : null;
}

/** En del av blanketten i leserekkefølgen: løsningens ord, rader i en tabell eller partens egen tekst. */
export type Blankettdel = string | string[][] | { ledetekst: null; partstekst: string };

/** Radene i en tabell som tekst, slik den låste teksten har dem. */
export const tabelltekst = (rader: readonly string[][]): string =>
  rader.map((rad) => rad.join('\t')).join('\n');

/** Tekstene som finnes, med mellomrom mellom. */
export const medMellomrom = (...tekster: (string | undefined)[]) =>
  tekster.filter((t) => t !== undefined && t !== '').join(' ');

const kolonnen = (k: Blankettkolonne) => k.overskrift + (k.merke ?? '');
const cellen = (c: Blankettcelle) =>
  medMellomrom(c.ledetekst, tekstenILeddene(c.tekst) + (c.merke ?? ''), c.tillegg);
const raden = (r: Blankettrad) => r.celler.map(cellen);

function deleneITabellen(t: Tabellen): Blankettdel[] {
  const deler: Blankettdel[] = [];
  let rader = [t.kolonner.map(kolonnen)];
  for (const rad of t.rader) {
    rader.push(raden(rad));
    if (!rad.ruter) continue;
    deler.push(rader, ...rad.ruter.flatMap(deleneIRuten));
    rader = [];
  }
  if (t.sum) rader.push(t.sum.map(cellen));
  if (rader.length) deler.push(rader);
  return [
    ...deler,
    ...(t.fotnoter ?? []).map((f) => medMellomrom(f.merke, tekstenILeddene(f.tekst))),
  ];
}

function deleneIRuten(rute: Blankettrute): Blankettdel[] {
  switch (rute.art) {
    case 'felt':
      return [
        medMellomrom(
          rute.ledetekst,
          rute.tillegg,
          tekstenILeddene(rute.tekst),
          rute.verdi && tekstenILeddene(rute.verdi)
        ),
      ];
    case 'tallrad':
      return [medMellomrom(rute.ledetekst, rute.vilkaar, tekstenILeddene(rute.verdi))];
    case 'forutsetning':
      return [tekstenILeddene(rute.tekst)];
    case 'utdypning':
      return [
        rute.ledetekst,
        ...rute.tekster.flatMap((t): Blankettdel[] => [
          ...(t.navn === undefined ? [] : [t.navn]),
          { ledetekst: null, partstekst: t.tekst },
        ]),
      ];
    case 'post':
      return [[raden(rute.rad)], ...(rute.rad.ruter ?? []).flatMap(deleneIRuten)];
    case 'tabell':
      return deleneITabellen(rute);
  }
}

/** Delene i leserekkefølgen. Den låste teksten er alle delene utenom partens egen tekst. */
export const deleneIBlanketten = (b: Blankett): Blankettdel[] => b.ruter.flatMap(deleneIRuten);

/** De låste ordene i leserekkefølgen, med radene i en tabell adskilt som i oversiktstabellen. */
export const laastIBlanketten = (b: Blankett): string[] =>
  deleneIBlanketten(b).flatMap((d) =>
    typeof d === 'string' ? [d] : Array.isArray(d) ? [tabelltekst(d)] : []
  );

// ---------- Det leseren prøver ----------

const cellene = (t: Tabellen): Blankettcelle[] => [
  ...t.rader.flatMap((r) => r.celler),
  ...(t.sum ?? []),
];

const radruter = (rute: Blankettrute): Blankettradrute[] => {
  if (rute.art === 'post') return rute.rad.ruter ?? [];
  if (rute.art === 'tabell') return rute.rader.flatMap((r) => r.ruter ?? []);
  return rute.art === 'forutsetning' ? [] : [rute];
};

/** Alle leddene i ruten, også i cellene, fotnotene og rutene under en rad. */
function leddene(rute: Blankettrute): Blankettledd[] {
  switch (rute.art) {
    case 'felt':
      return [...rute.tekst, ...(rute.verdi ?? [])];
    case 'tallrad':
      return rute.verdi;
    case 'forutsetning':
      return rute.tekst;
    case 'utdypning':
      return [];
    case 'post':
      return [...rute.rad.celler.flatMap((c) => c.tekst), ...radruter(rute).flatMap(leddene)];
    case 'tabell':
      return [
        ...cellene(rute).flatMap((c) => c.tekst),
        ...(rute.fotnoter ?? []).flatMap((f) => f.tekst),
        ...radruter(rute).flatMap(leddene),
      ];
  }
}

const utdypningene = (ruter: readonly Blankettrute[]) =>
  ruter.flatMap(radruter).flatMap((r) => (r.art === 'utdypning' ? r.tekster : []));

/** Partens egen tekst i et avsnitt. `noekkel` mangler for teksten for et element uten punkter. */
export interface PartensTekst {
  noekkel?: string;
  tekst: string;
}

/**
 * Partens egne tekster i avsnittet, i rekkefølgen i brevet: utdypningen under punktet, eller
 * begrunnelsene i rutene i en blankett, med nøkkelen de har i kommandoen.
 */
export function partensTekster(a: Avsnitt): PartensTekst[] {
  if (iBlankettform(a))
    return utdypningene(a.oppbygning.ruter).map(({ noekkel, tekst }) => ({ noekkel, tekst }));
  if (!a.utdypning) return [];
  return [{ ...(a.punkt === undefined ? {} : { noekkel: a.punkt }), tekst: a.utdypning }];
}

/** Tallet slik det er skrevet, uten enheten og mellomrommene. */
const tallet = (tekst: string) =>
  Number(
    tekst
      .replace(/[^\d,\-−]/g, '')
      .replace('−', '-')
      .replace(',', '.')
  );

function avvikILeddet(l: Blankettledd): string | null {
  if (l.art !== 'beloep' && l.art !== 'dager') return null;
  const verdi = l.art === 'beloep' ? l.beloep : l.dager;
  return /\d/.test(l.tekst) && tallet(l.tekst) === verdi
    ? null
    : `tallet ${verdi} i blanketten er skrevet «${l.tekst}»`;
}

const erTall = (l: Blankettledd) => l.art === 'beloep' || l.art === 'dager';

/** Bestemmelsen innsigelsen bygger på, som `tillegg` til ledeteksten, og `hjemmelenI` leser den. */
export const bestemmelsen = (hjemmel: string): string => `punkt ${hjemmel}`;

/** Hjemmelen i et `tillegg` skrevet med `bestemmelsen`, eller `undefined`. */
export const hjemmelenI = (tillegg: string | undefined): string | undefined =>
  tillegg?.match(/^punkt\s(\d+(?:\.\d+)*)/)?.[1];

/** Nøkkelen til begrunnelsen for `innsigelse` (hjemmelen) under kravposten eller fristen `rad`. */
export const innsigelsesnoekkel = (rad: string, innsigelse: string): string =>
  `${rad}:${innsigelse}`;

/** En kravpost eller en frist har begrunnelser under sin egen nøkkel (BL-1). */
function avvikIRaden(r: Blankettrad): string | null {
  const fremmed = utdypningene(r.ruter ?? []).find(
    (t) => t.noekkel !== r.noekkel && !t.noekkel.startsWith(innsigelsesnoekkel(r.noekkel, ''))
  );
  return fremmed ? `begrunnelsen «${fremmed.noekkel}» står under ${r.noekkel} i blanketten` : null;
}

function avvikITabellen(t: Tabellen): string | null {
  const rader = [...t.rader.map((r) => r.celler), ...(t.sum ? [t.sum] : [])];
  if (rader.some((celler) => celler.length !== t.kolonner.length))
    return 'radene i tabellen i blanketten har ulikt antall kolonner';
  if (new Set(t.rader.map((r) => r.noekkel)).size !== t.rader.length)
    return 'to rader i tabellen i blanketten har samme nøkkel';
  // KA-U74: dagene for ulike frister summeres ikke.
  if (t.sum && t.gjelder !== 'kravpost')
    return 'bare en tabell med kravposter har en sum i blanketten (KA-U74)';
  if (t.kolonner.some((k) => k.vilkaar === 'fotnoten' && k.merke === undefined))
    return 'en kolonne i blanketten viser til et vilkår i en fotnote, men har ikke noe merke';
  const merker = (t.fotnoter ?? []).map((f) => f.merke);
  const brukte = new Set(
    [...t.kolonner, ...cellene(t)].flatMap((x) => (x.merke === undefined ? [] : [x.merke]))
  );
  if (new Set(merker).size !== merker.length) return 'to fotnoter i blanketten har samme merke';
  if (merker.length !== brukte.size || merker.some((m) => !brukte.has(m)))
    return 'merkene og fotnotene i tabellen i blanketten svarer ikke til hverandre';
  return t.rader.map(avvikIRaden).find((x) => x !== null) ?? null;
}

function avvikIRuten(rute: Blankettrute): string | null {
  const avvik = leddene(rute)
    .map(avvikILeddet)
    .find((x) => x !== null);
  if (avvik) return avvik;
  if (radruter(rute).some((r) => r.art === 'tallrad' && !r.verdi.some(erTall)))
    return 'en tallrad i blanketten har ikke noe tall';
  if (rute.art === 'post') {
    // Et merke viser til en fotnote, som bare en tabell har.
    if (rute.rad.celler.some((c) => c.merke !== undefined))
      return 'en kravpost eller frist i blanketten har et merke uten fotnote';
    return avvikIRaden(rute.rad);
  }
  return rute.art === 'tabell' ? avvikITabellen(rute) : null;
}

/**
 * En begrunnelse med navn står i samme del som tabellen med frister, og navnet er fristens i raden
 * med samme nøkkel (BL-5).
 */
function avvikINavnene(b: Blankett): string | null {
  const frister = new Map(
    b.ruter.flatMap((r) =>
      r.art === 'tabell' && r.gjelder === 'frist'
        ? r.rader.map((rad) => [rad.noekkel, tekstenILeddene(rad.celler[0]!.tekst)] as const)
        : []
    )
  );
  const avvik = utdypningene(b.ruter).find(
    (t) => (t.navn !== undefined || frister.has(t.noekkel)) && frister.get(t.noekkel) !== t.navn
  );
  return avvik
    ? `begrunnelsen «${avvik.noekkel}» i blanketten har ikke navnet på fristen den gjelder`
    : null;
}

/** Hvorfor leseren ikke forstår delen `a` i blankettform for seg, eller `null`. */
export function avvikIBlankettdelen(a: Avsnitt): string | null {
  if (!iBlankettform(a)) return null;
  if (a.punkt === undefined) return 'en del av blanketten har ikke noe punkt';
  if (a.utdypning !== undefined || a.ledetekst !== undefined || a.poster !== undefined)
    return 'partens tekst og postene i blanketten står utenfor rutene';
  const { del, ruter } = a.oppbygning;
  if (del !== undefined && !a.overskrift?.startsWith(`${del} `))
    return 'overskriften i blanketten begynner ikke med delnummeret (BL-17)';
  return ruter.map(avvikIRuten).find((x) => x !== null) ?? avvikINavnene(a.oppbygning);
}

/** Hvorfor leseren ikke forstår sammenhengen mellom delene i brevet, eller `null`. */
export function avvikMellomDelene(brevtekst: readonly Avsnitt[]): string | null {
  const blanketter = brevtekst.filter(iBlankettform);
  const numre = blanketter.flatMap((a) => a.oppbygning.del ?? []);
  if (numre.some((n, i) => n !== i + 1)) return 'delene i blanketten er ikke nummerert fortløpende';
  const noekler = new Set<string>();
  for (const a of blanketter) {
    for (const rute of a.oppbygning.ruter) {
      const deler = [
        ...leddene(rute).flatMap((l) => (l.art === 'delhenvisning' ? [l.del] : [])),
        ...(rute.art === 'forutsetning' ? rute.deler : []),
      ];
      const ukjent = deler.find((n) => n > numre.length);
      if (ukjent !== undefined) return `blanketten viser til del ${ukjent}, som ikke finnes`;
    }
    for (const { noekkel } of utdypningene(a.oppbygning.ruter)) {
      const hele = `${a.gjelder}\u0000${noekkel}`;
      if (noekler.has(hele)) return `to begrunnelser i blanketten har nøkkelen «${noekkel}»`;
      noekler.add(hele);
    }
  }
  return null;
}

// ---------- Kildene (BL-20, #3168) ----------

type Brevhenvisning = Extract<Blankettledd, { art: 'brevhenvisning' }>;

const henvisningene = (brevtekst: readonly Avsnitt[], ramme?: Blankettramme): Brevhenvisning[] =>
  [
    ...brevtekst.filter(iBlankettform).flatMap((a) => a.oppbygning.ruter.flatMap(leddene)),
    ...(ramme?.viser_til ?? []).flatMap((f) => f.linjer.flat()),
  ].filter((l) => l.art === 'brevhenvisning');

/** Brevet eller dokumentet har elementet med ID-en, også når saken ikke er forstått. */
export const harElementet = (d: Dokument | LagtTil, id: string): boolean =>
  ('innhold' in d
    ? d.innhold
    : [...d.krav, ...d.utsagn, ...d.svar, ...d.svar.flatMap((s) => s.standpunkter)]
  ).some((e) => e.id === id) ||
  (!('innhold' in d) && vederlagsvarsleneI(d).some((v) => v.id === id && erKravetSelv(v, d.id)));

/**
 * Hvorfor en henvisning i brevet `d` ikke har en kilde, eller `null`. `tidligere` gir brevet eller dokumentet
 * med ID-en når det står før `d` i saken. Den som fastholder eller endrer et standpunkt, viser til
 * sitt eget standpunkt (BL-19).
 */
export function avvikIKildene(
  d: Dokument,
  tidligere: (id: Kilde['dokument']) => Dokument | LagtTil | undefined
): string | null {
  // Kontroller valget mot det sendte brevet, også når påberopelsen selv er et av varslene.
  for (const k of d.krav) {
    if (k.spor !== 'forhold') continue;
    const kilder = henvisningene((d.brevtekst ?? []).filter((a) => a.gjelder === k.id))
      .map((l) => l.kilde)
      .filter(({ dokument }) => {
        const kilde = tidligere(dokument);
        return kilde && 'innhold' in kilde;
      });
    let antall = 0;
    for (const { id, henvisning: h } of k.varsler ?? []) {
      if (!('dokument' in h)) continue;
      antall++;
      const kilde = tidligere(h.dokument);
      const punkt = kilde && 'innhold' in kilde && varselpunkt(kilde, h.element ?? id);
      if (!punkt) continue; // Selve varselpunktet kontrolleres i avvikIHenvisningene.
      const element = punkt.nummer === null ? undefined : punkt.id;
      if (!kilder.some((l) => l.dokument === h.dokument && l.element === element))
        return 'påberopelsen og brevteksten viser til ulike dokumentpunkter';
    }
    if (kilder.length !== antall) return 'påberopelsen og brevteksten viser til ulike dokumenter';
  }
  // VS-U178 og MM-U50. Kilden og bestemmelsen står i det låste avsnittet for
  // hvert svar. Sammenlign begge veier, også om et valg ble slettet i journalen.
  const antall = new Map<string, number>();
  const ulike = 'svaret og brevteksten viser til ulike tidligere svar';
  const kontroller = (h: Brevhenvisning, gjelder?: string) => {
    if (h.svar_etter !== undefined) {
      if (!gjelder || h.erklaering !== undefined) return ulike;
      const nr = antall.get(gjelder) ?? 0;
      const valg = d.svar.find((s) => s.id === gjelder)?.henvisninger?.[nr];
      if (
        !valg ||
        valg.hjemmel !== h.svar_etter ||
        valg.hendelse !== h.kilde.dokument ||
        valg.element !== h.kilde.element
      )
        return ulike;
      antall.set(gjelder, nr + 1);
    }
    const kilden = tidligere(h.kilde.dokument);
    if (!kilden) return `henvisningen «${h.tekst}» viser ikke til et tidligere brev i saken`;
    const { element } = h.kilde;
    if (element !== undefined && !harElementet(kilden, element))
      return `henvisningen «${h.tekst}» viser til noe som ikke står i brevet`;
    if (
      h.erklaering !== undefined &&
      (element === undefined || 'innhold' in kilden || kilden.avsender !== d.avsender)
    )
      return `henvisningen «${h.tekst}» viser ikke til et standpunkt fra parten selv`;
    return null;
  };
  for (const a of d.brevtekst ?? []) {
    for (const h of henvisningene([a])) {
      const feil = kontroller(h, a.gjelder);
      if (feil) return feil;
    }
  }
  if (d.brevtekst && d.svar.some((s) => (s.henvisninger?.length ?? 0) !== (antall.get(s.id) ?? 0)))
    return ulike;
  for (const h of henvisningene([], d.blankettramme)) {
    const feil = kontroller(h);
    if (feil) return feil;
  }
  return null;
}

/** Om brevet er i blankettform, som bare gjelder når hvert avsnitt er det (#3160). */
export const erBlankett = (brevtekst: readonly Avsnitt[]): boolean =>
  brevtekst.length > 0 && brevtekst.every(iBlankettform);

/**
 * MM-U50. Tell standpunktsfeltene i det frosne punktet eller på den bestemte
 * kravposten. Bruk blankettens nøkler (BL-1, BL-2), aldri ordene i svaret.
 * Uten en frosset blankett finnes det ingen felt å kontrollere.
 */
export function standpunktsfelt(
  d: Dokument,
  svar: string,
  punkt: string,
  post?: string
): number | undefined {
  if (!d.brevtekst || !erBlankett(d.brevtekst)) return undefined;
  let antall = 0;
  for (const a of d.brevtekst) {
    if (a.gjelder !== svar || a.oppbygning?.art !== 'blankett') continue;
    for (const r of a.oppbygning.ruter) {
      if (post === undefined) {
        if (a.punkt === punkt && r.art === 'felt' && r.tekst.some((l) => l.standpunkt)) antall++;
      } else if (r.art === 'post' && r.rad.noekkel === post) {
        for (const f of r.rad.ruter ?? [])
          if (
            f.art === 'felt' &&
            hjemmelenI(f.tillegg) === punkt &&
            f.tekst.some((l) => l.standpunkt)
          )
            antall++;
      }
    }
  }
  return antall;
}

/** Om en blankett har et beløp i rutene. */
export const harBeloep = (brevtekst: readonly Avsnitt[]): boolean =>
  brevtekst
    .filter(iBlankettform)
    .some((a) => a.oppbygning.ruter.flatMap(leddene).some((l) => l.art === 'beloep'));

/** En del av en blankett slik den vises: overskriften og alle rutene under den. */
export interface VistDel {
  overskrift?: string;
  blankett: Blankett;
}

/**
 * Delene i en blankett. Et avsnitt uten overskrift fortsetter delen foran, så rutene i dem står i
 * samme ramme (#3205).
 */
export function visteDeler(
  brevtekst: readonly Pick<Avsnitt, 'overskrift' | 'oppbygning'>[]
): VistDel[] {
  const deler: VistDel[] = [];
  for (const { overskrift, oppbygning } of brevtekst) {
    if (oppbygning?.art !== 'blankett') continue;
    const forrige = deler.at(-1);
    if (overskrift === undefined && forrige) forrige.blankett.ruter.push(...oppbygning.ruter);
    else
      deler.push({
        ...(overskrift === undefined ? {} : { overskrift }),
        blankett: { ...oppbygning, ruter: [...oppbygning.ruter] },
      });
  }
  return deler;
}
