/**
 * Frysingen av svaret på fristkravet: det svaret gir i dager, når det godkjenner hele kravet, og
 * serverens utregning og kontrollen av byggherrens vurderinger (B-13). `frosset/standpunkt.ts`
 * slår opp her gjennom `FRYSING`, og `frosset/utregning.ts` gjennom `UTREGNING` (#1783).
 */

import {
  kontroller,
  resultatAvDager,
  type Fristkrav,
  type Fristvurdering,
} from '../../regler/frist.ts';
import { UgyldigVurdering } from '../../regler/feil.ts';
import {
  kontrollerAntallVedTap,
  kontrollerSpesifiseringen,
  kontrollerTapstallet,
} from '../../regler/svarkontroll.ts';
import {
  avvisUkjenteFelt,
  type Svarinnhold,
  type Svarsfrysing,
  type Svarsutregning,
  type Svarvurdering,
  type Utregningsgrunnlag,
} from '../../frosset/byggeklosser.ts';
import {
  gjelderFristen,
  erInnsigelseIFristen,
  innholdIFristen,
  svaretGjelderFristvarselet,
  utregningIFristen,
} from './format.ts';
import { HJEMMEL } from '../../format/format.ts';
import { standpunkterISvaret } from '../../format/leser.ts';
import { Uforstaatt, ukjenteFelt } from '../../format/skjema.ts';
import type { Foresporselsrelasjon } from '../../utledning/foresporsler.ts';
import type { Krav, Standpunkt, Fristrad, Utfall } from '../../typer.ts';

/** Enighet og godtakelse gjelder det samme tallet som i svaret. */
function utfallIFristen(svar: Svarinnhold): Utfall {
  return {
    frister: utregningIFristen(svar.utregning).frister.map(
      ({ gjelder, godkjent_dager: dager }) => ({ gjelder, dager })
    ),
  };
}

export function virksomInnsigelse(p: Standpunkt, svar: Svarinnhold): boolean {
  return erInnsigelseIFristen(p) && !svar.beslutningsgrunnlag?.uten_virkning?.includes(p.id);
}

export function standpunkteneGodkjennerFristen(svar: Svarinnhold): boolean {
  // Etter en uforstått rad kan en senere kravversjon mangle i journalen.
  if (svaretGjelderFristvarselet(svar) || !('frister' in svar.utregning)) return false;
  // VS-U146 nr. 12 og MM-U9. Et unntak for alle fristene er fortsatt en innsigelse.
  // En innsigelse som var uten virkning da brevet ble sendt, teller derimot ikke.
  return (
    !svar.standpunkter.some((p) => virksomInnsigelse(p, svar)) &&
    utregningIFristen(svar.utregning).frister.every((r) => r.resultat === 'godkjent')
  );
}

export const FRYSING_I_FRISTEN = {
  utfall: utfallIFristen,
  godkjennerHeleKravet: standpunkteneGodkjennerFristen,
  vilkaar: 'forhold_avklart',
} satisfies Svarsfrysing;

// ---------- Utregningen av svaret (B-13) ----------

/** Feltene kjernen leser i vurderingene i svaret på fristen (`regnUtFrist`, `standpunkter`). */
const FRISTVURDERINGER = new Set<string>([
  'frist_varsel_ok',
  'mener_om_varselet',
  'spesifisert_krav_ok',
  'foresporsel_svar_ok',
  'foresporsler',
  'mener_om_svaret',
  'begrunnelse_ikke_svar',
  'vilkar_oppfylt',
  'frister',
]);

/** Byggherrens vurdering av dagene for én frist i kravet, med fristens `id` (`gjelder`). */
export interface Dagvurdering {
  gjelder: string;
  dager?: unknown;
  dager_maatte_forstaa?: unknown;
  hvis_tapt?: unknown;
  gjelder_ikke?: unknown;
  /** Med 0 dager: fristen skal bli 0 dager (EO-U73 ledd 2). */
  blir_null?: unknown;
}

const DAGVURDERINGEN: ReadonlySet<string> = new Set([
  'dager',
  'dager_maatte_forstaa',
  'blir_null',
  'hvis_tapt',
  'gjelder_ikke',
]);

/**
 * Vurderingene for fristene i kravet, én per frist og i kravets rekkefølge (KA-U74). Svaret
 * gjelder én kravversjon, så rekkefølgen binder vurderingen til fristen. Kaster
 * `UgyldigVurdering` når antallet ikke stemmer, eller en vurdering har ukjente felt.
 */
