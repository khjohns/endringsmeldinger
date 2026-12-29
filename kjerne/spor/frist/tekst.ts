/**
 * Sammensetningen av krav, svar og linjen for byggherrens standpunkt i fristsporet.
 * `frosset/brevtekst.ts` slår opp her gjennom `BREVTEKST` og `I_SPORENE`, og
 * `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import {
  erSvarPaaVarselet,
  innsigelsenFoer,
  KanIkkeUttrykkes,
  tidligere,
  type Journalen,
  type Kravsporsbrevtekst,
  type Tema,
  utelates,
  varseletErVedlagt,
  type StandpunktIArt,
} from '../../frosset/brevdeler.ts';
import {
  type Blankettbygger,
  type Blankettdel,
  type Delnavn,
  felt,
  type Forutsetning,
  ledd,
  standpunktsledd,
} from '../../frosset/blankettdeler.ts';
import { virkningeneISvaret, standpunktet, virkningen } from '../../frosset/byggeklosser.ts';
import type { Sporslinje } from '../../frosset/linje.ts';
import { endringsteksten, staarSomFoer } from '../../frosset/oppgjoerstekst.ts';
import { dageneBlir, dageneEtterSvaret } from '../../utledning/oppgjoeret.ts';
import { svareneTil } from '../../utledning/foresporsler.ts';
import { FORHOLDET } from '../../frosset/tekst.ts';
import { bestemmelsen } from '../../format/blanketten.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import {
  betegnelsen,
  dagsvarene,
  fristnoekkel,
  hindringenEtter,
  innholdIFristen,
  utregningIFristen,
  svaretGjelderFristvarselet,
  type FristIKravet,
} from './format.ts';
import type {
  Blankettledd,
  Foresporselshenvisning,
  Blankettradrute,
  Krav,
  Kravsutfall,
  Standpunkt,
  Svar,
  Utsagn,
  VarselOmFristen,
} from '../../typer.ts';
import {
  FRISTEN_I_BLANKETTEN as BLANKETT,
  fristMedDager,
  FRISTKRAVETS_ORDLYD,
  FRISTLINJENS_ORDLYD,
  FRISTSVARETS_ORDLYD,
  type OmtaltFrist,
} from './ordlyd.ts';
import { BREVTEKSTENS_ORDLYD, dager, skillet, stor } from '../../frosset/ordlyd.ts';

/** Fristen `gjelder` i kravet (KA-U74). */
function fristenI(krav: Krav, gjelder: string): FristIKravet {
  const f = innholdIFristen(krav).frister.find((x) => x.id === gjelder);
  if (!f) throw new KanIkkeUttrykkes(`kravet har ikke fristen ${gjelder}`);
  return f;
}

/** Dagene byggherren måtte forstå for én frist, med fristens betegnelse (VS-U4). */
const maatteForstaaForFristen = (krav: Krav, frist: string, antall: number): string =>
  fristMedDager(betegnelsen(fristenI(krav, frist)), antall);

/** Fristene og dagene i kravet, som brevet omtaler kravet med i trekket (KA-U22). */
const fristeneMedDager = (krav: Krav): string =>
  FRISTKRAVETS_ORDLYD.fristene(
    innholdIFristen(krav).frister.map((f) => fristMedDager(betegnelsen(f), f.dager))
  );

interface TidligereFrist {
  frist: FristIKravet;
  krav: Krav;
}

/**
 * Fristene `k` endrer fra de tidligere versjonene: den siste formen til en frist som er erstattet,
 * med `id` for fristen (KA-U79), og fristene som er trukket (KA-U76), med kravet de sto i.
 */
function fristendringene(k: Krav, j: Journalen) {
  const versjoner = tidligere(k, j);
  const forrige = versjoner.at(-1);
  // KA-U79: en frist som er trukket og tatt med igjen, sammenliknes med den siste formen den hadde.
  const sisteForm = new Map<string, TidligereFrist>();
  for (const krav of versjoner)
    for (const frist of innholdIFristen(krav).frister) sisteForm.set(frist.id, { frist, krav });
  const erstattet = new Map<string, TidligereFrist>();
  for (const f of innholdIFristen(k).frister) {
    const siste = sisteForm.get(f.id);
    if (siste && fristnoekkel(siste.frist) !== fristnoekkel(f)) erstattet.set(f.id, siste);
  }
  const trukket = innholdIFristen(k).trekker.map((id): TidligereFrist => {
    const frist = forrige && innholdIFristen(forrige).frister.find((f) => f.id === id);
    if (!frist)
      throw new KanIkkeUttrykkes(
        `trekket gjelder fristen ${id}, som ikke står i forrige kravversjon`
      );
    return { frist, krav: forrige };
  });
  return { erstattet, trukket };
}

/**
 * Temaene i byggherrens svar i skjemaets rekkefølge (LV-U34, KA-U78, prototypen
 * `fristsvar.html`): varslene, hindringen, spesifiseringen og dagene for hver frist.
 */
