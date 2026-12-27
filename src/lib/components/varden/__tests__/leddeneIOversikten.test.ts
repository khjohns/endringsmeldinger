/**
 * Kortet «Kravet og svaret» når kravpostene har hvert sitt antall ledd og sine egne innsigelser
 * (VS-U146 punkt 9 og 12–16, VS-U158, VS-U160, VS-U164, VS-U165, OV-U152).
 */
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import KravetOgSvaret from '#lib/components/varden/KravetOgSvaret.svelte';
import { brevene, standpunktene, tilknyttetKrav } from '#lib/components/varden/lesing.ts';
import type { Kravpost } from '#kjerne/typer.ts';
import { leselinjene, VEDERLAGET } from '#lib/components/varden/tekster/index.ts';
import { lagoverskrift } from '#lib/components/varden/tekster/oversiktslag.ts';
import { kravetOgSvaret, varsleneIKravene } from '#lib/components/varden/vederlagsoversikt.ts';
import {
  fastSum,
  justert,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from '#kjerne/tester/brevsak.ts';

afterEach(cleanup);

const REGNING = { beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' };
const RIGG = {
  beskrivelse: 'Forlenget byggetid',
  saerskilt: 'rigg_og_drift',
  beloep: 200000,
  pns: '1.2',
};
const produktivitet = (post: Data): Data => ({ ...post, saerskilt: 'produktivitet' });
const FULLT = { vurdering: 'godkjent', aksepterer: true };
const FOR_SENT_3412 = { hovedkrav_varslet_i_tide: false };

function saken(krav: Data[], svar?: Record<string, Data>, hele: Data = {}, varsler: Data[] = []) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  for (const varsel of varsler) s.send('TE', { type: 'send_varsel', varsler: [varsel] });
  const ider = s
    .u()
    .journal.flatMap((x) => (x.art === 'dokument' ? x.dokument.utsagn : []))
    .map((x) => x.id);
  s.send(
    'TE',
    vederlagskrav(
      krav.map((p) => ({
        ...p,
        ...(p.varsler
          ? {
              varsler: (p.varsler as Data[]).map(({ nummer, ...v }) =>
                nummer === undefined ? v : { ...v, varsel: ider[nummer as number] }
              ),
            }
          : {}),
      }))
    )
  );
  if (svar) {
    const varslene = s.u().spor.vederlag.gjeldendeKrav!.innhold as {
      kravposter: { varsler?: { id: string }[] }[];
    };
    const p1 = svar.P1;
    if (p1?.mot_varslene)
      p1.mot_varslene = (p1.mot_varslene as number[]).map(
        (i) => varslene.kravposter[0]!.varsler![i]!.id
      );
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, svar, hele)] });
  }
  const u = s.u();
  const alle = brevene(u);
  return { u, alle, k: kravetOgSvaret(u, alle)! };
}
const vis = (x: ReturnType<typeof saken>) => render(KravetOgSvaret, x);
const raden = (tema: RegExp | string) =>
  screen.getByText(tema, { selector: 'dt' }).parentElement!.textContent!.replace(/\s+/g, ' ');

