/**
 * Kommandoene i fristen (#1783): formen på kravet, nyttelastkontrollen, forutsetningene,
 * standpunktene i svaret og skrivingen av kravet. Regelsettet for sporet står i
 * `regler/frist.ts`.
 */

import { standpunkterISvaret } from '../../format/leser.ts';
import { feilI, objekt } from '../../format/skjema.ts';
import type { Subsidiaergrunn } from '../../regler/forhold.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import type { DokumentISaken, Utledning } from '../../utledning/typer.ts';
import {
  byggerPaaVarselet,
  egetFristvarsel,
  kravetByggerPaaVarselet,
  hindrerSvarForSeg,
  varseletForSeg,
  varslerEtter336,
  type Fristvarsel,
  sendteFristvarsler,
  varsleneForFristkravet,
  foersteFristvarsel,
} from '../../utledning/varslene.ts';
import {
  besvartISammeUtsagn,
  feilIValget,
  foresporselsvalg,
  foresporslerTilSvaret,
  standpunktTilForesporslene,
} from '../../utledning/foresporsler.ts';
import { alleKravene } from '../../utledning/bortfallet.ts';
import { innsigelseneFoer } from '../../utledning/innsigelser.ts';
import { brevene, varsleneIDokumentet } from '../forhold/utledning.ts';
import { datoenDetBleSendt } from '../../utledning/dagene.ts';
import { varselpunkt, varseloppslag, varselEtterKravet } from '../../format/varselendringer.ts';
import { punktnavn } from '../../frosset/ordlyd.ts';
import { kjentVarsel, midlertidigeIder } from '../../kommandoer/varselendring.ts';
import { punktnavnIDokument } from '../../utledning/dokumentene.ts';
import {
  avvis,
  MENER_OM_VARSELET,
  FRISTINNSIGELSER,
  type Avvisning,
  type Fristvarselhjemmel,
  type Foresporselshenvisning,
  type Krav,
  type Standpunkt,
  type VarselOmFristen,
} from '../../typer.ts';
import type {
  Kommando,
  Kravform,
  Svarutkast,
  Fristdokumentvalg,
} from '../../kommandoer/kommando.ts';
import type { Sporsnyttelast } from '../../kommandoer/nyttelast.ts';
import type { Sporsenighetsvei } from '../../kommandoer/handlinger.ts';
import type { Sporsforutsetninger } from '../../kommandoer/forutsetninger.ts';
import type { Sporsstandpunkter, Svaretsvarsel } from '../../kommandoer/standpunkter.ts';
import type { Kontekst, Sporsskriving } from '../../kommandoer/skriving.ts';
import {
  foresporselForFristsvar,
  fristeneISporet,
  stridenIFristene,
  fristnoekkel,
} from './utledning.ts';
import {
  dageneILagene,
  utregningIFristen,
  fristinnhold,
  innholdIFristen,
  gjelderFristen,
  innsigelsenIFristen,
  type InnsigelseIFristen,
} from './format.ts';
import {
  innsigelseneForFristen,
  kontrollerDagtall,
  fristkravet,
  fristvurderinger,
  standpunkterIFristen,
  standpunktTilSvaret,
  vurderingenAvFristen,
} from './frysing.ts';
import {
  kontroller as kontrollerFristen,
  kontrollerSvaretPaaFristvarselet,
  paakrevdeSpoersmaal,
  type Fristspoersmaal,
} from '../../regler/frist.ts';
import { mangler } from '../../regler/typer.ts';
import type { Svarvurdering } from '../../frosset/byggeklosser.ts';
import { maatteForstaaUbesvart } from '../../regler/svarkontroll.ts';
import type { Utkastlag } from '../poster/kommando.ts';
import { motForrigeVersjon } from '../poster/utledning.ts';
import {
  avvisteFelt,
  avvisteVurderinger,
  forutsetningene,
  kravetUtkastetGjelder,
  lageneIUtkastet,
  utenom,
} from '../../kommandoer/utkastlag.ts';

/** Formen på kravet i fristen (`KRAVFORM`). */
export const KRAVFORM_I_FRISTEN = {
  feil: (innhold) => {
    const { properties, required, anyOf } = fristinnhold(false);
    return feilI(innhold, objekt(properties, required, anyOf), '$.innhold');
  },
} satisfies Kravform;

/** Begrunnelsen for dagene i et fristkrav (`kravetsUtdypning`). */
const utdypningIFristen = (): Avvisning | null =>
  avvis('BEGRUNNELSE_MANGLER', 'Kravet om fristforlengelse må begrunne antallet dager.');

/**
 * KA-U76, KA-U79: fristene i kravet mot de tidligere kravversjonene. `toGanger` er plassen i `innhold.frister` til fristen
 * som står to ganger, når det er grunnen (`stridenIFristene`).
 */