export function svarpunkteneIFristen(krav: Krav): Tema[] {
  return [
    { punkt: FORHOLDET, overskrift: FRISTSVARETS_ORDLYD.forholdet },
    { punkt: '33.4', overskrift: FRISTSVARETS_ORDLYD.varselet },
    { punkt: '33.6.2', overskrift: FRISTSVARETS_ORDLYD.forespoerselssvaret },
    // Bestemmelsen står i teksten, som leser den av påberopelsen svaret gjelder.
    { punkt: 'hindring', overskrift: FRISTSVARETS_ORDLYD.hindringen },
    { punkt: 'spesifisering', overskrift: FRISTSVARETS_ORDLYD.spesifiseringen },
    // KA-U74: ett punkt for dagene i hver frist, med fristens `id`.
    ...innholdIFristen(krav).frister.map((f) => ({
      punkt: f.id,
      overskrift: FRISTSVARETS_ORDLYD.dagene(betegnelsen(f)),
    })),
  ];
}

/** Punktet standpunktet står i (LV-U34, LV-U78), eller `undefined` når det ikke har et eget punkt. */
export function svarpunktetIFristen(p: Standpunkt): string | undefined {
  switch (p.art) {
    case 'hindring':
    case 'spesifisering':
      return p.art;
    case 'dager':
      return p.gjelder;
    // VS-U95: under punktet for svaret på forespørselen, i stedet for rettidigheten.
    case 'ikke_svar':
      return p.hjemmel;
    default:
      return undefined;
  }
}

export const BREVTEKSTEN_I_FRISTEN = {
  varseletISvaret: FRISTSVARETS_ORDLYD.varseletISvaret,
  svaretGjelder: FRISTSVARETS_ORDLYD.svaretGjelder,
  blankett: {
    krav: kravetsDeler,
    svar: svaretsDeler,
    utsagn: utsagnetsDel,
    // Eksempel 12 A: hodet viser til forespørselen, og et annet krav i brevet trenger forholdet.
    utenForholdet: (k, b) => innholdIFristen(k).svarer_paa.length > 0 && b.t.nytt.krav.length === 1,
  },
  kravetOm: FRISTKRAVETS_ORDLYD.kravetOm,
  enigI: FRISTSVARETS_ORDLYD.enigI,
  trukket: fristeneMedDager,
} satisfies Kravsporsbrevtekst;

/**
 * Kravet svaret gjelder, med fristene `frister`. Et fristsvar uten kjent krav, eller med en frist
 * kravet ikke har, kan ikke leses (MM-U2).
 */
function kravetMedFristene(kravet: Krav | null | undefined, frister: string[]): Krav {
  if (!kravet) throw new Uforstaatt('fristsvaret gjelder et krav som ikke er kjent');
  const ider = new Set(innholdIFristen(kravet).frister.map((f) => f.id));
  const ukjent = frister.find((f) => !ider.has(f));
  if (ukjent !== undefined) throw new Uforstaatt(`kravet har ikke fristen ${ukjent}`);
  return kravet;
}

export const LINJEN_I_FRISTEN = {
  grunner: (svar, paaberopelse, kravet) => {
    const hindring = standpunktet(svar, 'hindring');
    const spesifisert = standpunktet(svar, 'spesifisering');
    const maatte = svar.standpunkter.flatMap((p) =>
      p.art === 'dager' && p.dagerMaatteForstaa !== undefined
        ? [{ frist: p.gjelder, dager: p.dagerMaatteForstaa }]
        : []
    );
    const medDager = maatte.flatMap(({ frist, dager: n }) => (n ? [{ frist, dager: n }] : []));
    const krav = () =>
      kravetMedFristene(
        kravet,
        maatte.map((m) => m.frist)
      );
    const maatteForstaa = svaretGjelderFristvarselet(svar)
      ? FRISTLINJENS_ORDLYD.spesifisertForSent
      : medDager.length
        ? FRISTLINJENS_ORDLYD.spesifisertForSentMedDager(
            medDager.map((m) => maatteForstaaForFristen(krav(), m.frist, m.dager))
          )
        : FRISTLINJENS_ORDLYD.spesifisertForSentUtenDager;
    return {
      // KA-U81: som brevteksten nevner linjen begge vilkårene.
      hindring: hindring?.oppfylt
        ? FRISTLINJENS_ORDLYD.medHindring(hindringenEtter(paaberopelse))
        : FRISTLINJENS_ORDLYD.utenHindring(hindringenEtter(paaberopelse)),
      // Bare fristene med dager, med fristens betegnelse som i brevteksten (#1931).
      spesifisering: spesifisert?.iTide ? FRISTLINJENS_ORDLYD.spesifisertITide : maatteForstaa,
    };
  },
  // Hvert ledd for dagene nevner fristen, også når kravet har én frist (#1943).
  ledd: (svar, v, kravet) => {
    // Eget varselsvar uten innsigelse eller med «ikke et svar» har ingen dagvirkning.
    if (svaretGjelderFristvarselet(svar))
      return svar.standpunkter.flatMap((p) => {
        const tekst =
          p.art === 'ikke_svar'
            ? FRISTLINJENS_ORDLYD.ikkeSvar
            : p.art === 'spesifisering' && p.iTide
              ? FRISTLINJENS_ORDLYD.spesifisertITide
              : p.art === 'rettidighet' && p.iTide
                ? p.hjemmel === '33.6.2'
                  ? FRISTLINJENS_ORDLYD.svarITide
                  : FRISTLINJENS_ORDLYD.varseletKomITide
                : null;
        return tekst ? [{ tekst, virkning: virkningen(v, p.id) }] : [];
      });
    const dagene = svar.standpunkter.filter((d) => d.art === 'dager');
    if (!dagene.length) return [];
    const krav = kravetMedFristene(
      kravet,
      dagene.map((d) => d.gjelder)
    );
    return dagene.flatMap((d, i) => {
      const rad = utregningIFristen(svar.utregning).frister[i]!;
      const frist = betegnelsen(fristenI(krav, d.gjelder));
      const tap = d.hvisTapt !== undefined && rad.innsigelser.find((p) => p.art === 'rettidighet');
      return [
        ...(tap
          ? [
              {
                tekst: FRISTLINJENS_ORDLYD.godkjent(frist, rad.godkjent_dager),
                virkning: virkningen(v, tap.id),
              },
            ]
          : []),
        {
          tekst:
            (rad.subsidiaert_resultat ?? rad.resultat) === 'avslaatt'
              ? FRISTLINJENS_ORDLYD.avslaatt(frist)
              : FRISTLINJENS_ORDLYD.godkjent(frist, d.vurdert),
          virkning: virkningen(v, d.id),
        },
      ];
    });
  },
} satisfies Sporslinje;

