/**
 * Leddene i svaret. De lagres ikke. Et ledd er det byggherren godkjenner når standpunktet i leddet og alle de neste fører fram,
 * og de foran ikke gjør det. `ellers` er når ingen av dem fører fram. For dager har byggherren skrevet hvert tall selv (76 D punkt 6).
 * For et beløp regnes det ut av delene (svar 74 A).
 */
import type { Beloep, Dager, Forholdssvar, Formsvar, Fristpost, Fristpostsvar, GodtattForm, Hjemmel, ID, Innsigelse, KravetTapt, OmBeloepet, OmDagene, OmForholdet, Vederlagspost, Vederlagspostsvar } from './formatet.ts';

/** Byggherren avslår justeringen og har en innsigelse etter 34.1.3 eller 34.3.3. Brevet sier ikke noe om resten (VS-U158). */
export type IkkeSagt = { ikke_sagt: true };
export type Gir = OmBeloepet | OmDagene | GodtattForm | KravetTapt | OmForholdet | IkkeSagt;
export type Hvis = Hjemmel | 'ikke_hindret' | 'annen_oppgjoersform' | 'ingen_justering';
export interface Ledd { hvis: Hvis; innsigelser: Innsigelse[]; gir: Gir }
export interface Leddene { ledd: Ledd[]; ellers: Gir }
export type Krevdpost = Vederlagspost | Fristpost;
export type Postsvaret = Vederlagspostsvar | Fristpostsvar;
/** Bestemmelsen et varsel er etter. */
export type Hjemler = (varsel: ID) => Hjemmel | undefined;

export const etter = (i: Innsigelse, hjemler: Hjemler): Hjemmel | undefined => i.hjemmel ?? hjemler(i.varsel);
type Beloepssvar = Exclude<Vederlagspostsvar, Formsvar>;
export const omFristen = (x: Postsvaret): x is Fristpostsvar => !x.deler && 'dager' in x.godkjenner!;
export const harBeloep = (x: Postsvaret): x is Beloepssvar => Boolean(x.deler) || 'beloep' in x.godkjenner!;

export function leddene(q: Krevdpost, x: Postsvaret, hjemler: Hjemler): Leddene {
  const etterDenne = (h: Hvis) => (x.innsigelser ?? []).filter((i) => etter(i, hjemler) === h);
  if (omFristen(x)) return dagene(x, etterDenne);
  return harBeloep(x) ? beloepene(x, etterDenne) : formene(q, x, etterDenne);
}
export const detFoerste = (l: Leddene): Gir => l.ledd[0]?.gir ?? l.ellers;

type EtterDenne = (h: Hvis) => Innsigelse[];

function dagene(x: Fristpostsvar, etterDenne: EtterDenne): Leddene {
  const med = (['33.4', '33.6.2', 'ikke_hindret', '33.6.1'] as const).filter((h) => (h === 'ikke_hindret' ? x.ikke_hindret : etterDenne(h).length));
  return { ledd: med.map((hvis) => ({ hvis, innsigelser: etterDenne(hvis), gir: hvis === 'ikke_hindret' ? { dager: 0 } : (etterDenne(hvis)[0]!.godkjenner as Dager) })), ellers: x.godkjenner };
}

/** Det som gjelder når innsigelsen etter 34.1.2 fører fram. `neste` er det neste leddet: Med ord står formen der igjen (77 D). */
function utenVarselet(i: Innsigelse[], neste: Gir): Gir {
  const g = i[0]!.godkjenner!;
  return 'staar_igjen' in g ? { ...(neste as GodtattForm), staar_igjen: g.staar_igjen } : (g as Beloep | KravetTapt);
}

function beloepene(x: Beloepssvar, etterDenne: EtterDenne): Leddene {
  const begrenser = etterDenne('34.1.3');
  const kr = (g: Beloep) => g.beloep;
  // Er alt avslått, står det endringsordren gir (EO-U73 punkt 1).
  const summen = (tall: number[]) => { const sum = tall.reduce((a, b) => a + b, 0); return { beloep: sum === 0 ? 0 : sum + (x.staar_fra_foer ?? 0) }; };
  const ellers: Gir = x.deler ? summen(x.deler.map((y) => kr(y.godkjenner))) : x.godkjenner;
  const begrenset: Gir = x.deler ? summen(x.deler.map((y) => kr(begrenser.some((i) => y.varsler.includes(i.varsel!)) ? y.begrenset ?? y.godkjenner : y.godkjenner))) : x.begrenset ?? x.godkjenner;
  const ledd: Ledd[] = begrenser.length ? [{ hvis: '34.1.3', innsigelser: begrenser, gir: begrenset }] : [];
  const v5 = etterDenne('34.1.2');
  return { ledd: v5.length ? [{ hvis: '34.1.2', innsigelser: v5, gir: utenVarselet(v5, ledd[0]?.gir ?? ellers) }, ...ledd] : ledd, ellers };
}

function formene(q: Krevdpost, x: Formsvar, etterDenne: EtterDenne): Leddene {
  const hvisKravets = x.hvis_kravets_oppgjoersform;
  const kravets = hvisKravets ?? x.godkjenner;
  const begrenser = [...etterDenne('34.1.3'), ...etterDenne('34.3.3')].length > 0;
  /** Avslaget på justeringen er et eget ledd bare når det kommer en innsigelse etter det (VS-U158 og V30). */
  const avslag = begrenser && 'justert' in q && q.justert === true && 'oppgjoersform' in kravets && kravets.oppgjoersform === 'enhetspriser' && !kravets.justert;
  // Avslaget forutsetter kravets oppgjørsform, så den andre oppgjørsformen står foran (V31).
  const rekke: Hvis[] = avslag ? ['annen_oppgjoersform', 'ingen_justering', '34.1.3', '34.3.3'] : ['34.1.3', 'annen_oppgjoersform', '34.3.3'];
  const med = rekke.filter((h) => (h === 'annen_oppgjoersform' ? hvisKravets : h === 'ingen_justering' ? avslag : etterDenne(h).length));
  const gir = (gjelder: Hvis[]): GodtattForm => {
    const form = gjelder.includes('annen_oppgjoersform') ? x.godkjenner : avslag && !gjelder.includes('ingen_justering') ? { oppgjoersform: 'enhetspriser' as const, justert: true as const } : kravets;
    if ('oppgjoersform_avslaatt' in form) return form;
    const av = (['34.1.3', '34.3.3'] as const).filter((h) => gjelder.includes(h) && (h === '34.1.3' || form.justert)).flatMap((h) => etterDenne(h).map((i) => i.varsel!));
    return av.length ? { ...form, begrenset_av: av as [ID, ...ID[]] } : form;
  };
  const ellers: Gir = avslag ? { ikke_sagt: true } : gir([]);
  const ledd: Ledd[] = med.map((hvis, i) => ({ hvis, innsigelser: etterDenne(hvis), gir: gir(med.slice(i)) }));
  const v5 = etterDenne('34.1.2');
  return { ledd: v5.length ? [{ hvis: '34.1.2', innsigelser: v5, gir: utenVarselet(v5, ledd[0]?.gir ?? ellers) }, ...ledd] : ledd, ellers };
}

/** Forholdet: Innsigelsen etter 32.2, og det byggherren ellers mener. */
export const leddeneOmForholdet = (s: Forholdssvar): Leddene => ({
  ledd: s.innsigelser ? [{ hvis: '32.2', innsigelser: s.innsigelser, gir: { kravet_tapt: true } }] : [], ellers: s.godkjenner,
});
