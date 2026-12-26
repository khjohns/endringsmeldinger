/** Korte byggere for prøvedataene. Alt de gir, er typet mot formatet. */
import type {
  Beloep, BestridtUtsagn, Brev, Dager, Dokument, Dokumentpunkt, FoerstGitt, FormenAvslaatt, Fristkrav, Fristpost, Fristpostsvar,
  Fristsvar, Fristutfall, Forholdssvar, Godkjenning, GodtattForm, Hendelse, Henvisning, HenvisningTilAnnenSak, HenvisningTilForespoersel, Hjemmel, ID,
  Innsigelse, InnsigelseMotForholdet, InnsigelseMotFristen, InnsigelseMotVederlaget, Krav, Kravinnsigelse, KravetTapt, MerknadOmBegrunnelsen, MerknadOmVarselet, OmAarsaken, OmBeloepet, OmDagene, OmForholdet, OmFormen, OmInnsigelsen, Paaberopelse, Papirordre, Part, Svar, Utfall, Utsagn, Varsel,
  Vederlagskrav, Vederlagspost, Vederlagspostsvar, Vederlagssvar, Vederlagsutfall,
} from './formatet.ts';

export type M<T> = [T, ...T[]];
/** Dagen i oktober 2026, eller i måneden `mnd`. */
export const d = (dag: number, mnd = 10): string =>
  `2026-${String(mnd).padStart(2, '0')}-${String(dag).padStart(2, '0')}`;
const dag = (x: number | string): string => (typeof x === 'number' ? d(x) : x);
type Dag = number | string;

export const henv = (hendelse: ID, dato: Dag, element?: ID): Henvisning => ({
  hendelse, dato: dag(dato), ...(element ? { element } : {}),
});
/** En henvisning til en annen sak. */
export const iSak = (sak: ID, hendelse: ID, dato: Dag, betegnelse: string): Henvisning => ({
  hendelse, dato: dag(dato), sak: { id: sak, betegnelse },
});
/** Et element i en annen sak, for `tar_opp`, `fra_sak` og forespørselen. */
export const elementISak = (sak: ID, hendelse: ID, dato: Dag, element: ID, betegnelse: string): HenvisningTilAnnenSak => ({
  hendelse, dato: dag(dato), element, sak: { id: sak, betegnelse },
});
export const varsel = <H extends Exclude<Hjemmel, '33.6.2'>>(id: ID, hjemmel: H, h: Henvisning, gjelder?: string) => {
  if (['34.1.3', '34.3.3', '34.4'].includes(hjemmel) && !gjelder) throw new Error(`${id} sier ikke hva det gjelder`);
  return { id, hjemmel, henvisning: h, ...(hjemmel === '34.1.3' ? { utgifter: gjelder === 'rigg og drift' ? 'rigg_og_drift' : 'produktivitet' } : {}), ...(gjelder ? { gjelder } : {}) } as unknown as Varsel & { hjemmel: H };
};
/** Byggherren ber om dagene, og skriver hva forespørselen gjelder. */
export const spoer = (id: ID, gjelder = 'fristforlengelsen'): Utsagn => ({ id, art: 'foresporsel', gjelder });
/** Svaret på forespørselen, med begrunnelsen for at dagene ikke kan beregnes. */
export const begrunnelsen = (id: ID, ...svarer_paa: M<Henvisning>): Utsagn => ({ id, art: 'kan_ikke_beregne_dagene', svarer_paa });
export const gittI = (h: Henvisning, mer: Partial<FoerstGitt> = {}) => ({ foerst_gitt: { henvisning: h, ...mer } });

