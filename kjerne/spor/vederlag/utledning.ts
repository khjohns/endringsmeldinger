import { utregningenFraStandpunktene } from './frysing.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import { kravMedVarselendringer } from '../../format/varselendringer.ts';
import { erFristvarsler } from '../../typer.ts';
import { beloep } from '../../regler/beloep.ts';
import { resultatAvBeloep } from '../../regler/vederlag.ts';
import { varseloppslagVedSvaret, varseloppslag } from '../../format/varselendringer.ts';
/**
 * Utledningen i vederlagssporet: versjonsreglene for kravpostene, varselet hver kravpost
 * bygger på, og lesereglene i 4.2 som er vederlagets egne (`KONTROLLER_I_VEDERLAGET`, som
 * `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`, #1783).
 *
 * Versjonsreglene for kravpostene er versjonsregelen for postene i `spor/poster/utledning.ts`
 * (KA-U53, KA-U56, KA-U75, #1778), og betegnelsen er P1, P2 og så videre (KA-U53).
 */

import {
  innholdIVederlaget,
  justerteEnhetspriser,
  kravposterI,
  varselhjemmel,
  stedetForVarselet,
  varslenePostenTrenger,
  vederlagsvarsleneI,
  type Vederlagsvarsel,
  harKrevdTilbud,
  svarenePaaKravpostene,
  beloepetErAvslaatt,
} from './format.ts';
import type {
  Bakover,
  Kunnskapsopplysning,
  LestVarsel,
  Sporskontroller,
  Sporutledning,
  Ugyldig,
  Utledning,
  Utsagn,
} from '../../utledning/typer.ts';
import { betingelsenFraForholdet } from '../../utledning/gjeldende.ts';
import { alleKravene, falletVedEgetTrekk } from '../../utledning/bortfallet.ts';
import { registrertDato } from '../../format/leser.ts';
import { brevene } from '../forhold/utledning.ts';
import { posteneStrider, type Versjonsinndata } from '../poster/utledning.ts';
import {
  erKravpostvarselhjemmel,
  etterBeregningsregel,
  type Krav,
  type Kravpost,
  type Kravpostvarsel,
  type Dokument,
  type Domenehendelse,
  type Standpunkt,
  type Svar,
  type Vederlagsledd,
  type VarselOmVederlaget,
} from '../../typer.ts';

type Kravversjonsinndata = { kravposter?: Versjonsinndata['poster']; trekker?: readonly unknown[] };

/**
 * Hvorfor kravpostene i den nye kravversjonen strider mot de tidligere versjonene i sporet,
 * eller `null`, etter versjonsregelen for postene (`posteneStrider`). `lagret` sier om
 * innholdet er en lagret versjon eller en kommando, og `andre` er de andre kravversjonene i sporet
 * (`kravversjoneneKravetProevesMot`).
 */
export const kravposteneStrider = (
  ny: Kravversjonsinndata,
  tidligere: readonly Pick<Krav, 'innhold'>[],
  lagret: boolean,
  andre: readonly Pick<Krav, 'innhold'>[]
): string | null =>
  (ny.kravposter ?? []).filter((p) => (p as Kravpost).saerskilt === 'rigg_og_drift').length > 1
    ? 'har mer enn én kravpost for rigg og drift'
    : posteneStrider(
        { poster: ny.kravposter, trekker: ny.trekker },
        tidligere.map(kravposterI),
        lagret,
        'kravpost',
        andre.map(kravposterI)
      );

/** Siste utgave av hver post, også postene som senere ble trukket (KA-U75). */
function sisteUtgaver(krav: readonly Krav[]) {
  const poster = new Map<string, Kravpost>();
  for (const k of [...krav].reverse()) {
    for (const post of kravposterI(k)) if (!poster.has(post.id)) poster.set(post.id, post);
  }
  return poster;
}

/** Kravposten `id` i den siste kravversjonen med den, også når den er trukket (KA-U75, OV-U119). */
export const sisteUtgaveAvKravposten = (u: Utledning, id: string): Kravpost | undefined =>
  sisteUtgaver(u.spor.vederlag.krav).get(id);

/** Beløpsresultatet gjelder bare et oppgitt beløp i det valgte leddet, aldri tap eller en beregningsregel. */
export function beloepsresultatet(svar: Svar, post: Kravpost, ledd: Vederlagsledd) {
  return ledd.beloep === undefined
    ? null
    : resultatAvBeloep(
        beloep(post.beloep)!,
        beloep(ledd.beloep)!,
        false,
        !beloepetErAvslaatt(svar, post.id, ledd)
      );
}