export function fristeneIKravetStrider(
  k: Pick<Extract<Kommando, { type: 'krav' }>, 'innhold'>,
  u: Utledning
): { avvisning: Avvisning; grunn: string; toGanger: number | null } | null {
  const strid = stridenIFristene(
    k.innhold as Parameters<typeof stridenIFristene>[0],
    u.spor.frist.krav,
    false,
    u.bortfalt.frist.krav
  );
  return strid
    ? {
        avvisning: avvis('FRISTENE', `Kravversjonen ${strid.grunn}.`),
        grunn: strid.grunn,
        toGanger: strid.toGanger,
      }
    : null;
}

const fristsperre = (k: Extract<Kommando, { type: 'krav' }>, p: Utledning) =>
  fristeneIKravetStrider(k, p)?.avvisning ?? null;

type Fristvarselvalg = { kravet: true } | Fristdokumentvalg;
const valgene = (innhold: Record<string, unknown>) =>
  (innhold.viser_til ?? []) as Fristvarselvalg[];

/** VS-U163 punkt 2. Skjemaet og det sendte brevet bruker samme regel. */
export const varslerSelv = (harAnnenKilde: boolean, nyttVarsel: boolean) =>
  !harAnnenKilde || nyttVarsel;

/** VS-U146 nr. 8–11. Bare et brev kan ha knyttet et punkt til et 33.4-varsel. */
function fristpunkter(u: Utledning, krav?: Krav | null) {
  const oppslag = varseloppslag(brevene(u));
  const brukte = new Map<string, VarselOmFristen>();
  for (const { varsel: v } of oppslag.kjente.values())
    if (v.hjemmel === '33.4' && 'dokument' in v.henvisning)
      brukte.set(v.henvisning.element ?? v.id, v);
  const valgte = new Set<string | null>(
    krav ? oppslag.forFristkravet(krav).map((v) => v.henvisning.element ?? v.id) : []
  );
  return { brukte, valgte };
}

/** OV-U150 punkt 2. Et brukt varsel beholder dokumentet og den sist oppgitte datoen. */
function fristvarselIDokument(
  d: DokumentISaken | undefined,
  varsel: string,
  kjent?: VarselOmFristen
) {
  const punkt = d && varselpunkt(d, varsel);
  if (
    !d ||
    !punkt ||
    (kjent && (!('dokument' in kjent.henvisning) || kjent.henvisning.dokument !== d.id))
  )
    return avvis('UKJENT_VARSEL', 'Dokumentet mangler det valgte varselet om fristforlengelse.');
  if (!kjent && d.rettetAv !== null)
    return avvis('REGISTRERINGEN_ER_RETTET', 'Dokumentet er rettet. Vis til det siste.');
  return { punkt, kjent, dato: kjent?.henvisning.dato };
}

/** Linjer og retting bruker varselets ID. Valglista bruker kildens varsel_id. */
export function punktnavnForFristvarsel(u: Utledning, id: string): string | null {
  const v = kjentVarsel(u, id)?.varsel;
  if (v?.hjemmel !== '33.4' || !('dokument' in v.henvisning)) return null;
  const { dokument, element } = v.henvisning;
  return punktnavnIDokument(u, dokument, element ?? id);
}

/** Valgbare dokumentpunkter med datoen som gjelder, også ved revisjon. */
export function fristvarslerIDokumenter(u: Utledning) {
  const krav = u.spor.frist.gjeldendeKrav;
  const { brukte, valgte } = fristpunkter(u, krav);
  return u.dokumentene.flatMap((d) =>
    varsleneIDokumentet(d).flatMap(({ valg, gjelder }) => {
      if (!('dokument' in valg)) return [];
      const kilde = fristvarselIDokument(d, valg.varsel, brukte.get(valg.varsel));
      if ('regel' in kilde) return [];
      return [
        {
          valg: { ...valg, dato: kilde.dato ?? valg.dato },
          gjelder: gjelder ?? d.beskrivelse,
          punktnavn: punktnavn(kilde.punkt.nummer),
          hjemmel: kilde.punkt.hjemmel,
          varselId: kilde.kjent?.id ?? null,
          valgt: valgte.has(valg.varsel),
          fastDato: kilde.dato !== undefined,
        },
      ];
    })
  );
}

/**
 * VS-U163 punkt 2 og VS-U146 punkt 17. En dato TE selv kan oppgi, kan være
 * tidligere enn dokumentdatoen. Bare en fast dato kan utelukke valget på forhånd.
 */
export function fristvarslerHenvisningenKanVelge(u: Utledning) {
  const krav = u.spor.frist.gjeldendeKrav;
  if (!krav) return [];
  const senest = datoenDetBleSendt(u, krav);
  return fristvarslerIDokumenter(u).flatMap(({ valgt, ...kilde }) =>
    valgt || (kilde.fastDato && varselEtterKravet(kilde.valg.dato, senest))
      ? []
      : [{ ...kilde, senest }]
  );
}

