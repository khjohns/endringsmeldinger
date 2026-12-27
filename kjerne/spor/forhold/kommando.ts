/**
 * Kommandoene i forholdet (#1783): formen på påberopelsen, nyttelastkontrollen,
 * forutsetningene, standpunktene i svaret og skrivingen av kravet. Regelsettet for sporet
 * står i `regler/forhold.ts`.
 */

import { paaberopelsenErTrukket } from '../../utledning/bortfallet.ts';
import { etikett, FEILET_VED_VARSELET } from '../../frosset/ordlyd.ts';
import { registrertDato, standpunkterISvaret } from '../../format/leser.ts';
import { virkninger } from '../../frosset/standpunkt.ts';

import { laget } from '../../frosset/byggeklosser.ts';
import { kontrollerForholdet } from '../../regler/svarkontroll.ts';
import { mangler } from '../../regler/typer.ts';
import { avvisteFelt, forutsetningene, iBrevet } from '../../kommandoer/utkastlag.ts';
import type { Utkastlag } from '../poster/kommando.ts';
import { KRAVINNHOLD } from '../../format/format.ts';
import { erKalenderdato, feilI, objekt, tekst } from '../../format/skjema.ts';
import { norskDato } from '../../frosset/brevdeler.ts';
import { gjelderVarslingsplikten } from '../../frosset/byggeklosser.ts';
import { BEGRUNNELSESPUNKTENE, begrunnelseskravet } from '../../regler/forhold.ts';
import { paaberopelseFor } from '../../utledning/predikater.ts';
import type { Utledning } from '../../utledning/typer.ts';
import {
  avvis,
  type Avvisning,
  type Krav,
  type MenerOmVarselet,
  type OppgittDatofelt,
  type VarselIPaaberopelsen,
} from '../../typer.ts';
import { innsigelserAaSvarePaa } from '../../utledning/innsigelser.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import type {
  Innhold,
  Kommando,
  Kravform,
  Svarutkast,
  Varselvalg,
} from '../../kommandoer/kommando.ts';
import type { OppgittDato, Sporsnyttelast } from '../../kommandoer/nyttelast.ts';
import type { Sporsforutsetninger } from '../../kommandoer/forutsetninger.ts';
import type { Sporsstandpunkter } from '../../kommandoer/standpunkter.ts';
import type { Sporsskriving } from '../../kommandoer/skriving.ts';
import { varseletIDokumentet } from '../../utledning/dokumentene.ts';
import {
  DATOEN_GJELDER,
  datoenIPaaberopelsen,
  datofeltene,
  innholdIForholdet,
  innsigelsenIForholdet,
  kategori,
  nyttSvarPaaForholdet,
  stedet,
  type ForutsetningIForholdet,
} from './format.ts';
import { forholdsstandpunkter } from './frysing.ts';
import {
  brevene,
  sisteDatoopplysning,
  varseletForForholdssvaret,
  varseletIBrevet,
  varsleneEtterDato,
  varsleneISaken,
} from './utledning.ts';

/** Feltet og datoen i korrigeringen. Formen har nøyaktig ett av feltene. */
export function korrigertDato(k: Extract<Kommando, { type: 'korrigering' }>): {
  felt: OppgittDatofelt;
  dato: string;
} {
  return k.paalegg_mottatt !== undefined
    ? { felt: 'paalegg_mottatt', dato: k.paalegg_mottatt }
    : { felt: 'klar_over_forholdet', dato: k.klar_over_forholdet! };
}

/**
 * VS-U146 punkt 17: en påberopelse fra løsningen har en av datoene kategorien har. Formatet avviser
 * begge; her kreves én.
 */
function datofeil(innhold: Innhold): string[] {
  const feltene = datofeltene(innhold.hovedkategori, innhold.underkategori);
  if (!feltene.length) return [];
  const felt = feltene.find((f) => innhold[f] !== undefined);
  if (felt === undefined)
    return [
      `$.innhold.${feltene[0]}: totalentreprenøren må oppgi datoen ${feltene.map((f) => DATOEN_GJELDER[f]).join(', eller datoen ')}`,
    ];
  const dato = innhold[felt];
  return erKalenderdato(dato)
    ? []
    : [`$.innhold.${felt}: ${JSON.stringify(dato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`];
}

