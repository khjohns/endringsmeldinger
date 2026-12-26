/**
 * En journal kjernen har skrevet i dagens form, med svaret på forholdet og varslene i påberopelsen
 * skrevet om til det nye formatet (#3524). Brukes til kjernen skriver det nye formatet selv.
 */

import { erRegistrert, registrertDato } from '../format/leser.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Journalrad, MenerOmVarselet, Opplysning } from '../typer.ts';
import { datoenSomGjelder } from '../utledning/dagene.ts';
import { KJERNE } from '../versjon.ts';

type Data = Record<string, unknown>;

/** Brevet er sendt fra løsningen, så det nye formatet gjelder. */
const fraLoesningen = (h: Journalrad) =>
  h.event_type === 'dokument_registrert' &&
  !erRegistrert((h.data.opplysninger as Opplysning[] | undefined) ?? []);

/** Svaret på forholdet i det nye formatet. `mener` er det innsigelsen går ut på. */
export function nyttSvar(svar: Data, mener: MenerOmVarselet = 'for_sent'): Data {
  const standpunkter = svar.standpunkter as Data[];
  const om = (art: string) => standpunkter.find((p) => p.art === art);
  const b = svar.beslutningsgrunnlag as Data;
  const resultat = om('forhold')!.resultat;
  return {
    id: svar.id,
    spor: 'forhold',
    gjelder: svar.gjelder,
    ...(svar.erstatter === undefined ? {} : { erstatter: svar.erstatter }),
    regelversjon: b.regelversjon,
    ...(b.varslingsplikt ? { varslingsplikt: true } : {}),
    ...(om('rettidighet')?.i_tide === false ? { innsigelser: [{ hjemmel: '32.2', mener }] } : {}),
    godkjenner: { resultat: resultat === 'paalegg_frafalt' ? 'frafalt' : resultat },
  };
}

/** Journalen med forholdet i det nye formatet. Korrespondanse lagt til beholder dagens form. */
export function iNyttFormat(journal: readonly Journalrad[], mener?: MenerOmVarselet): Journalrad[] {
  const ut: Journalrad[] = [];
  // Et senere brev kan vise til et standpunkt i svaret (#3168), som her får en ID regnet av svaret.
  const nyeIder = new Map<string, string>();
  const medNyeIder = <T>(v: T): T =>
    JSON.parse(JSON.stringify(v), (_, x: unknown) =>
      typeof x === 'string' ? (nyeIder.get(x) ?? x) : x
    ) as T;
  // Varselet i et dokument lagt til kommer i steg 1b, så der sier påberopelsen ikke hva den bygger på.
  const varseletErLagtTil = journal.some(
    (h) =>
      !fraLoesningen(h) &&
      ((h.data.utsagn as Data[] | undefined) ?? []).some((u) => u.hjemmel === '32.2')
  );
  let foerste: { id: string; hendelse: string; element: string } | null = null;
  for (const h of journal) {
    if (!fraLoesningen(h)) {
      ut.push(medNyeIder(h));
      continue;
    }
    const data = medNyeIder(h.data) as Data;
    if (data.utsagn)
      for (const u of data.utsagn as Data[])
        if (u.art === 'varsel' && u.hjemmel === '32.2')
          foerste ??= { id: u.id as string, hendelse: h.event_id, element: u.id as string };
    if (data.krav)
      data.krav = (data.krav as Data[]).map((k) => {
        if (
          varseletErLagtTil ||
          k.spor !== 'forhold' ||
          !KJERNE.regler.gjelderVarslingsplikten(
            k.hovedkategori as string,
            k.underkategori as string
          )
        )
          return k;
        foerste ??= { id: `varsel-${String(k.id)}`, hendelse: h.event_id, element: k.id as string };
        const { id, hendelse, element } = foerste;
        const dato =
          hendelse === h.event_id
            ? registrertDato({ registrert: h.tidsstempel })
            : datoenSomGjelder(utledJournal(ut, KJERNE), { id: element, dokument: hendelse });
        return { ...k, varsler: [{ id, hjemmel: '32.2', henvisning: { hendelse, dato } }] };
      });
    if (data.svar)
      data.svar = (data.svar as Data[]).map((s) => {
        if (s.spor !== 'forhold') return s;
        for (const p of s.standpunkter as Data[])
          nyeIder.set(p.id as string, `${String(s.id)}/${String(p.art)}`);
        return nyttSvar(s, mener);
      });
    ut.push({ ...h, data: data as Journalrad['data'] });
  }
  return ut;
}

/**
 * Utledningen uten det bare det nye formatet har: varslene i påberopelsen, det innsigelsen går ut
 * på, og ID-ene til standpunktene, som er regnet av svaret.
 */
export function sammenlignbar(journal: readonly Journalrad[]): unknown {
  const u = utledJournal([...journal], KJERNE);
  const ider = new Map<string, string>();
  for (const h of u.journal)
    if (h.art === 'dokument')
      for (const s of h.dokument.svar)
        if (s.spor === 'forhold')
          for (const p of s.standpunkter) ider.set(p.id, `${s.id}/${p.art}`);
  const felles = (v: unknown): unknown => {
    if (typeof v === 'string') return ider.get(v) ?? v;
    if (Array.isArray(v)) return v.map(felles);
    if (v === null || typeof v !== 'object') return v;
    return Object.fromEntries(
      Object.entries(v).flatMap(([k, x]) =>
        (k === 'varsler' && Array.isArray(x) && x[0]?.henvisning) || k === 'mener'
          ? []
          : [[ider.get(k) ?? k, felles(x)]]
      )
    );
  };
  return felles(u);
}
