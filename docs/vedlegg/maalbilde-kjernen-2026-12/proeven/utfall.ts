/**
 * Den lille delen som avgjør utfallet. `etter` tar et brev og det saken husker, og ikke noe annet. Et dokument er
 * ikke et `Brev`, så det kan ikke nå hit. Resten er lesinger av stillingen. Prøvekode, ikke produksjon.
 */
import {
  alle,
  er,
  foerst,
  samlet,
  samletTall,
  SLAG,
  type Brev,
  type BrevFraBh,
  type BrevFraTe,
  type Bytte,
  type Forhold,
  type Handling,
  type Kravpost,
  type Oppgjoer,
  type Ordre,
  type Slag,
  type Spor,
  type Standpunkt,
  type Stillingen,
  type Svar,
  type Tilfeller,
  type Varsel,
} from './typer.ts';

const TOMT_SPOR: Spor = { krav: null, svar: null, godtatt: false, harGodtatt: false };
const TOMT_FORHOLD: Forhold = {
  paaberopt: null,
  svar: null,
  besvart: false,
  avslagetGodtatt: false,
};
export const NY_SAK: Stillingen = {
  forhold: TOMT_FORHOLD,
  vederlaget: TOMT_SPOR,
  fristen: TOMT_SPOR,
  ordre: null,
};

export const byttet = (bytter: Bytte[], varsler: Varsel[]): Varsel[] =>
  varsler.flatMap((v) => {
    const nye = bytter.filter((b) => er(b.foer, v)).map((b) => b.naa);
    return nye.length ? nye : [v];
  });
export const medByttet = (bytter: (Bytte & { navn: number })[], p: Kravpost): Kravpost => ({
  ...p,
  varsler: byttet(
    bytter.filter((b) => b.navn === p.navn),
    p.varsler
  ),
});

/** Punkt 12: et nytt krav er ubesvart. Punkt 11: et bytte av varsel endrer ikke svaret. */
function sporetEtterTe(x: Spor, h: Handling | null): Spor {
  if (h === null) return x;
  if (h === 'trekker') return TOMT_SPOR;
  if (h === 'godtar') return { ...x, godtatt: true, harGodtatt: true };
  if ('krever' in h) return { ...TOMT_SPOR, krav: h.krever };
  return { ...x, krav: x.krav?.map((p) => medByttet(h.viserTil, p)) ?? null };
}
const sporetEtterBh = (x: Spor, svar: Svar | null): Spor =>
  svar ? { ...x, svar, godtatt: false } : x;

export const heltAvslag = (t: Tilfeller<Standpunkt>) => alle(t).every((s) => s === 'avslaatt');
export const staar = (f: Forhold): boolean => !!f.paaberopt && !f.avslagetGodtatt;
/** HF-U35 punkt 10: godtatt innsigelse etter 32.2, når forholdet ellers er godkjent, lar saken være åpen. */
export const aapent = (f: Forhold): boolean =>
  staar(f) || (!!f.paaberopt && !!f.svar && !heltAvslag(f.svar));

function forholdetEtterTe(f: Forhold, o: BrevFraTe['forholdet']): Forhold {
  if (o === null) return f;
  if (o === 'trekker') return TOMT_FORHOLD;
  if (o === 'godtarAvslaget') return { ...f, avslagetGodtatt: true };
  if ('paaberoper' in o)
    return { ...f, paaberopt: o.paaberoper, besvart: false, avslagetGodtatt: false };
  if ('korrigererDatoen' in o)
    return { ...f, paaberopt: f.paaberopt && { ...f.paaberopt, dato: o.korrigererDatoen } };
  return {
    ...f,
    paaberopt: f.paaberopt && {
      ...f.paaberopt,
      varsler: byttet(o.viserTil, f.paaberopt.varsler),
    },
  };
}
function forholdetEtterBh(f: Forhold, t: Tilfeller<Standpunkt> | null): Forhold {
  if (!t) return f;
  return {
    ...f,
    svar: t,
    besvart: true,
    avslagetGodtatt: false,
  };
}