/** Formen på påberopelsen (`formfeil`, `vedleggI`). */
export const KRAVFORM_I_FORHOLDET = {
  feil: (innhold) => {
    const { properties, required, anyOf } = KRAVINNHOLD.forhold;
    const feil = feilI(innhold, objekt(properties, required, anyOf), '$.innhold');
    return feil.length ? feil : datofeil(innhold as Innhold);
  },
} satisfies Kravform;

/**
 * KA-U46 punkt 1–3 og KA-U47: avslår byggherren kravet på endringsordre (punkt 32.3 første
 * ledd b), eller har byggherren en innsigelse etter punkt 32.2, må punktet
 * om forholdet ha en begrunnelse. Punktet om varselet holder også (arbeidsvalg 1 i #1433,
 * 6544660600). Utdypningen for hele svaret står under «Forbehold» og holder ikke.
 */
function begrunnelseIForholdet(s: Svarutkast, krav: Krav, regler: Regelsett): Avvisning | null {
  const grunn = begrunnelseskravet(s.vurderinger, gjelderVarslingsplikten(krav, regler));
  if (!grunn || BEGRUNNELSESPUNKTENE[grunn].some((p) => s.utdypninger?.[p]?.trim())) return null;
  return avvis(
    'BEGRUNNELSE_MANGLER',
    grunn === 'for_sent'
      ? `Du gjør gjeldende at varselet etter punkt 32.2 ${FEILET_VED_VARSELET[(s.vurderinger.mener_om_varselet as MenerOmVarselet | undefined) ?? 'for_sent']}, så punktet om forholdet eller punktet om varselet må ha en begrunnelse.`
      : 'Du avslår kravet på endringsordre, så punktet om forholdet må ha en begrunnelse.'
  );
}

/** GR-U15: beskrivelsen av pålegget i et varsel etter § 32.2 (`kravetsUtdypning`). */
function utdypningIForholdet(
  k: Extract<Kommando, { type: 'krav' }>,
  regler: Regelsett
): Avvisning | null {
  if (k.spor === 'forhold' && gjelderVarslingsplikten(k, regler)) {
    const utenPaalegg = datoenIPaaberopelsen(innholdIForholdet(k))?.felt === 'klar_over_forholdet';
    return avvis(
      'BESKRIVELSE_MANGLER',
      `Varselet etter NS 8407 punkt 32.2 må beskrive ${utenPaalegg ? 'forholdet' : 'pålegget'}, så en godkjenning kan si hva endringen går ut på.`
    );
  }
  return null;
}

/**
 * GR-U40 punkt 7 og 9: når forholdet er sendt, står hovedkategorien, underkategorien og,
 * i underkategorien endringsordre, endringsordren. En annen hjemmel eller en annen endringsordre
 * går i en ny sak. Om det er samme forhold, avgjør ikke appen (MM-U12 (opphevet av MM-U50)).
 */
function kategorisperre(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  const siste = u.spor.forhold.gjeldendeKrav;
  if (k.spor !== 'forhold' || !siste) return null;
  const forrige = innholdIForholdet(siste);
  if (
    tekst(k.innhold.hovedkategori) !== forrige.hovedkategori ||
    tekst(k.innhold.underkategori) !== forrige.underkategori
  )
    return avvis(
      'ANNEN_HJEMMEL',
      'Påberopelsen er sendt, så en oppdatert påberopelse kan ikke endre forholdet eller gruppen det hører til. Et annet forhold påberopes i en ny sak.'
    );
  if (tekst(k.innhold.endringsordre) !== forrige.endringsordre)
    return avvis(
      'ANNEN_ENDRINGSORDRE',
      `Påberopelsen er sendt, så en oppdatert påberopelse kan ikke endre endringsordren «${forrige.endringsordre}». Et forslag om å rette betegnelsen sendes som innlegg, og en annen endringsordre påberopes i en ny sak.`
    );
  return null;
}

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): en ny grunnlagsversjon kan ikke
 * endre datoen eller hva den gjelder, og gjengir TEs siste opplysning. Begge deler rettes i en
 * korrigering (`kontrollerKorrigering`).
 */
