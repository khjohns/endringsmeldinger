/**
 * Godkjennerens side i den ekte saksruta (BF-56, #3533): køen, brevet, returen, bekreftelsen av
 * fullmakten og kvitteringen, på stor skjerm og mobil. `godkjennBrevet` sender hvert svar i
 * `saksrute.ts`, og `behandleBrevet` viser hele forløpet med `--godkjenning`.
 */

import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { startNettleser } from './nettleser.mjs';

export type Page = Awaited<ReturnType<Awaited<ReturnType<typeof startNettleser>>['newPage']>>;

export const RETURKOMMENTAREN = 'Skriv hvorfor kravet er avslått.';

const STOR = { width: 1440, height: 900 };
const MOBIL = { width: 390, height: 844 };

/** Bruddene på WCAG 2.1 A og AA i siden slik den står. */
async function uuBrudd(side: Page): Promise<string[]> {
  await side.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  return side.evaluate(async () => {
    type Brudd = { id: string; nodes: { target: string[] }[] };
    const { axe } = window as unknown as {
      axe: { run: (d: Document, o: object) => Promise<{ violations: Brudd[] }> };
    };
    const { violations } = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')})`);
  });
}

/**
 * Tar skjermbilder av tilstanden på stor skjerm og mobil, og prøver den med axe i lys og mørk modus
 * og uten vannrett rulling.
 */
export function bildene(side: Page, utdata: string, prefiks: string): (navn: string) => Promise<void> {
  return async (navn) => {
    for (const [endelse, stoerrelse] of [
      ['', STOR],
      ['-390', MOBIL],
    ] as const) {
      await side.setViewportSize(stoerrelse);
      const bredde = await side.evaluate(() => document.documentElement.scrollWidth);
      if (bredde > stoerrelse.width) throw new Error(`${navn} ruller vannrett: ${bredde} px`);
      await side.screenshot({ path: join(utdata, `${prefiks}-${navn}${endelse}.png`), fullPage: true });
      for (const tema of ['light', 'dark'] as const) {
        await side.emulateMedia({ colorScheme: tema });
        await side.waitForTimeout(200);
        const brudd = await uuBrudd(side);
        if (brudd.length) throw new Error(`axe, ${navn}${endelse} (${tema}): ${brudd.join('; ')}`);
        if (tema === 'dark' && navn === 'brevet')
          await side.screenshot({ path: join(utdata, `${prefiks}-${navn}${endelse}-moerk.png`), fullPage: true });
      }
      await side.emulateMedia({ colorScheme: 'light' });
    }
    await side.setViewportSize(STOR);
  };
}

const GODKJENN = 'Godkjenn og send til totalentreprenøren';

/** Åpner det eldste brevet i køen til godkjenneren. */
export async function aapneFraKoen(
  side: Page,
  frontend: string,
  bilde?: (navn: string) => Promise<void>,
  /** Brevet som åpnes når flere venter. Ellers det eldste. */
  pakkeId = ''
) {
  await side.goto(`${frontend}/godkjenninger`);
  const lenken = side.getByRole('main').getByRole('listitem').locator(pakkeId ? `a[href*="${pakkeId}"]` : 'a').first();
  await lenken.waitFor({ timeout: 30_000 });
  await bilde?.('koe');
  await lenken.click();
  await side.getByRole('heading', { name: 'Brev til godkjenning' }).waitFor({ timeout: 30_000 });
}

/** Skriver stillingen, bekrefter fullmakten og sender brevet som er åpnet. */
export async function sendBrevet(side: Page): Promise<void> {
  await side.getByLabel('Stillingen din').fill('Prosjektsjef');
  await side.getByRole('checkbox').check();
  const svar = side.waitForResponse(
    (r: { request(): { method(): string }; url(): string }) =>
      r.request().method() === 'POST' && r.url().endsWith('/godkjenn')
  );
  await side.getByRole('button', { name: GODKJENN }).click();
  const status = (await svar).status();
  console.log(`GOD POST …/godkjenn: ${status}`);
  if (status !== 201) throw new Error(`Godkjenningen ga ${status}: ${await (await svar).text()}`);
  await side.getByRole('heading', { name: /^Brevet er sendt til/ }).waitFor({ timeout: 30_000 });
}

