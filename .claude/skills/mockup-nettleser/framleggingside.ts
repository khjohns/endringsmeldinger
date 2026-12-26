/**
 * Saksbehandlerens side av godkjenningen i den ekte saksruta (BF-56, #3533): svaret skrives i
 * skjemaet og legges fram fra brevkontrollen. Det første tas tilbake én gang, og et returnert brev
 * rettes fra kortet på saken. Brukes av `saksrute.ts --godkjenning`.
 */

import type { Kommando } from '../../../kjerne/kommandoer/kommando.ts';
import { bildene, type Page } from './godkjenningside.ts';

type Svaret = {
  spor: string;
  vurderinger?: Record<string, unknown>;
  resultat?: Record<string, unknown>;
  utdypning?: string;
  utdypninger?: Record<string, string>;
};

/** Fyller ut skjemaet med svaret i kommandoen. Et svar skriptet ikke kan fylle ut, stopper kjøringen. */
async function fyllUt(side: Page, kommando: Kommando) {
  const [svar, ...flere] = [(kommando as { svar?: Svaret | Svaret[] }).svar ?? []].flat();
  const v = svar?.vurderinger ?? {};
  const radio = (name: string | RegExp) =>
    side.getByRole('radio', typeof name === 'string' ? { name, exact: true } : { name });
  const tekst = [...Object.values(svar?.utdypninger ?? {}), ...(svar?.utdypning ? [svar.utdypning] : [])];
  const beloep = JSON.stringify(svar).match(/"godkjent_beloep":(\d+)/)?.[1];
  if (!flere.length && svar?.spor === 'forhold' && v.resultat === 'avslaatt' && tekst.length === 1) {
    await side.getByRole('button', { name: 'Svar på påberopelsen' }).first().click({ timeout: 30_000 });
    const iTide = radio('Nei');
    if (await iTide.count()) await iTide.check();
    await radio('Avslår').check();
    await side.getByRole('textbox', { name: /Byggherrens svar|Forholdet|Risikoen/ }).fill(tekst[0]!, { timeout: 5000 });
    return;
  }
  if (!flere.length && svar?.spor === 'vederlag' && beloep && tekst.length === 1) {
    await side.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
    await radio('Nei, kravet er tapt').check();
    await radio(/^Fast sum/).check();
    await radio('Deler').check();
    await side.getByRole('textbox', { name: 'Beløpet du godkjenner' }).fill(beloep);
    await side.getByRole('textbox', { name: /Varsel(et)? om vederlagsjustering|punkt\s34\.1\.2|Vederlagsjustering/ }).first().fill(tekst[0]!, { timeout: 5000 });
    return;
  }
  throw new Error(`--godkjenning kan ikke fylle ut skjemaet for svaret: ${JSON.stringify(svar)}`);
}

export function framleggingen(o: {
  side: Page;
  saksrute: (spor: string) => string;
  utdata: string;
  kommando: Kommando;
  godkjenner: string;
  /** Ta brevet tilbake én gang, og legg det fram på nytt fra utkastet. */
  taTilbake: boolean;
  /** Skjermbildene tas bare for det første svaret. */
  medBilder: boolean;
}): () => Promise<void> {
  const { side } = o;
  const spor = [(o.kommando as { svar?: Svaret | Svaret[] }).svar ?? []].flat()[0]?.spor ?? 'forhold';
  const alle = bildene(side, o.utdata, 'framlegging');
  const bilde = async (navn: string) => void (o.medBilder && (await alle(navn)));
  const knapp = (name: string) => side.getByRole('button', { name, exact: true });
  const kort = (navn: RegExp) => side.getByRole('heading', { name: navn }).waitFor({ timeout: 30_000 });
  let ganger = 0;

  async function fraBrevet(kommentar: string) {
    await side.getByRole('button', { name: 'Se brevet før sending' }).first().click();
    const valget = side.getByRole('radio', { name: o.godkjenner });
    await valget.waitFor({ timeout: 30_000 });
    if (!(await valget.isChecked())) {
      await knapp('Legg fram til godkjenning').click();
      await side.getByText('Velg godkjenneren.').waitFor();
      await bilde('uten-godkjenner');
      await valget.check();
    }
    await side.getByLabel('Kommentar til godkjenneren').fill(kommentar);
    await side.getByLabel('Stillingen din').fill('Prosjektleder');
    await bilde(`brevet-${ganger}`);
    const svar = side.waitForResponse(
      (r: { request(): { method(): string }; url(): string }) =>
        r.request().method() === 'POST' && r.url().endsWith('/godkjenninger')
    );
    await knapp('Legg fram til godkjenning').click();
    const status = (await svar).status();
    console.log(`BH  POST /api/kjerne/saker/{sak}/godkjenninger: ${status}`);
    if (status !== 201) throw new Error(`Svaret ble ikke lagt fram: ${await (await svar).text()}`);
    await kort(new RegExp(`er til godkjenning hos ${o.godkjenner}$`));
  }

  return async () => {
    ganger++;
    await side.goto(o.saksrute(spor));
    if (ganger === 1) {
      await fyllUt(side, o.kommando);
      await fraBrevet('Se særlig på begrunnelsen.');
      await bilde('venter');
      await side.getByRole('link', { name: 'Til brevet' }).click();
      await kort(/^Brev til godkjenning$/);
      if (await side.getByRole('button', { name: /^(Godkjenn|Returner)/ }).count())
        throw new Error('Saksbehandleren kan godkjenne eller returnere sitt eget brev.');
      await bilde('leses-av-andre');
      await side.getByRole('link', { name: 'Tilbake til saken' }).click();
      await kort(/er til godkjenning hos /);
      if (!o.taTilbake) return;
      await knapp('Ta brevet tilbake').click();
      await kort(/er et utkast igjen$/);
      await bilde('tatt-tilbake');
      console.log('BH  brevet er tatt tilbake');
      await knapp('Fortsett utkastet').click();
      ganger++;
      return fraBrevet('Se særlig på begrunnelsen.');
    }
    await kort(/er returnert fra /);
    await bilde('returnert');
    await knapp('Rett brevet').click();
    await fraBrevet('Begrunnelsen er som før.');
    await bilde('lagt-fram-paa-nytt');
  };
}