export function fristvurderinger(v: Svarvurdering, krav: Krav): Dagvurdering[] {
  const frister = innholdIFristen(krav).frister;
  const liste = v.frister;
  const feil = (grunn: string) => new UgyldigVurdering({ frister: grunn });
  if (!Array.isArray(liste) || liste.length !== frister.length)
    throw feil('svaret må ha én vurdering for hver frist i kravet, i samme rekkefølge');
  return liste.map((x: unknown, i) => {
    if (typeof x !== 'object' || x === null) throw feil(`vurdering ${i + 1} er ikke et objekt`);
    const r = x as Record<string, unknown>;
    const ukjent = ukjenteFelt(r, DAGVURDERINGEN);
    if (ukjent.length) throw feil(`vurdering ${i + 1} har feltene ${ukjent.join(', ')}`);
    return {
      gjelder: frister[i]!.id,
      dager: r.dager,
      hvis_tapt: r.hvis_tapt,
      gjelder_ikke: r.gjelder_ikke,
      dager_maatte_forstaa: r.dager_maatte_forstaa,
      blir_null: r.blir_null,
    };
  });
}

/**
 * Kravet slik regelsettet leser det for én frist med `krevd` dager, ut fra forespørselen etter
 * § 33.6.2 svaret gjelder. Svarskjemaet leser spørsmålene av det samme (#1925).
 */
export const fristkravet = (
  krevd: number,
  foresporsel: Foresporselsrelasjon | null
): Fristkrav => ({
  krevd_dager: krevd,
  varsel_type: 'spesifisert',
  er_svar_paa_foresporsel: foresporsel?.art === 'svar',
  viser_til_foresporsel: foresporsel?.art === 'foresporsel',
  har_begrunnelse_etter_b: foresporsel?.art === 'begrunnelse',
  // § 33.4 vurderes også når kravet svarer på forespørselen, som uten den.
  har_innsigelse_mot_varsel: true,
  har_tidligere_varsel_i_tide: false,
});

/** Vurderingen av én frist slik regelsettet leser den: vurderingene av hele kravet og dagene. */
export const vurderingenAvFristen = (v: Svarvurdering, f: Dagvurdering): Fristvurdering => ({
  frist_varsel_ok: v.frist_varsel_ok as boolean | undefined,
  spesifisert_krav_ok: v.spesifisert_krav_ok as boolean | undefined,
  mener_om_svaret: v.mener_om_svaret,
  mener_om_varselet: v.mener_om_varselet,
  foresporsel_svar_ok: v.foresporsel_svar_ok as boolean | undefined,
  begrunnelse_ikke_svar: v.begrunnelse_ikke_svar as boolean | undefined,
  vilkar_oppfylt: v.vilkar_oppfylt as boolean | undefined,
  godkjent_dager: f.dager,
  blir_null: f.blir_null,
});

/** VS-U163 punkt 3 og 5. Brukes også i et uferdig utkast. */
export function innsigelseneForFristen(
  grunner: readonly Standpunkt[],
  unntak: unknown
): Standpunkt[] {
  if (unntak === undefined) return grunner.filter((p) => gjelderFristen(p));
  if (
    !Array.isArray(unntak) ||
    !unntak.length ||
    new Set(unntak).size !== unntak.length ||
    unntak.some((h) => !grunner.some((p) => gjelderFristen(p) && 'hjemmel' in p && p.hjemmel === h))
  )
    throw new UgyldigVurdering({ gjelder_ikke: 'må vise til ulike innsigelser i svaret' });
  return grunner.filter((p) => gjelderFristen(p, unntak));
}

export function vilkaarForDagtall(innsigelser: readonly Standpunkt[]) {
  return {
    tap: innsigelser.some((p) => p.art === 'rettidighet'),
    hindret: !innsigelser.some((p) => p.art === 'hindring'),
  };
}

/** De samme grensene ved utfylling, sending og gjenlesing. */
export function kontrollerDagtall(
  innsigelser: readonly Standpunkt[],
  dager: number,
  vedBegrensning: unknown,
  vedTap: unknown
) {
  const begrenset = kontrollerSpesifiseringen({
    spesifisert_krav_ok: !innsigelser.some((p) => p.art === 'spesifisering'),
    dager_maatte_forstaa: vedBegrensning,
    dager,
  });
  const { tap, hindret } = vilkaarForDagtall(innsigelser);
  kontrollerTapstallet(vedTap, tap, begrenset, dager, hindret);
  return { tap, begrenset, hindret };
}

