/**
 * Utledningen i forholdssporet: virkningen av svaret på forholdet, endringsordren etter § 31.3,
 * TEs opplysninger om datoen og lesereglene i 4.2 som er forholdets egne
 * (`KONTROLLER_I_FORHOLDET`, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`, #1783).
 */

import { dokumenterI, erRegistrert, registrertDato } from '../../format/leser.ts';
import { prinsipalt, standpunktet } from '../../frosset/byggeklosser.ts';
import { enighetenOm } from '../../utledning/aksepten.ts';
import { kraveneI, stoPaaDagen } from '../../utledning/bortfallet.ts';
import { datoenSomGjelder } from '../../utledning/dagene.ts';
import type { SakenPaaDagen } from '../../utledning/rettingen.ts';
import { varseletFoerBrevet } from '../../utledning/varslene.ts';
import type {
  Bakover,
  Datoopplysning,
  Element,
  Sporskontroller,
  Sporutledning,
  Svarberegning,
  Ugyldig,
  Utledning,
  Utsagn,
} from '../../utledning/typer.ts';
import type {
  Dokument,
  Domenehendelse,
  Krav,
  Opplysning,
  OppgittDatofelt,
  Spor,
  Svar,
  VarselIPaaberopelsen,
} from '../../typer.ts';
import { innholdIForholdet, oppgittDato } from './format.ts';
import { blirEndringsordre, forholdetErAvklart, preklusjonPaaberopt } from './frysing.ts';

/** Kontrollene i forholdet, som `utledning/kontroller.ts` slår opp gjennom `KONTROLLER`. */
export const KONTROLLER_I_FORHOLDET = {
  kravet: () => null,
  kravene: () => {},
  svaret: () => {},
  // VS-U96 punkt 38: forholdet har ikke noe varsel som besvares bare i kravet.
  svaretBarePaaVarselet: (s, _, ugyldig) =>
    ugyldig(s.id, 'svaret på påberopelsen kan ikke gjelde bare varselet'),
  leserDatoen: true,
  // Et frafall av pålegget kan TE ikke godta (GR-U9), så det står ikke som et svar som ikke
  // er godtatt. Unntaket gjelder bare forholdet (arbeidsvalget 20.10 i #1050).
  svaretKanGodtas: (u) => !u.frafalt,
  saken: () => {},
} satisfies Sporskontroller;

/**
 * Hvorfor varslene påberopelsen viser til, ikke kan leses, eller `null`: varselet er brevet selv,
 * eller et varsel etter § 32.2 i et tidligere brev fra løsningen, med datoen det hadde (VS-U146,
 * #3524). `foer` er saken før brevet.
 */
export function avvikIVarslene(d: Dokument, foer: Utledning): string | null {
  for (const { varsler = [] } of d.krav) {
    if (
      new Set(varsler.map((v) => v.id)).size < varsler.length ||
      new Set(varsler.map((v) => v.henvisning.hendelse)).size < varsler.length
    )
      return 'påberopelsen viser til samme varsel to ganger';
    for (const v of varsler) {
      const dato = v.henvisning.hendelse === d.id ? registrertDato(d) : datoenForVarselet(v, foer);
      if (dato === undefined)
        return `påberopelsen viser til varselet ${v.id}, som ikke står i et tidligere brev i saken`;
      if (dato !== v.henvisning.dato)
        return `påberopelsen viser til varselet ${v.id} med datoen ${v.henvisning.dato}, men varselet er sendt ${String(dato)}`;
    }
  }
  return null;
}

/** Datoen varselet i et tidligere brev har, eller `undefined` når varselet ikke står der. */
function datoenForVarselet(v: VarselIPaaberopelsen, foer: Utledning): string | null | undefined {
  const varselet = elementetMedVarselet(v, foer);
  return varselet && datoenSomGjelder(foer, varselet);
}

/** Varselutsagnet, eller påberopelsen som selv er varselet, i et tidligere brev fra løsningen. */
function elementetMedVarselet(
  v: VarselIPaaberopelsen,
  foer: Utledning
): Pick<Krav, 'id' | 'dokument'> | undefined {
  for (const d of dokumenterI(foer.journal)) {
    if (d.id !== v.henvisning.hendelse) continue;
    // Et varsel i et dokument kommer i steg 1b (#3498).
    if (erRegistrert(d.opplysninger)) return undefined;
    const varselet =
      d.utsagn.find((u) => u.art === 'varsel' && u.hjemmel === '32.2' && u.id === v.id) ??
      d.krav.find((k) => k.varsler?.some((x) => x.id === v.id && x.henvisning.hendelse === d.id));
    return varselet && { id: varselet.id, dokument: d.id };
  }
  return undefined;
}