/** MM-U79 og VS-U146 punkt 11. Bruk varslene da byggherren svarte. */
export function besvarteKravposter(u: Utledning, svar: Svar) {
  const krav = alleKravene(u, 'vederlag').find((k) => k.id === svar.gjelder)!;
  const da = varseloppslagVedSvaret(brevene(u), svar).krav(krav);
  const rader = new Map(svarenePaaKravpostene(svar).map((r) => [r.gjelder, r]));
  return kravposterI(da).map((post) => {
    const rad = rader.get(post.id)!;
    const beloepsresultat = beloepsresultatet(svar, post, rad.ledd[0]!);
    return { krav: krav.id, post, svar: rad, beloepsresultat };
  });
}

type Kravposttilstand =
  | 'trukket'
  | 'bortfalt'
  | 'ubesvart'
  | 'besvart'
  | 'venter_paa_tilbud'
  | 'betinget'
  | 'avgjort';

/** OV-U144, KA-U75 og VS-U146 punkt 12. En ny versjon kan bruke samme post
 * uten at det forrige svaret gjelder den. Et nytt krav etter bortfall starter en ny rekke.
 */
export function tilstandenIVederlaget(u: Utledning) {
  const spor = u.spor.vederlag.gjeldendeKrav ? u.spor.vederlag : u.bortfalt.vederlag;
  const { gjeldendeKrav, sisteSvar, enighet } = spor;
  if (!gjeldendeKrav) return [];
  const fall = u.bortfall[gjeldendeKrav.id];
  const rekke = spor.krav.filter((k) => u.bortfall[k.id]?.utsagn === fall?.utsagn);
  const besvarte =
    sisteSvar && rekke.some((k) => k.id === sisteSvar.gjelder)
      ? besvarteKravposter(u, sisteSvar)
      : [];
  const poster = sisteUtgaver([...rekke.slice(0, -1), gjeldendeKrav]);
  const naa = new Set(kravposterI(gjeldendeKrav).map((p) => p.id));
  const trukket = falletVedEgetTrekk(u, 'vederlag', gjeldendeKrav.id);
  return [...poster.values()].map((post) => {
    const besvart = besvarte.find((p) => p.post.id === post.id) ?? null;
    const svar = !fall && spor.gjeldendeSvar && besvart ? besvart.svar : null;
    const tilstand = (): Kravposttilstand => {
      if (!naa.has(post.id) || trukket) return 'trukket';
      if (fall) return 'bortfalt';
      if (!svar) return 'ubesvart';
      if (!enighet) return 'besvart';
      if (svar.venter) return 'venter_paa_tilbud';
      if (enighet.grunnlag.vilkaar !== null && betingelsenFraForholdet(u, 'vederlag'))
        return 'betinget';
      return 'avgjort';
    };
    return { post, svar, besvart, tilstand: tilstand() };
  });
}

/**
 * EO-U65, EO-U69: byggherren har i et svar bedt om tilbud for kravposten `id` (OV-U115 punkt 5a),
 * også i et svar som ikke er det gjeldende.
 */
export const byggherrenHarBedtOmTilbud = (u: Utledning, id: string | undefined): boolean =>
  id !== undefined && u.spor.vederlag.svar.some((s) => harKrevdTilbud(s, id));

/** Varslene kravpostene i brevene bygger på, det første stedet hvert av dem står (VS-U146 punkt 9). */
export function kravpostvarsleneISaken(u: Pick<Utledning, 'journal'>): Kravpostvarsel[] {
  return [...varseloppslag(brevene(u)).kjente.values()]
    .map((x) => x.varsel)
    .filter(
      (v): v is Kravpostvarsel =>
        v.hjemmel !== '32.2' && v.hjemmel !== '33.4' && v.hjemmel !== '34.1.2'
    );
}

/** Varslene etter § 34.1.2 vederlagskravene og de korte brevene viser til (VS-U164). */
export const varsleneOmVederlaget = (u: Pick<Utledning, 'journal'>): VarselOmVederlaget[] =>
  [...varseloppslag(brevene(u)).kjente.values()]
    .map((x) => x.varsel)
    .filter((v): v is VarselOmVederlaget => v.hjemmel === '34.1.2');

/**
 * Varselet etter `hjemmel` innsigelsen mot kravposten `p` gjelder: det av varslene kravposten bygger på som ble sendt
 * først (VS-U146 punkt 9 og 12), for standpunktet har plass til ett. `undefined` når kravet ikke sier det.
 */
