/**
 * PRØVE (#3425): de faste journalene lest med dagens kjerne og i den rekkefølgen brevene ble sendt.
 *   node kjerne/tester/utsagnmeddato-journalsett.ts
 */
import { SPOR } from '../typer.ts';
import { iModus, type Modus } from '../utledning/etterdagen.ts';
import { avsluttetAvTe } from '../utledning/predikater.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { filene, forloepeneI } from './journalsett.ts';

let saker = 0,
  omsortert = 0;
const ulike: Record<string, string[]> = {};
for (const fil of filene())
  for (const { navn, saker: s } of forloepeneI(fil).map((f) => ({
    ...f,
    navn: (f as { navn?: string }).navn ?? '?',
  })))
    for (const [kode, journal] of Object.entries(s)) {
      saker++;
      const les = (m: Modus) =>
        iModus(m, () => {
          const u = utledJournal(journal, KJERNE);
          const per = (f: (x: (typeof u.spor)['frist']) => unknown) =>
            SPOR.map((n) => f(u.spor[n]) ?? null);
          return {
            forstaatt: u.forstaatt,
            forhold: [u.forholdAvvist, u.forholdAvklart, avsluttetAvTe(u)],
            gjeldendeKrav: per((x) => x.gjeldendeKrav?.id),
            gjeldendeSvar: per((x) => x.gjeldendeSvar?.id),
            enighet: per((x) => x.enighet?.grunnlag.svar),
            subsidiaer: per((x) => x.subsidiaer),
            bortfall: Object.keys(u.bortfall).sort(),
            utenVirkning: u.utenVirkning.map((x) => x.element).sort(),
            vurderingen: Object.values(u.svar)
              .map(({ svar: x }) => [
                x.id,
                x.beslutningsgrunnlag.linje,
                x.beslutningsgrunnlag.sammenfall,
              ])
              .sort(),
          };
        });
      const [av, ny] = [les('av'), les((process.argv[2] ?? 'nylest') as Modus)];
      const f = (Object.keys(av) as (keyof typeof av)[]).filter(
        (k) => JSON.stringify(av[k]) !== JSON.stringify(ny[k])
      );
      if (f.length) {
        omsortert++;
        for (const k of f)
          (ulike[k] ??= []).push(
            `${fil} ${navn} ${kode}: ${JSON.stringify(av[k]).slice(0, 260)} -> ${JSON.stringify(ny[k]).slice(0, 260)}`
          );
      }
    }
console.log({ saker, ulike: omsortert });
for (const [k, v] of Object.entries(ulike))
  console.log(k, v.length, '\n   ' + v.slice(0, 6).join('\n   '));