/** VS-U163 punkt 2, VS-U146 punkt 17. Kravet og det korte brevet bruker samme dokumentpunkter. */
function valgteFristvarsler(
  valg: Fristvarselvalg[],
  u: Utledning,
  nyId: () => string,
  krav?: Krav
): { til: VarselOmFristen[] } | Avvisning {
  const { brukte, valgte } = fristpunkter(u, krav);
  const sendt = krav && datoenDetBleSendt(u, krav);
  const til: VarselOmFristen[] = [];
  for (const v of valg) {
    const id = 'kravet' in v ? null : v.varsel;
    if (valgte.has(id))
      return avvis('SAMME_VARSEL', 'Fristkravet viser til samme varsel to ganger.');
    valgte.add(id);
    if ('kravet' in v) continue;
    const dokument = u.dokumentene.find((d) => d.id === v.dokument);
    const kilde = fristvarselIDokument(dokument, v.varsel, brukte.get(v.varsel));
    if ('regel' in kilde) return kilde;
    if (kilde.dato && kilde.dato !== v.dato)
      return avvis('VARSELDATOEN_KAN_IKKE_ENDRES', 'Rett datoen for varselet i et eget brev.');
    if (sendt && varselEtterKravet(v.dato, sendt))
      return avvis(
        'VARSEL_ETTER_KRAVET',
        'Varselet kan ikke være sendt etter fristkravet som bygger på det.'
      );
    const egen = kilde.punkt.hjemmel === '33.4';
    til.push({
      id: kilde.kjent?.id ?? (egen ? v.varsel : nyId()),
      hjemmel: '33.4',
      henvisning: { dokument: v.dokument, dato: v.dato, ...(egen ? {} : { element: v.varsel }) },
    });
  }
  return { til };
}

function varselsperre(valg: Fristvarselvalg[], u: Utledning, krav?: Krav): Avvisning | null {
  const resultat = valgteFristvarsler(valg, u, midlertidigeIder(), krav);
  return 'regel' in resultat ? resultat : null;
}

function bindFristvarsler(valg: Fristvarselvalg[], u: Utledning, nyId: () => string, krav?: Krav) {
  const resultat = valgteFristvarsler(valg, u, nyId, krav);
  if ('regel' in resultat) throw new Error(resultat.melding);
  return resultat.til;
}

export const kontrollerFristhenvisningen = (til: Fristdokumentvalg[], u: Utledning) =>
  varselsperre(til, u, u.spor.frist.gjeldendeKrav!);

export function fristhenvisningen(valg: Fristdokumentvalg[], u: Utledning, nyId: () => string) {
  const krav = u.spor.frist.gjeldendeKrav!;
  return {
    art: 'viser_til_varsel',
    gjelder: krav.id,
    til: bindFristvarsler(valg, u, nyId, krav),
  };
}

/** Frys hele settet på kravversjonen. */
function fristvarsleneSomLagres(
  innhold: Record<string, unknown>,
  u: Utledning,
  nyId: () => string,
  brev: { id: string; dato: string; krav: string }
): VarselOmFristen[] {
  const valg = valgene(innhold);
  const varsler = [...sendteFristvarsler(u), ...bindFristvarsler(valg, u, nyId)];
  if (
    varslerSelv(
      varsler.length > 0,
      valg.some((v) => 'kravet' in v)
    )
  )
    varsler.push({
      id: brev.krav,
      hjemmel: '33.4',
      henvisning: { hendelse: brev.id, dato: brev.dato },
    });
  return varsler;
}

// KA-U1: et krav og en begrunnelse er alternative svar på samme forespørsel.
function sperreForNyttSvar(u: Utledning, id: string) {
  const f = foresporselsvalg(u).find((x) => x.valg.element === id);
  if (!f)
    return avvis(
      'INGEN_FORESPORSEL',
      'Svaret må gjelde en forespørsel etter punkt 33.6.2 fra byggherren.'
    );
  return f.svar === null
    ? null
    : avvis('FORESPORSEL_BESVART', 'Forespørselen er allerede besvart.');
}

/** Nyttelastkontrollen i fristen (`NYTTELAST`). */
export const NYTTELAST_I_FRISTEN = {
  begrunnelse: () => null,
  svarsperre: () => null,
  kravsperre: fristsperre,
  utdypning: utdypningIFristen,
  varselsperre: (k, u) => {
    const valg = innholdIFristen(k).svarer_paa;
    const feil = feilIValget(u, k.innhold.svarer_paa);
    if (feil) return avvis('INGEN_FORESPORSEL', feil);
    for (const h of valg) {
      const sperre = sperreForNyttSvar(u, h.element);
      if (sperre) return sperre;
    }
    return varselsperre(valgene(k.innhold), u);
  },
  oppgitteDatoerIKravet: (k) =>
    valgene(k.innhold).flatMap((v) =>
      'dato' in v
        ? [{ dato: v.dato, gjelder: 'varselet i dokumentet ble sendt', av: 'Totalentreprenøren' }]
        : []
    ),
} satisfies Sporsnyttelast;