export function varseletForKravposten(
  p: Pick<Kravpost, 'varsler'>,
  hjemmel: Kravpostvarsel['hjemmel']
): Kravpostvarsel | undefined {
  let foerst: Kravpostvarsel | undefined;
  for (const v of p.varsler ?? [])
    if (v.hjemmel === hjemmel && (!foerst || v.henvisning.dato < foerst.henvisning.dato))
      foerst = v;
  return foerst;
}

/**
 * Varselet for hver kravpost i kravet `k` og hver bestemmelse den trenger et etter. Kravposten står i stedet når
 * kravet ikke sier noe om varselet.
 */
export const varsleneForKravpostene = (
  k: Krav
): { post: string; hjemmel: Kravpostvarsel['hjemmel']; varsel: string }[] =>
  kravposterI(k).flatMap((p) =>
    varslenePostenTrenger(p).map((hjemmel) => varseletVedKravposten(p, hjemmel))
  );

/** Varselet etter `hjemmel` for kravposten `p`, også når den ikke trenger et (VS-U167). */
export const varseletVedKravposten = (p: Kravpost, hjemmel: Kravpostvarsel['hjemmel']) => ({
  post: p.id,
  hjemmel,
  varsel: varseletForKravposten(p, hjemmel)?.id ?? p.id,
});

/**
 * Hvorfor varslene brevet `d` viser til i vederlaget, ikke henger sammen med saken før det (`foer`), eller `null`: hvert
 * varsel står i brevet selv eller et tidligere brev, med datoen brevet har, og er det samme alle steder. Et varsel i
 * et dokument prøves av `avvikIHenvisningene`.
 */
export function avvikIVederlagsvarslene(d: Dokument, foer: Utledning): string | null {
  for (const x of d.utsagn)
    if (
      x.art === 'viser_til_varsel' &&
      !erFristvarsler(x.til) &&
      x.gjelder !== foer.spor.vederlag.gjeldendeKrav?.id
    )
      return `varselet gjelder kravet ${x.gjelder}, som ikke er det siste vederlagskravet før brevet`;
  for (const x of d.utsagn)
    if (x.art === 'bytte_av_varsel' && x.til.some((v) => v.hjemmel !== '32.2')) {
      const krav = foer.spor.vederlag.gjeldendeKrav;
      if (
        !krav ||
        x.poster.some(
          (id) =>
            !kravposterI(krav).some(
              (p) =>
                p.id === id &&
                p.varsler?.some(
                  (v) => v.id === x.fra && x.til.every((t) => t.hjemmel === v.hjemmel)
                )
            )
        )
      )
        return 'Byttet gjelder ikke varselet kravposten bygger på.';
      const sendt = registrertDato(brevene(foer).find((b) => b.id === krav.dokument)!);
      if (x.til.some((v) => v.henvisning.dato > sendt)) return 'Varselet er sendt etter kravet.';
    }
  const kjente = new Map<string, Vederlagsvarsel>(
    [...kravpostvarsleneISaken(foer), ...varsleneOmVederlaget(foer)].map((v) => [v.id, v])
  );
  const likt = (v: Vederlagsvarsel) =>
    JSON.stringify([v.hjemmel, stedetForVarselet(v), v.henvisning.element]);
  for (const v of vederlagsvarsleneI(d)) {
    const kjent = kjente.get(v.id);
    if (kjent && (likt(kjent) !== likt(v) || kjent.henvisning.dato !== v.henvisning.dato))
      return `vederlagskravet viser til varselet ${v.id} med et annet sted eller en annen dato enn før`;
    kjente.set(v.id, v);
    const { henvisning: h } = v;
    if ('dokument' in h) continue;
    const brevet = h.hendelse === d.id ? d : brevene(foer).find((x) => x.id === h.hendelse);
    const staarDer =
      h.hendelse === d.id
        ? h.element === undefined && d.krav.length > 0
        : kjent !== undefined || varselEllerKravI(brevet, h.element ?? v.id);
    if (brevet?.avsender !== 'TE' || !staarDer || registrertDato(brevet) !== h.dato)
      return `vederlagskravet viser til varselet ${v.id}, som ikke står i et brev fra totalentreprenøren ${h.dato}`;
  }
  return null;
}

const varselEllerKravI = (d: Dokument | undefined, id: string): boolean =>
  d !== undefined &&
  (d.krav.some((k) => k.id === id) || d.utsagn.some((x) => x.art === 'varsel' && x.id === id));

/**
 * OV-U23, KA-U57 (c): svaret på vederlaget har ett beløp for hver post i kravet og ingen
 * andre. Oppgjørsformen står rett foran beløpet for samme kravpost (leseren), så den følger med.
 */
