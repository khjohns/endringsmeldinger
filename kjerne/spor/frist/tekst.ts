import {
  erSvarPaaVarselet,
  KanIkkeUttrykkes,
  tidligere,
  type Journalen,
  type Kravsporsbrevtekst,
  type Tema,
  utelates,
  varseletErVedlagt,
  type StandpunktIArt,
  omtaltI,
  trukketBestridelse,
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

import {
  endringsteksten,
  posteneMedEndringsordren,
  staarSomFoer,
} from '../../frosset/oppgjoerstekst.ts';
import {
  bestridtAvFristen,
  bestridtAvKravet,
  dageneBlir,
  dageneEtterSvaret,
  dageneFristenHar,
  dageneSomStaar,
  dageneUtenEndring,
  gjelderFristen,
  ikkeLengerIFristkravet,
  kravetGjelder,
  posteneMaaNevnes,
  somStaar,
} from '../../utledning/oppgjoeret.ts';
import { svareneTil } from '../../utledning/foresporsler.ts';
import { FORHOLDET, hindringenEtter } from '../../frosset/tekst.ts';
import { bestemmelsen } from '../../format/blanketten.ts';
import {
  betegnelsen,
  dagsvarene,
  rammerFristen,
  vilkaarMedFrister,
  fristnoekkel,
  innholdIFristen,
  utregningIFristen,
  svaretGjelderFristvarselet,
  type FristIKravet,
} from './format.ts';
import type {
  BestridtUtsagn,
  Blankettledd,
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
  fristenISetningen,
  fristMedDager,
  FRISTKRAVETS_ORDLYD,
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

// ---------- Blanketten (#3163) ----------

const dagene = (antall: number): Blankettledd => ({
  art: 'dager',
  dager: antall,
  tekst: dager(antall),
});

/** Raden for fristene i kravet i sammendraget (BL-25), uten sum (KA-U74). */
const fristeneISammendraget = (
  frister: readonly { navn: string; dager: number }[]
): Blankettledd[] => frister.flatMap((f, i) => ledd(i ? ', ' : '', `${f.navn} `, dagene(f.dager)));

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

const somOmtalt = (f: Pick<FristIKravet, 'nummer' | 'navn'>): OmtaltFrist => ({
  navn: betegnelsen(f),
  medNummer: !!f.nummer,
});

/** Fristen i en post i endringsordren, inne i en setning. */
export const fristenIPosten = (f: Pick<FristIKravet, 'nummer' | 'navn'>): string =>
  fristenISetningen(somOmtalt(f));

/** Fristkravet i blankettform (eksempel 4, 10 og 12 A). */
function kravetsDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { frister, viser_til: til, svarer_paa: svarerPaa } = innholdIFristen(k);
  const { erstattet, trukket } = fristendringene(k, b.t.j);
  const varselet = varselsdelen(k, b);
  const varsler = til.some((v) => v.id === k.id) ? ledd(`${BLANKETT.varsler} `) : [];
  const krever = svarerPaa.length
    ? [...standpunktsledd(BLANKETT.kreverSomSvar), ...ledd(` ${BLANKETT.svarPaaForesporselen}`)]
    : standpunktsledd(varselet.length ? BLANKETT.kreverFoelgende : BLANKETT.krever);
  const staar = dageneSomStaar(b.t.j.bestridt);
  const endringer = dageneBlir(frister, b.t.j.bestridt);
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
        ...trukket.map(({ frist, krav }) => {
          return felt(
            ledd(
              ...BLANKETT.trukketFrist(betegnelsen(frist), !!frist.nummer, b.brevetMed(krav.id)),
              ...(staar.has(fristnoekkel(frist)) ? [BLANKETT.trekketOgEndringsordren] : [])
            )
          );
        }),
        ...posteneKravetGjelder(k, b),
        ...endringene(
          endringer,
          'krav',
          k,
          b.t.j,
          b.t.saken.omtalteUtsagn?.endringsordre ?? null
        ).map((x) => felt(ledd(x))),
        ...fristeneSomStaar(dageneUtenEndring(b.t.saken.bestridtOmFristen ?? [], endringer)),
        ...b.heleBegrunnelsen(k.id, 'begrunnelse'),
      ],
      sammendrag: {
        krav: fristeneISammendraget(frister.map((f) => ({ navn: betegnelsen(f), dager: f.dager }))),
      },
    },
  ];
}

