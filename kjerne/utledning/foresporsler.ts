/** NS 8407 punkt 33.6.2, VS-U163 nr. 4–5. */
import { gjeldendeDokumenter } from './dokumentene.ts';
import { registrertDato } from '../format/leser.ts';
import { feilI } from '../format/skjema.ts';
import type { Dokument, Foresporselshenvisning, Krav, LagtTil, Part, Svar } from '../typer.ts';
import type { Utledning } from './typer.ts';
import { FORESPORSLER, innholdIFristen } from '../spor/frist/format.ts';

export interface ForesporselOgSvar {
  hendelse: string;
  gjelder?: string;
  foresporsel: string;
  kilde: 'sendt_herfra' | 'dokument';
  sendt: string;
  /** Kravet som stod da byggherren sendte forespørselen herfra (VS-U163 nr. 4). */
  kravVedSending?: string;
  svar: string | null;
  svardato: string | null;
  /** BH viser til en rettelse datert etter svaret fra TE. */
  byggherrenViserTil?: Foresporselshenvisning;
  medKrav: boolean;
  /** Dokumentet har bare dato. Partene har ikke oppgitt rekkefølgen samme dag. */
  kravMedUkjentRekkefoelge?: ForesporselOgSvar['etterfoelgendeKrav'];
  etterfoelgendeKrav: { id: string; dato: string; frister: { id: string; dager: number }[] }[];
}

const erForesporsel = (p: LagtTil['innhold'][number]) =>
  p.art === 'foresporsel' && p.spor === 'frist' && p.avsender === 'BH';

/** Samme punkt kan ha ulik tekst i de to dokumentversjonene. */
export function foresporselIDokumentet(u: Utledning, hendelse: string, element: string) {
  const d = u.dokumentene.find((d) => d.id === hendelse);
  if (!d) return undefined;
  return {
    korrespondansetype: d.korrespondansetype,
    gjelder: d.innhold.find((p) => p.id === element)?.gjelder ?? d.beskrivelse,
  };
}

/** Til valg i et nytt brev. En registrert forespørsel får først virkning gjennom brevet. */
export function foresporselsvalg(
  u: Utledning,
  part: Part = 'TE',
  valgte: Foresporselshenvisning[] = []
) {
  const alle = u.spor.frist.foresporsler;
  // Ett valg per punkt. BH kan vurdere den allerede brukte kilden selv om den
  // er rettet. Et nytt valg bruker den gjeldende datoen, uten å bytte ut et valgt brev.
  const kilder = new Map<
    string,
    {
      valg: Foresporselshenvisning;
      gjelder: string | undefined;
      kilde: ForesporselOgSvar['kilde'];
      svar: string | null;
    }
  >();
  for (const f of alle) {
    if (f.kilde === 'dokument' && part !== 'BH') continue;
    const valg = henvisningTilForesporselen(f);
    kilder.set(f.foresporsel, {
      valg,
      gjelder: f.gjelder ?? foresporselIDokumentet(u, valg.hendelse, valg.element)?.gjelder,
      kilde: f.kilde,
      svar: f.svar,
    });
  }
  for (const d of gjeldendeDokumenter(u)) {
    for (const p of d.innhold.filter(erForesporsel)) {
      const behold = kilder.get(p.id);
      if (behold && valgte.some((h) => h.element === p.id && h.hendelse === behold.valg.hendelse))
        continue;
      kilder.set(p.id, {
        valg: { hendelse: d.id, element: p.id, dato: d.sendt },
        gjelder: p.gjelder ?? d.beskrivelse,
        kilde: 'dokument',
        svar: alle.find((f) => f.foresporsel === p.id)?.svar ?? null,
      });
    }
  }
  return [...kilder.values()];
}

export function feilIForesporslene(
  valg: unknown,
  finn: (id: string, element: string) => Dokument | LagtTil | undefined,
  brevetsDato?: string
) {
  if (valg === undefined) return null;
  if (feilI(valg, FORESPORSLER).length)
    return 'Angi hendelse, element og dato for hver forespørsel.';
  const sett = new Set<string>();
  for (const h of valg as Foresporselshenvisning[]) {
    if (brevetsDato && h.dato > brevetsDato) return 'Forespørselen er datert etter brevet.';
    if (sett.has(h.element)) return 'Samme forespørsel står flere ganger.';
    sett.add(h.element);
    const d = finn(h.hendelse, h.element);
    if (
      !d ||
      !('utsagn' in d
        ? d.avsender === 'BH' &&
          registrertDato(d) === h.dato &&
          d.utsagn.some((p) => p.id === h.element && p.art === 'foresporsel')
        : d.sendt === h.dato && d.innhold.some((p) => p.id === h.element && erForesporsel(p)))
    )
      return 'Henvisningen må gjelde byggherrens forespørsel i saken med datoen den ble sendt.';
  }
  return null;
}