/** Godkjenneren åpner brevet fra køen og sender det. */
export async function godkjennBrevet(side: Page, frontend: string, pakkeId?: string): Promise<void> {
  await aapneFraKoen(side, frontend, undefined, pakkeId);
  await sendBrevet(side);
}

export async function behandleBrevet(o: {
  side: Page;
  frontend: string;
  utdata: string;
  /** Returner brevet én gang, og la byggherren legge det fram på nytt. */
  returnerFoerst: boolean;
  leggFram: () => Promise<void>;
}): Promise<void> {
  const { side } = o;
  const overskrift = (navn: string | RegExp) => side.getByRole('heading', { name: navn });
  const bilde = bildene(side, o.utdata, 'godkjenning');
  const aapneBrevet = () => aapneFraKoen(side, o.frontend, bilde);
  const returnerlenken = side.getByRole('button', { name: /^Returner til/ });

  await o.leggFram();
  await aapneBrevet();
  if (o.returnerFoerst) {
    await bilde('brevet-returneres');
    await returnerlenken.click();
    await side.getByRole('button', { name: 'Returner brevet', exact: true }).click();
    await side.getByText('Velg hvorfor du returnerer.').waitFor();
    await side.getByRole('radio', { name: 'Noe må endres i brevet' }).check();
    await side.getByRole('button', { name: 'Returner brevet', exact: true }).click();
    await side.getByText('Skriv hva som må endres.').waitFor();
    await bilde('retur');
    await side.getByLabel(/^Kommentar til/).fill(RETURKOMMENTAREN);
    await side.getByRole('button', { name: 'Returner brevet', exact: true }).click();
    await overskrift(/^Brevet er returnert til/).waitFor();
    await bilde('returnert');
    console.log('GOD brevet er returnert');
    await o.leggFram();
    await aapneBrevet();
  }
  await bilde('brevet');
  const bryteren = side.getByRole('navigation', { name: 'Brevene' });
  await bryteren.getByRole('button').nth(1).click();
  await side.getByRole('button', { name: 'Tilbake til brevet til godkjenning' }).waitFor();
  await bilde('svarer-paa');
  const alle = bryteren.getByRole('button', { name: /^Alle/ });
  if (await alle.count()) {
    await alle.click();
    await bilde('alle-brevene');
  }
  await side.getByRole('button', { name: 'Tilbake til brevet til godkjenning' }).click();
  await side.getByRole('button', { name: GODKJENN }).click();
  await side.getByText('Bekreft fullmakten. Har du den ikke, returnerer du brevet.').waitFor();
  await bilde('ikke-bekreftet');
  await sendBrevet(side);
  await side.getByText('Dokumentet er elektronisk godkjent.').waitFor();
  await side.getByText('Prosjektsjef').waitFor();
  await bilde('sendt');
}

/** Totalentreprenøren åpner svaret på siden for sporet og ser begge underskriverne (LV-U86). */
export async function lesSvaret(o: {
  side: Page;
  saksrute: string;
  utdata: string;
  underskriverne: string[];
  /** Kommentarene hos byggherren, som totalentreprenøren ikke skal se. */
  kommentarene: string[];
}): Promise<void> {
  const { side } = o;
  for (const [navn, stoerrelse] of [
    ['mottatt-brevet', STOR],
    ['mottatt-brevet-390', MOBIL],
  ] as const) {
    await side.setViewportSize(stoerrelse);
    await side.goto(o.saksrute);
    await side.getByRole('button', { name: /Svar på (forholdet|krav)/ }).first().click({ timeout: 30_000 });
    for (const tekst of [...o.underskriverne, 'Dokumentet er elektronisk godkjent.'])
      await side.getByText(tekst, { exact: true }).filter({ visible: true }).first().waitFor();
    for (const kommentar of o.kommentarene)
      if (await side.getByText(kommentar).count())
        throw new Error(`Totalentreprenøren ser kommentaren «${kommentar}»`);
    const brudd = await uuBrudd(side);
    if (brudd.length) throw new Error(`axe, ${navn}: ${brudd.join('; ')}`);
    await side.screenshot({ path: join(o.utdata, `${navn}.png`), fullPage: true });
  }
  await side.setViewportSize(STOR);
  console.log('TE  svaret er lest med begge underskriverne');
}
