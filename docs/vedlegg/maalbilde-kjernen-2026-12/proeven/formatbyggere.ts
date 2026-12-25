/** Korte byggere for prøvedataene. Alt de gir, er typet mot formatet. */
import type {
  Brev, Dokument, Dokumentpunkt, FoerstGitt, Fristkrav, Fristpost, Fristsvar, Forholdssvar, Hendelse, Hjemmel, ID,
  Innsigelse, Krav, Ledd, Merknad, OmDagene, OmForholdet, OmFormen, OmVederlaget, Ingenting, Paaberopelse, Papirordre,
  Annensak, Forespurt, Part, Postsvar, Postutfall, Sted, Svar, Utfall, Utsagn, Varsel, Vederlagskrav, Vederlagspost, Vederlagssvar,
} from './formatet.ts';

export type M<T> = [T, ...T[]];
/** Dagen i oktober 2026, eller i måneden `mnd`. */
export const d = (dag: number, mnd = 10): string =>
  `2026-${String(mnd).padStart(2, '0')}-${String(dag).padStart(2, '0')}`;
const dag = (x: number | string): string => (typeof x === 'number' ? d(x) : x);
type Dag = number | string;

export const sted = (hendelse: ID, dato: Dag, element?: ID): Sted => ({
  hendelse, dato: dag(dato), ...(element ? { element } : {}),
});
/** Et sted i en annen sak. */
export const iSak = (sak: ID, hendelse: ID, dato: Dag, betegnelse: string): Sted => ({
  hendelse, dato: dag(dato), sak: { id: sak, betegnelse },
});
/** Et element i en annen sak, for `tar_opp` og forespørselen. */
export const elementISak = (sak: ID, hendelse: ID, dato: Dag, element: ID, betegnelse: string): Annensak => ({
  hendelse, dato: dag(dato), element, sak: { id: sak, betegnelse },
});
/** Varselet etter 33.4 fra en avsluttet sak, med forespørselen derfra. */
export const forespurt = (id: ID, s: Sted, gjelder: string, f: Forespurt): Varsel => ({ id, hjemmel: '33.4', sted: s, gjelder, forespurt: f });
export const varsel = (
  id: ID, hjemmel: Exclude<Hjemmel, '33.6.2'>, s: Sted, gjelder?: string
): Varsel => {
  if (hjemmel === '32.2' || hjemmel === '33.6.1' || hjemmel === '34.1.2') return { id, hjemmel, sted: s, ...(gjelder ? { gjelder } : {}) };
  // Forløpene sier ikke grunnen når det bare er én.
  if (hjemmel === '33.4') return { id, hjemmel, sted: s, gjelder: gjelder ?? 'grunnen i påberopelsen' };
  if (hjemmel === '34.1.3' && gjelder) return { id, hjemmel, sted: s, utgifter: gjelder === 'rigg og drift' ? 'rigg_og_drift' : 'produktivitet', gjelder };
  if (!gjelder || hjemmel === '34.1.3') throw new Error(`${id} sier ikke hva det gjelder`);
  return { id, hjemmel, sted: s, gjelder };
};
export const svarPaaForespoersel = (id: ID, s: Sted, ...svarer_paa: M<Sted>): Varsel => ({
  id, hjemmel: '33.6.2', sted: s, svarer_paa,
});
export const gittI = (s: Sted, mer: Partial<FoerstGitt> = {}) => ({ foerst_gitt: { sted: s, ...mer } });

// Hendelsene
export const brev = (id: ID, part: Part, naar: Dag, innhold: Pick<Brev, 'krav' | 'svar' | 'utsagn'>): Brev => ({
  type: 'brev', id, part, dato: dag(naar), ...innhold,
});
export const dokument = (
  id: ID, part: Part, naar: Dag, sendt: Dag, innhold: M<Omit<Dokumentpunkt, 'id'>>,
  mer: { retter?: ID; merking?: string; korrespondansetype?: 'moetereferat' } = {}
): Dokument => ({
  type: 'dokument', id, part, dato: dag(naar), sendt: dag(sendt), korrespondansetype: 'e_post', dokumentasjon: [`fil-${id}`],
  innhold: innhold.map((x, i) => ({ id: `${id}-${i + 1}`, ...x })) as M<Dokumentpunkt>, ...mer,
});
export const papirordre = (id: ID, naar: Dag, sendt: Dag, ...utsagn: Papirordre['utsagn']): Papirordre => ({
  type: 'papirordre', id, part: 'BH', dato: dag(naar), sendt: dag(sendt), dokumentkode: 'K201-EO-002', utsagn,
});

