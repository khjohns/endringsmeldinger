/**
 * Kontrollen av en lagret rad mot skriveformatet (7.1.2 i designnotatet for #273),
 * brukt både i minnet og mot testbasen: `format` er satt, `referstoid` er ikke
 * brukt, og tomme opplysninger i `data` følger formatet for brevhodet (LV-U88) og rammeteksten
 * (LV-U100), eller for ordene rundt en blankett.
 * At leseren forstår raden, prøves for seg.
 */

import {
  BLANKETTRAMME,
  BREVHODE,
  FORMAT,
  FORMAT_MED_BREVHODE,
  FORMAT_MED_RAMMETEKST,
  RAMMETEKST,
} from '../format/format.ts';
import { feilI } from '../format/skjema.ts';
import type { Journalrad } from '../typer.ts';

type Data = Record<string, unknown>;

/** Feltene i verdien som er `null`, en tom liste eller en tom streng. */
export function tommeVerdier(v: unknown, sti = '$'): string[] {
  if (v === null || v === '' || (Array.isArray(v) && !v.length)) return [sti];
  if (Array.isArray(v)) return v.flatMap((x, i) => tommeVerdier(x, `${sti}[${i}]`));
  if (typeof v === 'object')
    return Object.entries(v as Record<string, unknown>).flatMap(([n, x]) =>
      tommeVerdier(x, `${sti}.${n}`)
    );
  return [];
}

/** EO-U49 punkt 5 og 23: en endringsordre uten KOE-sak, og en post som ikke svarer på et krav. */
const LISTEN_KAN_VAERE_TOM: Record<string, string> = { endringsordre: 'omfatter', post: 'gjelder' };

/** Et svar bare på fristvarselet kan ha alle standpunktene uten virkning (VS-U96). */
function utenLag(data: Data, sti: string): boolean {
  const [, nr] = /^\$\.svar\[(\d+)\]\.beslutningsgrunnlag\.virkninger$/.exec(sti) ?? [];
  if (nr === undefined) return false;
  const svaret = (data.svar as Data[])[Number(nr)]!;
  if (svaret.spor !== 'frist') return false;
  const { virkninger, uten_virkning: uten } = svaret.beslutningsgrunnlag as Data;
  return (
    Array.isArray(virkninger) &&
    Array.isArray(uten) &&
    uten.length === (svaret.standpunkter as Data[]).length
  );
}

function tomListeErSvaret(data: Data, sti: string): boolean {
  const [, nr, felt] = /^\$\.utsagn\[(\d+)\]\.(\w+)$/.exec(sti) ?? [];
  if (nr === undefined) return false;
  const utsagnet = (data.utsagn as Data[])[Number(nr)]!;
  return LISTEN_KAN_VAERE_TOM[utsagnet.art as string] === felt && Array.isArray(utsagnet[felt]);
}

/** En celle uten ledd har ikke noe tall (`Blankettcelle`), og raden trenger den for kolonnene. */
const CELLE_UTEN_LEDD =
  /^\$\.brevtekst\[\d+\]\.oppbygning\.ruter\[\d+\]\.((rad|rader\[\d+\])\.celler|sum)\[\d+\]\.tekst$/;