/**
 * Standpunktene i svaret på fristkravet av vurderingene, i formatet de lagres i. `varsel` gir
 * varselet etter § 33.4 svaret påberoper, og `foresporsel` er forespørselen etter § 33.6.2 svaret
 * gjelder. Utregningen og skjemaet bygger på de samme standpunktene (#2242).
 */
export function standpunkterIFristen(
  v: Svarvurdering,
  krav: Krav,
  varsel: () => { gjelder: string; alle: string[] },
  foresporsel: Foresporselsrelasjon | null,
  nyId: () => string
): Record<string, unknown>[] {
  const ut: Record<string, unknown>[] = [];
  // VS-U163 punkt 2 og 3: ett standpunkt til alle varslene i kravversjonen.
  if (typeof v.frist_varsel_ok === 'boolean') {
    const { gjelder, alle } = varsel();
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder,
      ...(v.frist_varsel_ok ? {} : { mot_varslene: alle }),
      hjemmel: HJEMMEL.frist,
      i_tide: v.frist_varsel_ok,
      ...(v.frist_varsel_ok === false && v.mener_om_varselet !== undefined
        ? { mener: v.mener_om_varselet }
        : {}),
    });
  }
  ut.push(...standpunktTilSvaret(v, foresporsel, nyId));
  if (typeof v.vilkar_oppfylt === 'boolean')
    ut.push({ id: nyId(), art: 'hindring', oppfylt: v.vilkar_oppfylt });
  const frister = fristvurderinger(v, krav);
  if (typeof v.spesifisert_krav_ok === 'boolean')
    ut.push({
      id: nyId(),
      art: 'spesifisering',
      gjelder: krav.id,
      hjemmel: '33.6.1',
      i_tide: v.spesifisert_krav_ok,
    });
  // KA-U74: dagene for hver frist i kravet.
  for (const f of frister)
    ut.push({
      id: nyId(),
      art: 'dager',
      gjelder: f.gjelder,
      dager: f.dager,
      ...(f.hvis_tapt !== undefined ? { hvis_tapt: f.hvis_tapt } : {}),
      ...(f.gjelder_ikke !== undefined ? { gjelder_ikke: f.gjelder_ikke } : {}),
      ...(f.dager_maatte_forstaa != null ? { dager_maatte_forstaa: f.dager_maatte_forstaa } : {}),
      ...(f.blir_null === true ? { blir_null: true } : {}),
    });
  return ut;
}

export function standpunktTilSvaret(
  v: Svarvurdering,
  foresporsel: Foresporselsrelasjon | null,
  nyId: () => string
) {
  const ut: Record<string, unknown>[] = [];
  // VS-U17, VS-U29: svaret på forespørselen etter § 33.6.2, som kravet eller begrunnelsen.
  if (typeof v.foresporsel_svar_ok === 'boolean' && foresporsel)
    ut.push({
      id: nyId(),
      art: 'rettidighet',
      gjelder: foresporsel.gjelder,
      hjemmel: '33.6.2',
      i_tide: v.foresporsel_svar_ok,
      foresporsler: foresporsel.foresporsler,
      ...(v.foresporsel_svar_ok === false && v.mener_om_svaret !== undefined
        ? { mener: v.mener_om_svaret }
        : {}),
    });
  // VS-U95: i stedet for rettidigheten, uten virkning.
  if (v.begrunnelse_ikke_svar === true && foresporsel?.art === 'begrunnelse')
    ut.push({
      id: nyId(),
      art: 'ikke_svar',
      foresporsler: foresporsel.foresporsler,
      gjelder: foresporsel.gjelder,
      hjemmel: '33.6.2',
    });
  return ut;
}

/**
 * Standpunktene vurderingene gir, lest som et lagret svar. Kontrollene over har avvist det lesingen
 * avviser; gjør de det ikke, er vurderingen ugyldig, ikke en feil på serveren (`UgyldigVurdering`).
 */
function lest<T>(les: () => T): T {
  try {
    return les();
  } catch (feil) {
    if (feil instanceof Uforstaatt) throw new UgyldigVurdering({ standpunkter: feil.message });
    throw feil;
  }
}

/**
 * VS-U163 punkt 6 og VS-U169. De to tapsgrunnene har samme følge. Uten
 * hindring er det første tallet alltid null (RS-40).
 * Bare de aktuelle alternativene sammenliknes ved revisjon (#3541).
 */
