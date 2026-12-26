/**
 * Det byggherren fyller ut i svaret, i modellens form, og leddene regnet av `ledd.ts`. Svaret skrives om til formatet og leddene tilbake, så
 * sammenligningen med modellen prøver formatet og ikke en kopi av modellens regler. Prøvekode, ikke produksjon.
 */
import type { Dager, Formsvar, GodtattForm, Hjemmel, Innsigelse, Kravinnsigelse, OmFormen } from './formatet.ts';
import { leddene, type Gir, type Hvis, type Krevdpost, type Postsvaret } from './ledd.ts';
import type { Form, Innsigelse as Modellens, Kravpost, Ledd, Oppgjoer, Punkt, Slag, Sted, Varsel } from './typer.ts';

/** Det innsigelsen mot hele kravet betyr for posten: tallet, nummeret på teksten om det som står igjen, at den ikke gjelder, eller `null` når byggherren ikke sa noe. */
export type Betyr = number | { medOrd: number } | 'gjelderIkke' | null;
/** Varslene innsigelsen gjelder, eller `null` uten innsigelsen. Ingen varsler er at varselet mangler (83 A). */
export type Mot = Varsel[] | null;
export type Utfylt = { hvisForSent: Betyr; hvisSvaretForSent: Betyr; berOmTilbud: boolean; merknad344: Mot } & (
  | { hvis33_6_1: number | null; godkjenner: number }
  | { mot34_1_3: Mot; hvis34_1_3: number | null; mot34_3_3: Mot; hvis34_3_3: number | null; godkjenner: number }
  | { mot34_1_3: Mot; mot34_3_3: Mot; godkjenner: Form | 'formenAvslaatt'; hvisKravetsForm: Form | null }
);
export type Utfylling = { forSent: boolean; svaretForSent: Sted[]; ikkeHindret: boolean; poster: Utfylt[] };

const hjemmel = (p: Punkt) => p.slice(1).replaceAll('_', '.') as Hjemmel;
const punkt = (h: Hjemmel) => `p${h.replaceAll('.', '_')}` as Punkt;
const tilForm = (f: Form): OmFormen => (f === 'regning' ? { oppgjoersform: 'regningsarbeid' } : { oppgjoersform: 'enhetspriser', ...(f === 'justerteEnhetspriser' ? { justert: true as const } : {}) });
const fraForm = (g: OmFormen): Form => (g.oppgjoersform === 'regningsarbeid' ? 'regning' : g.justert ? 'justerteEnhetspriser' : 'enhetspriser');
/** ID-en til varselet i formatet er varselet selv. */
const id = (v: Varsel) => JSON.stringify(v);
const varselet = (x: string) => JSON.parse(x) as Varsel;

const posten = (slag: Slag, p: Kravpost): Krevdpost => ({
  id: String(p.navn), ...(slag === 'fristen' ? { dager: p.oppgjoer } : typeof p.oppgjoer === 'number' ? { oppgjoersform: 'tilbud', beloep: p.oppgjoer } : tilForm(p.oppgjoer as Form)),
}) as unknown as Krevdpost;

function postsvaret(p: Kravpost, x: Utfylt): Postsvaret {
  const mot = (hjemmel: '34.1.3' | '34.3.3', vs: Mot): Innsigelse[] => (vs?.length === 0 ? [{ hjemmel, mener: 'mangler' }] : (vs ?? []).map((v) => ({ varsel: id(v), mener: 'for_sent' })));
  const mine = 'mot34_1_3' in x ? [...mot('34.1.3', x.mot34_1_3), ...mot('34.3.3', x.mot34_3_3)] : [];
  const hode = (innsigelser: Innsigelse[]) => ({ id: '', post: String(p.navn), ...(innsigelser.length ? { innsigelser } : {}) });
  if ('hvis33_6_1' in x)
    return { ...hode(x.hvis33_6_1 === null ? [] : [{ hjemmel: '33.6.1', mener: 'for_sent', godkjenner: { dager: x.hvis33_6_1 } }]), godkjenner: { dager: x.godkjenner } } as Postsvaret;
  if ('hvis34_1_3' in x) return {
    ...hode(mine), godkjenner: { beloep: x.godkjenner }, ...(x.hvis34_1_3 === null ? {} : { begrenset: { beloep: x.hvis34_1_3 } }),
    ...(x.hvis34_3_3 === null ? {} : { begrenset_justering: { beloep: x.hvis34_3_3 } }),
  } as Postsvaret;
  return {
    ...hode(mine), godkjenner: x.godkjenner === 'formenAvslaatt' ? { oppgjoersform_avslaatt: true } : tilForm(x.godkjenner),
    ...(x.hvisKravetsForm ? { hvis_kravets_oppgjoersform: tilForm(x.hvisKravetsForm) } : {}), ...(x.berOmTilbud ? { krever_tilbud: {} } : {}),
  } as Formsvar;
}