/**
 * Varselet etter § 32.2 et nytt svar på påberopelsen `krav` gjelder: det av varslene påberopelsen
 * bygger på som ble sendt først (VS-U146 punkt 9 og 12), for den tolkede formen har plass til ett.
 * Sier påberopelsen det ikke, eller er varslene falt bort (OV-U144), er det det første i saken. Er
 * det første lagt til, gjelder svaret det (VS-U86 punkt 6), for påberopelsen kan ikke vise til det
 * ennå (#3498).
 */
export function varseletForForholdssvaret(
  p: SakenPaaDagen,
  krav: Pick<Krav, 'varsler'> | null | undefined
): string | undefined {
  const u = p.saken;
  const foerste = varseletFoerBrevet(p, '32.2');
  const brevet = foerste === undefined ? undefined : u.elementer[foerste]?.hendelse;
  for (const d of dokumenterI(u.journal))
    if (d.id === brevet && erRegistrert(d.opplysninger)) return foerste;
  const rekken = u.journal.map((h) => h.id);
  // Samme dag avgjør rekkefølgen i journalen (OV-U104).
  const varslene = [...(krav?.varsler ?? [])]
    .sort(
      ({ henvisning: a }, { henvisning: b }) =>
        a.dato.localeCompare(b.dato) || rekken.indexOf(a.hendelse) - rekken.indexOf(b.hendelse)
    )
    .flatMap((v) => elementetMedVarselet(v, u)?.id ?? [])
    .filter((id) => stoPaaDagen(u.bortfall[id], p.dag));
  return varslene[0] ?? foerste;
}

/**
 * Varslene en ny påberopelse i brevet `brevet` bygger på (VS-U146 punkt 9): den første påberopelsen,
 * når den selv er varselet, og ellers den nye. `undefined` når det første varselet er lagt til, for
 * et slikt varsel kan påberopelsen ikke vise til ennå (#3498).
 */
export function varsleneINyPaaberopelse(
  p: SakenPaaDagen,
  brevet: { id: string; dato: string },
  nyId: () => string
): VarselIPaaberopelsen[] | undefined {
  const foerste = varseletFoerBrevet(p, '32.2');
  if (foerste === undefined)
    return [
      { id: nyId(), hjemmel: '32.2', henvisning: { hendelse: brevet.id, dato: brevet.dato } },
    ];
  const krav = kraveneI(p.saken.spor.forhold).find((k) => k.id === foerste);
  const eget = krav?.varsler?.find((v) => v.henvisning.hendelse === krav.dokument);
  const dato = krav && eget && datoenSomGjelder(p.saken, krav);
  return dato ? [{ ...eget, henvisning: { ...eget.henvisning, dato } }] : undefined;
}

/**
 * OV-U6: byggherrens registrerte endringsordre er svaret på forholdet når den er en
 * godkjenning uten påberopt preklusjon i en underkategori der § 32.2 gjelder, og
 * byggherren oppgir i brevet at det er en endringsordre etter § 31.3.
 */
export const erRegistrertEndringsordre = (s: Svar, d: Dokument): boolean =>
  s.spor === 'forhold' &&
  blirEndringsordre(s.beslutningsgrunnlag) &&
  d.opplysninger.some((o) => o.hva === 'endringsordre' && o.brev === s.dokument && o.oppfylt);

/**
 * OV-U13: opplysningen om § 31.3 står bare i brevet med byggherrens endringsordre som svar
 * på forholdet (OV-U6). En senere avklaring og to opplysninger i samme brev avvises av
 * leseren.
 */
export function kontrollerEndringsordrene(
  opplysninger: readonly Opplysning[],
  dokumenter: Map<string, Dokument>,
  ugyldig: Ugyldig
): void {
  for (const o of opplysninger) {
    if (o.hva !== 'endringsordre') continue;
    const brev = dokumenter.get(o.brev)!;
    if (!brev.svar.some((s) => erRegistrertEndringsordre(s, brev)))
      ugyldig(
        o.id,
        'opplysningen om § 31.3 står ikke ved byggherrens endringsordre som svar på grunnlaget (OV-U6, OV-U13)'
      );
  }
}

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): en korrigering viser bakover
 * til grunnlagskravet eller en tidligere korrigering, som har opplysningen den endrer.
 */
export function kontrollerKorrigeringene(
  korrigeringer: readonly Utsagn<'korrigering'>[],
  kravMedUten: Map<string, Krav>,
  elementer: Record<string, Element>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const x of korrigeringer) {
    const maal = elementer[x.gjelder];
    const kanGjelde = kravMedUten.get(x.gjelder)?.spor === 'forhold' || maal?.art === 'korrigering';
    if (!maal || !kanGjelde || !bakover(x.id, x.gjelder))
      ugyldig(x.id, 'korrigeringen viser ikke til et grunnlagskrav eller en korrigering før den');
  }
}

