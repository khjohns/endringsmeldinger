/** Kontrollen før sending: om kommandoen kan bli et brev i saken slik den er nå. Prøvekode. */
import { heleOere, UgyldigBeloep } from '../regler/beloep.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Hjemmel, Part, Vederlagshjemmel } from './format.ts';
import {
  DETTE_BREVET,
  innsigelseneMot,
  TAPER_KRAVET,
  varsleneKreves,
  type LeggTilDokument,
  type Postutkast,
  type SendBrev,
  type Svarutkast,
} from './kommando.ts';
import { foresporselenKanSendes, fristsvaretKanSendes, kravetKanSendes } from './frist.ts';
import type { Saken } from './leser.ts';

export interface Brudd {
  regel: string;
  melding: string;
  /** Feltet i skjemaet feilen hører til. */
  felt?: string;
}
const brudd = (regel: string, melding: string, felt?: string): Brudd => ({
  regel,
  melding,
  ...(felt ? { felt } : {}),
});

const erBeloep = (n: number) => {
  try {
    const oere = heleOere(n);
    return oere !== null && oere >= 0n;
  } catch (feil) {
    if (feil instanceof UgyldigBeloep) return false;
    throw feil;
  }
};

const NAVNET: Record<Hjemmel, string> = {
  '33.4': 'varselet om fristforlengelse',
  '33.6.1': 'dagene',
  '33.6.2': 'svaret på forespørselen',
  '34.1.2': 'varselet om vederlagsjustering',
  '34.1.3': 'varselet om særskilt vederlagsjustering',
  '34.3.3': 'varselet om justering av enhetsprisene',
  '34.4': 'varselet før regningsarbeidet settes i gang',
};

function kravet(poster: readonly Postutkast[], saken: Saken, regler: Regelsett, dag: string) {
  const { paaberopt } = saken.stilling.forhold;
  const forrige = saken.stilling.vederlag.krav;
  if (!paaberopt)
    return brudd('FORHOLDET_ER_IKKE_PAABEROPT', 'Påberop forholdet før du sender kravet.');
  for (const [i, p] of poster.entries()) {
    const felt = (navn: string) => `poster.${i}.${navn}`;
    if (p.id && !forrige?.poster.some((x) => x.id === p.id))
      return brudd('UKJENT_KRAVPOST', `${p.betegnelse} står ikke i det forrige kravet.`);
    // KA-U94: et krevd beløp er over 0 kr.
    if (!erBeloep(p.beloep) || p.beloep === 0)
      return brudd('UGYLDIG_BELOEP', 'Skriv et beløp over 0 kr.', felt('beloep'));
    const kreves = varsleneKreves(p, paaberopt.hovedkategori, regler);
    const valgte = Object.keys(p.varsler) as Vederlagshjemmel[];
    const mangler = kreves.find((h) => !p.varsler[h]?.length);
    if (mangler)
      return brudd(
        'VARSELET_ER_IKKE_VALGT',
        `Velg ${NAVNET[mangler]} for ${p.betegnelse}.`,
        felt(mangler)
      );
    const overflodig = valgte.find((h) => !kreves.includes(h));
    if (overflodig)
      return brudd(
        'VARSELET_TRENGS_IKKE',
        `${p.betegnelse} trenger ikke ${NAVNET[overflodig]}.`,
        felt(overflodig)
      );
    for (const h of kreves)
      for (const id of p.varsler[h]!) {
        if (id === DETTE_BREVET) continue;
        const v = saken.varsler.find((x) => x.id === id);
        if (!v) return brudd('UKJENT_VARSEL', 'Varselet står ikke i saken.', felt(h));
        // P9: varselet kan være gitt etter en annen bestemmelse, og er da et eget varsel.
        if (v.hjemmel !== h)
          return brudd('ANNEN_BESTEMMELSE', `Varselet er gitt etter punkt ${v.hjemmel}.`, felt(h));
        if (v.sted.dato > dag)
          return brudd('VARSELET_ER_ETTER_KRAVET', 'Varselet er sendt etter kravet.', felt(h));
      }
  }
  return null;
}

