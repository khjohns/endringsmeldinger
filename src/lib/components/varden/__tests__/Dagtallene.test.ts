/** #3629 resultat 7 og 12. VS-U146 punkt 14–15, VS-U163, VS-U165 og VS-U169. */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { laastTekst } from '#kjerne/kommandoer/skriving.ts';
import { foresporselsvalg } from '#lib/kjernesak/fristsvar.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristsvar from '../Fristsvar.svelte';
import { tomtFristsvar, valgFraFristsvaret } from '../fristsvar';
import { varsleneSomVelgesPaaNytt } from '../innsigelser';
import { valgeneI } from '../utkastene';
import { medEposten, tekst } from './dokumentsak';
import { saken } from './skjemasak';
import { reaktiv } from './reaktiv.svelte';

afterEach(cleanup);
const brev = skrevet(medGrunnlag, 'BH', {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
  gjelder: 'Pelingen.',
});
const krav = (journal = medGrunnlag, to = false) =>
  skrevet(journal, 'TE', {
    type: 'krav',
    spor: 'frist',
    utdypning: 'Pelingen tar to uker lenger.',
    innhold: {
      frister: [
        { navn: 'Overtakelse', dager: 14 },
        ...(to ? [{ navn: 'Delfrist', dager: 5 }] : []),
      ],
    },
  });

async function vis(journal: typeof medGrunnlag, utkast = tomtFristsvar()) {
  const kjernesak = await saken(journal, 'BH');
  const u = kjernesak.utledning!;
  const svar = u.spor.frist.gjeldendeSvar;
  const valg = reaktiv(
    svar
      ? valgFraFristsvaret(
          svar,
          u.spor.frist.gjeldendeKrav!,
          varsleneSomVelgesPaaNytt(u, 'frist', svar.dokument)
        )
      : utkast
  );
  const sendt: TilBrevkontrollen[] = [];
  render(Fristsvar, {
    kjernesak,
    u,
    valg,
    onforkast: () => {},
    onbrevkontroll: (k) => sendt.push(k),
  });
  return { valg, sendt, u };
}
const velg = (name: RegExp, svar: string) =>
  fireEvent.click(within(screen.getByRole('group', { name })).getByRole('radio', { name: svar }));
const knapp = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const se = () => knapp('Se brevet før sending');
const kryss = (name: RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }));
const skriv = (name: RegExp, value: string) =>
  fireEvent.input(screen.getByRole('textbox', { name }), { target: { value } });
const tap = /Dager du godkjenner hvis kravet er tapt/;
const felt = () => screen.queryByRole('textbox', { name: tap });
const panel = () => tekst(screen.getByRole('region', { name: 'Punktene i brevet' }));
const varsel = (svar: string) => velg(/Ble det varslet/, svar);
const motVarsel = () => varsel('Nei, kravet er tapt');
const begrens = () => velg(/Ble kravet spesifisert/, 'Nei, dagene begrenses');
const hindret = (svar = 'Ja') => velg(/Er fremdriften hindret/, svar);
const spesifisert = () => velg(/Ble kravet spesifisert/, 'Ja');
const motSvar = () => fireEvent.click(screen.getByRole('radio', { name: 'Svaret mangler' }));

it.each(['brev', 'e-post'])(
  'ett tall ved begge tap etter forespørsel i %s, også ved revisjon',
  async (kilde) => {
    const journal =
      kilde === 'brev'
        ? krav(brev)
        : medEposten(krav(), 'BH', [{ art: 'foresporsel', spor: 'frist', avsender: 'BH' }]);
    const { sendt, u } = await vis(journal);
    await kryss(kilde === 'brev' ? /Pelingen/ : /e-post/i);
    await motSvar();
    await motVarsel();
    await velg(/Hva gjelder innsigelsen/, 'Begge');
    await hindret();
    await begrens();
    await skriv(/Dagene du måtte forstå/, '8');
    await skriv(/^Godkjente dager/, '14');
    expect(felt()).toBeNull();
    expect(panel()).toContain('0 dager ved tap');
    await knapp('Endre');
    expect(felt()).toHaveFocus();
    await skriv(tap, '4');
    expect(panel()).toContain('4 dager ved tap etter punkt 33.4 og 33.6.2');
    expect(panel()).toContain('8 dager');
    expect(panel()).toContain('14 dagene');
    await se();
    const vurderinger = {
      frist_varsel_ok: false,
      mener_om_varselet: 'for_sent_og_mangler',
      foresporsler: foresporselsvalg(u).map((f) => f.valg),
      foresporsel_svar_ok: false,
      mener_om_svaret: 'mangler',
      spesifisert_krav_ok: false,
      frister: [{ dager: 14, dager_maatte_forstaa: 8, hvis_tapt: 4 }],
    };
    expect(sendt[0].kommando).toMatchObject({
      svar: [{ vurderinger, resultat: { frister: [{ godkjent_dager: 4 }] } }],
    });
    const etter = skrevet(journal, 'BH', sendt[0].kommando);
    const innhold = laastTekst(etter.at(-1)!)!.join(' ').replace(/\s/g, ' ');
    for (const n of [4, 8, 14]) expect(innhold).toContain(n + ' dager');
    cleanup();
    const nytt = await vis(etter);
    await se();
    expect(nytt.sendt).toHaveLength(0);
    for (const name of ['Nei, kravet er tapt', 'Svaret mangler', 'Nei, dagene begrenses'])
      expect(screen.getByRole('radio', { name })).not.toBeChecked();
    await motVarsel();
    expect(screen.getByRole('radio', { name: 'Begge' })).not.toBeChecked();
    await velg(/Hva gjelder innsigelsen/, 'Begge');
    await motSvar();
    await begrens();
    expect(panel()).toContain('4 dager ved tap');
    expect(felt()).toBeNull();
    await knapp('Endre');
    expect(felt()).toHaveValue('4');
    await skriv(tap, '3');
    await se();
    expect(nytt.sendt[0].kommando).toMatchObject({
      type: 'revisjon',
      erstatter: nytt.u.spor.frist.gjeldendeSvar!.id,
      svar: {
        vurderinger: {
          ...vurderinger,
          frister: [{ dager: 14, dager_maatte_forstaa: 8, hvis_tapt: 3 }],
        },
      },
    });
    expect(() => skrevet(etter, 'BH', nytt.sendt[0].kommando)).not.toThrow();
  }
);