// Hendelsene
type Innhold = Pick<Brev, 'krav' | 'svar' | 'utsagn' | 'dokumentasjon'>;
export const brev = (id: ID, part: Part, naar: Dag, innhold: Innhold): Brev => ({
  type: 'brev', id, part, dato: dag(naar), underskrivere: [{ rolle: 'avsender', navn: 'Avsenderen', stilling: null }], ...innhold,
});
export const GODKJENT: Godkjenning = { saksbehandler: 'bruker-1', lagt_fram: '2026-10-10T09:00:00Z', godkjenner: 'bruker-2', godkjent: '2026-10-11T08:30:00Z' };
/** Et brev som er godkjent i løsningen, med begge underskriverne. */
export const godkjent = (id: ID, naar: Dag, innhold: Innhold): Brev => ({
  type: 'brev', id, part: 'BH', dato: dag(naar), ...innhold, godkjenning: GODKJENT,
  underskrivere: [{ rolle: 'saksbehandler', navn: 'Saksbehandleren', stilling: 'Byggeleder' }, { rolle: 'godkjenner', navn: 'Godkjenneren', stilling: null }],
});
type Punkt = Dokumentpunkt extends infer P ? (P extends unknown ? Omit<P, 'id'> : never) : never;
/** Et rettet dokument beholder ID-ene til punktene i det det retter. */
export const dokument = (
  id: ID, part: Part, naar: Dag, sendt: Dag, innhold: M<Punkt>,
  mer: { retter?: ID; merking?: string; korrespondansetype?: 'moetereferat' | 'notat'; samme_som?: { hendelse: ID; sak: { id: ID; betegnelse: string } } } = {}
): Dokument => ({
  type: 'dokument', id, part, dato: dag(naar), sendt: dag(sendt), korrespondansetype: 'e_post', dokumentasjon: [`fil-${id}`], beskrivelse: id,
  innhold: innhold.map((x, i) => ({ id: `${mer.retter ?? mer.samme_som?.hendelse ?? id}-${i + 1}`, ...x })) as M<Dokumentpunkt>, ...mer,
});
/** Godkjent dagen den er lagt inn. */
export const papirordre = (id: ID, naar: Dag, sendt: Dag, ...utsagn: Papirordre['utsagn']): Papirordre => ({
  type: 'papirordre', id, part: 'BH', dato: dag(naar), sendt: dag(sendt), dokumentkode: 'K201-EO-002', dokumentasjon: [`fil-${id}`], godkjenning: GODKJENT, utsagn,
});

// Kravet
const valgt = (varsler: ID[]) => (varsler.length ? { varsler: varsler as M<ID> } : {});
type Mer = Partial<Pick<Vederlagspost, 'foerst_gitt' | 'bestrider' | 'tar_opp'>> & { saerskilt?: 'produktivitet' };
export const p = (id: ID, beloep: number, varsler: ID[], mer: Mer = {}): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'tilbud', beloep, ...valgt(varsler), ...mer,
});
/** Rigg og drift har bare et beløp. */
export const rigg = (id: ID, beloep: number, varsler: ID[]): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, saerskilt: 'rigg_og_drift', beloep, ...valgt(varsler),
});
export const justert = (id: ID, anslag: number, varsler: ID[], mer: Mer = {}): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'enhetspriser', justert: true, enhetspriser: ['Graving, 1 000 kr per tonn'], anslag, ...valgt(varsler), ...mer,
});
export const enhetspriser = (id: ID, varsler: ID[], ...priser: string[]): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'enhetspriser', ...valgt(varsler), ...(priser.length ? { enhetspriser: priser as M<string> } : {}),
});
export const regning = (id: ID, varsler: ID[], kostnadsoverslag?: number): Vederlagspost => ({
  id, betegnelse: id, beskrivelse: id, oppgjoersform: 'regningsarbeid', ...valgt(varsler), ...(kostnadsoverslag ? { kostnadsoverslag } : {}),
});
export const frist = (id: ID, dager: number, varsler: M<ID>, mer: Partial<Pick<Fristpost, 'foerst_gitt' | 'bestrider' | 'tar_opp' | 'frist'>> = {}): Fristpost => ({
  id, frist: { navn: id }, dager, varsler, ...mer,
});
const hode = (id: ID, varsler: Varsel[]) => ({ id, ...(varsler.length ? { varsler: varsler as M<Varsel> } : {}) });
export const vederlagskrav = (id: ID, varsler: Varsel[], poster: M<Vederlagspost>, mer: Partial<Vederlagskrav> = {}): Vederlagskrav => ({
  ...hode(id, varsler), spor: 'vederlag', poster, ...mer,
});
export const fristkrav = (id: ID, varsler: M<Varsel>, poster: M<Fristpost>, mer: Partial<Fristkrav> = {}): Fristkrav => ({
  id, varsler, spor: 'frist', poster, ...mer,
});
type Opphav = Partial<Pick<Paaberopelse, 'erstatter' | 'foerst_gitt'>> & (Pick<Extract<Paaberopelse, { tar_opp: object }>, 'tar_opp'> | Pick<Extract<Paaberopelse, { fra_sak: object }>, 'fra_sak'> | { tar_opp?: never; fra_sak?: never });
export const paalegg = (id: ID, mottatt: Dag, varsler: Varsel[], mer: Opphav = {}): Paaberopelse => ({
  ...hode(id, varsler), spor: 'forhold', hovedkategori: 'endring', underkategori: 'irregulaer_endring', paalegg_mottatt: dag(mottatt), ...mer,
});
export const svikt = (id: ID, klarOver: Dag, mer: Opphav = {}): Paaberopelse => ({
  id, spor: 'forhold', hovedkategori: 'svikt', underkategori: 'medvirkning', klar_over_forholdet: dag(klarOver), ...mer,
});

