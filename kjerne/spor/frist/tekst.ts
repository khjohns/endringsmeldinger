/**
 * Sammensetningen av krav, svar og linjen for byggherrens standpunkt i fristsporet.
 * `frosset/brevtekst.ts` slår opp her gjennom `BREVTEKST` og `I_SPORENE`, og
 * `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import {
  erSvarPaaVarselet,
  gitt,
  helt,
  KanIkkeUttrykkes,
  kravetErstatter,
  norskDato,
  tidligere,
  type Brevpunkt,
  type Journalen,
  type Kravsporsbrevtekst,
  type Standpunktstekster,
  type Tema,
  type Tekst,
  varseletFoer,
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
import { standpunktet, virkningen } from '../../frosset/byggeklosser.ts';
import type { Sporslinje } from '../../frosset/linje.ts';
import { FORHOLDET, INNLEDNINGEN } from '../../frosset/tekst.ts';
import { bestemmelsen } from '../../format/blanketten.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import {
  betegnelsen,
  hindringenEtter,
  innsigelsenIFristen,
  innholdIFristen,
  svaretGjelderFristvarselet,
  type FristIKravet,
} from './format.ts';
import { svarPaaForesporsler } from './frysing.ts';
import { fristnoekkel } from './utledning.ts';
import type { Blankettledd, Blankettradrute, Krav, Standpunkt, Svar, Utsagn } from '../../typer.ts';
import {
  FRISTEN_I_BLANKETTEN as BLANKETT,
  fristMedDager,
  FRISTKRAVETS_ORDLYD,
  FRISTLINJENS_ORDLYD,
  FRISTSVARETS_ORDLYD,
  INNSIGELSENE_I_FRISTEN,
  type OmtaltFrist,
} from './ordlyd.ts';
import { dager, skillet, stor } from '../../frosset/ordlyd.ts';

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

/**
 * Varselet etter § 33.4 i kravet: brevet det ble gitt i (`gitt`), eller at kravet varsler nå
 * (VS-U15, prototypen `fristkrav-te.html`). Ordlyden er design.
 */
function varselpunkt(t: Tekst): Brevpunkt[] {
  const foer = t.saken.varsletFoer['33.4'];
  return [
    {
      punkt: '33.4',
      overskrift: FRISTKRAVETS_ORDLYD.varseloverskrift,
      avsnitt: [
        foer === undefined
          ? FRISTKRAVETS_ORDLYD.varselGittHer
          : gitt(foer, FRISTKRAVETS_ORDLYD.varselGittFoer, t),
      ],
    },
  ];
}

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
 * Fristkravet i punkter (LV-U4 punkt 2–3, prototypen `fristkrav-te.html`): forespørselen kravet
 * svarer på og kravet det erstatter, varselet etter § 33.4, og fristene med dagene for hver, uten
 * sum (KA-U74, U-1). Brevet angir ikke datoen (KA-U77). En frist fra forrige versjon som ikke er
 * med, er trukket (KA-U76), og en frist som ikke er registrert og får en annen frist i samme
 * rad, er erstattet (KA-U79). Begrunnelsen står i punktet `utdypningensPunkt`.
 */
function fristkravtekst(k: Krav, t: Tekst): Brevpunkt[] {
  const { j } = t;
  const innledning: string[] = [];
  // LV-U18 setning 3: kravet som viser til forespørselen, sier det (HF-U1).
  if (k.gjelder)
    innledning.push(FRISTKRAVETS_ORDLYD.svarPaaForesporsel(j.brevet(j.dokumentetTil(k.gjelder))));
  // KA-U52 punkt 4, LV-U56: setningen om kravet det erstatter står før fristene.
  if (k.erstatter) innledning.push(kravetErstatter(k.erstatter, j));
  const { erstattet, trukket } = fristendringene(k, j);
  const avsnitt = [FRISTKRAVETS_ORDLYD.fristinnledning];
  for (const f of innholdIFristen(k).frister) {
    const siste = erstattet.get(f.id);
    const setninger = [FRISTKRAVETS_ORDLYD.frist(betegnelsen(f), !!f.nummer, f.dager)];
    if (siste)
      setninger.push(
        FRISTKRAVETS_ORDLYD.erstattetFrist(
          betegnelsen(siste.frist),
          !!siste.frist.nummer,
          j.brevet(siste.krav.dokument)
        )
      );
    avsnitt.push(setninger.join(' '));
  }
  for (const { frist: f, krav } of trukket)
    avsnitt.push(
      FRISTKRAVETS_ORDLYD.trukketFrist(betegnelsen(f), !!f.nummer, j.brevet(krav.dokument))
    );
  return [
    ...(innledning.length
      ? [{ punkt: INNLEDNINGEN, overskrift: null, avsnitt: [innledning.join(' ')] }]
      : []),
    ...varselpunkt(t),
    { punkt: 'frister', overskrift: FRISTKRAVETS_ORDLYD.fristoverskrift, avsnitt, beholdNs: true },
  ];
}

