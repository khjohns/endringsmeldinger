import { feilnummer, VRANGLAAS, VRANGLAASFORSOEK } from './datalag.ts';

/**
 * En sending låser journalen for saken før kontrakten, så en endring fra drift kan bli
 * vranglåsoffer når flere sender samtidig. Basen har da rullet den tilbake, og den prøves på nytt,
 * som i `transaksjon`.
 */
export async function medNyttForsoekVedVranglaas<T>(endre: () => Promise<T>): Promise<T> {
  for (let forsoek = 1; ; forsoek++)
    try {
      return await endre();
    } catch (feil) {
      if (feilnummer(feil) !== VRANGLAAS || forsoek >= VRANGLAASFORSOEK) throw feil;
      await new Promise((ok) => setTimeout(ok, 20 + Math.random() * 80 * forsoek));
    }
}