/** Innsigelsene mot hele kravet i formatet. */
export function motKravet(slag: Slag, krav: Kravpost[], u: Utfylling): Kravinnsigelse[] {
  const poster = (hva: 'hvisForSent' | 'hvisSvaretForSent') => krav.map((p, i) => {
    const y = u.poster[i]![hva];
    return { post: String(p.navn), ...(y === 'gjelderIkke' ? { gjelder_ikke: true } : y === null ? { ikke_skrevet: true }
      : typeof y === 'object' ? { staar_igjen: String(y.medOrd) } : slag === 'fristen' ? { dager: y } : { beloep: y }) };
  });
  return [
    ...(u.forSent ? [{ hjemmel: slag === 'fristen' ? '33.4' : '34.1.2', mener: 'for_sent', poster: poster('hvisForSent') }] : []),
    ...(u.svaretForSent.length ? [{ hjemmel: '33.6.2', mener: 'for_sent', foresporsler: u.svaretForSent.map((x) => ('brev' in x ? { hendelse: String(x.brev), dato: '', element: 'f' } : { hendelse: `dokument ${x.dokument}`, dato: '' })), poster: poster('hvisSvaretForSent') }] : []),
  ] as Kravinnsigelse[];
}

function tilbake(g: Gir): Oppgjoer {
  if ('ikke_sagt' in g) return 'ikkeSagt';
  if ('kravet_tapt' in g) return 'tapt';
  if ('dager' in g) return (g as Dager).dager;
  if ('beloep' in g) return g.beloep;
  const { staar_igjen, begrenset_av, ...form } = g as GodtattForm;
  const av: Oppgjoer = 'oppgjoersform_avslaatt' in form ? 'formenAvslaatt'
    : begrenset_av ? { begrenset: fraForm(form), etter: [...new Set(begrenset_av.map((i) => (i.hjemmel ? punkt(i.hjemmel) : varselet(i.varsel).punkt)))] } : fraForm(form);
  return staar_igjen === undefined ? av : { staarIgjen: Number(staar_igjen), av };
}
function innsigelsen(h: Hvis, u: Utfylling, x: Utfylt): Modellens {
  if (h === 'ikke_hindret') return 'ikkeHindret';
  if (h === 'annen_oppgjoersform') return 'annenForm';
  if (h === 'ingen_justering') return 'ingenJustering';
  if (h === '33.6.2') return { forSent: 'p33_6_2', forespoersler: u.svaretForSent };
  const mot = h === '34.1.3' && 'mot34_1_3' in x ? x.mot34_1_3 : h === '34.3.3' && 'mot34_3_3' in x ? x.mot34_3_3 : null;
  return { forSent: punkt(h), ...(mot ? { mot } : {}) };
}

/** Leddene for hver post, i modellens form. */
export function regnUt(slag: Slag, krav: Kravpost[], u: Utfylling): Ledd[] {
  const s = { innsigelser: motKravet(slag, krav, u), ...(u.ikkeHindret ? { ikke_hindret: {} } : {}) };
  return krav.map((p, i) => {
    const x = u.poster[i]!;
    const l = leddene(posten(slag, p), postsvaret(p, x), s, (v) => hjemmel(varselet(v).punkt));
    return { hvis: l.ledd.map((y) => ({ innsigelse: innsigelsen(y.hvis, u, x), svar: tilbake(y.gir) })), ellers: tilbake(l.ellers), berOmTilbud: x.berOmTilbud, merknad344: x.merknad344 };
  });
}
