/**
 * Saksbehandlerens side av godkjenningen i den ekte saksruta (BF-56, #3533): svaret skrives i
 * skjemaet og legges fram fra brevkontrollen. `leggFramBrevet` brukes av testsakene, og
 * `framleggingen` av `saksrute.ts --godkjenning`, der det første svaret tas tilbake én gang og et
 * returnert brev rettes fra kortet på saken.
 */

import type { Kommando } from '../../../kjerne/kommandoer/kommando.ts';
import { bildene, type Page } from './godkjenningside.ts';

export const KOMMENTAREN = 'Se særlig på begrunnelsen.';
export const KOMMENTAREN_ETTER_RETUREN = 'Begrunnelsen er som før.';

type Svaret = {
  spor: string;
  vurderinger?: Record<string, unknown>;
  resultat?: Record<string, unknown>;
  utdypning?: string;
  utdypninger?: Record<string, string>;
};

/** Sporet det første svaret i kommandoen gjelder. */
export const sporetTil = (kommando: Kommando): string =>
  [(kommando as { svar?: Svaret | Svaret[] }).svar ?? []].flat()[0]?.spor ?? 'forhold';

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
    await radio(v.grunnlag_varslet_i_tide === false ? 'Varselet kom for sent' : 'Ingen innsigelse').check();
    await radio('Avslår').check();
    await side.getByRole('textbox', { name: /Byggherrens svar|Forholdet|Risikoen/ }).fill(tekst[0]!, { timeout: 5000 });
    return;
  }
  if (!flere.length && svar?.spor === 'vederlag' && beloep && tekst.length === 1) {
    await side.getByRole('button', { name: 'Svar på kravet' }).first().click({ timeout: 30_000 });
    // VS-U146 punkt 12: byggherren svarer om varselet etter punkt 34.1.2 før beløpet.
    await radio(v.varslet_i_tide === false ? 'Varselet kom for sent' : 'Ingen innsigelse').first().check({ timeout: 30_000 });
    await radio(/^Fast sum/).check();
    await radio('Deler').check();
    await side.getByRole('textbox', { name: /^Beløpet du godkjenner(?! hvis)/ }).fill(beloep);
    await side.getByRole('textbox', { name: /Varsel(et)? om vederlagsjustering|punkt\s34\.1\.2|Vederlagsjustering/ }).first().fill(tekst[0]!, { timeout: 5000 });
    return;
  }
  throw new Error(`--godkjenning kan ikke fylle ut skjemaet for svaret: ${JSON.stringify(svar)}`);
}

/** Velger godkjenneren i brevkontrollen, legger fram svaret og venter på kortet på saken. */
export async function leggFramBrevet(
  side: Page,
  o: { godkjenner: string; kommentar?: string; bilde?: (navn: 'uten-godkjenner' | 'brevet') => Promise<void> }
): Promise<void> {
  const leggFram = side.getByRole('button', { name: 'Legg fram til godkjenning', exact: true });
  const valget = side.getByRole('radio', { name: o.godkjenner });
  await valget.waitFor({ timeout: 30_000 });
  if (!(await valget.isChecked())) {
    await leggFram.click();
    await side.getByText('Velg godkjenneren.').waitFor();
    await o.bilde?.('uten-godkjenner');
    await valget.check();
  }
  if (o.kommentar) await side.getByLabel('Kommentar til godkjenneren').fill(o.kommentar);
  await side.getByLabel('Stillingen din').fill('Prosjektleder');
  await o.bilde?.('brevet');
  const svar = side.waitForResponse(
    (r: { request(): { method(): string }; url(): string }) =>
      r.request().method() === 'POST' && r.url().endsWith('/godkjenninger')
  );
  await leggFram.click();
  const status = (await svar).status();
  console.log(`BH  POST /api/kjerne/saker/{sak}/godkjenninger: ${status}`);
  if (status !== 201) throw new Error(`Svaret ble ikke lagt fram: ${await (await svar).text()}`);
  await side
    .getByRole('heading', { name: new RegExp(`er til godkjenning hos ${o.godkjenner}$`) })
    .waitFor({ timeout: 30_000 });
}

export function framleggingen(o: {
  side: Page;
  /** En kollega hos byggherren i et annet team, som leser brevet uten å kunne godkjenne det (GFK-U48). */
  kollega: Page;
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
  const spor = sporetTil(o.kommando);
  const alle = bildene(side, o.utdata, 'framlegging');
  const bilde = async (navn: string) => void (o.medBilder && (await alle(navn)));
  const knapp = (name: string) => side.getByRole('button', { name, exact: true });
  const kort = (navn: RegExp) => side.getByRole('heading', { name: navn }).waitFor({ timeout: 30_000 });
  let ganger = 0;

  async function fraBrevet(kommentar: string) {
    await side.getByRole('button', { name: 'Se brevet før sending' }).first().click();
    await leggFramBrevet(side, {
      godkjenner: o.godkjenner,
      kommentar,
      bilde: (navn) => bilde(navn === 'brevet' ? `brevet-${ganger}` : navn),
    });
  }

  async function lesesAvAndre() {
    const { kollega } = o;
    for (const leser of [side, kollega]) {
      await leser.goto(o.saksrute(spor));
      await leser.getByRole('link', { name: 'Til brevet' }).click({ timeout: 30_000 });
      await leser.getByRole('heading', { name: 'Brev til godkjenning', exact: true }).waitFor({ timeout: 30_000 });
      await leser.getByText(KOMMENTAREN).first().waitFor();
      if (await leser.getByRole('button', { name: /^(Godkjenn|Returner)/ }).count())
        throw new Error('En annen enn godkjenneren kan godkjenne eller returnere brevet.');
    }
    if (o.medBilder) await bildene(kollega, o.utdata, 'framlegging')('leses-av-kollega');
    console.log('BH  saksbehandleren og en kollega i et annet team leser brevet uten å kunne godkjenne det');
    await side.getByRole('link', { name: 'Tilbake til saken' }).click();
    await kort(/er til godkjenning hos /);
  }

  return async () => {
    ganger++;
    await side.goto(o.saksrute(spor));
    if (ganger === 1) {
      await fyllUt(side, o.kommando);
      await fraBrevet(KOMMENTAREN);
      await bilde('venter');
      await lesesAvAndre();
      if (!o.taTilbake) return;
      await knapp('Ta brevet tilbake').click();
      await kort(/er et utkast igjen$/);
      await bilde('tatt-tilbake');
      console.log('BH  brevet er tatt tilbake');
      await knapp('Fortsett utkastet').click();
      ganger++;
      return fraBrevet(KOMMENTAREN);
    }
    await kort(/er returnert fra /);
    await bilde('returnert');
    await knapp('Rett brevet').click();
    await fraBrevet(KOMMENTAREN_ETTER_RETUREN);
    await bilde('lagt-fram-paa-nytt');
  };
}
