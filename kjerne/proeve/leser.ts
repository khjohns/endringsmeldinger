/**
 * Leser journalen i prøven: hver rad blir et brev eller et dokument, som to typer, og stillingen
 * regnes av brevene. En rad kjernen ikke forstår, gjør saken ikke forstått (MM-U2). Prøvekode.
 */
import { kalenderdag, lesJournal } from '../format/leser.ts';
import {
  DATO,
  feilI,
  ID,
  KALENDERDAG,
  liste,
  objekt,
  TEKST,
  Uforstaatt,
} from '../format/skjema.ts';
import type { Skjema } from '../format/skjema.ts';
import type { Journalrad } from '../typer.ts';
import { LESERFORMAT } from '../format/format.ts';
import {
  akseptI,
  fristkravI,
  fristsvarI,
  varslerI,
  vederlagskravI,
  vederlagssvarI,
  type Brev,
  type Dokument,
  type Frosset,
  type Hendelse,
  type ID as Id,
  type Varsel,
} from './format.ts';
import { enigheten, etter, NY_SAK, type Stilling } from './utfall.ts';

/** Formatet prøven skriver. Dagens leser stopper på det, som den skal (B-10). */
export const FORMAT_I_PROEVEN = 6;
export const BREV = 'dokument_registrert';
/** Navnet er foreløpig. `koe_api.skriv_hendelse` krever et leveringsoppdrag bare for `BREV`. */
export const DOKUMENT = 'dokument_lagt_til';

const TALL: Skjema = { type: 'number' };
const SANN: Skjema = { const: true };
const UTGIFT: Skjema = { enum: ['produktivitet', 'rigg_og_drift'] };
const STED = objekt({ hendelse: ID, dato: KALENDERDAG }, ['hendelse', 'dato']);

const varselet = (ekstra: Skjema): Skjema => {
  const form = (hjemmel: Skjema, felt: Skjema, paakrevd: string[]) =>
    objekt({ ...ekstra, id: ID, sted: STED, hjemmel, ...felt }, [
      ...Object.keys(ekstra),
      'id',
      'sted',
      'hjemmel',
      ...paakrevd,
    ]);
  return {
    anyOf: [
      form({ const: '34.1.2' }, { gjelder: TEKST }, []),
      form({ const: '33.4' }, { gjelder: TEKST }, ['gjelder']),
      form({ const: '33.6.1' }, {}, []),
      form({ const: '33.6.2' }, { svarer_paa: ID }, ['svarer_paa']),
      form({ const: '34.1.3' }, { utgifter: UTGIFT, klar_over_utgiftene: KALENDERDAG }, [
        'utgifter',
      ]),
      form({ enum: ['34.3.3', '34.4'] }, { gjelder: TEKST }, ['gjelder']),
    ],
  };
};

const POSTHODE = {
  id: ID,
  betegnelse: TEKST,
  beskrivelse: TEKST,
  saerskilt: UTGIFT,
  varsler: liste(ID),
};
const PAAKREVD_I_POSTEN = ['id', 'betegnelse', 'beskrivelse', 'oppgjoersform'];
const POST: Skjema = {
  anyOf: [
    objekt({ ...POSTHODE, oppgjoersform: { const: 'tilbud' }, beloep: TALL }, [
      ...PAAKREVD_I_POSTEN,
      'beloep',
    ]),
    objekt(
      { ...POSTHODE, oppgjoersform: { const: 'enhetspriser' }, justert: SANN, anslag: TALL },
      PAAKREVD_I_POSTEN
    ),
    objekt(
      { ...POSTHODE, oppgjoersform: { const: 'regningsarbeid' }, kostnadsoverslag: TALL },
      PAAKREVD_I_POSTEN
    ),
  ],
};
const KRAV: Skjema = {
  anyOf: [
    objekt(
      {
        id: ID,
        spor: { const: 'forhold' },
        hovedkategori: TEKST,
        underkategori: TEKST,
        klar_over_forholdet: KALENDERDAG,
      },
      ['id', 'spor', 'hovedkategori', 'underkategori', 'klar_over_forholdet']
    ),
    objekt(
      {
        id: ID,
        spor: { const: 'vederlag' },
        erstatter: ID,
        varsler: liste(varselet({})),
        poster: liste(POST),
      },
      ['id', 'spor', 'poster']
    ),
    objekt(
      {
        id: ID,
        spor: { const: 'frist' },
        erstatter: ID,
        varsler: liste(varselet({})),
        poster: liste(
          objekt(
            {
              id: ID,
              frist: objekt({ frist_id: TALL, nummer: TEKST, navn: TEKST }, [
                'frist_id',
                'nummer',
                'navn',
              ]),
              dager: TALL,
              varsler: liste(ID),
              svarte_dager: liste(objekt({ varsel: ID, dager: TALL }, ['varsel', 'dager'])),
            },
            ['id', 'frist', 'dager']
          )
        ),
      },
      ['id', 'spor', 'poster']
    ),
  ],
};