/** Forutsetningene i fristen (`FORUTSETNINGER`). */
export const FORUTSETNINGER_I_FRISTEN = {
  svaret: () => null,
  kravet: 'kravet om fristforlengelse',
  trekket: () => null,
  aksepten: () => null,
  foresporsel: {
    sende: () => null,
    svare: sperreForNyttSvar,
  },
} satisfies Sporsforutsetninger;

/** Standpunktene i fristen (`STANDPUNKTER`). */
export const STANDPUNKTER_I_FRISTEN: Sporsstandpunkter = (v, krav, p, nyId) =>
  standpunkterIFristen(
    v,
    krav,
    () => {
      const alle = varsleneForFristkravet(p, krav);
      return { gjelder: foersteFristvarsel(alle)!.id, alle: alle.map((v) => v.id) };
    },
    foresporselForFristsvar(p, v.foresporsler, krav),
    nyId
  );

/**
 * VS-U96 punkt 38: varselet etter § 33.4 et svar bare på varselet i kravversjonen `gjelder` gjelder,
 * når kravet selv er varselet (VS-U163 punkt 2), ellers `null`.
 */
export function fristvarseletIKravet(p: Utledning, gjelder: string): Svaretsvarsel<'33.4'> | null {
  const krav = p.spor.frist.krav.find((k) => k.id === gjelder);
  return krav && egetFristvarsel(krav) ? { id: krav.id, hjemmel: '33.4' } : null;
}

/** VS-U146 punkt 16 og OV-U150 punkt 6. `undefined` når henvisningen ikke gjelder fristen. */
export function hindrerSvaretPaaFristvarselet(
  u: Utledning,
  gjelder: string,
  hva: 'Svaret' | 'Revisjonen',
  hjemmel?: Fristvarselhjemmel
): Avvisning | null | undefined {
  if (hjemmel !== '33.4') {
    const v = varslerEtter336(u).find(
      (x) => x.id === gjelder && (!hjemmel || x.hjemmel === hjemmel)
    );
    if (v) return hindrerSvarForSeg(u, 'frist', v, hva);
    if (hjemmel)
      return avvis('INGEN_VARSEL', 'Brevet har ikke et varsel etter punkt ' + hjemmel + '.');
  }
  const varsel = varseletForSeg(u, 'frist', gjelder);
  if (varsel?.hjemmel === '33.4') return hindrerSvarForSeg(u, 'frist', varsel, hva);
  const krav = u.spor.frist.gjeldendeKrav;
  const dokument = u.elementer[gjelder]?.hendelse;
  if (krav && dokument && byggerPaaVarselet(u, krav, { id: gjelder, hjemmel: '33.4' }))
    return kravetByggerPaaVarselet(hva);
  return undefined;
}

/** Samme kontroll ved utfylling og sending. */
export function feilIVurderingenePaaFristvarselet(
  s: Svarutkast,
  v: Fristvarsel,
  u: Utledning
): Record<string, string> {
  const svar = foresporslerTilSvaret(u, v.id);
  const feil = avvisteFelt(() =>
    kontrollerSvaretPaaFristvarselet(
      s.vurderinger as Record<string, unknown>,
      v.hjemmel,
      svar.some((f) => !f.medKrav)
    )
  );
  if (v.hjemmel === '33.6.2') {
    const valg = s.vurderinger.foresporsler;
    const grunn = feilIValget(u, valg, true);
    if (valg === undefined) feil['varselet.foresporsler'] = 'mangler (punkt 33.6.2)';
    else if (grunn) feil['varselet.foresporsler'] = grunn;
    else if (!besvartISammeUtsagn(svar, valg as Foresporselshenvisning[], v.id))
      feil['varselet.foresporsler'] = 'forespørselen er ikke besvart i brevet det vises til';
  }
  return feil;
}

export function vurderingeneISvaretPaaFristvarselet(
  s: Svarutkast,
  v: Fristvarsel,
  u: Utledning
): Avvisning | null {
  return avvisteVurderinger(feilIVurderingenePaaFristvarselet(s, v, u));
}