describe('leddene i «Kravet og svaret»', () => {
  it('en kravpost innsigelsen etter punkt 34.1.2 ikke gjelder, er med i summen i alle leddene (VS-U165)', () => {
    const x = saken(
      [fastSum('Peling', 125000), fastSum('Spunt', 50000)],
      {
        P1: {
          vurdering: 'delvis',
          godkjent_beloep: 100000,
          aksepterer: true,
          hvis_for_sent: 20000,
        },
        P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' },
      },
      FOR_SENT_3412
    );
    // 20 000 + 50 000 hvis innsigelsen fører frem, og 100 000 + 50 000 hvis den ikke gjør det.
    expect(x.k.lagene.map((l) => l.beloep)).toEqual([70000, 150000]);
    // Tabellen i brevet har summen hvis innsigelsene fører frem.
    expect(x.k.tabell!.at(-1)!.at(-1)).toBe('70\u00a0000\u00a0kr');
    vis(x);
    expect(raden(/^Varselet etter/)).toContain('Innsigelsen gjelder ikke P2');
  });

  it('det som står igjen for en kravpost uten beløp, står i det første leddet (VS-U164)', () => {
    const x = saken(
      [fastSum('Peling', 125000), REGNING],
      {
        P1: FULLT,
        P2: { aksepterer: true, varslet_i_tide: true, staar_igjen: 'Rivingen i akse C' },
      },
      FOR_SENT_3412
    );
    expect(x.k.lagene.map((l) => l.staarIgjen.map((s) => [s.post.post, s.tekst]))).toEqual([
      [['P2', 'Rivingen i akse C']],
      [],
    ]);
    vis(x);
    expect(
      screen.getByText('Dette står igjen for P2 hvis innsigelsen fører frem: Rivingen i akse C')
    ).toBeTruthy();
  });

  it('avslår byggherren justeringen, står avslaget før innsigelsene etter punkt 34.1.3 og 34.3.3, og et ledd uten noe nytt vises ikke (VS-U158, VS-U160)', () => {
    const x = saken([produktivitet(justert('Armering')), fastSum('Spunt', 50000)], {
      P1: {
        aksepterer: true,
        godtar_justering: false,
        varslet_i_tide: false,
        saerskilt_varslet_i_tide: false,
      },
      P2: FULLT,
    });
    expect(
      x.k.lagene.map((l) =>
        l.standpunkter.map(({ standpunkt: s }) => ('hjemmel' in s ? s.hjemmel : s.art))
      )
    ).toEqual([['34.3.2', '34.1.3'], ['34.3.3']]);
    vis(x);
    const radene = screen.getAllByText(/^(Justering|Varselet etter)/, { selector: 'dt' });
    expect(radene.map((dt) => /34\.\d\.\d/.exec(dt.textContent!)?.[0])).toEqual([
      '34.3.2',
      '34.1.3',
      '34.3.3',
    ]);
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).toContain(
      'Hvis avslaget på justeringen av enhetsprisene ikke fører frem'
    );
  });

  it('rigg og drift står med beløpet i hvert ledd og uten oppgjørsform (VS-U165, OV-U89 punkt 17)', () => {
    const x = saken(
      [RIGG],
      {
        P1: {
          vurdering: 'godkjent',
          saerskilt_varslet_i_tide: false,
          begrenset_beloep: 120000,
          hvis_for_sent: 40000,
        },
      },
      FOR_SENT_3412
    );
    expect(x.k.lagene.map((l) => l.beloep)).toEqual([40000, 120000, 200000]);
    vis(x);
    const rad = screen.getByRole('rowheader', { name: /^P1 Forlenget byggetid/ });
    expect(rad).toHaveTextContent('Rigg og drift i forlenget byggetid');
    expect(rad).not.toHaveTextContent(/fast sum|pkt\./);
    expect(raden(/^Varselet etter pkt\.\s34\.1\.3/)).toContain(
      'Begrenset til 120\u00a0000\u00a0kr'.replace(/\s/g, ' ')
    );
  });
});

describe('innsigelsene i «Kravet og svaret»', () => {
  it.each([
    ['for_sent', 'For sent'],
    ['mangler', 'Mangler'],
    ['for_sent_og_mangler', 'Mangler og uansett kom for sent'],
  ])('byggherren mener %s: raden sier «%s» (VS-U146 punkt 14)', (mener, tekst) => {
    vis(
      saken(
        [fastSum('Peling', 125000)],
        { P1: FULLT },
        { ...FOR_SENT_3412, mener_om_varselet: mener }
      )
    );
    const dt = screen.getByText(/^Varselet etter pkt\.\s34\.1\.2/, { selector: 'dt' });
    expect(within(dt.parentElement!).getByText(tekst, { selector: 'strong' })).toBeTruthy();
    // Et varsel som mangler, står ikke i noe brev.
    expect(/brev \d/.test(dt.textContent!.replace(/\s/g, ' '))).toBe(mener !== 'mangler');
  });

  it('innsigelsen etter punkt 34.4 har ikke noe ledd og står for seg med kravposten (KA-U64)', () => {
    const x = saken([REGNING, fastSum('Spunt', 50000)], {
      P1: { aksepterer: true, varslet_i_tide: false },
      P2: FULLT,
    });
    expect(x.k.lagene).toHaveLength(1);
    const { container } = vis(x);
    expect(container.querySelector('.uten-lag')!.textContent!.replace(/\s/g, ' ')).toBe(
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet med P1 ble igangsatt (punkt 34.4).'
    );
  });

  it('uten en innsigelse etter punkt 34.4 sier kortet ikke noe om den (kontrollsak, VS-U146 punkt 16)', () => {
    const { container } = vis(saken([REGNING], { P1: { aksepterer: true, varslet_i_tide: true } }));
    expect(container.querySelector('.uten-lag')).toBeNull();
  });

  const TO_VARSLER = [
    { hjemmel: '34.3.3', arbeid: 'Tele i grunnen' },
    { hjemmel: '34.3.3', arbeid: 'Endret rekkefølge' },
  ];
  const MED_BEGGE = {
    ...justert('Graving'),
    varsler: [
      { hjemmel: '34.3.3', nummer: 0 },
      { hjemmel: '34.3.3', nummer: 1 },
    ],
  };
  const innsigelsen = (mot: number[]) => ({
    P1: { aksepterer: true, godtar_justering: true, varslet_i_tide: false, mot_varslene: mot },
  });

  it('gjelder innsigelsen bare ett av varslene, sier raden hvilket (VS-U146 punkt 15)', () => {
    vis(saken([MED_BEGGE], innsigelsen([1]), {}, TO_VARSLER));
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).toContain(
      'Innsigelsen gjelder bare varselet om «Endret rekkefølge»'
    );
  });

  it('gjelder innsigelsen begge varslene, sier raden ikke hvilket (kontrollsak)', () => {
    vis(saken([MED_BEGGE], innsigelsen([0, 1]), {}, TO_VARSLER));
    expect(raden(/^Varselet etter pkt\.\s34\.3\.3/)).not.toContain('gjelder bare');
  });
});

