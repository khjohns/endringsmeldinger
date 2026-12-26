/**
 * Leddene i svaret, regnet ut av det byggherren har oppgitt (svar 74 A). De lagres ikke. Et ledd er det byggherren godkjenner
 * når standpunktet i leddet og alle de neste fører fram, og de foran ikke gjør det. `ellers` er når ingen av dem fører fram.
 */
import type { Beloep, Dager, Del, Forholdssvar, FormenAvslaatt, Formsvar, Fristpost, Fristpostsvar, GodtattForm, Hjemmel, ID, Innsigelse, KravetTapt, OmBeloepet, OmDagene, OmForholdet, OmVarselet, Vederlagspost, Vederlagspostsvar } from './formatet.ts';

/** Byggherren avslår justeringen og har en innsigelse etter 34.1.3 eller 34.3.3. Brevet sier ikke noe om resten (VS-U158). */
export type IkkeSagt = { ikke_sagt: true };
export type Gir = OmBeloepet | OmDagene | GodtattForm | FormenAvslaatt | KravetTapt | OmForholdet | IkkeSagt;
export type Hvis = Hjemmel | 'ikke_hindret' | 'annen_oppgjoersform' | 'ingen_justering';
export interface Ledd { hvis: Hvis; innsigelser: Innsigelse[]; gir: Gir }
export interface Leddene { ledd: Ledd[]; ellers: Gir }
export type Krevdpost = Vederlagspost | Fristpost;
export type Postsvaret = Vederlagspostsvar | Fristpostsvar;
/** Bestemmelsen et varsel er etter. */
export type Hjemler = (varsel: ID) => Hjemmel | undefined;

/** Varselet innsigelsen rammer. Gjelder den en forespørsel, er det varselet byggherren spurte om. */
export const rammer = (i: OmVarselet): ID => (i.foresporsel ? i.om_varsel : i.varsel);
export const etter = (i: Innsigelse, hjemler: Hjemler): Hjemmel | undefined => (i.foresporsel ? '33.6.2' : hjemler(i.varsel));
export const harTall = (x: Postsvaret): boolean => Boolean(x.deler) || 'dager' in x.godkjenner! || 'beloep' in x.godkjenner!;
/** Bestemmelsene der innsigelsen bare begrenser tallet. Etter de andre er delen tapt. */
export const BEGRENSER: (Hvis | undefined)[] = ['33.6.1', '34.1.3'];

export function leddene(q: Krevdpost, x: Postsvaret, hjemler: Hjemler): Leddene {
  const etterDenne = (h: Hvis) => (x.innsigelser ?? []).filter((i) => etter(i, hjemler) === h);
  return harTall(x) ? tallene(q, x, etterDenne) : formene(q, x as Formsvar, etterDenne, hjemler);
}
export const detFoerste = (l: Leddene): Gir => l.ledd[0]?.gir ?? l.ellers;

type EtterDenne = (h: Hvis) => Innsigelse[];
type Tall = Beloep | Dager;
const n = (g: Tall): number => ('dager' in g ? g.dager : g.beloep);