// Kravet
const valgt = (varsler: ID[]) => (varsler.length ? { varsler: varsler as M<ID> } : {});
export const p = (id: ID, beloep: number, varsler: ID[], mer: Partial<Pick<Vederlagspost, 'saerskilt' | 'foerst_gitt' | 'bestrider' | 'tar_opp'>> = {}): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'tilbud', beloep, ...valgt(varsler), ...mer,
});
export const justert = (id: ID, anslag: number, varsler: ID[], mer: Partial<Pick<Vederlagspost, 'saerskilt'>> = {}): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'enhetspriser', justert: true, enhetspriser: ['Graving, 1 000 kr per tonn'], anslag, ...valgt(varsler), ...mer,
});
export const enhetspriser = (id: ID, varsler: ID[]): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'enhetspriser', ...valgt(varsler),
});
export const regning = (id: ID, varsler: ID[], kostnadsoverslag?: number): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'regningsarbeid', ...valgt(varsler), ...(kostnadsoverslag ? { kostnadsoverslag } : {}),
});
export const frist = (id: ID, dager: number, varsler: ID[], mer: Partial<Pick<Fristpost, 'foerst_gitt' | 'bestrider' | 'tar_opp'>> = {}): Fristpost => ({
  id, frist: { navn: id }, dager, ...valgt(varsler), ...mer,
});
const hode = (id: ID, varsler: Varsel[]) => ({ id, ...(varsler.length ? { varsler: varsler as M<Varsel> } : {}) });
export const vederlagskrav = (id: ID, varsler: Varsel[], poster: M<Vederlagspost>, mer: Partial<Vederlagskrav> = {}): Vederlagskrav => ({
  ...hode(id, varsler), spor: 'vederlag', poster, ...mer,
});
export const fristkrav = (id: ID, varsler: Varsel[], poster: M<Fristpost>, mer: Partial<Fristkrav> = {}): Fristkrav => ({
  ...hode(id, varsler), spor: 'frist', poster, ...mer,
});
export const paalegg = (id: ID, mottatt: Dag, varsler: Varsel[], mer: Partial<Pick<Paaberopelse, 'erstatter' | 'foerst_gitt' | 'tar_opp'>> = {}): Paaberopelse => ({
  ...hode(id, varsler), spor: 'forhold', hovedkategori: 'endring', underkategori: 'irregulaer_endring', paalegg_mottatt: dag(mottatt), ...mer,
});
export const svikt = (id: ID, klarOver: Dag, mer: Partial<Pick<Paaberopelse, 'erstatter' | 'foerst_gitt' | 'tar_opp'>> = {}): Paaberopelse => ({
  id, spor: 'forhold', hovedkategori: 'svikt', underkategori: 'medvirkning', klar_over_forholdet: dag(klarOver), ...mer,
});

// Svaret
export const forSent = (v: ID, mer: { foerst_gitt?: FoerstGitt } = {}): Innsigelse => ({ varsel: v, mener: 'for_sent', ...mer });
export const mangler = (v: ID): Innsigelse => ({ varsel: v, mener: 'mangler' });
type Forespoerselen = Extract<Innsigelse, { foresporsel: unknown }>['foresporsel'];
/** Forespørselen etter 33.6.2 i brevet `hendelse`. */
export const spurtI = (hendelse: ID, dato: Dag, element: ID): Forespoerselen => ({ hendelse, dato: dag(dato), element });
/** Innsigelsen etter 33.6.2: Svaret på forespørselen kom for sent, eller mangler (svar 71 B). */
export const svarForSent = (foresporsel: Forespoerselen): Innsigelse => ({ foresporsel, mener: 'for_sent' });
export const ikkeBesvart = (foresporsel: Forespoerselen): Innsigelse => ({ foresporsel, mener: 'mangler' });
export const hvis = <G>(innsigelser: Innsigelse | M<Innsigelse>, godkjenner: G | Ingenting): Ledd<G> => ({
  id: 'l', hvis: 'varselet', innsigelser: Array.isArray(innsigelser) ? innsigelser : [innsigelser], godkjenner,
});
export const ikkeHindret: Ledd<OmDagene> = { id: 'l', hvis: 'ikke_hindret', godkjenner: { dager: 0 } };
/** Byggherren avslår at enhetsprisene justeres, og gjør innsigelsen etter 34.3.3 i det neste leddet (svar 72 B). */
export const ingenJustering: Ledd<OmVederlaget> = { id: 'l', hvis: 'ingen_justering', godkjenner: { oppgjoersform: 'enhetspriser' } };
export const IKKE_SAGT = { ikke_sagt: true as const };
export const annenForm = (godkjenner: OmFormen): Ledd<OmVederlaget> => ({ id: 'l', hvis: 'annen_oppgjoersform', godkjenner });
export const kr = (beloep: number, mer: { foerst_gitt?: FoerstGitt } = {}): OmVederlaget => ({ beloep, ...mer });
export const dgr = (dager: number, mer: { foerst_gitt?: FoerstGitt } = {}): OmDagene => ({ dager, ...mer });
export const TAPT: Ingenting = { ingenting: true };
export const justeres = (...begrenset_av: ID[]): OmVederlaget => ({
  oppgjoersform: 'enhetspriser', justert: true, ...(begrenset_av.length ? { begrenset_av: begrenset_av as M<ID> } : {}),
});
export const paaForm = (oppgjoersform: 'enhetspriser' | 'regningsarbeid', ...begrenset_av: ID[]): OmFormen => ({
  oppgjoersform, ...(begrenset_av.length ? { begrenset_av: begrenset_av as M<ID> } : {}),
});
export const post = <G>(id: ID, ledd: Ledd<G>[], ellers: G | Ingenting, merknader: Merknad[] = []): Postsvar<G> => ({
  id: `s-${id}`, post: id, ...(ledd.length ? { ledd: ledd as M<Ledd<G>> } : {}), ellers,
  ...(merknader.length ? { merknader: merknader as M<Merknad> } : {}),
});
export const vederlagssvar = (id: ID, gjelder: ID, ...poster: Vederlagssvar['poster']): Vederlagssvar => ({
  id, spor: 'vederlag', gjelder, regelversjon: 1, poster,
});
export const fristsvar = (id: ID, gjelder: ID, ...poster: Fristsvar['poster']): Fristsvar => ({
  id, spor: 'frist', gjelder, regelversjon: 1, poster,
});
export const forholdssvar = (id: ID, gjelder: ID, resultat: OmForholdet['resultat'], innsigelse?: Innsigelse, mer: { foerst_gitt?: FoerstGitt } = {}): Forholdssvar => ({
  id, spor: 'forhold', gjelder, regelversjon: 1, ellers: { resultat, ...mer },
  ...(innsigelse ? { ledd: [hvis<OmForholdet>(innsigelse, TAPT)] as M<Ledd<OmForholdet>> } : {}),
});