// Et eldre punkt står ved lag i det sendte brevet. Bare BH kan vise
// tilbake til det i vurderingen. Et nytt svar fra TE velger blant gjeldende punkter.
export function kanViseTilForesporselen(rettet: boolean, vurdering: boolean, brukt: boolean) {
  return !rettet || (vurdering && brukt);
}

export function feilIValget(u: Utledning, valg: unknown, vurdering = false) {
  return feilIForesporslene(valg, (id, element) => {
    const h = u.journal.find((h) => h.id === id);
    if (h?.art === 'dokument') return h.dokument;
    const brukt = u.spor.frist.foresporsler.some(
      (f) => f.foresporsel === element && henvisningTilForesporselen(f).hendelse === id
    );
    return u.dokumentene.find(
      (d) => d.id === id && kanViseTilForesporselen(d.rettetAv !== null, vurdering, brukt)
    );
  });
}

/** Dokumenter kommer bare med gjennom henvisningene i brevene (OV-U150). */
export function svarPaaForesporsler(brev: Iterable<Dokument>): ForesporselOgSvar[] {
  const alle = new Map<string, ForesporselOgSvar>();
  const krav: ForesporselOgSvar['etterfoelgendeKrav'] = [];
  const leggTil = (h: Foresporselshenvisning, kilde: ForesporselOgSvar['kilde']) => {
    const tidligere = alle.get(h.element);
    // Behold det TE svarte på til vi har lest BHs siste henvisning til samme punkt.
    if (tidligere?.kilde === 'dokument' && tidligere.hendelse !== h.hendelse) {
      if (tidligere.svar) tidligere.byggherrenViserTil = h;
      else Object.assign(tidligere, { hendelse: h.hendelse, sendt: h.dato });
    }
    if (!tidligere)
      alle.set(h.element, {
        hendelse: h.hendelse,
        foresporsel: h.element,
        kilde,
        sendt: h.dato,
        svar: null,
        svardato: null,
        medKrav: false,
        etterfoelgendeKrav: [],
      });
    return alle.get(h.element)!;
  };
  for (const d of brev) {
    for (const u of d.utsagn) {
      if (u.art === 'foresporsel')
        leggTil(
          { hendelse: d.id, element: u.id, dato: registrertDato(d) },
          'sendt_herfra'
        ).gjelder = u.gjelder;
      if (u.art === 'foresporselssvar') {
        const dato = registrertDato(d);
        for (const h of u.svarer_paa) {
          const f = leggTil(h, 'dokument');
          if (!f.svar) Object.assign(f, { svar: u.id, svardato: dato });
        }
      }
    }
    for (const k of d.krav) {
      if (k.spor !== 'frist') continue;
      const dato = registrertDato(d);
      const { svarer_paa: svarerPaa, frister } = innholdIFristen(k);
      for (const h of svarerPaa) {
        const f = leggTil(h, 'dokument');
        if (!f.svar) Object.assign(f, { svar: k.id, svardato: dato, medKrav: true });
      }
      const rad = { id: k.id, dato, frister: frister.map(({ id, dager }) => ({ id, dager })) };
      krav.push(rad);
      for (const f of alle.values()) if (f.kilde === 'sendt_herfra') f.etterfoelgendeKrav.push(rad);
    }
    for (const s of d.svar) for (const h of foresporsleneISvaret(s) ?? []) leggTil(h, 'dokument');
  }
  for (const f of alle.values()) {
    if (f.kilde !== 'dokument') continue;
    const valgt = f.byggherrenViserTil;
    if (valgt && f.svardato && valgt.dato <= f.svardato) {
      f.hendelse = valgt.hendelse;
      f.sendt = valgt.dato;
      delete f.byggherrenViserTil;
    }
    f.etterfoelgendeKrav = krav.filter(
      (k) => k.dato > f.sendt || (k.dato === f.sendt && k.id === f.svar)
    );
    const ukjent = krav.filter((k) => k.dato === f.sendt && k.id !== f.svar);
    if (ukjent.length) f.kravMedUkjentRekkefoelge = ukjent;
  }
  return [...alle.values()];
}

export const henvisningTilForesporselen = (f: ForesporselOgSvar): Foresporselshenvisning =>
  f.byggherrenViserTil ?? { hendelse: f.hendelse, element: f.foresporsel, dato: f.sendt };