export function standpunkterPaaFristvarselet(
  v: Svarvurdering,
  varselet: Fristvarsel,
  nyId: () => string,
  u: Utledning
): Record<string, unknown>[] {
  if (varselet.hjemmel === '33.6.2')
    return standpunktTilSvaret(
      v,
      standpunktTilForesporslene(
        v.foresporsler as Foresporselshenvisning[],
        u.spor.frist.foresporsler,
        varselet.id
      ),
      nyId
    );
  if (varselet.hjemmel === '33.6.1')
    return [
      {
        id: nyId(),
        art: 'spesifisering',
        gjelder: varselet.id,
        hjemmel: varselet.hjemmel,
        i_tide: v.spesifisert_krav_ok,
      },
    ];
  const { varslet_i_tide: iTide, mener_om_varselet: mener } = v;
  if (typeof iTide !== 'boolean') return [];
  return [
    {
      id: nyId(),
      art: 'rettidighet',
      gjelder: varselet.id,
      hjemmel: varselet.hjemmel,
      i_tide: iTide,
      ...(mener === undefined ? {} : { mener }),
    },
  ];
}

/**
 * Det i et foregående lag som rammer standpunktet (OV-U32): en grunn fra forholdet, en innsigelse
 * etter § 33.4, § 33.6.2 eller § 33.6.1, eller at fremdriften ikke ble hindret (KA-U78, KA-U81).
 */
export type Forutsetning = { grunn: Subsidiaergrunn } | InnsigelseIFristen;

/** Feltet i vurderingene hvert spørsmål i svarutkastet på fristen gjelder. */
type FeltIFristen =
  | Fristspoersmaal
  | 'dager'
  | 'dager_maatte_forstaa'
  | 'hvis_tapt'
  | 'gjelder_ikke';

/**
 * Lagene i et svarutkast på fristen, med spørsmålene om hele kravet og dagene for hver frist
 * (`gjelder`). Tapstallet er valgfritt og felles for begge tapsgrunnene. Spørsmålene som stilles, er
 * spørsmålene om hele kravet (`paakrevdeSpoersmaal`), og for hver frist dagene og, når
 * spesifiseringen kom for sent, dagene byggherren måtte forstå.
 */
export type LagIFristen = Utkastlag<Forutsetning, FeltIFristen>;

/** Spørsmålet i svaret hvert standpunkt om hele kravet svarer på. */
const SPOERSMAALET: Readonly<Partial<Record<string, Fristspoersmaal>>> = {
  '33.4': 'frist_varsel_ok',
  '33.6.2': 'foresporsel_svar_ok',
  hindring: 'vilkar_oppfylt',
  spesifisering: 'spesifisert_krav_ok',
};

export const fristspoersmaalForPunkt = (punkt: string): Fristspoersmaal | undefined =>
  Object.hasOwn(SPOERSMAALET, punkt) ? SPOERSMAALET[punkt] : undefined;

export const fristpunktForSpoersmaal = (spoersmaal: string | undefined): string | undefined =>
  Object.entries(SPOERSMAALET).find(([, felt]) => felt === spoersmaal)?.[0];

/** Spørsmålet standpunktet svarer på, eller `null` for dagene. */
function spoersmaaletFor(s: Standpunkt): Fristspoersmaal | null {
  if (s.art === 'dager') return null;
  // VS-U95: standpunktet om at begrunnelsen ikke er et svar, svarer på spørsmålet etter § 33.6.2.
  const noekkel = s.art === 'rettidighet' || s.art === 'ikke_svar' ? s.hjemmel : s.art;
  const felt = fristspoersmaalForPunkt(noekkel);
  if (!felt) throw new Error(`standpunktet ${noekkel} svarer ikke på noe spørsmål i fristen`);
  return felt;
}

/**
 * Vurderingene i utkastet med hvert ubesvart spørsmål regelsettet krever svar på
 * (`paakrevdeSpoersmaal`), besvart uten innsigelse (S1-A), spørsmålene som var ubesvart (#1925,
 * KA-U78) og spørsmålene regelsettet stiller. Står en innsigelse fra før, er spørsmålet besvart med den
 * (`innsigelseneFoer`).
 */