// ---------- Blanketten (#3163) ----------

const dagene = (antall: number): Blankettledd => ({
  art: 'dager',
  dager: antall,
  tekst: dager(antall),
});

/** Raden for fristene i kravet i sammendraget (BL-25), uten sum (KA-U74). */
const fristeneISammendraget = (
  frister: readonly { navn: string; dager: number }[],
  medNavn = true
): Blankettledd[] =>
  frister.flatMap((f, i) =>
    ledd(i === 0 ? '' : ', ', medNavn ? `${f.navn} ` : '', dagene(f.dager))
  );

/** VS-U163 punkt 2. Det korte brevet gjelder én kravversjon. */
export function fristhenvisningstekst(gjelder: string, til: VarselOmFristen[], j: Journalen) {
  return FRISTKRAVETS_ORDLYD.byggerOgsaaPaa(
    j.brevet(j.dokumentetTil(gjelder)),
    til.map((v) => j.varselIDokument(v).tekst)
  );
}

function brevetMedFristvarselet(v: VarselOmFristen, b: Blankettbygger) {
  return 'dokument' in v.henvisning ? b.t.j.varselIDokument(v) : b.brevetMed(v.id);
}

/** Alle tidligere varsler etter punkt 33.4 i kravversjonen (VS-U163 punkt 2). */
function varselsdelen(k: Krav, b: Blankettbygger): Blankettdel[] {
  const tidligere = innholdIFristen(k).viser_til.filter((v) => v.id !== k.id);
  if (!tidligere.length) return [];
  return [
    {
      gjelder: k.id,
      punkt: '33.4',
      overskrift: BLANKETT.varsel,
      ruter: tidligere.map((v) => {
        const vedlagt = 'dokument' in v.henvisning || varseletErVedlagt(v.id, b.t);
        return felt(ledd(...BLANKETT.varslet(brevetMedFristvarselet(v, b), vedlagt)));
      }),
    },
  ];
}

function foresporslerIDokument(
  svarerPaa: ReturnType<typeof innholdIFristen>['svarer_paa'],
  b: Blankettbygger
) {
  return svarerPaa
    .filter((h) => !b.t.j.dokumentMed(h.hendelse))
    .map((h) =>
      felt(ledd(...BLANKETT.iDokument(b.brevet(h.hendelse, h.element, { sendt: h.dato }))))
    );
}

/** Fristkravet i blankettform (eksempel 4, 10 og 12 A). */
function kravetsDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { frister, viser_til: til, svarer_paa: svarerPaa } = innholdIFristen(k);
  const { erstattet, trukket } = fristendringene(k, b.t.j);
  const varselet = varselsdelen(k, b);
  const varsler = til.some((v) => v.id === k.id) ? ledd(`${BLANKETT.varsler} `) : [];
  const krever = svarerPaa.length
    ? [...standpunktsledd(BLANKETT.kreverSomSvar), ...ledd(` ${BLANKETT.svarPaaForesporselen}`)]
    : standpunktsledd(varselet.length ? BLANKETT.kreverFoelgende : BLANKETT.krever);
  const somOmtalt = (f: FristIKravet): OmtaltFrist => ({
    navn: betegnelsen(f),
    medNummer: !!f.nummer,
  });
  return [
    ...varselet,
    {
      gjelder: k.id,
      punkt: 'frister',
      overskrift: BLANKETT.overskrift,
      ruter: [
        ...(k.erstatter ? [felt(b.erstatter(k))] : []),
        felt([...varsler, ...krever]),
        ...foresporslerIDokument(svarerPaa, b),
        {
          art: 'tabell',
          gjelder: 'frist',
          kolonner: [
            { overskrift: BLANKETT.kolonnene.frist },
            { overskrift: BLANKETT.kolonnene.krevd },
          ],
          rader: frister.map((f) => ({
            noekkel: f.id,
            celler: [{ tekst: ledd(betegnelsen(f)) }, { tekst: [dagene(f.dager)] }],
          })),
        },
        ...frister.flatMap((f) => {
          const siste = erstattet.get(f.id);
          return siste
            ? [
                felt(
                  ledd(
                    ...BLANKETT.erstattetFrist(
                      somOmtalt(f),
                      somOmtalt(siste.frist),
                      b.brevetMed(siste.krav.id)
                    )
                  )
                ),
              ]
            : [];
        }),
        ...trukket.map(({ frist, krav }) =>
          felt(
            ledd(...BLANKETT.trukketFrist(betegnelsen(frist), !!frist.nummer, b.brevetMed(krav.id)))
          )
        ),
        ...dageneBlir(frister, b.t.j.bestridt).map((x) => felt(ledd(endringsteksten(x, 'krav')))),
        ...b.heleBegrunnelsen(k.id, 'begrunnelse'),
      ],
      sammendrag: {
        krav: fristeneISammendraget(frister.map((f) => ({ navn: betegnelsen(f), dager: f.dager }))),
      },
    },
  ];
}