export function foresporsleneISvaret(s: Pick<Svar, 'standpunkter'>) {
  for (const p of s.standpunkter)
    if (p.art === 'ikke_svar' || (p.art === 'rettidighet' && p.hjemmel === '33.6.2'))
      return p.foresporsler;
  return undefined;
}

/** Hvert svar én gang. Null betyr at minst én forespørsel ikke har et uttrykkelig svar. */
export function svareneTil(
  alle: readonly ForesporselOgSvar[],
  valg: Foresporselshenvisning[],
  kjent: (id: string) => boolean = () => true
) {
  return new Set(
    valg.map((h) => {
      const id = alle.find((f) => f.foresporsel === h.element)?.svar;
      return id && kjent(id) ? id : null;
    })
  );
}

/** VS-U146 V4. Et eget svar kan bare gjelde forespørsler besvart i samme utsagn. */
export function foresporslerTilSvaret(u: Utledning, svar: string) {
  return u.spor.frist.foresporsler.filter((f) => f.svar === svar);
}

export function besvartISammeUtsagn(
  alle: readonly ForesporselOgSvar[],
  valg: Foresporselshenvisning[],
  id: string
) {
  const svar = svareneTil(alle, valg);
  return svar.size === 1 && svar.has(id);
}

export interface Foresporselsrelasjon {
  art: 'svar' | 'begrunnelse' | 'foresporsel';
  gjelder: string;
  foresporsler: Foresporselshenvisning[];
}

/** VS-U163 nr. 4–5. Identiteten er punktene BH har valgt. Ved ett felles svar gjelder
 * standpunktet det svaret. Et samlet standpunkt til ulike svar hører til fristkravet. */
export function standpunktTilForesporslene(
  valg: Foresporselshenvisning[],
  alle: readonly ForesporselOgSvar[],
  krav: string,
  kjent?: (id: string) => boolean
): Foresporselsrelasjon | null {
  if (!valg.length) return null;
  const svar = svareneTil(alle, valg, kjent);
  if (svar.size === 1 && !svar.has(null)) {
    const [id] = svar;
    const medKrav = alle.some((f) => f.svar === id && f.medKrav);
    return { art: medKrav ? 'svar' : 'begrunnelse', gjelder: id!, foresporsler: valg };
  }
  // VS-U95: ett samlet standpunkt kan vise til flere selvstendige begrunnelser.
  // Punktene identifiserer hvert svar. Selve standpunktet hører til kravet.
  if (!svar.has(null) && !alle.some((f) => f.medKrav && svar.has(f.svar)))
    return { art: 'begrunnelse', gjelder: krav, foresporsler: valg };
  return {
    art: 'foresporsel',
    gjelder: valg.length === 1 ? valg[0].element : krav,
    foresporsler: valg,
  };
}

/** Bare et uttrykkelig valg følger med videre. En senere begrunnelse endrer ikke et eldre krav. */
export function vedFristkravet(u: Utledning, krav: Krav) {
  const spor = u.spor.frist;
  const plass = new Map(u.journal.map((h, i) => [h.id, i]));
  const kravetsPlass = plass.get(krav.dokument);
  const foer = (id: string) => {
    const i = plass.get(u.elementer[id]?.hendelse);
    return i !== undefined && kravetsPlass !== undefined && i < kravetsPlass;
  };
  const besvart = spor.foresporsler.filter((f) => f.svar && (f.svar === krav.id || foer(f.svar)));
  const tidligere = [...u.bortfalt.frist.svar, ...spor.svar]
    .reverse()
    .find((s) => !s.bareVarselet && (s.gjelder === krav.id || foer(s.id)));
  const tilKravet = innholdIFristen(krav).svarer_paa;
  if (tilKravet.length && tidligere?.gjelder !== krav.id) return tilKravet;
  const valgt = tidligere && foresporsleneISvaret(tidligere);
  if (valgt) {
    const videre = valgt.flatMap((h) => {
      const f = spor.foresporsler.find((f) => f.foresporsel === h.element);
      return f ? [henvisningTilForesporselen(f)] : [];
    });
    if (videre.length === valgt.length) return videre;
  }
  const felles = new Set(besvart.map((f) => f.svar)).size === 1;
  return felles ? besvart.map(henvisningTilForesporselen) : [];
}

export function foresporselsrelasjon(
  u: Utledning,
  valg?: unknown,
  krav = u.spor.frist.gjeldendeKrav
): Foresporselsrelasjon | null {
  if (!krav) return null;
  if (valg !== undefined && feilI(valg, FORESPORSLER).length) return null;
  return standpunktTilForesporslene(
    (valg as Foresporselshenvisning[] | undefined) ?? vedFristkravet(u, krav),
    u.spor.frist.foresporsler,
    krav.id
  );
}