it('utkastet husker tallene når begge innsigelsene tas bort og settes tilbake', async () => {
  const journal = krav();
  const { valg, sendt } = await vis(journal);
  await motVarsel();
  await hindret();
  await begrens();
  await skriv(/Dagene du måtte forstå/, '8');
  await skriv(/^Godkjente dager/, '14');
  await knapp('Endre');
  await skriv(tap, '4');
  await varsel('Ja');
  await spesifisert();
  expect(felt()).toBeNull();
  expect(tekst(document.body)).toContain('4 dager ved tap er ikke med');
  expect(tekst(document.body)).toContain('8 dager etter punkt 33.6.1 er ikke med');
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [{ resultat: { frister: [{ godkjent_dager: 14 }] } }],
  });
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.0.hvis_tapt');
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.0.dager_maatte_forstaa');
  const lagret = JSON.parse(valgeneI({ valg }));
  cleanup();
  const igjen = await vis(journal, lagret);
  await begrens();
  expect(screen.getByRole('textbox', { name: /Dagene du måtte forstå/ })).toHaveValue('8');
  await motVarsel();
  expect(panel()).toContain('4 dager ved tap');
  await se();
  expect(igjen.sendt[0].kommando).toMatchObject({
    svar: [{ vurderinger: { frister: [{ dager: 14, hvis_tapt: 4, dager_maatte_forstaa: 8 }] } }],
  });
});

it('unntak gjelder per frist og punkt. Én gjenværende tapsgrunn beholder tallet (RS-26)', async () => {
  const journal = krav(brev, true);
  const { sendt } = await vis(journal);
  await kryss(/Pelingen/);
  await motSvar();
  await motVarsel();
  await hindret();
  await begrens();
  await knapp('Godkjenn dagene som gjenstår');
  await skriv(/Dagene du måtte forstå/, '8');
  await knapp('Endre');
  await skriv(tap, '4');
  await knapp('Endre svaret på Delfrist');
  await kryss(/33\.6\.1 gjelder ikke/);
  expect(screen.queryByRole('textbox', { name: /Dagene du måtte forstå/ })).toBeNull();
  await kryss(/33\.4 gjelder ikke/);
  await knapp('Endre');
  await skriv(tap, '2');
  await kryss(/33\.6\.2 gjelder ikke/);
  expect(felt()).toBeNull();
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          frister: [
            { dager: 14, hvis_tapt: 4, dager_maatte_forstaa: 8 },
            { dager: 5, gjelder_ikke: ['33.4', '33.6.2', '33.6.1'] },
          ],
        },
        resultat: { frister: [{ godkjent_dager: 4 }, { godkjent_dager: 5 }] },
      },
    ],
  });
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.1.hvis_tapt');
  expect(panel()).toContain('5 dagene');
  await kryss(/33\.4 gjelder ikke/);
  expect(felt()).toHaveValue('2');
  await se();
  expect(sendt[1].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          frister: [
            { hvis_tapt: 4 },
            { dager: 5, hvis_tapt: 2, gjelder_ikke: ['33.6.2', '33.6.1'] },
          ],
        },
      },
    ],
  });
  cleanup();
  const etter = skrevet(journal, 'BH', sendt[0].kommando);
  const ny = await vis(etter);
  await motVarsel();
  await motSvar();
  await begrens();
  await knapp('Endre svaret på Delfrist');
  for (const name of [/33\.4 gjelder ikke/, /33\.6\.1 gjelder ikke/, /33\.6\.2 gjelder ikke/])
    expect(screen.getByRole('checkbox', { name })).toBeChecked();
  expect(felt()).toBeNull();
  await kryss(/33\.6\.2 gjelder ikke/);
  await se();
  expect(ny.sendt[0].kommando).toMatchObject({
    type: 'revisjon',
    svar: { resultat: { frister: [{ godkjent_dager: 4 }, { godkjent_dager: 0 }] } },
  });
});