// Brev med ett element
export const tePaaberoper = (id: ID, naar: Dag, k: Paaberopelse) => brev(id, 'TE', naar, { krav: [k] });
export const teKrever = (id: ID, naar: Dag, ...krav: M<Krav>) => brev(id, 'TE', naar, { krav });
export const bhSvarer = (id: ID, naar: Dag, ...svar: M<Svar>) => brev(id, 'BH', naar, { svar });
export const sier = (id: ID, part: Part, naar: Dag, ...utsagn: M<Utsagn>) => brev(id, part, naar, { utsagn });
export const teGodtar = (id: ID, naar: Dag, gjelder: ID, utfall: Utfall, mer: { foerst_gitt?: FoerstGitt } = {}) =>
  sier(id, 'TE', naar, { id: `u-${id}`, art: 'aksept', gjelder, regelversjon: 1, utfall, ...mer });
export const teTrekker = (id: ID, naar: Dag, gjelder: ID, utfall: Utfall) => sier(id, 'TE', naar, { id: `u-${id}`, art: 'trekk', gjelder, utfall });
/** Utfallet for én kravpost eller frist, med varslene innsigelsene som godtas, gjelder. */
export const gir = (post: ID, krevd: Postutfall['krevd'], godtatt: Postutfall['godtatt'], ...innsigelser: ID[]): Postutfall => ({
  post, krevd, godtatt, ...(innsigelser.length ? { innsigelser: innsigelser as M<ID> } : {}),
});
export const enige = (...poster: M<Postutfall>): Utfall => ({ poster });
export const bortfalt = (...krav: ID[]): Utfall => (krav.length ? { faller_bort: krav as M<ID> } : {});
export const avslutter = (...krav: ID[]): Utfall => ({ ...bortfalt(...krav), saken: 'avsluttet' });
/** Hele kravet er godkjent, etter at totalentreprenøren har godtatt et annet svar på det (P12). */
export const maaGodtas = <S extends Vederlagssvar | Fristsvar>(s: S): S => ({ ...s, godkjenner_alt: true, maa_godtas: true });
export const innlegg = (id: ID, part: Part, naar: Dag, gjelder: ID, ber = false) =>
  sier(id, part, naar, { id: `u-${id}`, art: 'innlegg', gjelder, ...(ber ? { ber_om_brev: true as const } : {}) });
export const bytter = (id: ID, naar: Dag, poster: M<ID>, fra: ID, ...til: M<Varsel>) =>
  sier(id, 'TE', naar, { id: `u-${id}`, art: 'varselbytte', poster, fra, til });
export const sa = (avsender: Part, art: Dokumentpunkt['art'], mer: Omit<Dokumentpunkt, 'id' | 'avsender' | 'art'> = {}): Omit<Dokumentpunkt, 'id'> => ({ avsender, art, ...mer });

/** Et forløp eller en rad, med det spørsmålene der prøver som ikke er data i et brev eller dokument. */
export interface Tilfelle {
  id: string;
  hendelser: Hendelse[];
  /** Hendelser i en annen sak, som henvisningene med `sak` viser til. */
  andreSaker?: Record<ID, Hendelse[]>;
  /** Den siste hendelsen avvises, med denne teksten i bruddet. */
  avvises?: string;
  /** Det som ikke er en egen hendelse, og hvorfor det ikke trenger et felt. */
  merknad?: string;
}
