/**
 * Sammensetningen av krav, svar og linjen for byggherrens standpunkt i fristsporet.
 * `frosset/brevtekst.ts` slår opp her gjennom `BREVTEKST` og `I_SPORENE`, og
 * `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import {
  gitt,
  helt,
  KanIkkeUttrykkes,
  kravetErstatter,
  tidligere,
  type Brevpunkt,
  type Journalen,
  type Kravsporsbrevtekst,
  type Standpunktstekster,
  type Tema,
  type Tekst,
} from '../../frosset/brevdeler.ts';
import { standpunktet, virkningen } from '../../frosset/byggeklosser.ts';
import { dagenSendt } from '../../format/leser.ts';
import type { Sporslinje } from '../../frosset/linje.ts';
import { FORHOLDET, INNLEDNINGEN } from '../../frosset/tekst.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import {
  betegnelsen,
  hindringenEtter,
  innsigelsenIFristen,
  innholdIFristen,
  svaretGjelderFristvarselet,
  type FristIKravet,
} from './format.ts';
import { paaberopelsenSomStaar, svarPaaForesporsler } from './frysing.ts';
import { fristnoekkel } from './utledning.ts';
import type { Krav, Standpunkt } from '../../typer.ts';
import {
  fristMedDager,
  FRISTKRAVETS_ORDLYD,
  FRISTLINJENS_ORDLYD,
  FRISTSVARETS_ORDLYD,
  INNSIGELSENE_I_FRISTEN,
} from './ordlyd.ts';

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
  const versjoner = tidligere(k, j);
  const forrige = versjoner.at(-1);
  const foer = new Map(forrige ? innholdIFristen(forrige).frister.map((f) => [f.id, f]) : []);
  // KA-U79: en frist som er trukket og tatt med igjen, sammenliknes med den siste formen den hadde.
  const sisteForm = new Map<string, FristIKravet>();
  const sisteKrav = new Map<string, Krav>();
  for (const v of versjoner)
    for (const frist of innholdIFristen(v).frister) {
      sisteForm.set(frist.id, frist);
      sisteKrav.set(frist.id, v);
    }
  const avsnitt = [FRISTKRAVETS_ORDLYD.fristinnledning];
  for (const f of innholdIFristen(k).frister) {
    const siste = sisteForm.get(f.id);
    const setninger = [FRISTKRAVETS_ORDLYD.frist(betegnelsen(f), f.dager)];
    if (siste && fristnoekkel(siste) !== fristnoekkel(f))
      setninger.push(
        FRISTKRAVETS_ORDLYD.erstattetFrist(
          betegnelsen(siste),
          j.brevet(sisteKrav.get(f.id)!.dokument)
        )
      );
    avsnitt.push(setninger.join(' '));
  }
  for (const id of innholdIFristen(k).trekker) {
    const f = foer.get(id);
    if (!f || !forrige)
      throw new KanIkkeUttrykkes(
        `trekket gjelder fristen ${id}, som ikke står i forrige kravversjon`
      );
    avsnitt.push(FRISTKRAVETS_ORDLYD.trukketFrist(betegnelsen(f), j.brevet(forrige.dokument)));
  }
  return [
    ...(innledning.length
      ? [{ punkt: INNLEDNINGEN, overskrift: null, avsnitt: [innledning.join(' ')] }]
      : []),
    ...varselpunkt(t),
    { punkt: 'frister', overskrift: FRISTKRAVETS_ORDLYD.fristoverskrift, avsnitt },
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

/**
 * Påberopelsen etter § 33.4 eller § 33.6.2 standpunktet `p` gjentar eller gir opp, fra et tidligere
 * svar i fristen: brevet med den første påberopelsen som ikke er gitt opp siden (VS-U88 punkt 9,
 * VS-U87 punkt 6, 9 og 10, LV-U4 punkt 5), ellers `undefined`.
 */
function paaberopelsenFoerIFristen(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  { j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): string | undefined {
  if (p.hjemmel !== '33.4' && p.hjemmel !== '33.6.2') return undefined;
  const svarene = j.dokumenter
    .filter((d) => d.id !== nytt.id)
    .flatMap((d) =>
      d.svar
        .filter((x) => x.spor === 'frist' && !saken.utenVirkning.includes(x.id))
        .map((s) => ({ dag: dagenSendt({ id: s.id, dokument: d.id }, d) ?? '', s }))
    );
  return paaberopelsenSomStaar(svarene, p.hjemmel, p.gjelder);
}

export const BREVTEKSTEN_I_FRISTEN = {
  varseletISvaret: FRISTSVARETS_ORDLYD.varseletISvaret,
  svaretGjelder: FRISTSVARETS_ORDLYD.svaretGjelder,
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
  innsigelsenFoer: paaberopelsenFoerIFristen,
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