const DELENE = liste(objekt({ varsel: ID, dager: TALL }, ['varsel', 'dager']));
const INNSIGELSER = liste(
  objekt({ varsel: ID, mener: { enum: ['for_sent', 'mangler'] } }, ['varsel', 'mener'])
);
const INGENTING = objekt({ ingenting: SANN }, ['ingenting']);
const OM_FORHOLDET = objekt({ resultat: { enum: ['godkjent', 'avslaatt', 'frafalt'] } }, [
  'resultat',
]);
const OM_VEDERLAGET: Skjema = {
  anyOf: [
    objekt({ beloep: TALL }, ['beloep']),
    objekt({ oppgjoersform: { const: 'enhetspriser' }, justert: SANN, begrenset_av: liste(ID) }, [
      'oppgjoersform',
    ]),
    objekt({ oppgjoersform: { const: 'regningsarbeid' }, begrenset_av: liste(ID) }, [
      'oppgjoersform',
    ]),
    INGENTING,
  ],
};
const OM_DAGENE: Skjema = {
  anyOf: [objekt({ dager: TALL }, ['dager']), objekt({ deler: DELENE }, ['deler']), INGENTING],
};
const standpunktet = (g: Skjema): Skjema => ({
  ledd: liste(
    objekt({ hvis: { const: 'varselet' }, innsigelser: INNSIGELSER, godkjenner: g }, [
      'hvis',
      'innsigelser',
      'godkjenner',
    ])
  ),
  ellers: g,
});
const SVARHODE = { id: ID, gjelder: ID, regelversjon: TALL };
const SVAR: Skjema = {
  anyOf: [
    objekt(
      {
        ...SVARHODE,
        spor: { const: 'forhold' },
        ...standpunktet({ anyOf: [OM_FORHOLDET, INGENTING] }),
      },
      ['id', 'gjelder', 'regelversjon', 'spor', 'ellers']
    ),
    objekt(
      {
        ...SVARHODE,
        spor: { const: 'vederlag' },
        godkjenner_alt: SANN,
        poster: liste(objekt({ post: ID, ...standpunktet(OM_VEDERLAGET) }, ['post', 'ellers'])),
      },
      ['id', 'gjelder', 'regelversjon', 'spor', 'poster']
    ),
    objekt(
      {
        ...SVARHODE,
        spor: { const: 'frist' },
        godkjenner_alt: SANN,
        poster: liste(objekt({ post: ID, ...standpunktet(OM_DAGENE) }, ['post', 'ellers'])),
      },
      ['id', 'gjelder', 'regelversjon', 'spor', 'poster']
    ),
  ],
};
const UTSAGN: Skjema = {
  anyOf: [
    varselet({ art: { const: 'varsel' } }),
    objekt({ id: ID, art: { const: 'foresporsel' }, varsel: ID }, ['id', 'art', 'varsel']),
    objekt(
      {
        id: ID,
        art: { const: 'aksept' },
        gjelder: ID,
        regelversjon: TALL,
        utfall: liste(
          objekt(
            {
              post: ID,
              enige_om: { anyOf: [OM_VEDERLAGET, OM_DAGENE] },
              gitt_opp: {
                anyOf: [objekt({ beloep: TALL }, ['beloep']), objekt({ dager: TALL }, ['dager'])],
              },
              godtar: INNSIGELSER,
            },
            ['post', 'enige_om']
          )
        ),
        foerst_gitt: objekt({ sted: STED }, ['sted']),
      },
      ['id', 'art', 'gjelder', 'regelversjon', 'utfall']
    ),
  ],
};
/** Brevfeltene kontrolleres i dag av `format/brevet.ts`. Prøven kontrollerer bare at de finnes. */
const FROSSET = {
  brevtekst: liste({ type: 'object' }),
  brevtittel: TEKST,
  traadtittel: TEKST,
  brevnummer: TALL,
  merking: { type: ['string', 'null'] },
  brevhode: { type: ['object', 'null'] },
  blankettramme: { type: 'object' },
  dokumentasjon: { type: 'array', items: { type: 'object' } },
};
const BREVET = objekt(
  { krav: liste(KRAV), svar: liste(SVAR), utsagn: liste(UTSAGN), ...FROSSET },
  Object.keys(FROSSET)
);
const DOKUMENTET = objekt(
  {
    sendt: KALENDERDAG,
    korrespondansetype: { enum: ['brev', 'e_post', 'moetereferat'] },
    beskrivelse: TEKST,
    innhold: liste(
      objekt(
        {
          avsender: { enum: ['TE', 'BH'] },
          art: { enum: ['varsel', 'krav', 'svar', 'godtakelse', 'annet'] },
          spor: { enum: ['forhold', 'vederlag'] },
        },
        ['avsender', 'art']
      )
    ),
  },
  ['sendt', 'korrespondansetype', 'innhold']
);