export function dageneFraStandpunktene(
  standpunkter: readonly Standpunkt[],
  krav: Krav,
  utenVirkning: readonly string[] = []
): { frister: Fristrad[] } {
  const frister = innholdIFristen(krav).frister;
  const dagene = standpunkter.filter((p) => p.art === 'dager');
  if (dagene.length !== frister.length || dagene.some((d, i) => d.gjelder !== frister[i]!.id))
    throw new Uforstaatt('dagene i svaret er ikke de samme fristene som i kravet');
  // MM-U9. En innsigelse som var uten virkning i brevet, gir heller ikke tap ved gjenlesing.
  const paaberopt = standpunkter.filter(erInnsigelseIFristen);
  if (
    new Set(utenVirkning).size !== utenVirkning.length ||
    utenVirkning.some((id) => !paaberopt.some((p) => p.id === id))
  )
    throw new Uforstaatt('uten_virkning må vise til ulike innsigelser i fristsvaret');
  const grunner = paaberopt.filter((p) => !utenVirkning.includes(p.id));
  return {
    frister: dagene.map((d, i) => {
      const krevd = frister[i]!.dager;
      if (d.vurdert > krevd || (d.blirNull && d.vurdert !== 0))
        throw new Uforstaatt('dagene i standpunktet strider mot kravet eller blir_null');
      // MM-U60. Bevar standpunkt og tall også når den fryste virkningen er «uten virkning».
      const aktuelle = innsigelseneForFristen(paaberopt, d.gjelderIkke);
      const innsigelser = aktuelle.filter((p) => grunner.includes(p));
      const utenVirkning = (art: Standpunkt['art']) =>
        aktuelle.some((p) => p.art === art) && !innsigelser.some((p) => p.art === art);
      const { tap, begrenset, hindret } = kontrollerDagtall(
        innsigelser,
        d.vurdert,
        utenVirkning('spesifisering') ? undefined : d.dagerMaatteForstaa,
        utenVirkning('rettidighet') ? undefined : d.hvisTapt
      );
      const alternativer: Fristrad['alternativer'] = [];
      if (tap) alternativer.push({ ved: 'tap', dager: d.hvisTapt ?? 0 });
      if (!hindret) alternativer.push({ ved: 'manglende_hindring', dager: 0 });
      if (begrenset !== null) alternativer.push({ ved: 'begrensning', dager: begrenset });
      alternativer.push({ ved: 'ellers', dager: d.vurdert });
      const godkjent = alternativer[0]!.dager;
      return {
        gjelder: d.gjelder,
        innsigelser,
        ...(tap && d.hvisTapt === undefined ? { taptUtenTall: true as const } : {}),
        resultat: resultatAvDager(
          hindret,
          krevd,
          godkjent,
          d.blirNull && alternativer.length === 1
        ),
        godkjent_dager: godkjent,
        ...(alternativer.length > 1
          ? {
              subsidiaert_resultat: resultatAvDager(true, krevd, d.vurdert, d.blirNull),
              subsidiaert_godkjent_dager: d.vurdert,
            }
          : {}),
        alternativer,
      };
    }),
  };
}

function regnUtFrist(
  v: Svarvurdering,
  { krav, foresporsel }: Utregningsgrunnlag
): Record<string, unknown> {
  avvisUkjenteFelt(v, FRISTVURDERINGER, 'fristen');
  const krevd = innholdIFristen(krav).frister.map((f) => f.dager);
  const fristene = fristvurderinger(v, krav);
  fristene.forEach((f, i) => {
    kontroller(vurderingenAvFristen(v, f), fristkravet(krevd[i]!, foresporsel));
    kontrollerAntallVedTap(f.hvis_tapt);
  });
  let n = 0;
  const lagret = standpunkterIFristen(
    v,
    krav,
    () => ({ gjelder: krav.id, alle: [krav.id] }),
    foresporsel,
    () => `utregning-${n++}`
  );
  return lest(() =>
    dageneFraStandpunktene(standpunkterISvaret('frist', { standpunkter: lagret }), krav)
  );
}

export const UTREGNING_I_FRISTEN = {
  regnUt: regnUtFrist,
  utenforOmfanget: () => null,
} satisfies Svarsutregning;

/** Feltene klienten skal ha regnet likt med serveren (`SAMMENLIKNES`). */
export const SAMMENLIKNES_I_FRISTEN = [
  'frister.gjelder',
  'frister.resultat',
  'frister.godkjent_dager',
];