/** Stillingen etter det totalentreprenøren sier om forholdet. OV-U144 punkt 2: kravene faller bort. */
export function etterOmForholdet(s: Stillingen, o: BrevFraTe['forholdet']): Stillingen {
  const falt = o === 'trekker' || o === 'godtarAvslaget';
  return {
    ...s,
    forhold: forholdetEtterTe(s.forhold, o),
    ...(falt ? { vederlaget: TOMT_SPOR, fristen: TOMT_SPOR } : {}),
  };
}

export function etter(s: Stillingen, b: Brev): Stillingen {
  if (b.fra === 'TE') {
    const x = etterOmForholdet(s, b.forholdet);
    return {
      ...x,
      vederlaget: sporetEtterTe(x.vederlaget, b.vederlaget),
      fristen: sporetEtterTe(x.fristen, b.fristen),
    };
  }
  return etterBh(s, b);
}
const etterBh = (s: Stillingen, b: BrevFraBh): Stillingen => ({
  ...s,
  forhold: forholdetEtterBh(s.forhold, b.forholdet),
  vederlaget: sporetEtterBh(s.vederlaget, b.vederlaget),
  fristen: sporetEtterBh(s.fristen, b.fristen),
});

/** EO-U49 punkt 15 og 19: fra løsningen er den også svaret på forholdet. Punkt 7: på papir er den det ikke. */
export const etterOrdren = (s: Stillingen, ordre: Ordre): Stillingen => ({
  ...s,
  ordre,
  forhold:
    !ordre.paaPapir && s.forhold.paaberopt
      ? forholdetEtterBh(s.forhold, { hvis: [], ellers: 'godkjent' })
      : s.forhold,
});

// ---- Lesingene ----

/** GR-U41 punkt 3: et frafall står når forholdet er påberopt på nytt, til byggherren svarer på nytt. */
export const avklart = (f: Forhold): boolean =>
  !!f.svar && (foerst(f.svar) === 'frafalt' || (f.besvart && foerst(f.svar) !== 'avslaatt'));

/** Byggherren godkjenner alt uten innsigelse, og totalentreprenøren har ikke godtatt et svar på kravet før. */
export const fulltSamsvar = (x: Spor): boolean =>
  !!x.krav &&
  !!x.svar &&
  !x.harGodtatt &&
  x.svar.length === x.krav.length &&
  x.svar.every(
    (t, i) => t.hvis.length === 0 && !t.berOmTilbud && er(samlet(t.ellers), x.krav![i].oppgjoer)
  );

export type Poster = { navn: number; oppgjoer: Oppgjoer }[];
/** Ber byggherren om tilbud for en kravpost, venter den på tilbudet (OV-U115 punkt 5a). */
export const sammenfall = (x: Spor): Poster | null =>
  x.krav && x.svar && (x.godtatt || fulltSamsvar(x))
    ? x.krav.flatMap((p, i) =>
        x.svar![i].berOmTilbud ? [] : [{ navn: p.navn, oppgjoer: samlet(foerst(x.svar![i])) }]
      )
    : null;

/** 59 B: påberopelsen er trukket eller avslaget godtatt. */
export const avsluttet = (s: Stillingen, begynt: boolean): boolean => begynt && !aapent(s.forhold);
/** 59 B og OV-U150 punkt 7: endringsordren, trekket og det godtatte avslaget stenger saken på samme måte. */
export const stengt = (s: Stillingen, begynt: boolean): boolean =>
  !!s.ordre || avsluttet(s, begynt);

export function utfallet(s: Stillingen, begynt: boolean) {
  const klart = avklart(s.forhold);
  const sporet = (slag: Slag) => {
    const x = s[slag];
    const enige = sammenfall(x);
    return {
      krav: x.krav?.map(({ navn, oppgjoer }) => ({ navn, oppgjoer })) ?? null,
      svar: x.svar,
      godtatt: x.godtatt,
      sammenfall: enige,
      avklart: klart ? enige : null,
    };
  };
  const [vederlaget, fristen] = SLAG.map(sporet);
  return {
    forholdetStaar: staar(s.forhold),
    forholdetAvklart: klart,
    vederlaget,
    fristen,
    summen: (vederlaget.avklart ?? []).reduce((n, p) => n + samletTall(p.oppgjoer), 0),
    forlengelsen: s.ordre?.fristen ?? [],
    avsluttet: avsluttet(s, begynt),
    stengt: stengt(s, begynt),
  };
}