/** Varselet etter punkt 33.4, og forespørselen etter punkt 33.6.2 og begrunnelsen etter bokstav b. */
function utsagnetsDel(u: Utsagn, b: Blankettbygger): Blankettdel[] | null {
  if (u.art === 'varsel' && u.hjemmel === '33.4') {
    if (b.t.nytt.krav.length)
      throw new KanIkkeUttrykkes('et varsel i et brev fra løsningen står alene i brevet (VS-U15)');
    return [
      {
        gjelder: u.id,
        punkt: 'varsel',
        overskrift: BLANKETT.varsel,
        ruter: [felt(standpunktsledd(BLANKETT.varsler)), ...b.heleBegrunnelsen(u.id, 'varsel')],
      },
    ];
  }
  if (u.art === 'foresporsel') {
    const id = b.t.saken.gjeldendeKrav.frist;
    const frister = id ? innholdIFristen(b.t.j.krav(id)).frister : [];
    const { ber, utenGrunnlag, fristOgFoelge } = BLANKETT.foresporsel(b.t.sak);
    return [
      {
        gjelder: u.id,
        punkt: 'foresporselen',
        overskrift: BLANKETT.foresporselen,
        ruter: [
          felt(standpunktsledd(ber)),
          felt(ledd(u.gjelder)),
          ...frister.map((f) => felt(ledd(BLANKETT.alleredeKrevd(betegnelsen(f), f.dager)))),
          ...(frister.length ? [felt(ledd(BLANKETT.foerKravet))] : []),
          felt(ledd(utenGrunnlag)),
          felt(ledd(fristOgFoelge)),
          ...b.heleBegrunnelsen(u.id, 'foresporselen'),
        ],
      },
    ];
  }
  if (u.art === 'foresporselssvar')
    return [
      {
        gjelder: u.id,
        punkt: 'grunnlaget',
        overskrift: BLANKETT.grunnlaget,
        ruter: [
          felt([
            ...standpunktsledd(BLANKETT.grunnlagetMangler),
            ...ledd(BLANKETT.grunnlagetManglerEtter),
          ]),
          ...foresporslerIDokument(u.svarer_paa, b),
          ...b.heleBegrunnelsen(u.id, 'grunnlaget'),
        ],
      },
    ];
  return null;
}

/** Ett standpunkt i svaret, før det får plassen sin i brevet. */
interface Vilkaarsdel extends Delnavn {
  overskrift: string;
  tekst: Blankettledd[];
  ledetekst: string;
  tillegg: string;
  innsigelse?: Forutsetning;
  ubetinget: boolean;
}

/** Forutsetningen for delene etter innsigelsen i `del` (BL-27, LV-U107). */
const forutsetningen = (
  del: Delnavn,
  innsigelse: keyof typeof BLANKETT.forutsetninger
): Forutsetning => ({ del, ...BLANKETT.forutsetninger[innsigelse] });

/** VS-U146 nr. 13. Et felles standpunkt kan gjenta en tidligere innsigelse for bare
 * noen av forespørslene. Vis til det første brevet for hver av dem. */
function omForesporslene(
  p: StandpunktIArt['rettidighet'],
  b: Blankettbygger,
  forSeg: boolean
): Blankettledd[] {
  const grupper = new Map<string | undefined | null, Foresporselshenvisning[]>();
  for (const h of p.foresporsler!) {
    const foer = innsigelsenFoer({ ...p, foresporsler: [h] }, b.t)?.dokument;
    // Ikke bekreft et svar når TE ikke uttrykkelig har knyttet brevet til forespørselen.
    const gruppeId =
      p.iTide && !foer && (forSeg || svareneTil(b.t.j.foresporsler, [h]).has(null)) ? null : foer;
    const gruppe = grupper.get(gruppeId) ?? [];
    gruppe.push(h);
    grupper.set(gruppeId, gruppe);
  }
  return [...grupper].flatMap(([foer, foresporsler], i) => {
    const brev = foresporsler.map((h) => b.brevet(h.hendelse, h.element, { sendt: h.dato }));
    const tekst =
      foer === null
        ? standpunktsledd(...BLANKETT.ingenInnsigelseMotSvaret(brev))
        : b.rettidigheten({ ...p, foresporsler }, BLANKETT.omSvaret(brev, p.mener === 'mangler'));
    return [...(i ? ledd(' ') : []), ...(tekst ?? [])];
  });
}