/** Fristene i postene som er bestridt, og som det ikke er krevd noe for (EO-U84). */
const fristeneSomStaar = (uendret: ReturnType<typeof dageneUtenEndring>): Blankettdel['ruter'] =>
  uendret.length
    ? [
        felt(
          ledd(
            BLANKETT.staarUendret(
              uendret.map((x) => ({
                poster: posteneMedEndringsordren(x.staar),
                flere: x.staar.length > 1,
                frist: betegnelsen(x.frist),
                dager: x.blir,
              }))
            )
          )
        ),
      ]
    : [];

/**
 * EO-U96: utsagnene kravet og fristene gjelder, når det ikke er klart av postene (`kravetGjelder`). Har brevet trukket kravet for eller bestridelsen
 * av en annen post med den samme fristen, kommer dagene i den i tillegg.
 */
function posteneKravetGjelder(k: Krav, b: Blankettbygger): Blankettdel['ruter'] {
  const bestridt = b.t.j.bestridt;
  const { kravet, fristene: uklare } = kravetGjelder(bestridt, k);
  if (!kravet && !uklare.length) return [];
  const { omtalt, endringsordre } = omtaltI(b.t.saken);
  const navnene = (utsagn: readonly BestridtUtsagn[]) => utsagn.map((x) => omtalt(x.id).navn);
  const fristene = new Set(innholdIFristen(k).frister.map(fristnoekkel));
  const forrige = k.erstatter ? b.t.j.krav(k.erstatter) : null;
  const ikkeLengerMed = ikkeLengerIFristkravet(bestridt, k, forrige);
  const sammeFrist = bestridtAvKravet(bestridt, { spor: 'frist' })
    .filter((x) => ikkeLengerMed.includes(x) || trukketBestridelse(b.t.nytt).includes(x.id))
    .filter((x) => [...dageneSomStaar([x]).keys()].some((f) => fristene.has(f)));
  // En frist som er ute av kravet, har sin egen setning. Et avslag uten en post bak har ingen frist.
  const ogsaaKravet = navnene(
    ikkeLengerMed.filter((x) => sammeFrist.includes(x) || !dageneSomStaar([x]).size)
  );
  const setningene = [
    ...(kravet ? [BLANKETT.gjelderUtsagnene(navnene(kravet), endringsordre)] : []),
    ...uklare.map((f) =>
      BLANKETT.fristenGjelder(somOmtalt(f), navnene(bestridtAvFristen(bestridt, f)), endringsordre)
    ),
    ...(ogsaaKravet.length ? [BLANKETT.trekkerKravetFor(ogsaaKravet)] : []),
    ...(sammeFrist.length ? [BLANKETT.kommerITillegg(navnene(sammeFrist))] : []),
  ];
  return [felt(ledd(setningene.join(' ')))];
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
        overskrift: b.varseloverskrift(u.id, BLANKETT.varsel),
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
          ...BLANKETT.alleredeKrevd(
            frister.map((f) => ({ navn: betegnelsen(f), dager: f.dager }))
          ).map((t) => felt(ledd(t))),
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
  innsigelse?: Forutsetning & { id: string };
  foran: ReturnType<typeof vilkaarMedFrister>;
}

/** Forutsetningen for delene etter innsigelsen i `del` (BL-27, LV-U107). */
const forutsetningen = (
  del: Delnavn,
  innsigelse: keyof typeof BLANKETT.forutsetninger
): Forutsetning => ({ del, ...BLANKETT.forutsetninger[innsigelse] });

function omForesporslene(p: StandpunktIArt['rettidighet'], b: Blankettbygger) {
  if (utelates(p, b.t)) return [];
  const brev = p.foresporsler!.map((h) => b.brevet(h.hendelse, h.element, { sendt: h.dato }));
  return p.iTide
    ? standpunktsledd(...BLANKETT.ingenInnsigelseMotSvaret(brev))
    : b.rettidigheten(p, BLANKETT.omSvaret(brev, p.mener === 'mangler'));
}

function omFristvarslene(
  s: Svar,
  p: StandpunktIArt['rettidighet'],
  b: Blankettbygger
): Blankettledd[] | null {
  const { j } = b.t;
  const alene = svaretGjelderFristvarselet(s);
  const varsler = alene ? null : innholdIFristen(j.kravVedSvaret(s)).viser_til;
  const omAlle = BLANKETT.omVarselet(
    varsler?.map((v) => brevetMedFristvarselet(v, b)) ?? [b.brevetMed(p.gjelder)]
  );
  return b.rettidigheten(p, omAlle);
}

