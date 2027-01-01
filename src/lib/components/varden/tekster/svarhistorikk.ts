import type { VarseletVedSvaret } from '#kjerne/utledning/typer.ts';
import type { SvarISkjemaet } from '../innsigelser';
import { brevref, brevrefMedDatoen } from './felles';
import { haerdet, oppramset, punkt } from './format';
import { OM_VARSELET } from './standpunktliste';
import { stor, unntatteFristerISvaret, varseltema } from './svaret';

type Varselet = SvarISkjemaet['varsler'][number];

const temaet = (v: VarseletVedSvaret) => varseltema(v.om, v.utgifter);

/** «varselet i punkt 2 i brev 3 om «Betong»», så to varsler i samme dokument kan skilles. */
const varselnavnet = (v: Varselet) =>
  [
    'varselet',
    v.punkt ? `i punkt ${v.punkt}` : '',
    v.brev ? `i ${brevref(v.brev)}` : '',
    temaet(v) ? `om ${temaet(v)}` : '',
  ]
    .filter(Boolean)
    .join(' ');

/** Det svaret gjaldt, med brevet det står i. */
function gjenstanden({ gjaldt, varsler, begrunnelsesbrev }: SvarISkjemaet): string {
  const i = gjaldt.brev ? ` i ${brevref(gjaldt.brev)}` : '';
  switch (gjaldt.art) {
    case 'krav':
      return `kravet${i}`;
    case 'paaberopelse':
      return `påberopelsen${i}`;
    case 'begrunnelse':
      return begrunnelsesbrev?.length
        ? `${begrunnelsesbrev.length > 1 ? 'begrunnelsene' : 'begrunnelsen'} i ${oppramset(begrunnelsesbrev.map(brevref))}`
        : `begrunnelsen i svaret på forespørselen`;
    case 'foresporselssvar':
      return `svaret på forespørselen${i}`;
    case 'spesifisering':
      return `spesifiseringen av kravet${i}`;
    case 'varsel':
      return varsler.length ? oppramset(varsler.map(varselnavnet)) : `varselet${i}`;
  }
}

/** Kravpostene svaret gjaldt, når kravet hadde flere, eller når spørsmålet gjelder én kravpost. */
const postene = (x: SvarISkjemaet): string =>
  x.postnavn ?? (x.gjaldt.flerePoster ? oppramset([...x.poster]) : '');

const harInnsigelse = ({ standpunkt: s }: SvarISkjemaet) => s.art === 'ikke_svar' || !s.iTide;

/** Det innsigelsen ikke gjaldt, eller de enkelte varslene den gjaldt, slik brevet sa det. */
function avgrensningen(x: SvarISkjemaet): string {
  const { standpunkt: s } = x;
  if (!harInnsigelse(x)) return '';
  const noen = s.art === 'rettidighet' && s.motVarslene?.length && x.varsler.length;
  return [
    noen ? `Innsigelsen gjaldt ${oppramset(x.varsler.map(varselnavnet))}.` : '',
    x.utenInnsigelse.length ? `Innsigelsen gjaldt ikke ${oppramset([...x.utenInnsigelse])}.` : '',
    unntatteFristerISvaret(x.unntatteFrister).trim(),
  ]
    .filter(Boolean)
    .join(' ');
}

const standpunktet = ({ standpunkt: s }: SvarISkjemaet) =>
  s.art === 'ikke_svar'
    ? 'Begrunnelsen er ikke et svar'
    : s.iTide
      ? 'Ingen innsigelse'
      : s.art === 'rettidighet'
        ? OM_VARSELET[s.mener ?? 'for_sent']
        : 'For sent';

const detSvaretGjaldt = (x: SvarISkjemaet) =>
  stor([gjenstanden(x), postene(x)].filter(Boolean).join(', '));