it('33.6.2 alene beholder tallet ved bytte mellom manglende, sent og rettidig svar (VS-U163)', async () => {
  const { sendt } = await vis(krav(brev));
  await kryss(/Pelingen/);
  await varsel('Ja');
  await hindret();
  await spesifisert();
  await skriv(/^Godkjente dager/, '14');
  await motSvar();
  await knapp('Endre');
  await skriv(tap, '4');
  await fireEvent.click(screen.getByRole('radio', { name: 'Svarte i tide' }));
  expect(felt()).toBeNull();
  expect(panel()).toContain('4 dager ved tap er ikke med');
  await fireEvent.click(screen.getByRole('radio', { name: 'Svarte for sent' }));
  expect(felt()).toHaveValue('4');
  await fireEvent.click(screen.getByRole('radio', { name: 'Mangler og kom uansett for sent' }));
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          mener_om_svaret: 'for_sent_og_mangler',
          frister: [{ dager: 14, hvis_tapt: 4 }],
        },
        resultat: { frister: [{ godkjent_dager: 4 }] },
      },
    ],
  });
});

it('uten hindring faller 4 ved tap ut, og avslaget gir 0 dager (RS-29 og RS-40)', async () => {
  const journal = krav();
  const { sendt } = await vis(journal);
  await motVarsel();
  await hindret();
  await spesifisert();
  await skriv(/^Godkjente dager/, '14');
  await knapp('Endre');
  await skriv(tap, '4');
  expect(panel()).toContain('4 dager ved tap');
  await hindret('Nei');
  expect(felt()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Endre' })).toBeNull();
  expect(panel()).toContain('4 dager ved tap er ikke med');
  expect(sendt).toHaveLength(0);
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: { vilkar_oppfylt: false, frister: [{ dager: 14 }] },
        resultat: { frister: [{ godkjent_dager: 0 }] },
      },
    ],
  });
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.0.hvis_tapt');
  expect(() => skrevet(journal, 'BH', sendt[0].kommando)).not.toThrow();
});

it('tomme felt ved tap gir 0. Ugyldige tall og 9 over 8 kan ikke sendes', async () => {
  const { sendt } = await vis(krav());
  await motVarsel();
  await hindret();
  await begrens();
  await skriv(/Dagene du måtte forstå/, '8');
  await skriv(/^Godkjente dager/, '14');
  await knapp('Endre');
  for (const verdi of ['-3', '2,5', 'tekst', '9']) {
    await skriv(tap, verdi);
    await se();
    expect(felt()).toHaveAttribute('aria-invalid', 'true');
    expect(sendt).toHaveLength(0);
  }
  await skriv(tap, '');
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [{ resultat: { frister: [{ godkjent_dager: 0 }] } }],
  });
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.0.hvis_tapt');
});

it('begge begrunnelsene følger valget når BH går fra tap til «ikke et svar» (VS-U95, VS-U163)', async () => {
  const to = skrevet(brev, 'BH', {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Fasaden.',
  });
  const henvisninger = foresporselsvalg((await saken(to, 'TE')).utledning!).map((k) => k.valg);
  expect(henvisninger).toHaveLength(2);
  const besvart = henvisninger.reduce(
    (j, h) =>
      skrevet(j, 'TE', {
        type: 'foresporselssvar',
        svarer_paa: [h],
        utdypning: 'Vi venter på tegningene.',
      }),
    to
  );
  const journal = krav(besvart);
  const { sendt } = await vis(journal);
  await kryss(/Pelingen/);
  await kryss(/Fasaden/);
  const ikkeSvar = () => screen.getByRole('radio', { name: /^Begrunnelsen er ikke et svar/ });
  const forklaring = tekst(ikkeSvar().closest('label'));
  expect(forklaring).toContain('begrunnelser i');
  expect(forklaring).toContain('brev 4');
  expect(forklaring).toContain('brev 5');
  await varsel('Ja');
  await hindret();
  await spesifisert();
  await skriv(/^Godkjente dager/, '14');
  await motSvar();
  await knapp('Endre');
  await skriv(tap, '4');
  await fireEvent.click(ikkeSvar());
  expect(felt()).toBeNull();
  expect(panel()).toContain('4 dager ved tap er ikke med');
  await se();
  expect(sendt[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          begrunnelse_ikke_svar: true,
          foresporsler: henvisninger,
          frister: [{ dager: 14 }],
        },
        resultat: { frister: [{ godkjent_dager: 14 }] },
      },
    ],
  });
  expect(sendt[0].kommando).not.toHaveProperty('svar.0.vurderinger.frister.0.hvis_tapt');
  expect(() => skrevet(journal, 'BH', sendt[0].kommando)).not.toThrow();
});