function tallene(q: Krevdpost, x: Postsvaret, etterDenne: EtterDenne): Leddene {
  const frist = 'dager' in q;
  const rekke = (frist ? ['33.4', '33.6.2', 'ikke_hindret', '33.6.1'] : ['34.1.2', '34.1.3']) as Hvis[];
  const hindret = !('ikke_hindret' in x && x.ikke_hindret);
  const med = rekke.filter((h) => etterDenne(h).length || (h === 'ikke_hindret' && !hindret));
  const somTall = (tall: number) => (frist ? { dager: tall } : { beloep: tall });
  const delen = (y: Pick<Del<Tall>, 'godkjenner' | 'begrenset'> & { varsler?: ID[] }, gjelder: Hvis[]): number => {
    const rammes = gjelder.filter((h) => h === 'ikke_hindret' || etterDenne(h).some((i) => !y.varsler || y.varsler.includes(rammer(i))));
    if (rammes.some((h) => !BEGRENSER.includes(h))) return 0;
    return n((rammes.length ? y.begrenset : undefined) ?? y.godkjenner);
  };
  const gir = (gjelder: Hvis[]): Gir => {
    if (!x.deler) return gjelder.length ? somTall(delen({ godkjenner: x.godkjenner as Tall, begrenset: x.begrenset }, gjelder)) : (x.godkjenner as Gir);
    const sum = (x.deler as Del<Tall>[]).reduce((a, y) => a + delen(y, gjelder), 0);
    // Er alt avslått, står det endringsordren gir (EO-U73 punkt 1).
    return somTall(sum === 0 ? 0 : sum + (x.staar_fra_foer ?? 0));
  };
  return { ledd: med.map((hvis, i) => ({ hvis, innsigelser: etterDenne(hvis), gir: gir(med.slice(i)) })), ellers: gir([]) };
}

function formene(q: Krevdpost, x: Formsvar, etterDenne: EtterDenne, hjemler: Hjemler): Leddene {
  const hvisKravets = x.hvis_kravets_oppgjoersform;
  const kravets = hvisKravets ?? x.godkjenner;
  const begrenser = [...etterDenne('34.1.3'), ...etterDenne('34.3.3')].length > 0;
  /** Avslaget på justeringen er et eget ledd bare når det kommer en innsigelse etter det (VS-U158 og V30). */
  const avslag = begrenser && 'justert' in q && q.justert === true && 'oppgjoersform' in kravets && kravets.oppgjoersform === 'enhetspriser' && !kravets.justert;
  // Avslaget forutsetter kravets oppgjørsform, så den andre oppgjørsformen står foran (V31).
  const rekke: Hvis[] = avslag ? ['34.1.2', 'annen_oppgjoersform', 'ingen_justering', '34.1.3', '34.3.3'] : ['34.1.2', '34.1.3', 'annen_oppgjoersform', '34.3.3'];
  const med = rekke.filter((h) => (h === 'annen_oppgjoersform' ? hvisKravets : h === 'ingen_justering' ? avslag : etterDenne(h).length));
  const gir = (gjelder: Hvis[]): Gir => {
    const v5 = gjelder.includes('34.1.2') ? etterDenne('34.1.2').map(rammer) : [];
    if (v5.length && (q.varsler ?? []).every((v) => hjemler(v) !== '34.1.2' || v5.includes(v))) return 'beloep' in q ? { beloep: 0 } : { kravet_tapt: true };
    const form: OmFormenEllerAvslag = gjelder.includes('annen_oppgjoersform') ? x.godkjenner
      : avslag && !gjelder.includes('ingen_justering') ? { oppgjoersform: 'enhetspriser', justert: true } : kravets;
    if ('oppgjoersform_avslaatt' in form) return form;
    const av = [...v5, ...(['34.1.3', '34.3.3'] as const).filter((h) => gjelder.includes(h) && (h === '34.1.3' || form.justert)).flatMap((h) => etterDenne(h).map(rammer))];
    return av.length ? { ...form, begrenset_av: av as [ID, ...ID[]] } : form;
  };
  return { ledd: med.map((hvis, i) => ({ hvis, innsigelser: etterDenne(hvis), gir: gir(med.slice(i)) })), ellers: avslag ? { ikke_sagt: true } : gir([]) };
}
type OmFormenEllerAvslag = Formsvar['godkjenner'];

/** Forholdet: Innsigelsen etter 32.2, og det byggherren ellers mener. */
export const leddeneOmForholdet = (s: Forholdssvar): Leddene => ({
  ledd: s.innsigelser ? [{ hvis: '32.2', innsigelser: s.innsigelser, gir: { kravet_tapt: true } }] : [], ellers: s.godkjenner,
});