function datosperre(k: Extract<Kommando, { type: 'krav' }>, u: Utledning): Avvisning | null {
  if (k.spor !== 'forhold') return null;
  const siste = sisteDatoopplysning(u);
  if (siste === null || k.innhold[siste.felt] === siste.dato) return null;
  return avvis(
    'DATOEN_KAN_IKKE_ENDRES',
    k.innhold[siste.felt] === undefined
      ? `En oppdatert påberopelse kan ikke endre hva datoen gjelder. Totalentreprenøren har sist oppgitt at ${DATOEN_GJELDER[siste.felt]} ${norskDato(siste.dato)}. Datoen korrigeres i et eget brev.`
      : `En oppdatert påberopelse kan ikke endre datoen ${DATOEN_GJELDER[siste.felt]}. Totalentreprenørens siste opplysning er ${norskDato(siste.dato)}. Datoen korrigeres i et eget brev.`
  );
}

/** Datoen i påberopelsen (VS-U26), og datoene for varslene i dokumenter (VS-U146 punkt 10 og 17). */
function oppgitteDatoerIForholdet(k: Extract<Kommando, { type: 'krav' }>): OppgittDato[] {
  const oppgitt = datoenIPaaberopelsen(innholdIForholdet(k));
  const av = 'Totalentreprenøren';
  return [
    ...(oppgitt
      ? [{ dato: oppgitt.dato, gjelder: DATOEN_GJELDER[oppgitt.felt], av } as const]
      : []),
    ...(k.varsler ?? []).flatMap((v) =>
      typeof v === 'object' && 'dato' in v
        ? [{ dato: v.dato, gjelder: 'varselet i dokumentet ble sendt', av } as const]
        : []
    ),
  ];
}

/**
 * Varselet totalentreprenøren viser til, eller avvisningen (VS-U146 punkt 9 og 10). Et varsel en tidligere
 * versjon bygger på, beholder ID-en og datoen, også når dokumentet er rettet siden (OV-U150 punkt 2): datoen
 * endres bare etter VS-U146 punkt 11. `nyId` gir ID-en til et varsel som ikke er brukt etter punkt 32.2 før.
 */
function valgtVarsel(
  valg: Exclude<Varselvalg, 'paaberopelsen'>,
  u: Utledning,
  nyId: () => string
): VarselIPaaberopelsen | Avvisning {
  const iBrevet = 'dokument' in valg ? null : varseletIBrevet(u, valg.varsel);
  const id = iBrevet?.id ?? valg.varsel;
  const brukt = [...varsleneISaken(u).values()]
    .map((k) => k.varsel)
    .find((v) => v.id === id || v.henvisning.element === id);
  const dokumentet =
    'dokument' in valg ? u.dokumentene.find((d) => d.id === valg.dokument) : undefined;
  if (brukt && 'dokument' in valg && !varseletIDokumentet(brukt, dokumentet))
    return IKKE_I_DOKUMENTET;
  if (brukt)
    return 'dokument' in valg && valg.dato !== brukt.henvisning.dato
      ? avvis(
          'VARSELDATOEN_KAN_IKKE_ENDRES',
          `Påberopelsen bygger alt på varselet med datoen ${norskDato(brukt.henvisning.dato)}, og en ny versjon kan ikke endre den.`
        )
      : brukt;
  if (iBrevet) {
    const { id: egen, ...henvisning } = iBrevet;
    return { id: egen ?? nyId(), hjemmel: '32.2', henvisning };
  }
  if (!('dokument' in valg))
    return avvis(
      'UKJENT_VARSEL',
      'Påberopelsen viser til noe som ikke er et varsel eller et krav fra totalentreprenøren i et tidligere brev i saken.'
    );
  const punktet = dokumentet?.innhold.find((p) => p.varsel_id === valg.varsel);
  if (punktet?.avsender !== 'TE') return IKKE_I_DOKUMENTET;
  if (dokumentet!.rettetAv !== null)
    return avvis('REGISTRERINGEN_ER_RETTET', 'Dokumentet er rettet. Vis til det siste.');
  const etter322 = punktet.hjemmel === '32.2';
  return {
    id: etter322 ? valg.varsel : nyId(),
    hjemmel: '32.2',
    henvisning: {
      dokument: valg.dokument,
      ...(etter322 ? {} : { element: valg.varsel }),
      dato: valg.dato,
    },
  };
}