/** VS-U169. Den første tapsgrunnen som gjelder fristen, angir det felles tallet. */
function foelgenAvTap(s: Svar, p: Standpunkt, krav: Krav): Blankettledd[] {
  const dagstandpunkter = s.standpunkter.filter((d) => d.art === 'dager');
  const rader = utregningIFristen(s.utregning).frister;
  if (dagstandpunkter.every((d) => d.hvisTapt === undefined && !d.gjelderIkke?.length))
    return ledd(BLANKETT.kravetErTapt);
  return rader.flatMap((r) => {
    const navn = betegnelsen(fristenI(krav, r.gjelder));
    const tap = r.innsigelser.filter((x) => x.art === 'rettidighet');
    if (!tap.some((x) => x.id === p.id)) return ledd(BLANKETT.unntak(navn));
    if (tap[0]!.id !== p.id) return [];
    if (r.taptUtenTall) return ledd(BLANKETT.taptForFristen(navn));
    return ledd(
      ...BLANKETT.vedTap(
        navn,
        tap.map((x) => x.hjemmel),
        dagene(r.godkjent_dager)
      )
    );
  });
}

/** LV-U124. Brevet gjengir utfallet som godtas og bare innsigelsene for den enkelte fristen. */
export function godtakelsenIFristen(
  svar: Svar,
  utfall: Extract<Kravsutfall, { poster: unknown }>,
  j: Journalen
): string[] {
  const krav = j.kravVedSvaret(svar);
  const rader = utregningIFristen(svar.utregning).frister;
  return utfall.poster.map((post, i) => {
    const navn = betegnelsen(fristenI(krav, post.gjelder));
    const { innsigelser, taptUtenTall } = rader[i]!;
    if (!('dager' in post.godtatt) || post.godtatt.dager === undefined)
      throw new KanIkkeUttrykkes('godtakelsen mangler dagene for fristen');
    return [
      taptUtenTall
        ? FRISTSVARETS_ORDLYD.tapt(navn)
        : FRISTSVARETS_ORDLYD.godtatt(navn, post.godtatt.dager),
      ...innsigelser.map((x) => {
        if (x.art === 'rettidighet')
          return BREVTEKSTENS_ORDLYD.aksept.innsigelsen(x.hjemmel, x.mener ?? 'for_sent', []);
        return x.art === 'hindring'
          ? FRISTSVARETS_ORDLYD.godtattHindring
          : FRISTSVARETS_ORDLYD.godtattBegrensning;
      }),
    ].join(' ');
  });
}

/** Standpunktet til varselet etter punkt 33.4 eller svaret på forespørselen etter punkt 33.6.2. */
function omRettidigheten(
  s: Svar,
  p: StandpunktIArt['rettidighet'],
  b: Blankettbygger
): Vilkaarsdel[] {
  const { j } = b.t;
  const erVarselet = p.hjemmel === '33.4';
  if (!erVarselet && p.hjemmel !== '33.6.2')
    throw new KanIkkeUttrykkes(`fristsvaret har et standpunkt etter punkt ${p.hjemmel}`);
  const til =
    erVarselet && !svaretGjelderFristvarselet(s)
      ? innholdIFristen(j.kravVedSvaret(s)).viser_til
      : undefined;
  const standpunktet = erVarselet
    ? b.rettidigheten(
        p,
        BLANKETT.omVarselet(
          til?.map((v) => brevetMedFristvarselet(v, b)) ?? [b.brevetMed(p.gjelder)]
        )
      )
    : omForesporslene(p, b, svaretGjelderFristvarselet(s));
  if (!standpunktet?.length) return [];
  const del = { gjelder: s.id, punkt: p.hjemmel };
  const kravet = b.kravetSvaretIkkeGjelder(s);
  const foelgen = p.iTide
    ? []
    : kravet
      ? ledd(...BLANKETT.varseletGirIkkeKrav(kravet))
      : svaretGjelderFristvarselet(s)
        ? ledd(BLANKETT.kravetErTapt)
        : foelgenAvTap(s, p, j.kravVedSvaret(s));
  return [
    {
      ...del,
      overskrift: erVarselet ? BLANKETT.varsel : BLANKETT.svaretPaaForesporselen,
      ledetekst: erVarselet ? BLANKETT.varselet : BLANKETT.svaret,
      tillegg: bestemmelsen(p.hjemmel),
      tekst: [...standpunktet, ...foelgen],
      ...(p.iTide
        ? {}
        : {
            innsigelse: forutsetningen(
              del,
              p.mener === 'mangler'
                ? erVarselet
                  ? 'manglendeVarsel'
                  : 'manglendeSvar'
                : erVarselet
                  ? '33.4'
                  : '33.6.2'
            ),
          }),
      ubetinget: erUbetinget(s, p),
    },
  ];
}

/** Ingen innsigelse i svaret rammer standpunktet (OV-U32, LV-U107). */
const erUbetinget = (s: Svar, p: Standpunkt): boolean =>
  virkningen(virkningeneISvaret(s), p.id) === 'uten_virkning';