// Svaret. Postene får ID-er av svaret de står i.
export const forSent = (v: ID, mer: { foerst_gitt?: FoerstGitt } = {}): Innsigelse => ({ varsel: v, mener: 'for_sent', ...mer });
export const mangler = (v: ID): Innsigelse => ({ varsel: v, mener: 'mangler' });
/** Innsigelsen når kravposten ikke bygger på et varsel etter bestemmelsen (svar 83 A). */
export const utenVarsel = (hjemmel: '34.1.3' | '34.3.3'): Innsigelse => ({ hjemmel, mener: 'mangler' });
/** Innsigelsen etter 32.2, mot alle varslene om forholdet. */
export const forholdetForSent: InnsigelseMotForholdet = { hjemmel: '32.2', mener: 'for_sent' };
/** Innsigelsen etter 33.6.1, med dagene byggherren godkjenner hvis den fører fram. */
export const kravetForSent = (godkjenner: Dager, mer: { foerst_gitt?: FoerstGitt } = {}): Innsigelse => ({ hjemmel: '33.6.1', mener: 'for_sent', godkjenner, ...mer });

/**
 * Innsigelsen mot hele kravet, skrevet ved hver post den gjelder. Byggeren for svaret samler dem til ett standpunkt. Har en post den ikke, må
 * forløpet si `gjelderIkke` eller `ikkeSkrevet` for den, så det aldri er uklart hva byggherren har sagt.
 */