function utfylt(v: Svarutkast['vurderinger'], p: Utledning, krav: Krav) {
  const u = p;
  const relasjon = foresporselForFristsvar(u, v.foresporsler, krav);
  const kravet = fristkravet(0, relasjon);
  const stilte = paakrevdeSpoersmaal(kravet).map(([felt]) => felt);
  const manglende = stilte.filter((felt) => mangler(v[felt]));
  // VS-U95: standpunktet om at begrunnelsen ikke er et svar, besvarer spørsmålet etter § 33.6.2.
  // Står begge, gjelder svaret på spørsmålet i lagene, og kontrollen avviser standpunktet
  // (`ugyldigIFristen`).
  const ikkeSvar = v.begrunnelse_ikke_svar === true && relasjon?.art === 'begrunnelse';
  const ubesvart = new Set(
    ikkeSvar ? manglende.filter((felt) => felt !== 'foresporsel_svar_ok') : manglende
  );
  const utfylt: Record<string, unknown> = { ...v };
  if (!ikkeSvar || !mangler(v.foresporsel_svar_ok)) delete utfylt.begrunnelse_ikke_svar;
  // Innsigelsen som står, besvarer spørsmålet (VS-U137 punkt 14).
  const staar = innsigelseneFoer(p, 'frist', krav.id, relasjon?.foresporsler).map(({ hjemmel }) =>
    fristspoersmaalForPunkt(hjemmel === '33.6.1' ? 'spesifisering' : hjemmel)
  );
  for (const felt of stilte) {
    if (felt === 'foresporsel_svar_ok' && ikkeSvar && mangler(v[felt])) continue;
    if (typeof v[felt] !== 'boolean') utfylt[felt] = !staar.includes(felt);
  }
  // Bare plasseringen trengs her. Feil og mangler leses av de urørte vurderingene.
  utfylt.frister = fristvurderinger(v, krav).map((f) => ({
    dager: utenGyldigeDager(f.dager) ? 0 : f.dager,
    ...(Array.isArray(f.gjelder_ikke) &&
    f.gjelder_ikke.length &&
    f.gjelder_ikke.every((h) => FRISTINNSIGELSER.some((i) => i === h))
      ? { gjelder_ikke: f.gjelder_ikke }
      : {}),
  }));
  if (utfylt.frist_varsel_ok !== false || !MENER_OM_VARSELET.some((m) => m === v.mener_om_varselet))
    delete utfylt.mener_om_varselet;
  return { v: utfylt, ubesvart, stilte };
}

/** Dagene er ikke oppgitt, eller kjernen avviser dem (`ugyldigIFristen`). De påvirker ikke lagene. */
const utenGyldigeDager = (d: unknown): boolean =>
  !(typeof d === 'number' && Number.isInteger(d) && d >= 0);

/**
 * Lagene i et svarutkast på fristen, også før alle spørsmålene er besvart (M-8 i BF-20). Et
 * ubesvart spørsmål om varselet, forespørselen, hindringen eller spesifiseringen regnes som at
 * innsigelsen ikke er gjort gjeldende, så laget kan endre seg når det besvares (S1-A), og
 * standpunktet står med `besvart: false` (#1925). Unntaket er § 33.4 og § 33.6.1 når
 * byggherrens innsigelse står før svaret: da gjentar svaret den (VS-U96 punkt 9 og 34). Lagene fra forholdet leses som i vederlaget
 * (`lageneIUtkastet`). Dagene påvirker ikke plasseringen (#1796). Kaster `UgyldigVurdering` når vurderingene av
 * fristene ikke er én per frist i kravet.
 */
export function lagIFristen(utkast: Svarutkast, p: Utledning, regler: Regelsett): LagIFristen {
  const u = p;
  const krav = kravetUtkastetGjelder(p, utkast);
  const { v, ubesvart, stilte } = utfylt(utkast.vurderinger, p, krav);
  let n = 0;
  const lagret = STANDPUNKTER_I_FRISTEN(v, krav, p, () => `utkast-${n++}`);
  const svar = {
    spor: 'frist' as const,
    standpunkter: standpunkterISvaret('frist', { standpunkter: lagret }),
    utregning: {},
  };
  const { grunner, virkning, lag, etikett, iBrevet } = lageneIUtkastet(svar, krav, p, regler);
  const fristene = fristvurderinger(utkast.vurderinger, krav);
  const utenDager = new Set(
    fristene.filter((f) => typeof f.dager !== 'number').map((f) => f.gjelder)
  );
  const forutsetninger = forutsetningene<Forutsetning>(
    svar.standpunkter,
    lag,
    grunner.map((grunn) => ({ grunn })),
    (p, t) =>
      t.art === 'dager' && !gjelderFristen(p, t.gjelderIkke) ? null : innsigelsenIFristen(p)
  );
  const valgfri: LagIFristen['stilt'] = [];
  const stilt: LagIFristen['stilt'] = [];
  const ubesvarte: LagIFristen['ubesvart'] = [];
  const still = (spoersmaal: LagIFristen['stilt'][number], besvart: boolean) => {
    stilt.push(spoersmaal);
    if (!besvart) ubesvarte.push(spoersmaal);
  };
  for (const spoersmaal of stilte) still({ spoersmaal }, !ubesvart.has(spoersmaal));
  const spesifiseringenForSent =
    stilte.includes('spesifisert_krav_ok') && utkast.vurderinger.spesifisert_krav_ok === false;
  for (const f of fristene) {
    // Dagene kontrolleres som manglende etter punkt 33.5 (`kontroller` i regelsettet).
    still({ spoersmaal: 'dager', gjelder: f.gjelder }, !mangler(f.dager));
    const d = svar.standpunkter.find((p) => p.art === 'dager' && p.gjelder === f.gjelder);
    const gjelder = (p: Standpunkt) => d?.art === 'dager' && gjelderFristen(p, d.gjelderIkke);
    if (svar.standpunkter.some((p) => p.art === 'rettidighet' && gjelder(p))) {
      const felt = { spoersmaal: 'hvis_tapt' as const, gjelder: f.gjelder };
      still(felt, true);
      valgfri.push(felt);
    }
    if (
      spesifiseringenForSent &&
      svar.standpunkter.some((p) => p.art === 'spesifisering' && gjelder(p))
    )
      still(
        { spoersmaal: 'dager_maatte_forstaa', gjelder: f.gjelder },
        !maatteForstaaUbesvart({ ...f, spesifisert_krav_ok: false })
      );
  }
  return {
    stilt,
    ubesvart: ubesvarte,
    ugyldig: utenom(
      ugyldigIFristen(utkast.vurderinger, fristene, krav, u, svar.standpunkter),
      ubesvarte
    ),
    valgfri,
    standpunkter: svar.standpunkter.map((s, i) => ({
      art: s.art,
      ...(s.art === 'rettidighet' ? { hjemmel: s.hjemmel } : {}),
      ...(s.art === 'dager' ? { gjelder: s.gjelder } : {}),
      besvart: s.art === 'dager' ? !utenDager.has(s.gjelder) : !ubesvart.has(spoersmaaletFor(s)!),
      virkning: virkning[i]!,
      iBrevet: iBrevet[i]!,
      etikett: etikett[i]!,
      forutsetninger: forutsetninger[i]!,
    })),
  };
}