/** Standpunktene som gjelder hele kravet, i rekkefølgen i svaret (VS-U88 punkt 16). */
function vilkaarene(s: Svar, b: Blankettbygger): Vilkaarsdel[] {
  return s.standpunkter.flatMap((p): Vilkaarsdel[] => {
    const ubetinget = erUbetinget(s, p);
    switch (p.art) {
      case 'rettidighet':
        return omRettidigheten(s, p, b);
      case 'ikke_svar':
        return [
          {
            gjelder: s.id,
            punkt: p.hjemmel,
            overskrift: BLANKETT.svaretPaaForesporselen,
            ledetekst: BLANKETT.svaret,
            tillegg: bestemmelsen(p.hjemmel),
            tekst: [...svareneTil(b.t.j.foresporsler, p.foresporsler)].flatMap((id, i) =>
              id
                ? [
                    ...(i ? ledd(' ') : []),
                    ...standpunktsledd(...BLANKETT.ikkeSvar(b.brevetMed(id))),
                  ]
                : []
            ),
            ubetinget,
          },
        ];
      case 'hindring': {
        const { j } = b.t;
        const del = { gjelder: s.id, punkt: 'hindring' };
        return [
          {
            ...del,
            overskrift: BLANKETT.vilkaar,
            ledetekst: BLANKETT.aarsakssammenheng,
            tillegg: bestemmelsen(hindringenEtter(s.paaberopelse ? j.krav(s.paaberopelse) : null)),
            tekst: p.oppfylt
              ? standpunktsledd(BLANKETT.medHindring)
              : [...standpunktsledd(BLANKETT.utenHindring), ...ledd(BLANKETT.avslaarKravet)],
            ...(p.oppfylt ? {} : { innsigelse: forutsetningen(del, 'hindring') }),
            ubetinget,
          },
        ];
      }
      case 'spesifisering': {
        if (utelates(p, b.t)) return [];
        const foer = b.innsigelsen(p);
        return [
          {
            gjelder: s.id,
            punkt: 'spesifisering',
            overskrift: BLANKETT.kravetOmDager,
            ledetekst: BLANKETT.kravetOmDager,
            tillegg: bestemmelsen(p.hjemmel),
            tekst: p.iTide
              ? foer
                ? standpunktsledd(...BLANKETT.girOppInnsigelsen(foer))
                : standpunktsledd(BLANKETT.ingenInnsigelseMotDagene)
              : [
                  ...standpunktsledd(...BLANKETT.dageneForSent(foer)),
                  ...ledd(BLANKETT.maatteForstaa),
                  ...s.standpunkter.flatMap((d) =>
                    d.art === 'dager' && d.gjelderIkke?.includes('33.6.1')
                      ? ledd(
                          BLANKETT.unntak(betegnelsen(fristenI(b.t.j.krav(s.gjelder), d.gjelder)))
                        )
                      : []
                  ),
                ],
            ubetinget,
          },
        ];
      }
      default:
        return [];
    }
  });
}

/** Dagene for én frist: de byggherren måtte forstå, og de byggherren godkjenner ellers. */
interface Fristsvar {
  id: string;
  navn: string;
  krevd: number;
  maatteForstaa: number | null;
  godkjent: number;
}

/** Tallene hvis tapsinnsigelsene ikke fører frem. Tapstallet står ved innsigelsen. */
function fristsvarene(s: Svar, krav: Krav): Fristsvar[] {
  return s.standpunkter.flatMap((p) => {
    if (p.art !== 'dager') return [];
    const f = fristenI(krav, p.gjelder);
    return [
      {
        id: f.id,
        navn: betegnelsen(f),
        krevd: f.dager,
        maatteForstaa: p.dagerMaatteForstaa ?? null,
        godkjent: p.vurdert,
      },
    ];
  });
}

/** Vilkårene i en fotnote, med delen hvert av dem står i (BL-27). */
const vilkaareneMedDel = (vilkaar: readonly Forutsetning[], b: Blankettbygger): Blankettledd[] =>
  vilkaar.flatMap((v, i) =>
    ledd(`${skillet(i, vilkaar.length)}${v.hvis} (del `, b.delen(v.del), ')')
  );

/**
 * Tabellen når svaret gjelder flere frister (BL-5): én svarkolonne, og en til når byggherren har
 * oppgitt et annet tall hvis kravet om antall dager kom i tide. Gjelder det bare én av fristene, står
 * tallet i en fotnote. `vilkaar` er innsigelsene som må falle bort for at svaret skal gjelde.
 */
