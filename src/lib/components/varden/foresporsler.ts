import type { Foresporselshenvisning, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { Visning } from '#kjerne/utledning/visning.ts';
import { innholdIFristen, betegnelsen } from '#kjerne/innganger/endringsordre.ts';
import {
  foresporselenISvaret,
  foresporsleneISvaret,
  henvisningTilForesporselen,
  foresporselsvalg,
  feilIValget,
  OM_FORESPORSELEN,
} from '#lib/kjernesak/fristsvar.ts';
import { alleKravene, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { brevene, leveringene, type Brevet, type Leveringen } from './lesing';
import { haerdet, omtalenAvKorrespondansen, FORESPORSELEN } from './tekster';

type Foresporsel = NonNullable<Visning['spor']['frist']['foresporsler']>[number];
export type Kilder = ReturnType<typeof foresporselsvalg>;

/** VS-U154. Begrunnelsen kan stå i et tidligere brev enn det trukne kravet. */
export function vedSpesifiseringen(u: Utledning, gjelder: string): Kilder {
  const krav = alleKravene(u, 'frist').find((k) => k.id === gjelder);
  const valgte = krav && foresporselenISvaret(u, undefined, krav)?.foresporsler;
  return foresporselsvalg(u, 'BH', valgte).filter(({ valg }) =>
    valgte?.some((h) => h.element === valg.element && h.hendelse === valg.hendelse)
  );
}

export function ugyldigValg(
  u: Utledning,
  kilder: Kilder,
  valgte?: Foresporselshenvisning[],
  vurdering = false
) {
  return (
    !!valgte?.length &&
    (!!feilIValget(u, valgte, vurdering) ||
      valgte.some((h) => !kilder.some((k) => k.valg.element === h.element)))
  );
}

export function endreValg(
  kilder: Kilder,
  valgte: Foresporselshenvisning[],
  id: string,
  paa: boolean
) {
  return kilder
    .filter(({ valg }) =>
      valg.element === id ? paa : valgte.some((h) => h.element === valg.element)
    )
    .map((k) => k.valg);
}

function kilde(b: Brevet, sendt: string, levert?: string | null) {
  if (b.korrespondansetype) return omtalenAvKorrespondansen(['BH'], b.korrespondansetype, sendt);
  return FORESPORSELEN.sendt(b, sendt, b.registrert, levert);
}

function kravlinjer(u: Utledning, f: Foresporsel) {
  const linjer = [];
  if (f.svardato && !f.medKrav) linjer.push(FORESPORSELEN.utenDager(f.svardato));
  for (const k of [...f.etterfoelgendeKrav, ...(f.kravMedUkjentRekkefoelge ?? [])]) {
    const krav = alleKravene(u, 'frist').find((x) => x.id === k.id);
    const frister = krav ? innholdIFristen(krav).frister : [];
    for (const rad of k.frister) {
      const frist = frister.find((x) => x.id === rad.id);
      linjer.push(
        FORESPORSELEN.medDager(f.svar === k.id, rad.dager, frist && betegnelsen(frist), k.dato)
      );
    }
  }
  return linjer;
}

export function opplysninger(
  u: Utledning,
  f: Foresporsel,
  alle: Brevet[],
  levering?: ReadonlyMap<string, Leveringen>
) {
  const b = alle.find((b) => b.id === f.hendelse);
  return [
    ...(b ? [kilde(b, f.sendt, f.levert && levering?.get(f.hendelse)?.levert)] : []),
    ...(f.gjelder ? [f.gjelder] : []),
    ...kravlinjer(u, f),
    ...(f.byggherrenViserTil ? [FORESPORSELEN.rettelse(f.byggherrenViserTil.dato)] : []),
    ...(f.byggherrenViserTil?.gjelder ? [f.byggherrenViserTil.gjelder] : []),
    ...f.opplysninger.map(haerdet),
    ...(f.kilde === 'dokument' ? [FORESPORSELEN.dokument] : []),
  ];
}

export function valgliste(u: Utledning, sak: Kjernesakkontekst, kilder: Kilder) {
  const alle = brevene(u);
  const levering = leveringene(sak.sak?.leveringsoppdrag ?? []);
  const synlige = sak.visning?.spor.frist.foresporsler ?? [];
  return kilder.map(({ valg, gjelder }) => {
    const f = synlige.find((f) => f.foresporsel === valg.element);
    const annetSvargrunnlag = f?.svar && f.hendelse !== valg.hendelse;
    const b = alle.find((b) => b.id === valg.hendelse)!;
    return {
      verdi: valg.element,
      tekst: kilde(b, valg.dato, f?.levert && levering.get(valg.hendelse)?.levert),
      forklaring: [
        ...(gjelder ? [gjelder] : []),
        ...(annetSvargrunnlag ? [FORESPORSELEN.svarPaa(f.sendt)] : []),
        ...(f && (f.svar || f.hendelse === valg.hendelse) ? kravlinjer(u, f) : []),
      ],
    };
  });
}

export function veiledning(dokument: boolean) {
  return [
    ...(dokument ? [haerdet(OM_FORESPORSELEN.brev), FORESPORSELEN.dokument] : []),
    FORESPORSELEN.tredje,
    haerdet(OM_FORESPORSELEN.medDager),
    haerdet(OM_FORESPORSELEN.utenDager),
    FORESPORSELEN.mottak,
  ];
}

export function vedSvaret(
  u: Utledning,
  svar: Svar,
  synlige: Foresporsel[],
  alle: Brevet[],
  levering?: ReadonlyMap<string, Leveringen>
) {
  const henvisninger = foresporsleneISvaret(svar) ?? [];
  const valgte = synlige.filter((f) => {
    const valgt = henvisningTilForesporselen(f);
    return henvisninger.some((h) => h.element === valgt.element && h.hendelse === valgt.hendelse);
  });
  if (!valgte.length) return [];
  return [
    ...new Set([
      ...valgte.flatMap((f) => opplysninger(u, f, alle, levering)),
      ...veiledning(valgte.some((f) => f.kilde === 'dokument')),
    ]),
  ];
}