const IKKE_I_DOKUMENTET = avvis(
  'UKJENT_VARSEL',
  'Påberopelsen viser til noe som ikke er et varsel fra totalentreprenøren i et dokument i saken.'
);

/**
 * Varslene påberopelsen i brevet `brevet` bygger på, eller avvisningen (VS-U146 punkt 9). Har saken alt en
 * påberopelse, velger totalentreprenøren mellom varselet og den nye versjonen selv.
 */
function varsleneIPaaberopelsen(
  valgene: readonly Varselvalg[] | undefined,
  u: Utledning,
  brevet: { id: string; dato: string },
  nyId: () => string
): VarselIPaaberopelsen[] | Avvisning {
  if (!valgene && u.spor.forhold.gjeldendeKrav)
    return avvis(
      'VARSELVALGET_MANGLER',
      'Den nye versjonen av påberopelsen må si hvilket varsel etter punkt 32.2 den bygger på.'
    );
  const varslene: VarselIPaaberopelsen[] = [];
  for (const valg of valgene ?? (['paaberopelsen'] as const)) {
    const v =
      valg === 'paaberopelsen'
        ? {
            id: nyId(),
            hjemmel: '32.2' as const,
            henvisning: { hendelse: brevet.id, dato: brevet.dato },
          }
        : valgtVarsel(valg, u, nyId);
    if ('regel' in v) return v;
    if (harVarselet(varslene, v)) return SAMME_STED;
    varslene.push(v);
  }
  return varslene;
}

const harVarselet = (varslene: readonly VarselIPaaberopelsen[], v: VarselIPaaberopelsen) =>
  varslene.some((x) => x.id === v.id || stedet(x) === stedet(v));

const SAMME_STED = avvis(
  'SAMME_VARSEL',
  'Påberopelsen viser til det samme brevet eller dokumentet som varsel to ganger.'
);

/** ID-ene i en kontroll som ikke skriver noe. */
function midlertidigeIder(): () => string {
  let n = 0;
  return () => `ny-${n++}`;
}

/**
 * Påberopelsen sier hvilket varsel den bygger på (VS-U146 punkt 9). Uten varslingsplikt er det frivillig
 * (VS-U167) til en tidligere versjon har sagt det.
 */
const harVarselvalget = (
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning,
  regler: Regelsett
): boolean =>
  k.varsler !== undefined ||
  gjelderVarslingsplikten(k, regler) ||
  varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav).length > 0;

/** Det som hindrer varslene påberopelsen viser til (`varsleneIPaaberopelsen`), eller `null`. */
function varselsperre(
  k: Extract<Kommando, { type: 'krav' }>,
  u: Utledning,
  regler: Regelsett
): Avvisning | null {
  if (!harVarselvalget(k, u, regler)) return null;
  const nyId = midlertidigeIder();
  const varslene = varsleneIPaaberopelsen(k.varsler, u, { id: nyId(), dato: '' }, nyId);
  return 'regel' in varslene ? varslene : null;
}

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): korrigeringen har en av datoene
 * kategorien har, og endrer TEs siste opplysning (arbeidsvalget i avgrensningen av #1308). Den kan
 * også rette hva datoen gjelder, for eksempel at det ikke var noe pålegg (VS-U146 punkt 17).
 * Forutsetningene har kontrollert at den viser til den siste opplysningen.
 */
export function kontrollerKorrigering(
  k: Extract<Kommando, { type: 'korrigering' }>,
  u: Utledning
): Avvisning | null {
  const { felt, dato } = korrigertDato(k);
  const { hovedkategori, underkategori } = kategori(u.spor.forhold.gjeldendeKrav);
  const feltene = datofeltene(hovedkategori, underkategori);
  if (!feltene.includes(felt))
    return avvis(
      'UGYLDIG_KORRIGERING',
      `For forholdet som er påberopt, oppgir totalentreprenøren datoen ${feltene.map((f) => DATOEN_GJELDER[f]).join(' eller ')}, ikke datoen ${DATOEN_GJELDER[felt]}.`
    );
  return sisteDatoopplysning(u, felt)?.dato === dato
    ? avvis(
        'DATOEN_ER_UENDRET',
        `Totalentreprenøren har alt oppgitt at ${DATOEN_GJELDER[felt]} ${norskDato(dato)}. Korrigeringen må oppgi en annen dato.`
      )
    : null;
}

/** Varselet `fra` er et av dem den gjeldende påberopelsen bygger på (VS-U146 punkt 11). */
export function byttet(fra: string, u: Utledning): Avvisning | null {
  return varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav).some((v) => v.id === fra)
    ? null
    : avvis('UKJENT_VARSEL', 'Påberopelsen bygger ikke på varselet som skal byttes.');
}