function fristtabellen(
  frister: readonly Fristsvar[],
  vilkaar: readonly Forutsetning[],
  spesifiseringen: Forutsetning,
  b: Blankettbygger
): Extract<Blankettdel['ruter'][number], { art: 'tabell' }> {
  const forSent = frister.some((f) => f.maatteForstaa !== null);
  const ulike = frister.filter((f) => f.maatteForstaa !== null && f.maatteForstaa !== f.godkjent);
  const iFotnoten = forSent && ulike.length === 1 ? ulike[0]! : null;
  const medNote = forSent || vilkaar.length > 1;
  const foerste = vilkaar.length
    ? medNote
      ? { overskrift: BLANKETT.subsidiaert, merke: '*', vilkaar: 'fotnoten' as const }
      : { overskrift: stor(b.hvis(vilkaar)), vilkaar: 'overskriften' as const }
    : { overskrift: BLANKETT.godkjent, ...(medNote ? { merke: '*' } : {}) };
  const andre = vilkaar.length
    ? { overskrift: BLANKETT.subsidiaert, merke: '**', vilkaar: 'fotnoten' as const }
    : { overskrift: stor(b.hvis([spesifiseringen])), vilkaar: 'overskriften' as const };
  const egenKolonne = forSent && !iFotnoten;
  const fotnoter = [
    ...(medNote
      ? [
          {
            merke: '*',
            tekst: vilkaar.length
              ? ledd(
                  BLANKETT.hvis,
                  ...vilkaareneMedDel(vilkaar, b),
                  forSent ? BLANKETT.medBegrensningen : '',
                  '.'
                )
              : ledd(BLANKETT.maatteForstaaINoten),
          },
        ]
      : []),
    ...(egenKolonne && vilkaar.length
      ? [
          {
            merke: '**',
            tekst: ledd(BLANKETT.hvisITillegg, ...vilkaareneMedDel([spesifiseringen], b), '.'),
          },
        ]
      : []),
    ...(iFotnoten
      ? [
          {
            merke: '**',
            tekst: ledd(
              ...BLANKETT.hvisDageneITide(
                dagene(iFotnoten.godkjent),
                vilkaar.length > 0,
                b.delen(spesifiseringen.del),
                frister.length - 1
              )
            ),
          },
        ]
      : []),
  ];
  return {
    art: 'tabell',
    gjelder: 'frist',
    kolonner: [
      { overskrift: BLANKETT.kolonnene.frist },
      { overskrift: BLANKETT.kolonnene.krevd },
      foerste,
      ...(egenKolonne ? [andre] : []),
    ],
    rader: frister.map((f) => ({
      noekkel: f.id,
      celler: [
        { tekst: ledd(f.navn) },
        { tekst: [dagene(f.krevd)] },
        {
          tekst: [dagene(f.maatteForstaa ?? f.godkjent)],
          ...(f === iFotnoten ? { merke: '**' } : {}),
        },
        ...(egenKolonne ? [{ tekst: [dagene(f.godkjent)] }] : []),
      ],
    })),
    ...(fotnoter.length ? { fotnoter } : {}),
  };
}

/** Raden når svaret gjelder én frist, med tallene og vilkårene for dem (eksempel 5, BL-22). */
function fristraden(
  s: Svar,
  f: Fristsvar,
  vilkaar: readonly Forutsetning[],
  spesifiseringen: Forutsetning,
  b: Blankettbygger
): Extract<Blankettdel['ruter'][number], { art: 'post' }> {
  const tallrad = (antall: number, under: readonly Forutsetning[]): Blankettradrute => ({
    art: 'tallrad',
    ledetekst: BLANKETT.godkjentForlengelse,
    ...(under.length ? { vilkaar: b.hvis(under) } : {}),
    verdi: [dagene(antall)],
  });
  return {
    art: 'post',
    gjelder: 'frist',
    rad: {
      noekkel: f.id,
      celler: [
        { tekst: ledd(f.navn) },
        { ledetekst: BLANKETT.kolonnene.krevd, tekst: [dagene(f.krevd)] },
      ],
      ruter: [
        ...(f.maatteForstaa === null ? [] : [tallrad(f.maatteForstaa, vilkaar)]),
        tallrad(f.godkjent, f.maatteForstaa === null ? vilkaar : [...vilkaar, spesifiseringen]),
        ...b.begrunnelse(s.id, f.id),
      ],
    },
  };
}

/** Raden for fristen i sammendraget (BL-11), med begge tallene og vilkårene (LV-U108). */
function svaretISammendraget(
  frister: readonly Fristsvar[],
  vilkaar: readonly Forutsetning[],
  b: Blankettbygger
): Blankettledd[] {
  const medNavn = frister.length > 1;
  const tallene = (dagerFor: (f: Fristsvar) => number) =>
    fristeneISammendraget(
      frister.map((f) => ({ navn: f.navn, dager: dagerFor(f) })),
      medNavn
    );
  const forSent = frister.some((f) => f.maatteForstaa !== null);
  return ledd(
    ...tallene((f) => f.maatteForstaa ?? f.godkjent),
    vilkaar.length ? ` ${b.hvis(vilkaar)}` : '',
    ...(forSent
      ? [
          `. ${vilkaar.length ? BLANKETT.oevrigeITilleggISammendraget : BLANKETT.oevrigeISammendraget}`,
          ...tallene((f) => f.godkjent),
        ]
      : [])
  );
}

/** Hva svaret prinsipalt gjør dagene i den bestridte posten til (EO-U73). Tomt når dagene er ukjent. */
function dageneISvaret(s: Svar, krav: Krav, j: Journalen): string[] {
  const { staar, endringer } = dageneEtterSvaret(dagsvarene(krav, s), j.bestridt);
  return [...endringer.map((x) => endringsteksten(x, 'svar')), ...staarSomFoer(staar)];
}

/** Standpunktet i `v` med begrunnelsen. */
const utenOverskrift = (s: Svar, v: Vilkaarsdel, b: Blankettbygger): Blankettdel => ({
  gjelder: v.gjelder,
  punkt: v.punkt,
  ruter: [felt(v.tekst, v.ledetekst, v.tillegg), ...b.begrunnelse(s.id, v.punkt)],
  ...(v.innsigelse ? { innsigelse: v.innsigelse } : {}),
  ...(v.ubetinget ? { ubetinget: true as const } : {}),
});

const delen = (s: Svar, v: Vilkaarsdel, b: Blankettbygger): Blankettdel => ({
  ...utenOverskrift(s, v, b),
  overskrift: v.overskrift,
});

/**
 * Delene til og med den siste innsigelsen, der hver del sier hvilke innsigelser foran den som ikke må
 * føre frem (LV-U107). For delene etter den står forutsetningen i `frosset/blankett.ts`. Svarer brevet
 * på mer enn fristen, står forutsetningen fra forholdet samlet der.
 */