export type VedPosten = { mot: Kravinnsigelse['hjemmel']; verdi: object; mener?: Kravinnsigelse['mener']; foresporsler?: M<HenvisningTilForespoersel>; foerst_gitt?: FoerstGitt };
type Tallene = { '33.4': Dager; '34.1.2': Beloep | { staar_igjen: string } };
export const forSentEtter = <H extends keyof Tallene>(mot: H, verdi: Tallene[H], mer: { foerst_gitt?: FoerstGitt } = {}): VedPosten => ({ mot, verdi, mener: 'for_sent', ...mer });
export const manglerEtter = <H extends keyof Tallene>(mot: H, verdi: Tallene[H]): VedPosten => ({ mot, verdi, mener: 'mangler' });
/** Et varsel kom for sent, og et annet mangler. Tallet gjelder når begge deler fører fram. */
export const beggeEtter = <H extends keyof Tallene>(mot: H, verdi: Tallene[H]): VedPosten => ({ mot, verdi, mener: 'for_sent_og_mangler' });
export const gjelderIkke = (mot: Kravinnsigelse['hjemmel']): VedPosten => ({ mot, verdi: { gjelder_ikke: true } });
export const ikkeSkrevet = (mot: '33.4' | '34.1.2', mener: Kravinnsigelse['mener'] = 'for_sent'): VedPosten => ({ mot, verdi: { ikke_skrevet: true }, mener });
/** Forespørselen etter 33.6.2 i brevet `hendelse`. */
export const spurtI = (hendelse: ID, dato: Dag, element: ID): HenvisningTilForespoersel => ({ hendelse, dato: dag(dato), element });
/** Innsigelsen etter 33.6.2: Svaret på forespørslene kom for sent, mangler, eller begge deler. */
export const svarForSent = (verdi: Dager, ...foresporsler: M<HenvisningTilForespoersel>): VedPosten => ({ mot: '33.6.2', verdi, foresporsler, mener: 'for_sent' });
export const ikkeBesvart = (verdi: Dager, ...foresporsler: M<HenvisningTilForespoersel>): VedPosten => ({ mot: '33.6.2', verdi, foresporsler, mener: 'mangler' });
export const noenIkkeBesvart = (verdi: Dager, ...foresporsler: M<HenvisningTilForespoersel>): VedPosten => ({ mot: '33.6.2', verdi, foresporsler, mener: 'for_sent_og_mangler' });
type Foerst = { foerst_gitt?: FoerstGitt };
export const kr = (beloep: number, mer: Foerst = {}) => ({ beloep, ...mer });
export const dgr = (dager: number, mer: Foerst = {}) => ({ dager, ...mer });
export const TAPT: KravetTapt = { kravet_tapt: true };
export const FORMEN_AVSLAATT: FormenAvslaatt = { oppgjoersform_avslaatt: true };
/** ID-en til et varsel, eller bestemmelsen. */
const om = (i: string) => (/^3[34]\./.test(i) ? { hjemmel: i } : { varsel: i });
/** Oppgjørsformen, i svaret og i utfallet. Begrensningen står bare i utfallet. */
export function justeres(): Justert;
export function justeres(...av: M<ID>): GodtattForm;
export function justeres(...av: ID[]) { return { oppgjoersform: 'enhetspriser' as const, justert: true as const, ...(av.length ? { begrenset_av: av.map(om) as M<OmInnsigelsen> } : {}) }; }
export function paaForm(oppgjoersform: 'enhetspriser' | 'regningsarbeid'): OmFormen;
export function paaForm(oppgjoersform: 'enhetspriser' | 'regningsarbeid', ...av: M<ID>): GodtattForm;
export function paaForm(oppgjoersform: 'enhetspriser' | 'regningsarbeid', ...av: ID[]) { return { oppgjoersform, ...(av.length ? { begrenset_av: av.map(om) as M<OmInnsigelsen> } : {}) }; }
type Justert = Extract<OmFormen, { oppgjoersform: 'enhetspriser' }>;