describe('vilkåret når innsigelsen gjelder én kravpost', () => {
  it('summen i «Tilknyttede krav» har vilkåret for leddet (LV-U85 punkt 2 og 8)', () => {
    const { u } = saken([produktivitet(fastSum('Armering', 40000)), fastSum('Spunt', 50000)], {
      P1: { ...FULLT, saerskilt_varslet_i_tide: false, begrenset_beloep: 10000 },
      P2: FULLT,
    });
    expect(tilknyttetKrav(u, 'vederlag').svaret!.lagene.map((l) => [l.tall, l.vilkaar])).toEqual([
      [60000, []],
      [90000, [{ art: 'varsel', hjemmel: '34.1.3' }]],
    ]);
  });

  it('avslaget på justeringen er overskriften når kravet bare har den kravposten (VS-U158)', () => {
    const { k } = saken([justert('Graving')], {
      P1: { aksepterer: true, godtar_justering: false, varslet_i_tide: false },
    });
    expect(lagoverskrift(k.lagene[1]!).replace(/\s/g, ' ')).toBe(
      'Hvis avslaget på justeringen av enhetsprisene ikke fører frem'
    );
  });
});

describe('varslene i kravet', () => {
  it('kravet er varselet etter bestemmelsene der kravposten bygger på kravet selv (VS-U146 punkt 9)', () => {
    const { u, alle } = saken([produktivitet(fastSum('Armering', 40000)), REGNING]);
    expect([...varsleneIKravene(u, alle).values()]).toEqual([['34.1.3', '34.4']]);
  });

  it('bygger kravposten på et varsel i et tidligere brev, er kravet ikke varselet, og lista har brevet (VS-U146 punkt 9)', () => {
    const x = saken([{ ...REGNING, varsler: [{ hjemmel: '34.4', nummer: 0 }] }], undefined, {}, [
      { hjemmel: '34.4', arbeid: 'Riving' },
    ]);
    expect(varsleneIKravene(x.u, x.alle).size).toBe(0);
    vis(x);
    expect(raden('Varsel før arbeidet')).toContain('Brev 2');
  });
});

describe('leselinjene for kravposten', () => {
  const linjene = (krav: Data[], P1: Data) => {
    const { u } = saken(krav, { P1 });
    const krevd = u.spor.vederlag.gjeldendeKrav!.innhold as { kravposter: Kravpost[] };
    return leselinjene(
      standpunktene(u.spor.vederlag.gjeldendeSvar!, u),
      krevd.kravposter[0]!,
      VEDERLAGET.lagetVilkaar
    ).map((x) => x.replace(/\s/g, ' '));
  };

  it('har innsigelsen etter punkt 34.1.3 med beløpet, foran vilkåret og beløpet hvis den ikke fører frem (VS-U165)', () => {
    expect(
      linjene([produktivitet(fastSum('Armering', 40000))], {
        ...FULLT,
        saerskilt_varslet_i_tide: false,
        saerskilt_mener_om_varselet: 'mangler',
        begrenset_beloep: 10000,
      })
    ).toEqual([
      'Gjør gjeldende at varselet etter punkt 34.1.3 mangler. Godkjenner 10 000 kr hvis innsigelsen fører frem',
      'Hvis innsigelsen om at varselet etter punkt 34.1.3 mangler ikke fører frem',
      'Godkjenner fast sum',
      'Hele beløpet på 40 000 kr godkjent',
    ]);
  });

  it('skiller justerte enhetspriser fra kontraktens', () => {
    const regning = (justerte: boolean) =>
      linjene([REGNING], {
        aksepterer: false,
        oensket_oppgjoersform: 'enhetspriser',
        varslet_i_tide: true,
        ...(justerte ? { oensket_justert: true } : {}),
      })[0];
    expect(regning(true)).toBe('Mener justerte enhetspriser');
    expect(regning(false)).toBe('Mener enhetspriser');
  });
});