/** Hva varslene gjaldt og hvor de står, og avgrensningen, med `medBrev` når varslene står i ulike brev. */
const merknaden = (x: SvarISkjemaet, medBrev: boolean): string => {
  const flere = x.varsler.length > 1;
  const tema = x.varsler.flatMap((v) => {
    const deler = [temaet(v), v.punkt ? `punkt ${v.punkt}` : ''].filter(Boolean);
    return deler.length ? deler.join(', ') : [];
  });
  const avgrenset = avgrensningen(x);
  const om =
    x.gjaldt.art === 'varsel' || !tema.length || avgrenset.startsWith('Innsigelsen gjaldt vars')
      ? ''
      : `${flere ? 'Varslene' : 'Varselet'} gjaldt ${oppramset(tema)}.`;
  // Et varsel i kravet selv trenger ikke stedet, som står på linja over.
  const varselbrev = x.varselbrev.filter((b) => b.id !== x.gjaldt.brev?.id);
  const kilder = [...new Set(varselbrev.map(brevref))];
  const ord =
    x.standpunkt.hjemmel === '33.6.2'
      ? ['Forespørselen', 'Forespørslene']
      : ['Varselet', 'Varslene'];
  const sted =
    medBrev && kilder.length && x.gjaldt.art !== 'varsel'
      ? `${ord[varselbrev.length > 1 ? 1 : 0]} står i ${oppramset(kilder)}.`
      : '';
  return [om, sted, avgrenset].filter(Boolean).join(' ');
};

/**
 * Om varslene svarene gjaldt, og varslene i brevene `naa`, som spørsmålet gjelder nå, står i ulike
 * brev, så merknaden må nevne brevet.
 */
export const iUlikeBrev = (svar: readonly SvarISkjemaet[], naa: readonly string[] = []) =>
  new Set([...naa, ...svar.flatMap((x) => x.varselbrev.map((b) => b.id))]).size > 1;

export const SVARHISTORIKK = haerdet({
  tittel: 'Byggherrens tidligere svar',
  etter: (hjemmel: string) => ` etter ${punkt(hjemmel)}`,
  hjelp: 'Vis til et tidligere brev eller begrunn et nytt standpunkt.',
  visTil: 'Vis til',
  visTilNavnet: (x: SvarISkjemaet) =>
    ` ${brevref(x.brev)} i begrunnelsen${postene(x) ? `, ${postene(x)}` : ''}`,
  antall: (n: number) => `${n} tidligere svar`,
  standpunkt: standpunktet,
  gjaldt: detSvaretGjaldt,
  merknad: merknaden,
  /** Svarene som beskrivelse av spørsmålet, uten knappene og begrunnelsene. */
  linje: (x: SvarISkjemaet, medBrev: boolean) =>
    [
      `${stor(brevrefMedDatoen(x.brev, x.dato))}: ${standpunktet(x)}.`,
      `${detSvaretGjaldt(x)}.`,
      merknaden(x, medBrev),
    ]
      .filter(Boolean)
      .join(' '),
  /** Begrunnelsen i brevet. Feltet for en kravpost begrunner også de andre standpunktene til den. */
  begrunnelse: ({ begrunnelse: b, postnavn }: SvarISkjemaet) =>
    b && (b.forPosten ? `Begrunnelsen for ${postnavn}: «${b.tekst}»` : `«${b.tekst}»`),
});

/**
 * Setningen «Vis til» setter inn i begrunnelsen (VS-U180). Uten en innsigelse nå viser den til svaret,
 * så brevet ikke motsier seg selv. Teksten kan endres av byggherren og har vanlige mellomrom.
 * `medPunktet` nevner bestemmelsen når feltet gjelder flere.
 */
export function henvisningssetningen(
  x: SvarISkjemaet,
  innsigelseNaa: boolean,
  medPunktet = false
): string {
  const innsigelsen = innsigelseNaa && harInnsigelse(x);
  // Feltet for en kravpost kan gjelde flere bestemmelser.
  const etter = medPunktet || x.postnavn ? ` etter punkt ${x.standpunkt.hjemmel}` : '';
  const post = postene(x);
  const setning =
    `Byggherren viser til ${innsigelsen ? 'innsigelsen' : 'svaret'}${etter} i ` +
    `${brevrefMedDatoen(x.brev, x.dato)} ${innsigelsen ? 'mot' : 'på'} ${gjenstanden(x)}` +
    `${post ? ` for ${post}` : ''}.`;
  // Uten en innsigelse nå har setningen ikke nevnt noen, så avgrensningen må si hvor den sto.
  const avgrenset = innsigelsen
    ? avgrensningen(x)
    : avgrensningen(x).replaceAll('Innsigelsen gjaldt', 'Innsigelsen i svaret gjaldt');
  return [setning, avgrenset].filter(Boolean).join(' ').replaceAll('\u00a0', ' ');
}