export function lesRad(rad: Journalrad): Hendelse {
  if (rad.format !== FORMAT_I_PROEVEN) throw new Uforstaatt(`format ${String(rad.format)}`);
  const skjema = { [BREV]: BREVET, [DOKUMENT]: DOKUMENTET }[rad.event_type];
  if (!skjema) throw new Uforstaatt(`hendelsestypen ${rad.event_type}`);
  const dato = kalenderdag(rad.tidsstempel);
  const feil = [...feilI(rad.data, skjema), ...feilI(rad.tidsstempel, DATO)];
  if (feil.length || dato === null) throw new Uforstaatt(feil.join('; ') || 'datoen');
  const hode = { id: rad.event_id, part: rad.aktor_rolle, dato };
  if (rad.event_type === DOKUMENT) return { ...hode, type: 'dokument', ...rad.data } as Dokument;
  const { krav, svar, utsagn, ...frosset } = rad.data;
  return {
    ...hode,
    type: 'brev',
    ...(krav ? { krav } : {}),
    ...(svar ? { svar } : {}),
    ...(utsagn ? { utsagn } : {}),
    frosset: frosset as unknown as Frosset,
  } as Brev;
}

export interface Saken {
  tittel: string;
  hendelser: Hendelse[];
  brev: Brev[];
  dokumenter: Dokument[];
  /** Varslene i saken, i rekkefølgen de ble sendt, hvert varsel én gang. */
  varsler: Varsel[];
  /** Forespørslene om dagene for ett varsel (VS-U149). */
  foresporsler: { id: Id; varsel: Id }[];
  /** Varslene et krav har bygd på. */
  kravde: Set<Id>;
  stilling: Stilling;
}