function svaret({ forhold, vederlag, frist }: Svarutkast, saken: Saken) {
  const s = saken.stilling;
  if (!forhold && !vederlag && !frist) return brudd('TOMT_SVAR', 'Svaret sier ingenting.');
  if (forhold && forhold.paaberopelse !== s.forhold.paaberopt?.id)
    return brudd('ELDRE_PAABEROPELSE', 'Svaret gjelder ikke den siste påberopelsen.');
  if (frist) return fristsvaretKanSendes(frist, saken);
  if (!vederlag) return null;
  const krav = s.vederlag.krav;
  if (!krav || vederlag.krav !== krav.id)
    return brudd('ELDRE_KRAV', 'Svaret gjelder ikke det siste kravet.');
  const varsler = krav.varsler ?? [];
  const ukjent = vederlag.varsler.find((v) => !varsler.some((x) => x.id === v.varsel));
  if (ukjent) return brudd('UKJENT_VARSEL', 'Kravet bygger ikke på varselet.');
  const ubesvart = varsler.find((v) => !vederlag.varsler.some((x) => x.varsel === v.id));
  if (ubesvart)
    return brudd(
      'VARSELET_ER_UBESVART',
      `Svar på om ${NAVNET[ubesvart.hjemmel]} ble gitt uten ugrunnet opphold.`,
      `varsler.${ubesvart.id}`
    );
  for (const p of krav.poster) {
    const u = vederlag.poster.find((x) => x.post === p.id);
    if (!u)
      return brudd('KRAVPOSTEN_ER_UBESVART', `Svar på ${p.betegnelse}.`, `poster.${p.id}.ellers`);
    if (p.oppgjoersform !== 'tilbud')
      return brudd('IKKE_I_PROEVEN', 'Prøven har bare svar på fast sum.');
    const ledd = innsigelseneMot(p, vederlag, varsler).filter(([h]) => !TAPER_KRAVET.has(h));
    const overflodig = Object.keys(u.hvis ?? {}).find((h) => !ledd.some(([x]) => x === h));
    if (overflodig)
      return brudd(
        'BELOEP_UTEN_INNSIGELSE',
        `Du har ingen innsigelse etter punkt ${overflodig} mot ${p.betegnelse}.`,
        `poster.${p.id}.${overflodig}`
      );
    // P15: Intet tall kan være bedre for totalentreprenøren enn det neste, eller enn kravet.
    const tallene: [string, number | undefined][] = [
      ...ledd.map(([h]): [string, number | undefined] => [h, u.hvis?.[h]]),
      ['ellers', u.ellers],
    ];
    for (const [i, [navn, tall]] of tallene.entries()) {
      const felt = `poster.${p.id}.${navn}`;
      if (tall === undefined || !erBeloep(tall))
        return brudd('UGYLDIG_BELOEP', `Skriv beløpet du godkjenner for ${p.betegnelse}.`, felt);
      const [neste, hva] =
        i + 1 < tallene.length
          ? [tallene[i + 1]![1], 'beløpet under']
          : [p.beloep, 'det totalentreprenøren krever'];
      if (neste !== undefined && tall > neste)
        return brudd('BELOEPET_ER_FOR_HOEYT', `Beløpet er høyere enn ${hva}.`, felt);
    }
  }
  return null;
}

function aksepten(a: NonNullable<SendBrev['aksept']>, saken: Saken) {
  const spor =
    a.svar === saken.stilling.frist.svar?.id ? saken.stilling.frist : saken.stilling.vederlag;
  const { svar, aksept, krav } = spor;
  if (!krav || !svar || a.svar !== svar.id)
    return brudd('ELDRE_SVAR', 'Bare det siste svaret på det siste kravet kan godtas.');
  if (aksept) return brudd('ALT_GODTATT', 'Svaret er godtatt.');
  if (a.foerst_gitt && !saken.dokumenter.some((d) => d.id === a.foerst_gitt))
    return brudd('UKJENT_DOKUMENT', 'Dokumentet står ikke i saken.');
  return null;
}

export function brevetKanSendes(
  k: SendBrev,
  part: Part,
  saken: Saken,
  regler: Regelsett,
  dag: string
): Brudd | null {
  const fraTe = [k.paaberopelse, k.varsler, k.krav, k.frist, k.aksept].filter(Boolean).length;
  const fraBh = k.svar ?? k.foresporsel;
  if (!fraTe && !fraBh) return brudd('TOMT_BREV', 'Brevet sier ingenting.');
  if (fraTe && fraBh) return brudd('ULIKE_PARTER', 'Brevet har utsagn fra begge parter.');
  if (part !== (fraTe ? 'TE' : 'BH'))
    return brudd('FEIL_PART', 'Brevet kan bare sendes av den andre parten.');
  if (k.krav && k.aksept)
    return brudd('KRAV_OG_GODTAKELSE', 'Du kan ikke godta svaret og sende et nytt krav.');
  if (k.paaberopelse && saken.stilling.forhold.paaberopt)
    return brudd('IKKE_I_PROEVEN', 'Prøven har ikke en ny versjon av påberopelsen.');
  const kunnskap = k.varsler?.find(
    (v) => 'klar_over_utgiftene' in v && v.klar_over_utgiftene! > dag
  );
  if (kunnskap || (k.paaberopelse?.klar_over_forholdet ?? '') > dag)
    return brudd('DATOEN_ER_FRAM_I_TID', 'Datoen er etter i dag.');
  return (
    (k.krav && kravet(k.krav.poster, saken, regler, dag)) ||
    (k.frist && kravetKanSendes(k.frist, saken)) ||
    (k.foresporsel && foresporselenKanSendes(k.foresporsel, saken)) ||
    (k.svar && svaret(k.svar, saken)) ||
    (k.aksept && aksepten(k.aksept, saken)) ||
    null
  );
}

/** Et dokument kan alltid legges til (P2). Bare datoen kontrolleres. */
export const dokumentetKanLeggesTil = (k: LeggTilDokument, dag: string): Brudd | null =>
  k.sendt > dag ? brudd('DATOEN_ER_FRAM_I_TID', 'Datoen er etter i dag.', 'sendt') : null;