/** Varslene byttet gir i stedet for `fra`, eller avvisningen (VS-U146 punkt 11 og 17). */
function varsleneIByttet(
  k: Extract<Kommando, { type: 'bytte_av_varsel' }>,
  u: Utledning,
  nyId: () => string
): VarselIPaaberopelsen[] | Avvisning {
  const krav = u.spor.forhold.gjeldendeKrav!;
  const til: VarselIPaaberopelsen[] = [];
  const staar = varsleneEtterDato(u, krav).filter((v) => v.id !== k.fra);
  for (const valg of k.til) {
    const v = valgtVarsel(valg, u, nyId);
    if ('regel' in v) return v;
    if (v.id === k.fra) return avvis('SAMME_VARSEL', 'Påberopelsen bygger alt på dette varselet.');
    if (harVarselet([...staar, ...til], v)) return SAMME_STED;
    const sperren = varselEtterPaaberopelsen(v.henvisning.dato, krav.dokument, u);
    if (sperren) return sperren;
    til.push(v);
  }
  return til;
}

/** VS-U146 punkt 17: varselet er ikke sendt en senere dag enn påberopelsen i `brevet`, som bygger på det. */
function varselEtterPaaberopelsen(dato: string, brevet: string, u: Utledning): Avvisning | null {
  const sendt = registrertDato(brevene(u).find((d) => d.id === brevet)!);
  return dato > sendt
    ? avvis(
        'VARSEL_ETTER_KRAVET',
        `Varselet kan ikke være sendt ${norskDato(dato)}, etter påberopelsen som bygger på det, ${norskDato(sendt)}.`
      )
    : null;
}

export function kontrollerByttet(
  k: Extract<Kommando, { type: 'bytte_av_varsel' }>,
  u: Utledning
): Avvisning | null {
  const til = varsleneIByttet(k, u, midlertidigeIder());
  return 'regel' in til ? til : null;
}

/**
 * Datoen for varselet kan rettes: totalentreprenøren har oppgitt den for et dokument. Det gjelder også i en
 * avsluttet eller stengt sak (VS-U146 punkt 7, 11 og 20).
 */
export function rettingen(varsel: string, u: Utledning): Avvisning | null {
  const kjent = varsleneISaken(u).get(varsel);
  if (!kjent)
    return avvis('UKJENT_VARSEL', 'Ingen påberopelse i saken bygger på varselet datoen gjelder.');
  return 'dokument' in kjent.varsel.henvisning
    ? null
    : avvis(
        'VARSELDATOEN_KAN_IKKE_ENDRES',
        'Varselet står i et brev i saken, og datoen er dagen brevet ble sendt.'
      );
}

export function kontrollerRettingen(
  k: Extract<Kommando, { type: 'retting_av_varseldato' }>,
  u: Utledning
): Avvisning | null {
  const { varsel, paaberopelsen } = varsleneISaken(u).get(k.varsel)!;
  return varsel.henvisning.dato === k.til
    ? avvis(
        'DATOEN_ER_UENDRET',
        `Totalentreprenøren har alt oppgitt at varselet ble sendt ${norskDato(k.til)}. Rettingen må oppgi en annen dato.`
      )
    : varselEtterPaaberopelsen(k.til, paaberopelsen, u);
}

/** Utsagnet i det korte brevet, uten ID-en. Kommandoen er kontrollert. */
export function varselendringen(
  k: Extract<Kommando, { type: 'bytte_av_varsel' | 'retting_av_varseldato' }>,
  u: Utledning,
  nyId: () => string
): Record<string, unknown> {
  if (k.type === 'bytte_av_varsel') {
    const til = varsleneIByttet(k, u, nyId);
    if ('regel' in til) throw new Error(til.melding);
    return { art: k.type, poster: [u.spor.forhold.gjeldendeKrav!.id], fra: k.fra, til };
  }
  const { varsel } = varsleneISaken(u).get(k.varsel)!;
  return { art: k.type, varsel: k.varsel, fra: varsel.henvisning.dato, til: k.til };
}

