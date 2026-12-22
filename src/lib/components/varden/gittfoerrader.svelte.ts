/** Radene for varsler gitt før: åpne, lukke med «Ferdig» og angre (U-8 i BF-51). */
import { SvelteSet } from 'svelte/reactivity';
import { fokuser, iGruppen, type Mangel } from './mangler';

/** `aapne` er radene som står åpne fra start. `id` gir ID-en i skjemaet, og `mangler` det raden mangler. */
export function gittFoerRader(valg: {
  id: (felt: string) => string;
  mangler: (rad: string) => Mangel[];
  aapne: string[];
}) {
  const aapneRader = new SvelteSet<string>(valg.aapne);
  /** Radene TE har prøvd å lukke mens noe manglet. */
  const proevdLukket = new SvelteSet<string>();
  const element = (felt: string) => document.getElementById(valg.id(felt));

  /** Åpner raden, og lukker de andre som er ferdige. */
  function aapne(rad: string) {
    for (const x of [...aapneRader]) if (!valg.mangler(x).length) aapneRader.delete(x);
    aapneRader.add(rad);
  }
  async function lukketTil(rad: string, felt: string) {
    proevdLukket.delete(rad);
    aapneRader.delete(rad);
    await fokuser(() => element(felt));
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
      if (!foerste) return lukketTil(rad, `endre-varsel-${rad}`);
      proevdLukket.add(rad);
      await fokuser(() => document.getElementById(foerste.felt));
    },
    angre: (rad: string) => lukketTil(rad, `erGittFoer-${rad}`),
  };
}