/**
 * TEs opplysninger om datoen etter VS-U26 (`Datoopplysning`), i rekkefølgen i journalen: hver
 * versjon av grunnlagskravet som oppgir en annen dato enn TEs siste opplysning om samme dato, og
 * hver korrigering (punkt 10 i samlevedtaket for retting av sendt brev, MM-U59).
 */
export function opplysningerOmDatoen(
  journal: readonly Domenehendelse[],
  forholdskrav: readonly Krav[],
  korrigeringer: readonly Utsagn<'korrigering'>[]
): Datoopplysning[] {
  const krav = new Set(forholdskrav.map((k) => k.id));
  const korr = new Set(korrigeringer.map((k) => k.id));
  const ut: Datoopplysning[] = [];
  const sisteOm = (felt: OppgittDatofelt) => ut.filter((o) => o.felt === felt).at(-1);
  for (const h of journal) {
    if (h.art !== 'dokument') continue;
    for (const k of h.dokument.krav) {
      if (!krav.has(k.id)) continue;
      const innhold = innholdIForholdet(k);
      const felt = oppgittDato(innhold.hovedkategori, innhold.underkategori);
      const dato = felt === null ? null : innhold.datoer[felt];
      if (felt === null || typeof dato !== 'string' || sisteOm(felt)?.dato === dato) continue;
      ut.push({ id: k.id, dokument: h.dokument.id, felt, dato, korrigering: false });
    }
    for (const u of h.dokument.utsagn)
      if (u.art === 'korrigering' && korr.has(u.id))
        ut.push({
          id: u.id,
          dokument: h.dokument.id,
          felt: u.felt,
          dato: u.dato,
          korrigering: true,
        });
  }
  return ut;
}

/**
 * TEs siste opplysning om datoen i feltet (punkt 10 i samlevedtaket for retting av sendt brev,
 * MM-U59), eller `null` når TE ikke har oppgitt den.
 */
export function sisteDatoopplysning(
  u: Pick<Utledning, 'datoopplysninger'>,
  felt: OppgittDatofelt
): Datoopplysning | null {
  return u.datoopplysninger.filter((o) => o.felt === felt).at(-1) ?? null;
}

/**
 * GR-U3, GR-U9: svaret frafaller pålegget etter § 32.3 c, og frafallet er svarets
 * prinsipale standpunkt. Kommandoene avviser et frafall sammen med en påberopelse
 * etter § 32.2 som har virkning (#235), så et svar fra appen som frafaller, har alltid
 * frafallet prinsipalt (#562).
 */
export const frafaller = (s: Svar): boolean =>
  prinsipalt(s.beslutningsgrunnlag.virkninger)?.art === 'forhold' &&
  standpunktet(s, 'forhold')?.resultat === 'paalegg_frafalt';

/** HF-U35 punkt 9, HF-U37: svaret avslår forholdet, også subsidiært til en påberopt preklusjon. */
export const avslaarForholdet = (s: Svar): boolean =>
  standpunktet(s, 'forhold')?.resultat === 'avslaatt';

/**
 * Svaret på forholdet TE har godtatt med virkning nå, eller `null`: det gjeldende svaret, eller
 * byggherrens siste avslag, også etter en ny versjon av påberopelsen (KA-U92). En enighet om et
 * svar byggherren senere har erstattet, gjelder ikke det nye (OV-U112).
 */
function godtattForholdssvar(forhold: Sporutledning): Svar | null {
  const { gjeldendeSvar, sisteSvar } = forhold;
  if (!sisteSvar || !(gjeldendeSvar || avslaarForholdet(sisteSvar))) return null;
  return enighetenOm(forhold, sisteSvar)?.aksept ? sisteSvar : null;
}

/**
 * Virkningen av svaret på forholdet (`alleSvar` er også svarene som er falt bort): om forholdet er avklart, avvist eller frafalt, om TE har
 * godtatt en påberopt preklusjon, og om svaret er en endringsordre.
 */
export function forholdssvaretsVirkning(
  spor: Record<Spor, Sporutledning>,
  alleSvar: readonly Svar[],
  svar: Record<string, Svarberegning>,
  dokumenter: Map<string, Dokument>
): Pick<
  Utledning,
  'forholdAvklart' | 'forholdAvvist' | 'preklusjonGodtatt' | 'endringsordre' | 'frafalt'