/**
 * Temaene i byggherrens svar i skjemaets rekkefølge (LV-U34, KA-U78, prototypen
 * `fristsvar.html`): varslene, hindringen, spesifiseringen og dagene for hver frist. Punktene uten
 * lag står foran de andre (`punkteneUtenLagFoerst`, LV-U89).
 */
function temaer(krav: Krav): Tema[] {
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

/** Dagene byggherren godkjenner for fristen, som en setning med liten forbokstav (KA-U74). */
function dagerForFristen(resultat: string, frist: FristIKravet, vurdert: number): string {
  const navn = betegnelsen(frist);
  switch (resultat) {
    case 'godkjent':
      return FRISTSVARETS_ORDLYD.godkjent(navn, vurdert);
    case 'delvis_godkjent':
      return FRISTSVARETS_ORDLYD.delvisGodkjent(navn, vurdert, frist.dager);
    case 'avslaatt':
      return FRISTSVARETS_ORDLYD.avslaatt(navn);
    default:
      throw new KanIkkeUttrykkes(`standpunktet ${resultat} har ingen brevtekst`);
  }
}

/**
 * Rettidigheten etter § 33.6.2 gjelder TEs svar på forespørselen, ikke et varsel (LV-U20), og
 * brevet er det forespørselen står i (LV-U18 setning 4).
 */
function foresporselenTil(gjelder: string, j: Journalen): string {
  const f = svarPaaForesporsler(j.dokumenter).find((x) => x.svar === gjelder);
  if (!f) throw new KanIkkeUttrykkes(`${gjelder} er ikke et svar på en forespørsel`);
  return f.foresporsel;
}

export const BREVTEKSTEN_I_FRISTEN = {
  varseletISvaret: FRISTSVARETS_ORDLYD.varseletISvaret,
  svaretGjelder: FRISTSVARETS_ORDLYD.svaretGjelder,
  blankett: {
    krav: kravetsDeler,
    svar: svaretsDeler,
    utsagn: utsagnetsDel,
    // Eksempel 12 A: hodet viser til forespørselen, og et annet krav i brevet trenger forholdet.
    utenForholdet: (k, b) => k.gjelder !== undefined && b.t.nytt.krav.length === 1,
  },
  krav: fristkravtekst,
  // KA-U33: kravet begrunner antallet dager.
  utdypningensPunkt: { punkt: 'begrunnelse', overskrift: FRISTKRAVETS_ORDLYD.begrunnelse },
  kravetOm: FRISTKRAVETS_ORDLYD.kravetOm,
  innledning: (krav, { j }) => FRISTSVARETS_ORDLYD.innledning(j.brevet(krav.dokument)),
  temaer,
  punkteneUtenLagFoerst: true,
  punktet: (p) => {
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
  },
  // KA-U78: innsigelsene i fristen gjelder hele kravet.
  vilkaaret: (p) => {
    const i = innsigelsenIFristen(p);
    return i && helt(INNSIGELSENE_I_FRISTEN[i.innsigelse]);
  },
  rettidighetUtenVarsel: { '33.6.2': foresporselenTil },
  enigI: FRISTSVARETS_ORDLYD.enigI,
  trukket: fristeneMedDager,
} satisfies Kravsporsbrevtekst;

/** Standpunktene bare fristen har, som en setning med liten forbokstav (LV-U4 punkt 5). */
export const STANDPUNKTENE_I_FRISTEN = {
  // VS-U95: standpunktet åpner ikke et lag, så teksten sier ingen følge. Ordlyden er design.
  ikke_svar: (p, _krav, _s, j) =>
    FRISTSVARETS_ORDLYD.ikkeSvar(j.brevet(j.dokumentetTil(p.gjelder))),
  // KA-U81: ett standpunkt, og teksten nevner begge vilkårene. Ordlyden er design.
  hindring: (p, _krav, s, j) => {
    const hjemmel = hindringenEtter(s.paaberopelse ? j.krav(s.paaberopelse) : null);
    return p.oppfylt
      ? FRISTSVARETS_ORDLYD.medHindring(hjemmel)
      : FRISTSVARETS_ORDLYD.utenHindring(hjemmel);
  },
  spesifisering: (p, krav) =>
    p.iTide
      ? FRISTSVARETS_ORDLYD.spesifisertITide
      : FRISTSVARETS_ORDLYD.spesifisertForSent(
          p.maatteForstaa!.map((m) => maatteForstaaForFristen(krav, m.frist, m.dager))
        ),
  dager: (p, krav) => dagerForFristen(p.resultat, fristenI(krav, p.gjelder), p.vurdert),
} satisfies Standpunktstekster<'ikke_svar' | 'hindring' | 'spesifisering' | 'dager'>;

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
    const medDager = spesifisert?.maatteForstaa?.filter((m) => m.dager > 0) ?? [];
    const krav = () =>
      kravetMedFristene(
        kravet,
        medDager.map((m) => m.frist)
      );
    return {
      // KA-U81: som brevteksten nevner linjen begge vilkårene.
      hindring: hindring?.oppfylt
        ? FRISTLINJENS_ORDLYD.medHindring(hindringenEtter(paaberopelse))
        : FRISTLINJENS_ORDLYD.utenHindring(hindringenEtter(paaberopelse)),
      // Bare fristene med dager, med fristens betegnelse som i brevteksten (#1931).
      spesifisering: spesifisert?.iTide
        ? FRISTLINJENS_ORDLYD.spesifisertITide
        : medDager.length
          ? FRISTLINJENS_ORDLYD.spesifisertForSentMedDager(
              medDager.map((m) => maatteForstaaForFristen(krav(), m.frist, m.dager))
            )
          : FRISTLINJENS_ORDLYD.spesifisertForSentUtenDager,
    };
  },
  egetLedd: () => undefined,
  // Hvert ledd for dagene nevner fristen, også når kravet har én frist (#1943).
  ledd: (svar, v, kravet) => {
    // VS-U96 punkt 32: «i tide» i svaret på varselet etter § 33.4 er et standpunkt uten lag.
    if (svaretGjelderFristvarselet(svar))
      return svar.standpunkter.flatMap((p) =>
        p.art === 'rettidighet' && p.iTide
          ? [{ tekst: FRISTLINJENS_ORDLYD.varseletKomITide, virkning: virkningen(v, p.id) }]
          : []
      );
    const dagene = svar.standpunkter.filter((d) => d.art === 'dager');
    if (!dagene.length) return [];
    const krav = kravetMedFristene(
      kravet,
      dagene.map((d) => d.gjelder)
    );
    return dagene.map((d) => {
      const frist = betegnelsen(fristenI(krav, d.gjelder));
      return {
        tekst:
          d.resultat === 'avslaatt'
            ? FRISTLINJENS_ORDLYD.avslaatt(frist)
            : FRISTLINJENS_ORDLYD.godkjent(frist, d.vurdert),
        virkning: virkningen(v, d.id),
      };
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

/** Varselet etter punkt 33.4 i et tidligere brev (eksempel 4), eller ingen del når kravet varsler. */
function varselsdelen(k: Krav, b: Blankettbygger): Blankettdel[] {
  const foer = b.t.saken.varsletFoer['33.4'];
  if (foer === undefined) return [];
  const { rettet, iOmtalen, vedlagt } = varseletFoer(foer, b.t);
  return [
    {
      gjelder: k.id,
      punkt: '33.4',
      overskrift: BLANKETT.varsel,
      ruter: [
        felt(
          ledd(
            ...BLANKETT.varslet(
              b.brevetMed(foer),
              iOmtalen && rettet ? b.brevet(rettet.dokument) : null,
              vedlagt
            ),
            ...(rettet && !iOmtalen
              ? BLANKETT.varseletRettet(b.brevet(rettet.dokument), norskDato(rettet.dato))
              : [])
          )
        ),
      ],
    },
  ];
}

/** Fristkravet i blankettform (eksempel 4, 10 og 12 A). */
function kravetsDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { frister } = innholdIFristen(k);
  const { erstattet, trukket } = fristendringene(k, b.t.j);
  const varselet = varselsdelen(k, b);
  const varsler = varselet.length ? [] : ledd(`${BLANKETT.varsler} `);
  const krever = k.gjelder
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
    const { ber, utenGrunnlag, fristOgFoelge } = BLANKETT.foresporsel(b.t.sak);
    return [
      {
        gjelder: u.id,
        punkt: 'foresporselen',
        overskrift: BLANKETT.foresporselen,
        ruter: [
          felt(standpunktsledd(ber)),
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
          ...b.heleBegrunnelsen(u.id, 'grunnlaget'),
        ],
      },
    ];
  return null;
}

type Rettidighet = Extract<Standpunkt, { art: 'rettidighet' }>;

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

/** Standpunktet til varselet etter punkt 33.4 eller svaret på forespørselen etter punkt 33.6.2. */
function omRettidigheten(s: Svar, p: Rettidighet, b: Blankettbygger): Vilkaarsdel[] {
  const { j } = b.t;
  const erVarselet = p.hjemmel === '33.4';
  if (!erVarselet && p.hjemmel !== '33.6.2')
    throw new KanIkkeUttrykkes(`fristsvaret har et standpunkt etter punkt ${p.hjemmel}`);
  const om = erVarselet
    ? BLANKETT.omVarselet(b.brevetMed(p.gjelder))
    : BLANKETT.omSvaret(b.brevetMed(foresporselenTil(p.gjelder, j)));
  const standpunktet = b.rettidigheten(p, om);
  if (!standpunktet) return [];
  const del = { gjelder: s.id, punkt: p.hjemmel };
  return [
    {
      ...del,
      overskrift: erVarselet ? BLANKETT.varsel : BLANKETT.svaretPaaForesporselen,
      ledetekst: erVarselet ? BLANKETT.varselet : BLANKETT.svaret,
      tillegg: bestemmelsen(p.hjemmel),
      tekst: [...standpunktet, ...(p.iTide ? [] : ledd(BLANKETT.kravetErTapt))],
      ...(p.iTide ? {} : { innsigelse: forutsetningen(del, erVarselet ? '33.4' : '33.6.2') }),
      ubetinget: erUbetinget(s, p),
    },
  ];
}

/** Ingen innsigelse i svaret rammer standpunktet (OV-U32, LV-U107). */
const erUbetinget = (s: Svar, p: Standpunkt): boolean =>
  virkningen(s.beslutningsgrunnlag.virkninger, p.id) === 'uten_virkning';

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
            tekst: standpunktsledd(...BLANKETT.ikkeSvar(b.brevetMed(p.gjelder))),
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
      case 'spesifisering':
        return [
          {
            gjelder: s.id,
            punkt: 'spesifisering',
            overskrift: BLANKETT.kravetOmDager,
            ledetekst: BLANKETT.kravetOmDager,
            tillegg: bestemmelsen(p.hjemmel),
            tekst: p.iTide
              ? standpunktsledd(BLANKETT.dageneITide)
              : [...standpunktsledd(BLANKETT.dageneForSent), ...ledd(BLANKETT.maatteForstaa)],
            ubetinget,
          },
        ];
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

/** Tallene byggherren selv har oppgitt for hver frist. Følgen av et tap er ikke et tall (LV-U108). */
function fristsvarene(s: Svar, krav: Krav): Fristsvar[] {
  const forSent = standpunktet(s, 'spesifisering')?.maatteForstaa;
  return s.standpunkter.flatMap((p) => {
    if (p.art !== 'dager') return [];
    const f = fristenI(krav, p.gjelder);
    return [
      {
        id: f.id,
        navn: betegnelsen(f),
        krevd: f.dager,
        maatteForstaa: forSent?.find((m) => m.frist === f.id)?.dager ?? null,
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
  const ulike = frister.filter((f) => f.maatteForstaa !== f.godkjent);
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

/** Standpunktet i `v` med begrunnelsen. */
const utenOverskrift = (s: Svar, v: Vilkaarsdel, b: Blankettbygger): Blankettdel => ({
  gjelder: v.gjelder,
  punkt: v.punkt,
  ruter: [felt(v.tekst, v.ledetekst, v.tillegg), ...b.begrunnelse(s.id, v.punkt)],
  ...(v.innsigelse ? { innsigelse: v.innsigelse } : {}),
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
function medForutsetningeneForan(deler: readonly Blankettdel[], b: Blankettbygger): Blankettdel[] {
  const siste = deler.map((d) => d.innsigelse !== undefined).lastIndexOf(true);
  const alene = b.t.nytt.svar.length === 1;
  return deler.map((d, i) => {
    const foran = deler.slice(0, i).flatMap((x) => x.innsigelse ?? []);
    const vilkaar = [...b.forholdet, ...foran];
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
      sammendrag: { krav: ledd(BLANKETT.varseletISammendraget), svar: v.tekst },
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
  // MM-U2: brevet må si hvilke innsigelser dagene forutsetter.
  if (s.beslutningsgrunnlag.innsigelser_lest_med.length)
    throw new KanIkkeUttrykkes(
      'svaret leses med en innsigelse fra et tidligere svar, som brevet ikke nevner'
    );
  const frister = fristsvarene(s, j.krav(s.gjelder));
  const standpunktene = vilkaarene(s, b);
  const vilkaar = [...b.forholdet, ...standpunktene.flatMap((v) => v.innsigelse ?? [])];
  const erFoerst = (v: Vilkaarsdel) => vilkaar.length > 0 && v.ubetinget;
  const foerst = standpunktene
    .filter(erFoerst)
    .map((v): Blankettdel => ({ ...delen(s, v, b), ubetinget: true }));
  const resten = standpunktene.filter((v) => !erFoerst(v));
  const iVilkaarene = (v: Vilkaarsdel) =>
    (v.punkt === 'hindring' && !v.innsigelse) || v.punkt === 'spesifisering';
  const innledende = resten.filter((v) => !iVilkaarene(v)).map((v) => delen(s, v, b));

  const forSent = frister.some((f) => f.maatteForstaa !== null);
  const [eneste] = frister;
  const sammen = frister.length === 1 && !forSent;
  const iBrevet = resten.filter(iVilkaarene);
  const fellesOverskrift = iBrevet.length > 1 ? BLANKETT.vilkaar : iBrevet[0]?.overskrift;
  const vilkaarsdelene = iBrevet.map((v, i): Blankettdel => {
    const d = utenOverskrift(s, v, b);
    const overskrift = sammen ? BLANKETT.overskrift : fellesOverskrift;
    return i === 0 && overskrift ? { ...d, overskrift } : d;
  });
  const sammendrag = {
    krav: fristeneISammendraget(frister.map((f) => ({ navn: f.navn, dager: f.krevd }))),
    svar: svaretISammendraget(frister, vilkaar, b),
  };
  const spesifiseringen = forutsetningen(
    { gjelder: s.id, punkt: 'spesifisering' },
    'spesifisering'
  );
  const dagsdelen: Blankettdel = {
    gjelder: s.id,
    punkt: frister.length === 1 && eneste ? eneste.id : 'frister',
    ...(sammen && vilkaarsdelene.length ? {} : { overskrift: BLANKETT.overskrift }),
    ruter:
      frister.length === 1 && eneste
        ? [fristraden(s, eneste, vilkaar, spesifiseringen, b)]
        : [
            fristtabellen(frister, vilkaar, spesifiseringen, b),
            ...b.begrunnelser(
              s.id,
              frister.map((f) => ({ noekkel: f.id, navn: f.navn }))
            ),
          ],
  };
  const sist = [...vilkaarsdelene, dagsdelen];
  const medSammendraget = sist.findIndex((d) => d.overskrift === BLANKETT.overskrift);
  return [
    ...foerst,
    ...medForutsetningeneForan(innledende, b),
    ...sist.map((d, i) => (i === medSammendraget ? { ...d, sammendrag } : d)),
  ];
}