function kontrollerPostene(s: Svar, krav: Krav, ugyldig: Ugyldig): void {
  const noekler = (poster: readonly string[]) => [...poster].sort().join();
  const iSvaret = noekler(s.standpunkter.flatMap((p) => (p.art === 'beloep' ? [p.gjelder] : [])));
  if (iSvaret !== noekler(kravposterI(krav).map((p) => p.id)))
    ugyldig(s.id, 'beløpene i svaret er ikke de samme postene som i kravet');
  const poster = new Map(kravposterI(krav).map((p) => [p.id, p]));
  for (const p of s.standpunkter) {
    const grunn = kravpoststandpunktetStrider(p, poster, s.standpunkter);
    if (grunn) ugyldig(s.id, grunn);
  }
}

/**
 * Hvorfor et standpunkt som gjelder en kravpost, ikke passer til kravposten i kravet, eller
 * `null`: standpunktet til oppgjørsformen har TEs oppgjørsform som hjemmel, rettidigheten etter
 * § 34.1.3, § 34.3.3 eller § 34.4 gjelder en kravpost som trenger det varselet (KA-U64), justeringen
 * gjelder en kravpost med justerte enhetspriser (KA-U68), og beløpet har ikke et beløp for en
 * kravpost etter en beregningsregel (OV-U115 punkt 5).
 */
function kravpoststandpunktetStrider(
  p: Standpunkt,
  poster: ReadonlyMap<string, ReturnType<typeof kravposterI>[number]>,
  standpunkter: readonly Standpunkt[] = []
): string | null {
  if (p.art === 'oppgjoersform') {
    const post = poster.get(p.gjelder);
    return post &&
      p.kravetsForm === (justerteEnhetspriser(post) ? 'justerte_enhetspriser' : post.oppgjoersform)
      ? null
      : 'standpunktet til oppgjørsformen har ikke TEs oppgjørsform for posten som hjemmel';
  }
  if (p.art === 'rettidighet' && p.hjemmel === '34.1.3')
    return poster.has(p.gjelder)
      ? null
      : 'rettidigheten etter § 34.1.3 gjelder ikke en kravpost i kravet';
  if (p.art === 'rettidighet' && erKravpostvarselhjemmel(p.hjemmel)) {
    const post = poster.get(p.gjelder);
    return post &&
      (varselhjemmel(post) === p.hjemmel ||
        (post.oppgjoersform === 'enhetspriser' && p.hjemmel === '34.3.3'))
      ? null
      : `rettidigheten etter § ${p.hjemmel} gjelder ikke en kravpost som trenger det varselet`;
  }
  if (p.art === 'justering') {
    const post = poster.get(p.gjelder);
    return post &&
      (justerteEnhetspriser(post) ||
        (post.oppgjoersform === 'enhetspriser' &&
          standpunkter.some(
            (s) =>
              s.art === 'oppgjoersform' &&
              s.gjelder === p.gjelder &&
              s.kreverTilbud &&
              s.hvisKravetsForm
          )))
      ? null
      : 'justeringen gjelder ikke en kravpost med justerte enhetspriser';
  }
  // OV-U115 punkt 5, OV-U106: en post etter en beregningsregel har ikke et beløp i svaret.
  if (p.art === 'beloep' && p.godkjent !== undefined) {
    const post = poster.get(p.gjelder);
    return post && etterBeregningsregel(post)
      ? 'standpunktet til beløpet har et beløp for en kravpost etter en beregningsregel'
      : null;
  }
  return null;
}

/** Kontrollene i vederlaget, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`. */
export const KONTROLLER_I_VEDERLAGET = {
  utledSvar(s, krav, foer) {
    const paaberopelse = alleKravene(foer, 'forhold').find((k) => k.id === s.paaberopelse);
    const svarplikt = s.beslutningsgrunnlag.svarplikt_3412;
    if (!krav || !paaberopelse || svarplikt === undefined)
      throw new Uforstaatt('vederlagssvaret viser ikke til et krav og en påberopelse før svaret');
    const grunnlag = kravMedVarselendringer(krav, brevene(foer));
    return { ...s, ...utregningenFraStandpunktene(s, grunnlag, paaberopelse, svarplikt) };
  },
  kravet: (k, tidligere, andre) =>
    kravposteneStrider(innholdIVederlaget(k), tidligere, true, andre),
  kravene: () => {},
  svaret: kontrollerPostene,
  svaretBarePaaVarselet: (s, _, ugyldig) =>
    ugyldig(s.id, 'Svaret må gjelde kravet eller et varsel for seg.'),
  leserDatoen: false,
  svaretKanGodtas: () => true,
  saken: () => {},
} satisfies Sporskontroller;