type Mersvar = { merknader?: M<MerknadOmVarselet> };
type MotHele = { mot?: VedPosten[] };
type Fsvar = Fristpostsvar & MotHele;
type Vsvar = Vederlagspostsvar & MotHele;
/** Svaret på én frist eller kravpost, med tallet eller oppgjørsformen. */
export function post(id: ID, innsigelser: (Innsigelse | VedPosten)[], godkjenner: OmDagene, mer?: { merknader?: M<MerknadOmBegrunnelsen> }): Fsvar;
export function post(id: ID, innsigelser: (Innsigelse | VedPosten)[], godkjenner: OmBeloepet, mer?: Mersvar & { begrenset?: Beloep; begrenset_justering?: Beloep }): Vsvar;
export function post(id: ID, innsigelser: (Innsigelse | VedPosten)[], godkjenner: OmFormen | FormenAvslaatt, mer?: Mersvar & { hvis_kravets_oppgjoersform?: OmFormen; krever_tilbud?: Foerst }): Vsvar;
export function post(id: ID, innsigelser: (Innsigelse | VedPosten)[], godkjenner: object, mer: object = {}) {
  const [mot, mine] = [innsigelser.filter((i) => 'mot' in i), innsigelser.filter((i) => !('mot' in i))];
  return { id: '', post: id, ...(mine.length ? { innsigelser: mine } : {}), godkjenner, ...mer, ...(mot.length ? { mot } : {}) } as Fsvar & Vsvar;
}
/** Byggherren krever et tilbud for posten. */
export const kreverTilbud = (id: ID, godkjenner: OmFormen | FormenAvslaatt, mer: Foerst = {}): Vsvar => ({ id: '', post: id, godkjenner, krever_tilbud: mer });
const medId = <P extends Vsvar | Fsvar>(svar: ID, poster: M<P>) => poster.map(({ mot: _, ...x }) => ({ ...x, id: `${svar}-${x.post}` }));
/** Innsigelsene mot hele kravet, samlet fra postene. */
function motKravet(svar: ID, poster: (MotHele & { post: ID })[]) {
  const alle = poster.flatMap((x) => x.mot ?? []);
  const innsigelser = (['33.4', '33.6.2', '34.1.2'] as const).flatMap((hjemmel) => {
    const de = alle.filter((y) => y.mot === hjemmel && y.mener);
    const den = de[0];
    if (!den) return [];
    // Det er ett standpunkt (arbeidsvalg 1 og 3), så det postene sier hver for seg, legges sammen.
    const foresporsler = [...new Map(de.flatMap((y) => y.foresporsler ?? []).map((f) => [JSON.stringify(f), f])).values()];
    const mener = new Set(de.map((y) => y.mener)).size > 1 ? 'for_sent_og_mangler' : den.mener;
    return [{ hjemmel, mener, ...(foresporsler.length ? { foresporsler } : {}), ...(den.foerst_gitt ? { foerst_gitt: den.foerst_gitt } : {}),
      poster: poster.map((x) => {
        const y = x.mot?.find((z) => z.mot === hjemmel);
        if (!y) throw new Error(`${svar} sier ikke om innsigelsen etter ${hjemmel} gjelder ${x.post}`);
        return { post: x.post, ...y.verdi };
      }) }];
  });
  return innsigelser.length ? { innsigelser } : {};
}
export const vederlagssvar = (id: ID, gjelder: ID, ...poster: M<Vsvar>) => ({
  id, spor: 'vederlag', gjelder, regelversjon: 1, godkjenner_hele_kravet: false, ...(motKravet(id, poster) as { innsigelser?: [InnsigelseMotVederlaget] }), poster: medId(id, poster),
}) as Vederlagssvar;
export const fristsvar = (id: ID, gjelder: ID, ...poster: M<Fsvar>) => ({
  id, spor: 'frist', gjelder, regelversjon: 1, godkjenner_hele_kravet: false, ...(motKravet(id, poster) as { innsigelser?: M<InnsigelseMotFristen> }), poster: medId(id, poster),
}) as Fristsvar;
/** Byggherren mener at fremdriften ikke ble hindret. Det gjelder hele kravet. */
export const ikkeHindret = (s: Fristsvar, naar: Foerst = {}): Fristsvar => ({ ...s, ikke_hindret: naar });
/** Svaret godkjenner hele kravet. */
export const hele = <S extends Vederlagssvar | Fristsvar>(s: S): S => ({ ...s, godkjenner_hele_kravet: true });
/** Det samme, etter at totalentreprenøren har godtatt et annet svar på kravet (P12). */
export const heleIgjen = <S extends Vederlagssvar | Fristsvar>(s: S): S => ({ ...s, godkjenner_hele_kravet: true, maa_godtas_paa_nytt: true });
export const forholdssvar = (id: ID, gjelder: ID, resultat: OmForholdet['resultat'], innsigelse?: InnsigelseMotForholdet, mer: Foerst = {}): Forholdssvar => ({
  id, spor: 'forhold', gjelder, regelversjon: 1, godkjenner: { resultat, ...mer }, ...(innsigelse ? { innsigelser: [innsigelse] } : {}),
});

// Brev med ett element
export const tePaaberoper = (id: ID, naar: Dag, k: Paaberopelse) => brev(id, 'TE', naar, { krav: [k] });
export const teKrever = (id: ID, naar: Dag, ...krav: M<Krav>) => brev(id, 'TE', naar, { krav });
export const bhSvarer = (id: ID, naar: Dag, ...svar: M<Svar>) => brev(id, 'BH', naar, { svar });
export const sier = (id: ID, part: Part, naar: Dag, ...utsagn: M<Utsagn>) => brev(id, part, naar, { utsagn });
export const teGodtar = (id: ID, naar: Dag, gjelder: ID, utfall: Utfall, mer: Foerst = {}) =>
  sier(id, 'TE', naar, { id: `u-${id}`, art: 'aksept', gjelder, regelversjon: 1, utfall, ...mer });
