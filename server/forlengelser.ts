/**
 * Forlengelsene av fristene i fristtabellen i sakene i prosjektet (GFK-U19, GFK-U26, KA-U77).
 * Fullmakten (`server/fullmakt.ts`) og fristtabellen (`server/kontraktsfrister.ts`) leser dem
 * herfra. Hver sak leses med kjernen (`forlengelseneISaken`), og grupperingen og datoen står i
 * kjernen (`fristtabellsvaret` og `datoenEtterForlengelsene` i `kjerne/spor/frist/visning.ts`).
 */
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { forlengelseneIPostene, forlengelseneISaken } from '../kjerne/spor/frist/utledning.ts';
import { posteneIEndringsordren } from '../kjerne/utledning/endringsordre.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';
import type { Forlengelsene } from '../kjerne/spor/frist/visning.ts';
import type { Sakskode } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Foresp } from './datalag.ts';
import { lesAlleSakene } from './saksliste.ts';

/** Forlengelsene i sakene i prosjektet i konteksten, utenom saken `utenom`. */
export async function lesForlengelsene(
  foresp: Foresp,
  kjerne: Kjerne,
  utenom?: string
): Promise<Forlengelsene> {
  const sakskoder = new Map<string, Sakskode | null>();
  const lest: Forlengelsene = { tattMed: [], ikkeTattMed: [], ikkeForstaatt: [], sakskoder };
  const forstaatt: { sakId: string; u: Utledning }[] = [];
  for (const sak of await lesAlleSakene(foresp)) {
    if (sak.sakId === utenom) continue;
    sakskoder.set(sak.sakId, sak.sakskode);
    // MM-U2: kjernen gjør en rad den ikke har skrevet, ukjent (`lesJournal`).
    const u = utledJournal(sak.journal, kjerne);
    if (!u.forstaatt) lest.ikkeForstaatt.push(sak.sakId);
    else forstaatt.push({ sakId: sak.sakId, u });
  }
  // EO-U49 beslutningsdelen (EO-U41) og EO-U50: dagene i postene telles fra endringsordren, og
  // enighetene postene gjengir, tar KOE-saken ut.
  const gjengitt = new Set<string>();
  for (const { sakId, u } of forstaatt) {
    const iPostene = forlengelseneIPostene(posteneIEndringsordren(u));
    for (const f of iPostene.tattMed) lest.tattMed.push({ ...f, sakId });
    for (const h of iPostene.gjengitt) gjengitt.add(h);
  }
  for (const { sakId, u } of forstaatt) {
    const { tattMed, ikkeTattMed } = forlengelseneISaken(u, gjengitt);
    for (const f of tattMed) lest.tattMed.push({ ...f, sakId });
    for (const f of ikkeTattMed) lest.ikkeTattMed.push({ ...f, sakId });
  }
  return lest;
}