/** Nyttelastkontrollen i forholdet (`nyttelastkontroll`). */
export const NYTTELAST_I_FORHOLDET = {
  begrunnelse: begrunnelseIForholdet,
  svarsperre: () => null,
  kravsperre: (k, u) => kategorisperre(k, u) ?? datosperre(k, u),
  utdypning: utdypningIForholdet,
  varselsperre,
  oppgitteDatoerIKravet: oppgitteDatoerIForholdet,
} satisfies Sporsnyttelast;

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TE korrigerer sin siste
 * opplysning om datoen kategorien har, med henvisning til brevet med den. Brevet godtas også i et
 * spor med enighet, når kravene er avgjort og i en avsluttet sak (MM-U51), men ikke
 * etter at totalentreprenøren har trukket påberopelsen (MM-U68).
 */
export function korrigering(gjelder: string, u: Utledning): Avvisning | null {
  if (paaberopelsenErTrukket(u))
    return avvis(
      'KRAV_TRUKKET',
      'Totalentreprenøren har trukket påberopelsen, så datoen kan ikke korrigeres.'
    );
  const krav = u.spor.forhold.gjeldendeKrav;
  if (!krav)
    return avvis(
      'PAABEROPELSE_IKKE_SENDT',
      'Påberopelsen må være sendt før datoen kan korrigeres.'
    );
  const { hovedkategori, underkategori } = kategori(krav);
  // MM-U59 punkt 10: kategoriene uten dato i `OPPGITT_DATO`, også endringsordren og force majeure.
  if (!datofeltene(hovedkategori, underkategori).length)
    return avvis(
      'INGEN_DATO_I_KATEGORIEN',
      'I påberopelsen av dette forholdet oppgir totalentreprenøren ikke når pålegget ble mottatt eller når totalentreprenøren ble klar over forholdet, så det er ingen dato å korrigere.'
    );
  const siste = sisteDatoopplysning(u);
  if (!siste)
    return avvis(
      'UGYLDIG_KORRIGERING',
      'Totalentreprenøren har ikke oppgitt noen dato i påberopelsen, så det er ingen opplysning å korrigere.'
    );
  return siste.id === gjelder
    ? null
    : avvis(
        'UGYLDIG_KORRIGERING',
        `Korrigeringen må vise til brevet med totalentreprenørens siste opplysning om datoen ${DATOEN_GJELDER[siste.felt]}.`
      );
}

/** GR-U9: frafall er ikke enighet, og løsningen registrerer ikke en aksept av det. */
function akseptAvFrafallet(u: Utledning): Avvisning | null {
  if (u.frafalt)
    return avvis(
      'FRAFALL_KAN_IKKE_GODTAS',
      'Løsningen registrerer ikke en aksept av et frafall etter punkt 32.3 første ledd c. Det er en begrensning i løsningen.'
    );
  return null;
}

/** Forutsetningene i forholdet (`forutsetninger`). */
export const FORUTSETNINGER_I_FORHOLDET = {
  svaret: () => null,
  kravet: 'påberopelsen av forholdet',
  // VS-U146 punkt 19: bare det som sperrer hele saken, hindrer trekket (`sperret`).
  trekket: () => null,
  aksepten: akseptAvFrafallet,
  foresporsel: null,
} satisfies Sporsforutsetninger;

/**
 * Standpunktene i svaret på forholdet (`standpunkter`). Standpunktet om rettidigheten gjelder
 * varselet påberopelsen bygger på (`varseletForForholdssvaret`), ikke versjonen svaret gjelder.
 */
export const STANDPUNKTER_I_FORHOLDET: Sporsstandpunkter = (v, krav, p, nyId) => {
  const varselet = varseletForForholdssvaret(p, krav);
  if (varselet === undefined)
    throw new Error('Et svar på forholdet trenger en påberopelse eller et varsel etter § 32.2.');
  return forholdsstandpunkter(v, varselet, nyId);
};