/**
 * Svarene i utkastet kontrollene av fristen avviser når svaret sendes (#2156), for hver frist
 * med de krevde dagene: spørsmålene om hele kravet og dagene (`kontroller` i regelsettet, punkt
 * 33.5 og 33.6.2), og dagene byggherren måtte forstå (`kontrollerSpesifiseringen`,
 * VS-U4) når dagene og spesifiseringen er godtatt. Også de ubesvarte, som kalleren tar ut.
 */
function ugyldigIFristen(
  v: Svarutkast['vurderinger'],
  fristene: ReturnType<typeof fristvurderinger>,
  krav: Krav,
  u: Utledning,
  standpunkter: Standpunkt[]
): LagIFristen['ugyldig'] {
  const krevd = innholdIFristen(krav).frister;
  const foresporsel = foresporselForFristsvar(u, v.foresporsler, krav);
  const hele = new Set<string | undefined>(Object.values(SPOERSMAALET));
  return fristene.flatMap((f, i): LagIFristen['ugyldig'] => {
    const feil = avvisteFelt(() =>
      kontrollerFristen(vurderingenAvFristen(v, f), fristkravet(krevd[i]!.dager, foresporsel))
    );
    // Kontrollen leser dagene og spesifiseringen og kjører når de er godtatt, også når et
    // annet spørsmål er ubesvart. Sendingen kjører den først når hele fristen er godtatt.
    const dagfeil = feil.godkjent_dager
      ? {}
      : avvisteFelt(() =>
          kontrollerDagtall(
            innsigelseneForFristen(standpunkter, f.gjelder_ikke),
            f.dager as number,
            feil.spesifisert_krav_ok ? undefined : f.dager_maatte_forstaa,
            f.hvis_tapt
          )
        );
    return [
      ...Object.keys(feil).flatMap((felt): LagIFristen['ugyldig'] =>
        felt === 'godkjent_dager'
          ? [{ spoersmaal: 'dager' as const, gjelder: f.gjelder }]
          : felt === 'mener_om_varselet'
            ? [{ spoersmaal: 'frist_varsel_ok' as const }]
            : hele.has(felt)
              ? [{ spoersmaal: felt as Fristspoersmaal }]
              : // VS-U95: samme spørsmål etter § 33.6.2, én gang.
                (felt === 'begrunnelse_ikke_svar' || felt === 'mener_om_svaret') &&
                  !Object.hasOwn(feil, 'foresporsel_svar_ok')
                ? [{ spoersmaal: 'foresporsel_svar_ok' as const }]
                : []
      ),
      ...Object.keys(dagfeil).map((felt) => ({
        spoersmaal: felt as FeltIFristen,
        gjelder: f.gjelder,
      })),
    ];
  });
}

/**
 * Fristene i kravet slik de lagres (KA-U79): en registrert frist får nummeret og navnet fra
 * fristtabellen for prosjektet (GFK-U23, MM-U50), og en frist uten `id` får `id` til fristen i
 * kontrakten som har stått med samme `fristnoekkel` i sporet, ellers en ny (KA-U76).
 * Nyttelastkontrollen har kontrollert fristene mot sporet før dette.
 */
function fristeneSomLagres(
  innhold: Record<string, unknown>,
  u: Utledning,
  kontekst: Pick<Kontekst, 'nyId' | 'kontraktsfrister'>
): Record<string, unknown> {
  const { eier } = fristeneISporet(u.spor.frist.krav, alleKravene(u, 'frist'));
  const frister = (innhold.frister as Record<string, unknown>[]).map((p) => {
    const id = (p.id as string | undefined) ?? eier.get(fristnoekkel(p)) ?? kontekst.nyId();
    const f = registrertFrist(p.frist_id, kontekst.kontraktsfrister);
    // `fristIkkeRegistrert` har avvist en frist som ikke står i fristtabellen. Uten den står
    // fristen uten navn, og kjernen forstår ikke kravet den skriver (MM-U2).
    return f ? { id, ...f, dager: p.dager } : { ...p, id };
  });
  return { ...innhold, frister };
}