/** Avvikene fra skriveformatet i raden, tomme når raden har formen. */
export function avvikFraFormatet(rad: Journalrad): string[] {
  const { brevhode, rammetekst, blankettramme, ...data } = rad.data;
  const avvik = tommeVerdier(data)
    .filter(
      (sti) => !tomListeErSvaret(data, sti) && !utenLag(data, sti) && !CELLE_UTEN_LEDD.test(sti)
    )
    .map((sti) => `${rad.event_type} ${sti}: tom eller null`);
  if ((rad.format ?? 0) >= FORMAT_MED_BREVHODE && data.brevtekst !== undefined)
    avvik.push(...feilI(brevhode, BREVHODE, '$.brevhode'));
  else if (brevhode !== undefined)
    avvik.push('brevhodet står uten et brev fra løsningen i format 2');
  // Hvert avsnitt i en blankett er i blankettform, og bare den har ordene i `blankettramme`.
  const avsnittene = (data.brevtekst ?? []) as { oppbygning?: { art?: string } }[];
  if (avsnittene.length && avsnittene.every((a) => a.oppbygning?.art === 'blankett')) {
    avvik.push(...feilI(blankettramme, BLANKETTRAMME, '$.blankettramme'));
    if (rammetekst !== undefined) avvik.push('blanketten har de ordinære ordene rundt brevteksten');
  } else if (blankettramme !== undefined)
    avvik.push('ordene rundt blanketten står i et brev i ordinær form');
  else if ((rad.format ?? 0) >= FORMAT_MED_RAMMETEKST && data.brevtekst !== undefined)
    avvik.push(...feilI(rammetekst, RAMMETEKST, '$.rammetekst'));
  else if (rammetekst !== undefined)
    avvik.push('ordene rundt brevteksten står uten et brev fra løsningen i format 3');
  // #3426: linjen sier hva byggherren har svart.
  for (const s of (data.svar ?? []) as { beslutningsgrunnlag?: { linje?: string } }[])
    if (/: *\.$/.test(s.beslutningsgrunnlag?.linje ?? ''))
      avvik.push('linjen for byggherrens standpunkt er tom');
  if (rad.format !== FORMAT) avvik.push(`${rad.event_type}: format ${String(rad.format)}`);
  if (rad.refererer_til_event_id !== null) avvik.push(`${rad.event_type}: referstoid er satt`);
  return avvik;
}

/**
 * LV-U3: elementene i et brev appen sendte som ikke står i brevteksten. Hvert krav,
 * svar og utsagn og hver opplysning skal ha ett avsnitt med en låst del; datoen for et
 * varsel står i avsnittet for varselet, og vedleggene i et avsnitt for dokumentet
 * (A4), eller i ordene rundt en blankett (BL-16). Et registrert brev har ingen brevtekst (MM-U17 (opphevet av MM-U50)). Leses av raden alene, ikke
 * av kjernen som skrev den.
 */
export function utenAvsnitt(rad: Journalrad): string[] {
  if (rad.event_type !== 'dokument_registrert') return [];
  const d = rad.data;
  const liste = (n: string) => (d[n] ?? []) as Data[];
  const opplysninger = liste('opplysninger');
  const registrert = opplysninger.some(
    (o) => (o.hva === 'sendt' || o.hva === 'mottatt') && o.gjelder === undefined
  );
  const tekst = (d.brevtekst ?? []) as Data[];
  if (registrert) return tekst.length ? ['et registrert brev har brevtekst'] : [];
  const elementer = [
    ...liste('krav'),
    ...liste('svar'),
    ...liste('utsagn'),
    ...opplysninger.filter(
      (o) => !((o.hva === 'sendt' || o.hva === 'mottatt') && o.gjelder !== undefined)
    ),
  ].map((e) => e.id as string);
  const iRammen = (d.blankettramme as { vedlegg?: { verdier: string[] } | null } | undefined)
    ?.vedlegg;
  const vedleggene = liste('dokumentasjon').map((v) => v.filnavn as string);
  if (vedleggene.length && !vedleggene.every((navn, i) => iRammen?.verdier[i]?.endsWith(navn)))
    elementer.push(rad.event_id);
  const avsnitt = (id: string) =>
    tekst.filter((a) => a.gjelder === id && typeof a.laast === 'string' && a.laast.length);
  // LV-U70: ett avsnitt, eller ett avsnitt per punkt, hvert med sitt punkt.
  const ettEllerPerPunkt = (a: Data[]) =>
    a.length === 1 ||
    (a.length > 1 &&
      new Set(a.map((x) => x.punkt).filter((p) => typeof p === 'string')).size === a.length);
  return elementer
    .filter((id) => !ettEllerPerPunkt(avsnitt(id)))
    .map((id) => `${rad.event_id}: ${id} har ikke ett avsnitt, eller ett per punkt, i brevteksten`);
}