/** VS-U169. Den første tapsgrunnen som gjelder fristen, angir det felles tallet. */
function foelgenAvTap(s: Svar, p: Standpunkt, krav: Krav): Blankettledd[] {
  const rader = utregningIFristen(s.utregning).frister;
  if (rader.every((r) => r.taptUtenTall && rammerFristen(r, p))) return ledd(BLANKETT.kravetErTapt);
  return rader.flatMap((r) => {
    const navn = betegnelsen(fristenI(krav, r.gjelder));
    const tap = r.innsigelser.filter((x) => x.art === 'rettidighet');
    if (!rammerFristen(r, p)) return ledd(BLANKETT.unntak(navn));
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

/** Postene fristen gjelder, med dagene de har for den, til sammen. `null` når ingen av dem har fristen. */
function dageneSomStaarFor(frist: FristIKravet, bestridt: readonly BestridtUtsagn[]) {
  const poster = somStaar(bestridtAvFristen(bestridt, frist)).filter((p) =>
    gjelderFristen(p, frist)
  );
  return poster.length
    ? {
        poster: posteneMedEndringsordren(poster),
        flere: poster.length > 1,
        dager: dageneFristenHar(frist, bestridt)!,
      }
    : null;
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
    const frist = fristenI(krav, post.gjelder);
    const navn = betegnelsen(frist);
    const { innsigelser, taptUtenTall, resultat } = rader[i]!;
    if (!('dager' in post.godtatt) || post.godtatt.dager === undefined)
      throw new KanIkkeUttrykkes('godtakelsen mangler dagene for fristen');
    return [
      taptUtenTall
        ? FRISTSVARETS_ORDLYD.tapt(navn)
        : j.bestridt.length && resultat === 'avslaatt'
          ? FRISTSVARETS_ORDLYD.godtattAvslag(navn, dageneSomStaarFor(frist, j.bestridt))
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
  b: Blankettbygger,
  foran: Vilkaarsdel['foran']
): Vilkaarsdel[] {
  const { j } = b.t;
  const erVarselet = p.hjemmel === '33.4';
  if (!erVarselet && p.hjemmel !== '33.6.2')
    throw new KanIkkeUttrykkes(`fristsvaret har et standpunkt etter punkt ${p.hjemmel}`);
  const standpunktet = erVarselet ? omFristvarslene(s, p, b) : omForesporslene(p, b);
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
            innsigelse: {
              id: p.id,
              ...forutsetningen(
                del,
                p.mener === 'mangler'
                  ? erVarselet
                    ? 'manglendeVarsel'
                    : 'manglendeSvar'
                  : erVarselet
                    ? '33.4'
                    : '33.6.2'
              ),
            },
          }),
      foran,
    },
  ];
}

