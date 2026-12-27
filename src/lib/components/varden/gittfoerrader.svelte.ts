/** Radene for varsler gitt før: åpne, og lukke med «Ferdig» (U-8 i BF-51). */
import { SvelteSet } from 'svelte/reactivity';
import { fokuser, iGruppen, type Mangel } from './mangler';

/** `id` gir ID-en i skjemaet, og `mangler` det raden mangler. */
export function gittFoerRader(valg: {
  id: (felt: string) => string;
  mangler: (rad: string) => Mangel[];
}) {
  const aapneRader = new SvelteSet<string>();
  /** Radene TE har prøvd å lukke mens noe manglet. */
  const proevdLukket = new SvelteSet<string>();
  const element = (felt: string) => document.getElementById(valg.id(felt));

  /** Åpner raden, og lukker de andre som er ferdige. */
  function aapne(rad: string) {
    for (const x of [...aapneRader]) if (!valg.mangler(x).length) aapneRader.delete(x);
    aapneRader.add(rad);
  }
  return {
    erAapen: (rad: string) => aapneRader.has(rad),
    viserMangelen: (m: Mangel | undefined) =>
      !!m && [...proevdLukket].some((rad) => valg.mangler(rad).includes(m)),
    aapne,
    async endre(rad: string) {
      aapne(rad);
      await fokuser(() => iGruppen(element(`gittfoer-${rad}`)));
    },
    async lukk(rad: string) {
      const foerste = valg.mangler(rad)[0];
      if (!foerste) {
        proevdLukket.delete(rad);
        aapneRader.delete(rad);
        return fokuser(() => element(`endre-varsel-${rad}`));
      }
      proevdLukket.add(rad);
      await fokuser(() => document.getElementById(foerste.felt));
    },
  };
}
