/**
 * Forslaget til kontraktsforkortelse (U-7 i BF-54). Det holder ikke av forkortelsen; den unike
 * nøkkelen i basen avviser en som er tatt i bruk siden.
 */
import type { Pool } from './datalag.ts';
import { lesKontraktsoversikt } from './kontraktsoversikt.ts';

const SMAAORD = new Set('OG I PÅ AV FOR MED TIL VED NY NYE NYTT'.split(' '));
/** Dokumentkodene i punkt D.1.2.5 i kontraktsgrunnlaget. */
const DOKUMENTKODER = new Set('BR KOE EO EA PF PM BH BM SM FM'.split(' '));

/** Bokstavene A–Z i ordet, som er det forkortelsen kan ha. */
const bareAZ = (ord: string): string =>
  ord
    .replaceAll('Æ', 'AE')
    .replaceAll('Ø', 'O')
    .normalize('NFD')
    .replace(/[^A-Z]/g, '');

/** Bokstavene forslaget begynner med, eller `null` når navnet ikke gir noen eller bare en dokumentkode. */
function bokstavene(prosjektnavn: string): string | null {
  const ord = prosjektnavn
    .normalize('NFC')
    .toUpperCase()
    .split(/[^\p{L}]+/u)
    .filter((o) => !SMAAORD.has(o))
    .map(bareAZ)
    .filter((o) => o);
  if (!ord.length) return null;
  const brukt = ord.slice(0, 3);
  const antall = ord.length === 1 ? [2] : brukt.map(() => 1);
  const sett = () => brukt.map((o, i) => o.slice(0, antall[i])).join('');
  if (!DOKUMENTKODER.has(sett())) return sett();
  // Er det første ordet én bokstav, som i «E6 Oslo», kommer den ekstra bokstaven fra det neste.
  const lengre = brukt.findIndex((o, i) => o.length > antall[i]);
  if (lengre < 0) return null;
  antall[lengre]++;
  return sett();
}

/**
 * Forbokstavene i `prosjektnavn`, høyst tre, og det første ledige nummeret, eller `null` når navnet
 * ikke har noen bokstaver å bruke, eller bare gir en dokumentkode.
 */
export function foreslaattForkortelse(
  prosjektnavn: string,
  iBruk: ReadonlySet<string>
): string | null {
  const start = bokstavene(prosjektnavn);
  if (start === null) return null;
  let nummer = 1;
  while (iBruk.has(`${start}${nummer}`)) nummer++;
  return `${start}${nummer}`;
}

/** Forslaget for en ny kontrakt, med forkortelsene som er i bruk nå. */
export async function foreslaaForkortelse(
  pool: Pool,
  prosjektnavn: string
): Promise<string | null> {
  const iBruk = (await lesKontraktsoversikt(pool)).flatMap((k) => k.kontraktsforkortelse ?? []);
  return foreslaattForkortelse(prosjektnavn, new Set(iBruk));
}