> {
  const gSvar = spor.forhold.gjeldendeSvar;
  const gBrev = gSvar ? svar[gSvar.id] : null;
  const godtatt = godtattForholdssvar(spor.forhold);
  // GR-U23: venter en ny påberopelsesversjon på svar etter et frafall, er forholdet avklart
  // ved frafallet til byggherren svarer. Det siste svaret leses, så et frafall byggherren
  // senere har revidert til avslag, avklarer ikke (MM-U34 punkt 7). Et registrert svar har
  // samme virkning som et svar sendt fra løsningen (OV-U80, OV-U98).
  const { sisteSvar } = spor.forhold;
  const venterEtterFrafall =
    gSvar === null &&
    spor.forhold.gjeldendeKrav !== null &&
    sisteSvar !== null &&
    frafaller(sisteSvar);
  return {
    // Utledet av standpunktene i brevet om forholdet, som også er innholdet i en
    // enighet om det (KA-U10, MM-U11, MM-U50).
    forholdAvklart:
      venterEtterFrafall ||
      (gBrev !== null && forholdetErAvklart(gBrev.svar, gBrev.svar.beslutningsgrunnlag)),
    // HF-U35 punkt 9, KA-U92: TE har godtatt byggherrens siste svar, og det avslår forholdet.
    forholdAvvist: godtatt !== null && avslaarForholdet(godtatt),
    // HF-U35 punkt 10 (svar 6 B), MM-U13: TE har godtatt et svar som prinsipalt påberoper
    // preklusjon etter § 32.2.
    preklusjonGodtatt:
      godtatt !== null && preklusjonPaaberopt(godtatt, godtatt.beslutningsgrunnlag),
    // GR-U12: om § 32.2 gjaldt, er frosset i brevet. Dagens regelsett vurderer det
    // ikke på nytt (MM-U9), og det avhenger ikke av om brevet sier noe om varslingen.
    // § 31.3: et brev sendt i appen oppfyller den, fordi appen lager brevet (#310). En
    // registrert endringsordre gir ingen egen virkning (OV-U6).
    // EO-U12, KA-U93: en ny påberopelse eller et nytt svar tar ikke bort endringsordren.
    endringsordre: alleSvar.some(
      (svaret) =>
        blirEndringsordre(svaret.beslutningsgrunnlag) &&
        !erRegistrert(dokumenter.get(svaret.dokument)!.opplysninger)
    )
      ? 'ja'
      : 'nei',
    // GR-U3, GR-U9: frafallet er byggherrens standpunkt, uavhengig av hva TE har sagt.
    frafalt: venterEtterFrafall || (gSvar !== null && frafaller(gSvar)),
  };
}

/**
 * KA-U13 og KA-U14, med § 31.3 (GR-U13): TE kan ikke trekke forholdet når byggherren
 * har godkjent det i et svar sendt fra appen, og godkjenningen er en endringsordre, også
 * etter en ny kravversjon eller et nytt svar (EO-U12). Et
 * trekk ville gitt journalen den videre virkningen at endringsordren leses som bortfalt
 * (KA-U6). En endringsordre byggherren har registrert, sperrer ikke (OV-U6).
 */
export const trekkAvPaaberopelsenErSperret = (u: Utledning): boolean => u.endringsordre === 'ja';

/**
 * GR-U7, GR-U34 punkt 12: TE har godtatt et svar som avslår forholdet eller påberoper
 * preklusjon, så en enighet om vederlag eller frist har ingen virkning.
 */
export const forholdetErAvvistVedEnighet = (u: Utledning): boolean =>
  u.forholdAvvist || u.preklusjonGodtatt;

/**
 * EO-U49 punkt 19: forholdet i saken er ikke besvart, eller det gjeldende svaret avslår det. Da
 * sier endringsordren uttrykkelig at byggherren er enig i forholdet. Et frafall er et svar, også
 * mens en ny versjon av påberopelsen venter på svar (GR-U41 punkt 3, svar A 16.12 i #2999).
 */
export function forholdetErIkkeBesvartEllerAvslaatt(u: Utledning): boolean {
  const g = u.spor.forhold.gjeldendeSvar;
  if (g === null) return !u.frafalt;
  return avslaarForholdet(g);
}

/**
 * EO-U49 punkt 19, EO-U22: forholdet totalentreprenøren påberoper, er en endring. En sak om svikt
 * eller et annet forhold som ikke er en endring, får den faste teksten (EO-U47), som nevner
 * sporene endringsordren har poster for.
 */
export function forholdetErEnEndring(u: Utledning): boolean {
  const krav = u.spor.forhold.gjeldendeKrav;
  return krav !== null && innholdIForholdet(krav).hovedkategori === 'endring';
}