const krev = (ok: boolean, grunn: string) => {
  if (!ok) throw new Uforstaatt(grunn);
};
const like = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Henvisningene i brevet treffer. Reglene for når et brev kan sendes, prøves ikke her (MM-U43). */
function henvisningene(b: Brev, saken: Omit<Saken, 'tittel'>) {
  const { vederlag, forhold, frist } = saken.stilling;
  for (const krav of [vederlagskravI(b), fristkravI(b)]) {
    if (!krav) continue;
    const varsler = new Map((krav.varsler ?? []).map((v) => [v.id, v]));
    for (const v of varsler.values()) {
      const kjent = saken.varsler.find((x) => x.id === v.id);
      krev(
        v.sted.hendelse === b.id || saken.hendelser.some((h) => h.id === v.sted.hendelse),
        `${krav.id}: varselet ${v.id} står ikke i saken`
      );
      krev(!kjent || like(uten(kjent), uten(v)), `${krav.id}: varselet ${v.id} er et annet før`);
    }
    for (const p of krav.poster)
      for (const id of p.varsler ?? [])
        krev(varsler.has(id), `${p.id}: varselet ${id} mangler i kravet`);
  }
  for (const s of b.svar ?? [])
    if (s.spor === 'forhold') krev(s.gjelder === forhold.paaberopt?.id, `${s.id}: påberopelsen`);
  for (const [svar, besvart] of [
    [vederlagssvarI(b), vederlag.krav],
    [fristsvarI(b), frist.krav],
  ] as const) {
    if (!svar) continue;
    krev(svar.gjelder === besvart?.id, `${svar.id}: gjelder ikke det siste kravet`);
    krev(
      like(svar.poster.map((p) => p.post).sort(), besvart!.poster.map((p) => p.id).sort()),
      `${svar.id}: kravpostene er ikke de samme som i kravet`
    );
    for (const t of svar.poster) {
      const varsler: string[] = besvart!.poster.find((p) => p.id === t.post)!.varsler ?? [];
      for (const i of t.ledd?.flatMap((l) => l.innsigelser) ?? [])
        krev(varsler.includes(i.varsel), `${svar.id}: ${t.post} bygger ikke på ${i.varsel}`);
    }
  }
  const aksept = akseptI(b);
  if (aksept) {
    const spor = aksept.gjelder === frist.svar?.id ? frist : vederlag;
    krev(aksept.gjelder === spor.svar?.id, `${aksept.id}: gjelder ikke det siste svaret`);
    krev(
      // Bare det svaret sier. `gitt_opp` er vår regel, og en endret regel stopper ikke gamle brev.
      like(
        aksept.utfall.map((e) => [e.post, e.enige_om]),
        enigheten(spor.krav!, spor.svar!).map((e) => [e.post, e.enige_om])
      ),
      `${aksept.id}: utfallet i brevet er ikke det svaret gir`
    );
    const sted = aksept.foerst_gitt?.sted.hendelse;
    krev(!sted || saken.hendelser.some((h) => h.id === sted), `${aksept.id}: først gitt`);
  }
}
const uten = (v: Varsel) => {
  const kopi: Record<string, unknown> = { ...v };
  delete kopi.art;
  return Object.fromEntries(Object.entries(kopi).sort(([a], [b]) => (a < b ? -1 : 1)));
};

/** Saken slik journalen gir den. Kaster `Uforstaatt` når en rad ikke kan leses. */
export function lesSaken(journal: readonly Journalrad[]): Saken {
  const [foerste, ...rader] = journal;
  const [sak] = foerste ? lesJournal([foerste], LESERFORMAT) : [];
  if (sak?.art !== 'sak') throw new Uforstaatt('Journalen begynner ikke med en sak');
  const saken: Saken = {
    tittel: sak.tittel,
    hendelser: [],
    brev: [],
    dokumenter: [],
    varsler: [],
    foresporsler: [],
    kravde: new Set(),
    stilling: NY_SAK,
  };
  for (const h of rader.map(lesRad)) {
    if (h.type === 'brev') {
      henvisningene(h, saken);
      saken.varsler.push(...varslerI(h).filter((v) => !saken.varsler.some((x) => x.id === v.id)));
      for (const u of h.utsagn ?? [])
        if (u.art === 'foresporsel') saken.foresporsler.push({ id: u.id, varsel: u.varsel });
      for (const k of [vederlagskravI(h), fristkravI(h)])
        for (const v of k?.varsler ?? []) saken.kravde.add(v.id);
      saken.stilling = etter(saken.stilling, h);
      saken.brev.push(h);
    } else saken.dokumenter.push(h);
    saken.hendelser.push(h);
  }
  return saken;
}

export const stedet = (saken: Pick<Saken, 'hendelser'>, id: Id): Hendelse | undefined =>
  saken.hendelser.find((h) => h.id === id);