/** Skrivingen av påberopelsen og svaret på den (`SKRIVING`). Innholdet lagres som det er. */
export const SKRIVING_I_FORHOLDET = {
  kravinnhold: (innhold) => innhold,
  varsler(k, u, brevet, nyId, regler) {
    if (!harVarselvalget(k, u, regler)) return {};
    const varsler = varsleneIPaaberopelsen(k.varsler, u, brevet, nyId);
    if ('regel' in varsler) throw new Error(varsler.melding);
    return { varsler };
  },
  svaret: nyttSvarPaaForholdet,
} satisfies Sporsskriving;

type Forholdsfelt = 'grunnlag_varslet_i_tide' | 'mener_om_varselet' | 'resultat';
export type LagIForholdet = Utkastlag<ForutsetningIForholdet, Forholdsfelt>;

/** Lagene i svarutkastet regnes av de samme standpunktene og virkningene som brevet (#2181). */
export function lagIForholdet(utkast: Svarutkast, p: Utledning, regler: Regelsett): LagIForholdet {
  const u = p;
  const krav = paaberopelseFor(utkast, u);
  if (!krav) throw new Error('Påberopelsen svarutkastet gjelder, finnes ikke.');
  const v = utkast.vurderinger;
  const { hovedkategori, underkategori } = kategori(krav);
  const varslingsplikt = gjelderVarslingsplikten(krav, regler);
  const feil = avvisteFelt(() => kontrollerForholdet(v, hovedkategori, underkategori, regler));
  const feltene = ['grunnlag_varslet_i_tide', 'resultat'] as const;
  // GR-U12, #2279. Byggherren kan alltid gjøre innsigelsen, men må bare svare der plikten gjelder.
  const paakrevd = (felt: Forholdsfelt) => felt === 'resultat' || varslingsplikt;
  const erUbesvart = (felt: Forholdsfelt) => mangler(v[felt]) && paakrevd(felt);
  const ubesvart = feltene
    .filter((felt) => feil[felt] && erUbesvart(felt))
    .map((spoersmaal) => ({ spoersmaal }));
  const ugyldig = Object.keys(feil).flatMap((felt) => {
    const spoersmaal = [...feltene, 'mener_om_varselet' as const].find((f) => f === felt);
    return spoersmaal && !erUbesvart(spoersmaal) ? [{ spoersmaal }] : [];
  });
  // Som når brevet leses (`frafallerInnsigelsen` i `utledning/oversettelsen.ts`).
  const frafalt =
    !varslingsplikt &&
    v.grunnlag_varslet_i_tide === undefined &&
    innsigelserAaSvarePaa(p, 'forhold', krav.id).length > 0;
  let n = 0;
  const svar = {
    spor: 'forhold' as const,
    utregning: {},
    standpunkter: standpunkterISvaret('forhold', {
      standpunkter: STANDPUNKTER_I_FORHOLDET(
        {
          ...v,
          ...(feil.resultat ? { resultat: 'avslaatt' } : {}),
          ...(feil.mener_om_varselet ? { mener_om_varselet: 'for_sent' } : {}),
          ...(frafalt ? { grunnlag_varslet_i_tide: true } : {}),
        },
        krav,
        p,
        () => `utkast-${n++}`
      ),
    }),
  };
  const virket = virkninger(svar, krav, regler, 0, []);
  const flereLag = virket.some((x) => (laget(x.virkning) ?? 0) > 1);
  const forutsetninger = forutsetningene(
    svar.standpunkter,
    virket.map((x) => laget(x.virkning)),
    [],
    innsigelsenIForholdet
  );
  const iSvaret = iBrevet(svar, p);
  return {
    stilt: feltene.map((spoersmaal) => ({ spoersmaal })),
    ubesvart,
    ugyldig,
    valgfri: feltene.filter((felt) => !paakrevd(felt)).map((spoersmaal) => ({ spoersmaal })),
    standpunkter: svar.standpunkter.map((s, i) => {
      const virkning = virket[i]!.virkning;
      const lag = laget(virkning);
      return {
        art: s.art,
        ...(s.art === 'rettidighet' ? { hjemmel: s.hjemmel } : {}),
        besvart: !mangler(v[s.art === 'forhold' ? 'resultat' : 'grunnlag_varslet_i_tide']),
        virkning,
        iBrevet: iSvaret[i]!,
        etikett: flereLag && lag !== null ? etikett(lag) : null,
        forutsetninger: forutsetninger[i]!,
      };
    }),
  };
}
