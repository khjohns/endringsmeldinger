/**
 * Rapportsiden i den ekte saksruta (BF-53, #3101), for `saksrute.ts --rapport`. Journalene i
 * eksempelprosjektet (`rapportprosjekt.ts`) skrives i testbasen med eieren av basen, og siden leser
 * dem gjennom innloggingen, serveren og kjernen. Skrivingen beviser derfor ikke tilgangen og
 * aktørstemplingen; det gjør stegene i de andre forløpene.
 */

import { createRequire } from 'node:module';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { rapportprosjektet } from '../../../src/lib/components/varden/__tests__/rapportprosjekt.ts';
import { iTransaksjon, settInn } from '../../../server/tester/sqlserver_migrert.ts';
import type { Part } from '../../../kjerne/typer.ts';

/** Siden i nettleseren, med det skriptet bruker av Playwright. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Side = any;

/** Skriver sakene i eksempelprosjektet. `aktoerer` er brukerne i basen etter innloggingen. */
export async function skrivProsjektet(
  pool: Parameters<typeof iTransaksjon>[0],
  prosjekt: string,
  aktoerer: Record<Part, { aktor: string; team: string }>
): Promise<void> {
  // De siste hendelsene skal ligge før i dag, og klokka i prosjektet går i underkant av tre uker.
  const start = new Date(Date.now() - 40 * 86_400_000).toISOString();
  const saker = await rapportprosjektet(start);
  const sak = async (kode: string, sakId: string, side: Part) => {
    const { aktor, team } = aktoerer[side];
    const [forkortelse, nummer] = kode.split('-');
    await iTransaksjon(pool, { aktor, prosjekt, side, team }, async (r) => {
      await settInn(r, 'sak_metadata', {
        sak_id: sakId,
        prosjekt_id: prosjekt,
        sakstype: side === 'TE' ? 'krav_om_endringsordre' : 'endringsordre',
        created_by: aktor,
      });
      await settInn(r, 'sak_kode', {
        sak_id: sakId,
        prosjekt_id: prosjekt,
        kode: forkortelse!.toLowerCase(),
        loepenummer: Number(nummer),
      });
    });
  };
  for (const { kode, bane } of saker) await sak(kode, bane.sakId, kode.startsWith('EO') ? 'BH' : 'TE');
  for (const { bane } of saker)
    for (const h of await bane.journal()) {
      const side = h.aktor_rolle as Part;
      const { aktor, team } = aktoerer[side];
      await iTransaksjon(pool, { aktor, prosjekt, side, team }, (r) =>
        settInn(r, 'hendelse', {
          event_id: h.event_id,
          sak_id: bane.sakId,
          prosjekt_id: prosjekt,
          event_type: h.event_type,
          versjon: h.versjon,
          tidsstempel: new Date(h.tidsstempel),
          aktor_id: aktor,
          aktor_rolle: side,
          aktor_team_id: team,
          refererer_til_event_id: h.refererer_til_event_id,
          format: h.format,
          data: JSON.stringify(h.data),
          transaksjon: { sql: 'CURRENT_TRANSACTION_ID()' },
          skriving: { sql: `CAST('${randomUUID()}' AS uniqueidentifier)` },
        })
      );
    }
}

const BREDDENE = [1440, 1260, 800, 390] as const;

/** Leser rapporten som begge parter, tar skjermbildene, henter fila og kjører axe. */
export async function kjoerRapporten(
  { te, bh }: { te: Side; bh: Side },
  adresse: string,
  ut: string
): Promise<void> {
  const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
  const feil: string[] = [];
  const klar = (side: Side) =>
    side.getByRole('heading', { name: 'Rapport', level: 1 }).waitFor({ timeout: 30_000 });
  const bilde = (navn: string, side: Side = te) =>
    side.screenshot({ path: join(ut, `${navn}.png`), fullPage: true });

  // Begge parter ser de samme tallene (D-1).
  const tallene = async (side: Side) => {
    await side.goto(`${adresse}/rapport`);
    await klar(side);
    await side.getByText('Vederlag krevd utenfor EO').first().waitFor({ timeout: 30_000 });
    return side.getByRole('region', { name: 'Summene for prosjektet' }).innerText();
  };
  const [forTe, forBh] = [await tallene(te), await tallene(bh)];
  if (forTe !== forBh) feil.push('Partene ser ulike nøkkeltall');
  console.log(forTe.replace(/\n+/g, ' | '));

  // Hver bredde og hvert tema har sin egen fane, så de kjøres samtidig.
  const oppsettene = [false, true].flatMap((mørk) => BREDDENE.map((bredde) => ({ mørk, bredde })));
  await Promise.all(
    oppsettene.map(async ({ mørk, bredde }) => {
      const side: Side = await te.context().newPage();
      await side.emulateMedia({ colorScheme: mørk ? 'dark' : 'light' });
      const navn = `rapport-${bredde}${mørk ? '-moerk' : ''}`;
      await side.setViewportSize({ width: bredde, height: 900 });
      await tallene(side);
      await bilde(`${navn}-lukket`, side);
      await side.getByRole('button', { name: 'Åpne alle gruppene' }).click();
      const valgene = bredde >= 800 ? ['Samlet', 'Vederlag', 'Fristforlengelse', 'Alle kolonner'] : [''];
      for (const valg of valgene) {
        const radio = valg && side.getByRole('radio', { name: valg, exact: true });
        if (radio) {
          if (!(await radio.count())) continue;
          await radio.check();
        }
        await side.waitForTimeout(250);
        await bilde(`${navn}-aapen${valg ? `-${valg.toLowerCase().replace(/ /g, '-')}` : ''}`, side);
        const bredere = await side.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        if (bredere > 0) feil.push(`${navn} ${valg}: siden ruller vannrett (${bredere} px)`);
        await side.addScriptTag({ path: axe });
        const brudd: { id: string; steder: string[] }[] = await side.evaluate(async () => {
          const { violations } = await (
            window as unknown as {
              axe: {
                run: (d: Document, o: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>;
              };
            }
          ).axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          });
          return violations.map((v) => ({ id: v.id, steder: v.nodes.map((n) => n.target.join(' ')) }));
        });
        for (const b of brudd)
          feil.push(`axe, ${navn} ${valg}: ${b.id} (${b.steder.length}): ${b.steder.slice(0, 3).join(', ')}`);
      }
      await side.close();
    })
  );
  await te.setViewportSize({ width: 1440, height: 900 });
  await tallene(te);
  await te.getByRole('button', { name: 'Slik leses summene' }).click();
  await bilde('rapport-1440-forklaringen');

  const [fila] = await Promise.all([
    te.waitForEvent('download'),
    te.getByRole('button', { name: 'Last ned som Excel' }).click(),
  ]);
  console.log(`TE  lastet ned ${fila.suggestedFilename()}`);

  await te.getByRole('link', { name: 'Saker', exact: true }).click();
  await te.getByRole('heading', { name: 'Saker', level: 1 }).waitFor();
  await te.waitForTimeout(500);
  await bilde('saksliste-med-fanene');
  if (feil.length) throw new Error(`Rapportsiden:\n${feil.join('\n')}`);
}