/**
 * Den registrerte fristen `fristId` med nummeret og navnet fra fristtabellen for prosjektet, slik
 * den lagres (KA-U79, GFK-U23, MM-U50), eller `null`.
 */
export function registrertFrist(
  fristId: unknown,
  kontraktsfrister: Kontekst['kontraktsfrister']
): { frist_id: number; nummer?: string; navn: string } | null {
  const f = fristId === undefined ? undefined : kontraktsfrister.find((x) => x.fristId === fristId);
  return f
    ? { frist_id: f.fristId, ...(f.nummer === null ? {} : { nummer: f.nummer }), navn: f.navn }
    : null;
}

/**
 * KA-U79, GFK-U23: en registrert frist står i fristtabellen for prosjektet. Prosjektgrensen
 * holdes av fristtabellen i konteksten. Brukes for kravet og for postene i endringsordren.
 */
export function fristerIkkeRegistrert(
  frister: readonly { frist_id?: unknown }[],
  kontraktsfrister: Kontekst['kontraktsfrister']
): Avvisning | null {
  for (const p of frister)
    if (p.frist_id !== undefined && !registrertFrist(p.frist_id, kontraktsfrister))
      return avvis(
        'FRIST_IKKE_REGISTRERT',
        `Fristen ${String(p.frist_id)} er ikke registrert for prosjektet. Angi nummeret og navnet kontrakten gir den i stedet.`
      );
  return null;
}

/** KA-U79, GFK-U23: en registrert frist i kravet står i fristtabellen for prosjektet saken hører til. */
function fristIkkeRegistrert(
  k: Extract<Kommando, { type: 'krav' }>,
  kontekst: Pick<Kontekst, 'kontraktsfrister'>
): Avvisning | null {
  return fristerIkkeRegistrert(
    (k.innhold.frister ?? []) as Record<string, unknown>[],
    kontekst.kontraktsfrister
  );
}

/** Skrivingen i fristen (`SKRIVING`). */
export const SKRIVING_I_FRISTEN = {
  kravinnhold: (innhold, u, kontekst, brevet) => ({
    ...fristeneSomLagres(innhold, u, kontekst),
    viser_til: fristvarsleneSomLagres(innhold, u, kontekst.nyId, brevet),
    ...(innhold.svarer_paa ? { svarer_paa: innhold.svarer_paa } : {}),
  }),
  svaret: (svar) => {
    const {
      godkjenner_hele_kravet: godkjennerHeleKravet,
      maa_godtas_paa_nytt: maaGodtas,
      ...grunnlag
    } = svar.beslutningsgrunnlag as Record<string, unknown>;
    // #3541. Grunnlaget fryser fortsatt virkningen fra forholdet og brevets linje.
    delete svar.utregning;
    if (godkjennerHeleKravet === undefined) return svar;
    delete grunnlag.sammenfall;
    return {
      ...svar,
      godkjenner_hele_kravet: godkjennerHeleKravet,
      ...(maaGodtas ? { maa_godtas_paa_nytt: maaGodtas } : {}),
      beslutningsgrunnlag: grunnlag,
    };
  },
  kontekstsperre: fristIkkeRegistrert,
} satisfies Sporsskriving;

/**
 * Fristkravet byggherren godkjente (`Sporsenighetsvei.kravet`). Fristene byggherren ikke ga dager
 * for, trekkes. Navnet og den registrerte fristen er fra den siste versjonen med fristen (VS-U88
 * punkt 13).
 */
const godkjentFristkrav: Sporsenighetsvei['kravet'] = (godkjent, besvart, krav) => {
  const { sist, forrige } = fristeneISporet(krav, []);
  const frister = innholdIFristen(besvart).frister.flatMap(({ id }) =>
    godkjent.has(id) ? [{ ...sist.get(id)!, dager: godkjent.get(id)! }] : []
  );
  const { trekker, uendret } = motForrigeVersjon(frister, [...forrige.values()]);
  return uendret ? null : { frister, ...(trekker.length ? { trekker } : {}) };
};

/** KA-U92: `Sporsenighetsvei` i fristen. */
export const ENIGHETSVEI_I_FRISTEN: Sporsenighetsvei = {
  tallene: dageneILagene,
  innsigelse: (p, svar) =>
    utregningIFristen(svar.utregning).frister.some((r) => r.innsigelser.some((i) => i.id === p.id)),
  kravet: godkjentFristkrav,
};