/**
 * VS-U146 punkt 17: det egne utsagnet om kunnskapsdatoen viser bakover til varselet etter § 34.1.3, og et krav
 * gjengir den siste datoen for varselet eller oppgir den første.
 */
export function kontrollerKunnskapsdatoene(
  utsagn: readonly Utsagn<'kunnskapsdato'>[],
  vederlag: Pick<Sporutledning, 'krav'>,
  varsler: readonly LestVarsel[],
  byttene: readonly Utsagn<'bytte_av_varsel'>[],
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  const etter3413 = varsler.filter((v) => v.hjemmel === '34.1.3').map((v) => v.id);
  const iKravene = (id: string, varsel: string) =>
    vederlag.krav.some(
      (k) => bakover(id, k.id) && datoeneIKravet(k).some(({ v }) => v.id === varsel)
    );
  const iEtBytte = (id: string, varsel: string) =>
    byttene.some(
      (b) => bakover(id, b.id) && b.til.some((v) => v.id === varsel && v.hjemmel === '34.1.3')
    );
  for (const x of utsagn) {
    const iEtBrev = etter3413.includes(x.gjelder) && bakover(x.id, x.gjelder);
    if (!iEtBrev && !iKravene(x.id, x.gjelder) && !iEtBytte(x.id, x.gjelder))
      ugyldig(
        x.id,
        'opplysningen om kunnskapsdatoen viser ikke til et varsel etter § 34.1.3 før den'
      );
  }
}

/** Varslene etter § 34.1.3 kravpostene i kravet viser til, med datoen kravet oppgir for hvert av dem. */
const datoeneIKravet = (k: Krav): { v: Kravpostvarsel; dato: string | undefined }[] =>
  kravposterI(k)
    .flatMap((p) => p.varsler ?? [])
    .filter((v) => v.hjemmel === '34.1.3')
    .map((v) => ({ v, dato: v.klar_over_utgiftene }));

/**
 * TEs opplysninger om kunnskapsdatoen for hvert varsel etter § 34.1.3 (`Kunnskapsopplysning`), i rekkefølgen i
 * journalen: varselet, vederlagskravet og hvert eget utsagn (VS-U146 punkt 17). Den første for varselet og hvert utsagn
 * blir TEs siste opplysning om det.
 */
export function opplysningerOmKunnskapsdatoen(
  journal: readonly Domenehendelse[],
  vederlag: Pick<Sporutledning, 'krav'>,
  varsler: readonly LestVarsel[],
  utsagn: readonly Utsagn<'kunnskapsdato'>[]
): Kunnskapsopplysning[] {
  const krav = new Set(vederlag.krav.map((k) => k.id));
  const varslene = new Set(varsler.map((v) => v.id));
  const egne = new Set(utsagn.map((x) => x.id));
  const ut: Kunnskapsopplysning[] = [];
  const legg = (id: string, varsel: string, dokument: string, dato: string, egen: boolean) =>
    ut.push({
      id,
      varsel,
      dokument,
      dato,
      blirSiste: egen || !ut.some((o) => o.varsel === varsel),
    });
  for (const h of journal) {
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    for (const k of d.krav)
      if (krav.has(k.id))
        for (const { v, dato } of datoeneIKravet(k))
          if (dato !== undefined && !ut.some((o) => o.id === k.id && o.varsel === v.id))
            legg(k.id, v.id, d.id, dato, false);
    for (const u of d.utsagn) {
      if (u.art === 'varsel' && varslene.has(u.id) && u.klar_over_utgiftene !== undefined)
        legg(u.id, u.id, d.id, u.klar_over_utgiftene, false);
      if (u.art === 'kunnskapsdato' && egne.has(u.id))
        legg(u.id, u.gjelder, d.id, u.klar_over_utgiftene, true);
    }
  }
  return ut;
}

export function sisteKunnskapsdatoer(opplysninger: readonly Kunnskapsopplysning[]) {
  return new Map(opplysninger.filter((o) => o.blirSiste).map((o) => [o.varsel, o]));
}

export const sisteKunnskapsdato = (
  u: Pick<Utledning, 'kunnskapsdatoer'>,
  varsel: string
): Kunnskapsopplysning | null => sisteKunnskapsdatoer(u.kunnskapsdatoer).get(varsel) ?? null;
