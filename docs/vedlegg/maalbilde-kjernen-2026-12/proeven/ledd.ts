/**
 * Leddene i svaret på én kravpost eller frist. De lagres ikke. Et ledd er det byggherren godkjenner når standpunktet i leddet og alle de
 * neste fører fram, og de foran ikke gjør det. `ellers` er når ingen av dem fører fram. Byggherren har skrevet hvert tall selv (78 C).
 */
import type { Beloepssvar, Forholdssvar, Formsvar, Fristpost, Fristpostsvar, GodtattForm, Hjemmel, ID, Innsigelse, Kravinnsigelse, KravetTapt, OmBeloepet, OmDagene, OmForholdet, OmInnsigelsen, Vederlagspost, Vederlagspostsvar } from './formatet.ts';

/** Byggherren avslår justeringen og har en innsigelse etter 34.1.3 eller 34.3.3. Brevet sier ikke noe om resten (VS-U158). */
export type IkkeSagt = { ikke_sagt: true };
export type Gir = OmBeloepet | OmDagene | GodtattForm | KravetTapt | OmForholdet | IkkeSagt;
export type Hvis = Hjemmel | 'ikke_hindret' | 'annen_oppgjoersform' | 'ingen_justering';
export interface Ledd { hvis: Hvis; gir: Gir }
export interface Leddene { ledd: Ledd[]; ellers: Gir }
export type Krevdpost = Vederlagspost | Fristpost;
export type Postsvaret = Vederlagspostsvar | Fristpostsvar;
/** Bestemmelsen et varsel er etter. */
export type Hjemler = (varsel: ID) => Hjemmel | undefined;
/** Svaret på hele kravet, med innsigelsene og standpunktet til hindringen som gjelder hele. */
export type OmKravet = { innsigelser?: Kravinnsigelse[]; ikke_hindret?: object };

export const etter = (i: Innsigelse, hjemler: Hjemler): Hjemmel | undefined => i.hjemmel ?? hjemler(i.varsel);
export const omFristen = (x: Postsvaret): x is Fristpostsvar => 'dager' in x.godkjenner;
export const harBeloep = (x: Postsvaret): x is Beloepssvar => 'beloep' in x.godkjenner;
export const detFoerste = (l: Leddene): Gir => l.ledd[0]?.gir ?? l.ellers;

/** Innsigelsene mot hele kravet som gjelder posten. */
export const gjelderPosten = (s: OmKravet, post: ID): Kravinnsigelse[] => (s.innsigelser ?? []).filter((i) => !i.poster.find((y) => y.post === post)?.gjelder_ikke);

export function leddene(q: Krevdpost, x: Postsvaret, s: OmKravet, hjemler: Hjemler): Leddene {
  const etterDenne = (h: Hvis) => (x.innsigelser ?? []).filter((i) => etter(i, hjemler) === h);
  const l = omFristen(x) ? dagene(x, s, etterDenne) : harBeloep(x) ? beloepene(x, etterDenne) : formene(q, x, etterDenne);
  // Innsigelsene mot hele kravet står foran de andre, 33.4 før 33.6.2.
  for (const h of ['33.6.2', '33.4', '34.1.2'] as const)
    for (const i of gjelderPosten(s, q.id)) if (i.hjemmel === h) l.ledd.unshift({ hvis: h, gir: hvisDenFoererFram(q.id, i, detFoerste(l)) });
  return l;
}

/** Skriver byggherren ikke noe, er tallet 0, og godkjenner de ellers en oppgjørsform, er kravposten tapt. Med ord står oppgjørsformen i det neste leddet igjen (77 D). */
function hvisDenFoererFram(post: ID, i: Kravinnsigelse, neste: Gir): Gir {
  const { post: _, ...g } = i.poster.find((y) => y.post === post)!;
  if (g.ikke_skrevet) return 'dager' in neste ? { dager: 0 } : 'beloep' in neste ? { beloep: 0 } : { kravet_tapt: true };
  return 'staar_igjen' in g ? { ...(neste as GodtattForm), staar_igjen: g.staar_igjen! } : (g as OmBeloepet | OmDagene);
}

type EtterDenne = (h: Hvis) => Innsigelse[];

function dagene(x: Fristpostsvar, s: OmKravet, etterDenne: EtterDenne): Leddene {
  return { ledd: [
    ...(s.ikke_hindret ? [{ hvis: 'ikke_hindret' as const, gir: { dager: 0 } }] : []),
    ...etterDenne('33.6.1').map((i) => ({ hvis: '33.6.1' as const, gir: i.godkjenner! })),
  ], ellers: x.godkjenner };
}

/** 34.1.3 står foran 34.3.3, som for en oppgjørsform (VS-U146 punkt 15). */
const beloepene = (x: Beloepssvar, etterDenne: EtterDenne): Leddene => ({ ledd: [
  ...(etterDenne('34.1.3').length ? [{ hvis: '34.1.3' as const, gir: x.begrenset ?? x.godkjenner }] : []),
  ...(etterDenne('34.3.3').length ? [{ hvis: '34.3.3' as const, gir: x.begrenset_justering ?? x.godkjenner }] : []),
], ellers: x.godkjenner });

function formene(q: Krevdpost, x: Formsvar, etterDenne: EtterDenne): Leddene {
  const hvisKravets = x.hvis_kravets_oppgjoersform;
  const kravets = hvisKravets ?? x.godkjenner;
  const begrenser = [...etterDenne('34.1.3'), ...etterDenne('34.3.3')].length > 0;
  /**
   * Avslaget på justeringen er et eget ledd bare når det kommer en innsigelse etter det (VS-U158 og V30), også når byggherren krever et tilbud
   * (svar 81 A).
   */
  const avslag = begrenser && 'justert' in q && q.justert === true && 'oppgjoersform' in kravets && kravets.oppgjoersform === 'enhetspriser' && !kravets.justert;
  // Avslaget forutsetter kravets oppgjørsform, så den andre oppgjørsformen står foran (V31).
  const rekke: Hvis[] = avslag ? ['annen_oppgjoersform', 'ingen_justering', '34.1.3', '34.3.3'] : ['34.1.3', 'annen_oppgjoersform', '34.3.3'];
  const med = rekke.filter((h) => (h === 'annen_oppgjoersform' ? hvisKravets : h === 'ingen_justering' ? avslag : etterDenne(h).length));
  const gir = (gjelder: Hvis[]): GodtattForm => {
    const form = gjelder.includes('annen_oppgjoersform') ? x.godkjenner : avslag && !gjelder.includes('ingen_justering') ? { oppgjoersform: 'enhetspriser' as const, justert: true as const } : kravets;
    if ('oppgjoersform_avslaatt' in form) return form;
    const av = (['34.1.3', '34.3.3'] as const).filter((h) => gjelder.includes(h) && (h === '34.1.3' || form.justert)).flatMap((h) => etterDenne(h).map((i): OmInnsigelsen => (i.varsel ? { varsel: i.varsel } : { hjemmel: h })));
    return av.length ? { ...form, begrenset_av: av as [OmInnsigelsen, ...OmInnsigelsen[]] } : form;
  };
  return { ledd: med.map((hvis, i) => ({ hvis, gir: gir(med.slice(i)) })), ellers: avslag ? { ikke_sagt: true } : gir([]) };
}

/** Forholdet: Innsigelsen etter 32.2, og det byggherren ellers mener. */
export const leddeneOmForholdet = (s: Forholdssvar): Leddene => ({
  ledd: s.innsigelser ? [{ hvis: '32.2', gir: { kravet_tapt: true } }] : [], ellers: s.godkjenner,
});