export const teTrekker = (id: ID, naar: Dag, gjelder: ID, utfall: Utfall) => sier(id, 'TE', naar, { id: `u-${id}`, art: 'trekk', gjelder, utfall });
/** Det som var krevd for posten, det som er godtatt, og alle innsigelsene i svaret på den: varselet eller bestemmelsen. */
export const gir = <U extends Vederlagsutfall | Fristutfall>(post: ID, krevd: U['krevd'], godtatt: U['godtatt'], ...innsigelser: string[]) => ({
  post, krevd, godtatt, ...(innsigelser.length ? { innsigelser: innsigelser.map(om) } : {}),
}) as U;
type OmPostene = Extract<Utfall, { poster: unknown[] }>;
export const omKronene = (...poster: M<Vederlagsutfall>): OmPostene => ({ poster });
export const omDagene = (...poster: M<Fristutfall>): OmPostene => ({ poster });
/** Forholdet er ikke avklart. */
export const betinget = (u: OmPostene): OmPostene => ({ ...u, betinget: true });
export const bortfalt = (...krav: M<ID>): Utfall => ({ faller_bort: krav });
export const forholdetTapt = (...krav: ID[]): Utfall => ({ forholdet: 'tapt', ...(krav.length ? { faller_bort: krav as M<ID> } : {}) });
export const avslutter = (...krav: ID[]): Utfall => ({ saken: 'avsluttet', ...(krav.length ? { faller_bort: krav as M<ID> } : {}) });
export const innlegg = (id: ID, part: Part, naar: Dag, gjelder: ID, ber = false) =>
  sier(id, part, naar, { id: `u-${id}`, art: 'innlegg', gjelder, ...(ber ? { ber_om_brev: true as const } : {}) });
export const bytter = (id: ID, naar: Dag, poster: M<ID>, fra: ID, ...til: M<Varsel>) =>
  sier(id, 'TE', naar, { id: `u-${id}`, art: 'bytte_av_varsel', poster, fra, til });
/** Totalentreprenøren viser til et varsel om årsaken i et dokument eller i en annen sak. */
export const viserTil = (id: ID, naar: Dag, v: Varsel & { hjemmel: OmAarsaken }) => sier(id, 'TE', naar, { id: `u-${id}`, art: 'viser_til_varsel', varsel: v });
export const retter = (id: ID, naar: Dag, varsel: ID, fra: Dag, til: Dag) =>
  sier(id, 'TE', naar, { id: `u-${id}`, art: 'retting_av_varseldato', varsel, fra: dag(fra), til: dag(til) });
type OmPunktet = Omit<Dokumentpunkt, 'id' | 'avsender' | 'art' | 'varsel_id'>;
export const sa = (avsender: Part, art: Exclude<Dokumentpunkt['art'], 'varsel'>, mer: OmPunktet = {}): Punkt => ({ avsender, art, ...mer });
/** Dokumentet varsler. `varsel_id` er ID-en brevene som bruker varselet etter den samme bestemmelsen, viser til. */
export const varslet = (avsender: Part, varsel_id: ID, mer: OmPunktet): Punkt => ({ avsender, art: 'varsel', varsel_id, ...mer });
export const bestrid = (id: ID, endringsordre: ID, ...utsagn: M<BestridtUtsagn>): Utsagn => ({ id, art: 'bestridelse_av_utsagn', endringsordre, utsagn });

/** Et forløp eller en rad, med det spørsmålene der prøver som ikke er data i et brev eller dokument. */
export interface Tilfelle {
  id: string;
  hendelser: Hendelse[];
  /** Hendelser i en annen sak, som henvisningene med `sak` viser til. */
  andreSaker?: Record<ID, Hendelse[]>;
  /** Det saken i `hendelser` heter i de andre sakene. Ellers `sak-1`, eller `sak-2` når en annen sak heter det. */
  sak?: ID;
  /** Den siste hendelsen avvises, med denne teksten i bruddet. */
  avvises?: string;
  /** Det som ikke er en egen hendelse, og hvorfor det ikke trenger et felt. */
  merknad?: string;
}