function medForutsetningeneForan(
  deler: readonly Blankettdel[],
  b: Blankettbygger,
  fraForholdet: readonly Forutsetning[] = b.forholdet
): Blankettdel[] {
  const siste = deler.map((d) => d.innsigelse !== undefined).lastIndexOf(true);
  const alene = b.t.nytt.svar.length === 1;
  return deler.map((d, i) => {
    const foran = deler.slice(0, i).flatMap((x) => x.innsigelse ?? []);
    const vilkaar = [...fraForholdet, ...foran];
    if (i > siste || !vilkaar.length || (!alene && !foran.length)) return d;
    return { ...d, ruter: [b.forutsetning([d], vilkaar), ...d.ruter] };
  });
}

/** Svaret bare på varselet etter punkt 33.4 (VS-U96 punkt 32 og 39). */
function svaretPaaVarselet(s: Svar, b: Blankettbygger): Blankettdel[] {
  const bare = s.bareVarselet ? [felt(ledd(...BLANKETT.bareVarselet(b.brevetMed(s.gjelder))))] : [];
  const deler = vilkaarene(s, b).map(
    (v): Blankettdel => ({
      ...delen(s, v, b),
      sammendrag: {
        krav: ledd(v.punkt === '33.4' ? BLANKETT.varseletISammendraget : v.overskrift),
        svar: v.tekst,
      },
    })
  );
  return medForutsetningeneForan(deler, b).map((d) => ({ ...d, ruter: [...bare, ...d.ruter] }));
}

/**
 * Svaret på fristkravet i blankettform (eksempel 4, 5 og 11): standpunktene ingen innsigelse rammer,
 * innsigelsene mot hele kravet, vilkårene og dagene. Med én frist står vilkårene sammen med dagene
 * når byggherren ikke har noen innsigelse der.
 */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j } = b.t;
  if (erSvarPaaVarselet(s, j)) return svaretPaaVarselet(s, b);
  const frister = fristsvarene(s, j.krav(s.gjelder));
  const standpunktene = vilkaarene(s, b);
  // VS-U169. Vilkåret fra forholdet står samlet ved svaret på forholdet.
  const vilkaar = standpunktene.flatMap((v) => v.innsigelse ?? []);
  const erFoerst = (v: Vilkaarsdel) =>
    (b.forholdet.length > 0 || vilkaar.length > 0) && v.ubetinget;
  const foerst = standpunktene.filter(erFoerst).map((v) => delen(s, v, b));
  const resten = standpunktene.filter((v) => !erFoerst(v));
  const iVilkaarene = (v: Vilkaarsdel) =>
    (v.punkt === 'hindring' && !v.innsigelse) || v.punkt === 'spesifisering';
  const innledende = resten.filter((v) => !iVilkaarene(v)).map((v) => delen(s, v, b));

  const forSent = frister.some((f) => f.maatteForstaa !== null);
  const eneste = frister.length === 1 ? frister[0] : undefined;
  const iBrevet = resten.filter(iVilkaarene);
  const dagtall = s.standpunkter.some(
    (p) => p.art === 'dager' && (p.hvisTapt !== undefined || p.gjelderIkke)
  )
    ? ledd(
        ...utregningIFristen(s.utregning).frister.flatMap((r, i) => {
          return ledd(
            i ? ', ' : '',
            frister.length > 1 ? `${frister[i]!.navn} ` : '',
            r.taptUtenTall ? BLANKETT.tapt : dagene(r.godkjent_dager)
          );
        })
      )
    : svaretISammendraget(frister, vilkaar, b);
  const sammendrag = {
    krav: fristeneISammendraget(frister.map((f) => ({ navn: f.navn, dager: f.krevd }))),
    svar: b.forholdet.length
      ? ledd(BLANKETT.paaVilkaarene, b.delen(b.forholdet[0]!.del), ': ', ...dagtall)
      : dagtall,
  };
  // Overskriften «Fristforlengelse» og raden i sammendraget står på den første delen under den.
  const sammen = !!eneste && !forSent && iBrevet.length > 0;
  const fristdelen = { overskrift: BLANKETT.overskrift, sammendrag };
  const vilkaarsdelene = iBrevet.map((v, i): Blankettdel => {
    const d = utenOverskrift(s, v, b);
    if (i > 0) return d;
    if (sammen) return { ...d, ...fristdelen };
    return { ...d, overskrift: iBrevet.length > 1 ? BLANKETT.vilkaar : v.overskrift };
  });
  const spesifiseringen = forutsetningen(
    { gjelder: s.id, punkt: 'spesifisering' },
    'spesifisering'
  );
  const dagsdelen: Blankettdel = {
    gjelder: s.id,
    punkt: eneste?.id ?? 'frister',
    ...(sammen ? {} : fristdelen),
    ruter: eneste
      ? [fristraden(s, eneste, vilkaar, spesifiseringen, b)]
      : [
          fristtabellen(frister, vilkaar, spesifiseringen, b),
          ...b.begrunnelser(
            s.id,
            frister.map((f) => ({ noekkel: f.id, navn: f.navn }))
          ),
        ],
  };
  dagsdelen.ruter.push(...dageneISvaret(s, j.krav(s.gjelder), j).map((x) => felt(ledd(x))));
  return [...foerst, ...medForutsetningeneForan(innledende, b, []), ...vilkaarsdelene, dagsdelen];
}