/** Standpunktene som gjelder hele kravet, i rekkefølgen i svaret (VS-U88 punkt 16). */
function vilkaarene(s: Svar, b: Blankettbygger): Vilkaarsdel[] {
  return s.standpunkter.flatMap((p): Vilkaarsdel[] => {
    if (p.art === 'dager') return [];
    const foran = vilkaarMedFrister(s.standpunkter, p, b.forholdet.length > 0);
    switch (p.art) {
      case 'rettidighet':
        return omRettidigheten(s, p, b, foran);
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
            foran,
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
            ...(p.oppfylt ? {} : { innsigelse: { id: p.id, ...forutsetningen(del, 'hindring') } }),
            foran,
          },
        ];
      }
      case 'spesifisering': {
        if (utelates(p, b.t)) return [];
        const rader = utregningIFristen(s.utregning).frister ?? [];
        const unntatt = rader.filter((r) => !rammerFristen(r, p));
        return [
          {
            gjelder: s.id,
            punkt: 'spesifisering',
            overskrift: BLANKETT.kravetOmDager,
            ledetekst: BLANKETT.kravetOmDager,
            tillegg: bestemmelsen(p.hjemmel),
            tekst: p.iTide
              ? standpunktsledd(BLANKETT.ingenInnsigelseMotDagene)
              : [
                  ...standpunktsledd(...BLANKETT.dageneForSent),
                  ...(!rader.length || unntatt.length < rader.length
                    ? ledd(BLANKETT.maatteForstaa)
                    : []),
                  ...unntatt.flatMap((r) =>
                    ledd(BLANKETT.unntak(betegnelsen(fristenI(b.t.j.krav(s.gjelder), r.gjelder))))
                  ),
                ],
            foran,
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
  tap: { dager: number | null; hvis: string } | null;
  maatteForstaa: number | null;
  godkjent: number;
  vilkaar: Forutsetning[];
}

/** Brevet bruker de samme alternativene som utregningen, i kravets rekkefølge. */
function fristsvarene(s: Svar, krav: Krav, deler: Vilkaarsdel[]): Fristsvar[] {
  return utregningIFristen(s.utregning).frister.map((r) => {
    const f = fristenI(krav, r.gjelder);
    const tap = r.alternativer.find((a) => a.ved === 'tap');
    return {
      id: f.id,
      navn: betegnelsen(f),
      krevd: f.dager,
      tap: tap
        ? {
            dager: r.taptUtenTall ? null : tap.dager,
            hvis: BLANKETT.hvisTap(
              r.innsigelser.filter((x) => x.art === 'rettidighet').map((x) => x.hjemmel)
            ),
          }
        : null,
      maatteForstaa: r.alternativer.find((a) => a.ved === 'begrensning')?.dager ?? null,
      godkjent: r.alternativer.find((a) => a.ved === 'ellers')!.dager,
      vilkaar: deler.flatMap(({ innsigelse }) =>
        innsigelse && r.innsigelser.some((x) => x.id === innsigelse.id) ? [innsigelse] : []
      ),
    };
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

/** Tallene etter et eventuelt tap, med vilkårene ved hvert tall (LV-U108). */
function tallMedVilkaar(f: Fristsvar, spesifiseringen: Forutsetning) {
  const { maatteForstaa, godkjent, vilkaar } = f;
  return maatteForstaa === null
    ? [{ antall: godkjent, vilkaar }]
    : [
        { antall: maatteForstaa, vilkaar },
        { antall: godkjent, vilkaar: [...vilkaar, spesifiseringen] },
      ];
}

/** Én frist eller ulike vilkår per frist, med vilkårene ved hvert tall (eksempel 5, BL-22). */
function fristraden(
  s: Svar,
  f: Fristsvar,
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
        ...tallMedVilkaar(f, spesifiseringen).map(({ antall, vilkaar }) =>
          tallrad(antall, vilkaar)
        ),
        ...b.begrunnelse(s.id, f.id),
      ],
    },
  };
}

/** Raden for fristen i sammendraget (BL-11), med begge tallene og vilkårene (LV-U108). */
function svaretISammendraget(
  frister: readonly Fristsvar[],
  spesifiseringen: Forutsetning,
  b: Blankettbygger
): Blankettledd[] {
  return frister.flatMap((f, i) => {
    const { tap } = f;
    const tall = tallMedVilkaar(f, spesifiseringen).flatMap(({ antall, vilkaar }, j) =>
      ledd(j ? ', ' : '', dagene(antall), vilkaar.length ? ` ${b.hvis(vilkaar)}` : '')
    );
    return ledd(
      i ? '. ' : '',
      frister.length > 1 ? `${f.navn} ` : '',
      ...(tap && tap.dager !== null ? [dagene(tap.dager), ` ${tap.hvis}, `] : []),
      ...tall,
      ...(tap?.dager === null ? [`. ${BLANKETT.tapt} ${tap.hvis}`] : [])
    );
  });
}

/** Det kravet eller svaret gjør dagene i postene til. Uten en post som står, er det ikke noe å endre. */
const endringene = (
  endringer: ReturnType<typeof dageneBlir>,
  kilden: 'krav' | 'svar',
  krav: Krav,
  j: Journalen,
  /** Endringsordren brevet alt har nevnt. */
  endringsordren: string | null
): string[] =>
  endringer
    .filter((x) => x.staar.length)
    .map((x) =>
      endringsteksten(x, kilden, posteneMaaNevnes(x, j.bestridt, krav) ? endringsordren : undefined)
    );

/** Hva svaret prinsipalt gjør dagene i den bestridte posten til (EO-U73). Tomt når dagene er ukjent. */
function dageneISvaret(s: Svar, krav: Krav, j: Journalen): string[] {
  const { staar, endringer } = dageneEtterSvaret(dagsvarene(krav, s), j.bestridt);
  return [...endringene(endringer, 'svar', krav, j, null), ...staarSomFoer(staar)];
}

/** Standpunktet i `v` med begrunnelsen. */
const utenOverskrift = (s: Svar, v: Vilkaarsdel, b: Blankettbygger): Blankettdel => ({
  gjelder: v.gjelder,
  punkt: v.punkt,
  ruter: [felt(v.tekst, v.ledetekst, v.tillegg), ...b.begrunnelse(s.id, v.punkt)],
  ...(v.innsigelse ? { innsigelse: v.innsigelse } : {}),
  ...(v.foran === null ? { ubetinget: true as const } : {}),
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
    if (d.ubetinget || i > siste || !vilkaar.length || (!alene && !foran.length)) return d;
    return { ...d, ruter: [b.forutsetning([d], vilkaar), ...d.ruter] };
  });
}

/** Eget svar på et varsel i fristen (VS-U146 punkt 16). */
function svaretPaaVarselet(s: Svar, b: Blankettbygger): Blankettdel[] {
  const deler = vilkaarene(s, b).map(
    (v): Blankettdel => ({
      ...delen(s, v, b),
      sammendrag: {
        krav: ledd(v.punkt === '33.4' ? BLANKETT.varseletISammendraget : v.overskrift),
        svar: v.tekst,
      },
    })
  );
  return medForutsetningeneForan(deler, b);
}

function medUnntak(deler: Vilkaarsdel[], frister: Fristsvar[]): Vilkaarsdel[] {
  // LV-U107. Bare en innsigelse som rammer alle fristene kan stå over hele deler av brevet.
  return deler.map((v): Vilkaarsdel => {
    const { innsigelse, ...del } = v;
    if (!innsigelse) return v;
    const rammet = frister.filter((f) => f.vilkaar.includes(innsigelse));
    const punkter = deler.flatMap((d) => {
      const vilkaar = d.foran?.find((x) => x.punkt.id === innsigelse.id);
      return vilkaar ? [{ navn: d.ledetekst, frister: vilkaar.frister }] : [];
    });
    if (
      rammet.length === frister.length &&
      punkter.every((p) => p.frister.length === frister.length)
    )
      return v;
    const tekst = rammet.flatMap((f) => {
      const navn = punkter.filter((p) => p.frister.includes(f.id)).map((p) => p.navn);
      return navn.length ? ledd(BLANKETT.delvis(f.navn, navn, innsigelse.hvis)) : [];
    });
    return { ...del, tekst: [...del.tekst, ...tekst] };
  });
}

/**
 * Svaret på fristkravet i blankettform (eksempel 4, 5 og 11): standpunktene ingen innsigelse rammer,
 * innsigelsene mot hele kravet, vilkårene og dagene. Med én frist står vilkårene sammen med dagene
 * når byggherren ikke har noen innsigelse der.
 */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j } = b.t;
  if (erSvarPaaVarselet(s, j)) return svaretPaaVarselet(s, b);
  const deler = vilkaarene(s, b);
  const frister = fristsvarene(s, j.krav(s.gjelder), deler);
  const standpunktene = medUnntak(deler, frister);
  // VS-U169. Vilkåret fra forholdet står samlet ved svaret på forholdet.
  const vilkaar = standpunktene.flatMap((v) => v.innsigelse ?? []);
  const erFoerst = (v: Vilkaarsdel) =>
    (b.forholdet.length > 0 || vilkaar.length > 0) && v.foran === null;
  const foerst = standpunktene.filter(erFoerst).map((v) => delen(s, v, b));
  const resten = standpunktene.filter((v) => !erFoerst(v));
  const iVilkaarene = (v: Vilkaarsdel) =>
    (v.punkt === 'hindring' && !v.innsigelse) || v.punkt === 'spesifisering';
  const innledende = resten.filter((v) => !iVilkaarene(v)).map((v) => delen(s, v, b));

  const forSent = frister.some((f) => f.maatteForstaa !== null);
  const eneste = frister.length === 1 ? frister[0] : undefined;
  const iBrevet = resten.filter(iVilkaarene);
  const spesifiseringen = forutsetningen(
    { gjelder: s.id, punkt: 'spesifisering' },
    'spesifisering'
  );
  const dagtall = svaretISammendraget(frister, spesifiseringen, b);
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
  const ulikeVilkaar = frister.some(
    (f) => f.vilkaar.length !== vilkaar.length || (forSent && f.maatteForstaa === null)
  );
  const dagsdelen: Blankettdel = {
    gjelder: s.id,
    punkt: eneste?.id ?? 'frister',
    ...(sammen ? {} : fristdelen),
    ruter:
      eneste || ulikeVilkaar
        ? frister.map((f) => fristraden(s, f, spesifiseringen, b))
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
