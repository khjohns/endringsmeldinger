/**
 * Hvilket krav som er varselet for en kravpost når posten står i flere versjoner, eller et eldre
 * krav utenfor rekken er varselet (VS-U87 punkt 22, OV-U120). `datoerVedSvar` og svarskjemaet i
 * Varden leser varselet derfra, så den rettede datoen står ved varselet og ikke ved versjonen som
 * viderefører posten (U-6 og U-7 i BF-50, #2515).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { hindrerSvaretPaaVarselet, kravposteneSomVarsler } from '../spor/vederlag/kommando.ts';
import { varseletForKravposten } from '../spor/vederlag/utledning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, laast, PAABEROPELSE, sak, svar, vederlagskrav } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const P1 = (oppgjoersform: string) => ({
  betegnelse: 'P1',
  beskrivelse: 'Riving',
  oppgjoersform,
  ...(oppgjoersform === 'tilbud' ? { beloep: 50000 } : {}),
});
const lagtTil = (sendt: string, oppgjoersform: string) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [P1(oppgjoersform)] },
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
});
const fraLoesningen = (s: Sak) =>
  s.send('TE', { type: 'krav', spor: 'vederlag', innhold: { kravposter: [P1('regningsarbeid')] } });
const kravet = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
const rett = (s: Sak, gjelder: string, dato: string) =>
  s.send('TE', { type: 'retting', gjelder, dato });
/** Kravene som er varselet for en kravpost, i visningen av varslene. */
const iVisningen = (s: Sak) =>
  varsleneIVederlaget(s.u()).flatMap((v) => (v.gitt === 'kravet' && v.kravpost ? [v.id] : []));
const posten = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id;

describe('en kravpost som står i flere versjoner i rekken (VS-U87 punkt 22)', () => {
  function medToVersjoner() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    fraLoesningen(s);
    const [k1] = s.u().spor.vederlag.krav;
    fraLoesningen(s);
    const [, k2] = s.u().spor.vederlag.krav;
    return { s, k1, k2 };
  }

  it('er første versjon varselet for posten i den neste, så en retting av den leses ved varselet', () => {
    const { s, k1, k2 } = medToVersjoner();
    expect(varseletForKravposten(sakenNaa(s.u()), k2, posten(s))).toBe(k1.id);
  });

  it('er første versjon varselet for posten i seg selv', () => {
    const { s, k1 } = medToVersjoner();
    expect(varseletForKravposten(sakenNaa(s.u()), k1, posten(s))).toBe(k1.id);
  });

  it('kontrollsak: en post uten varselhjemmel har ikke noe varsel', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [P1('tilbud')] },
    });
    const k = s.u().spor.vederlag.gjeldendeKrav!;
    expect(varseletForKravposten(sakenNaa(s.u()), k, posten(s))).toBeUndefined();
  });
});

describe('et krav utenfor rekken er varselet for posten (OV-U120)', () => {
  function medEldreKrav() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', 'tilbud'));
    const eldre = kravet(s.send('TE', lagtTil('2026-09-26', 'regningsarbeid')));
    fraLoesningen(s);
    return { s, eldre };
  }

  it('er det eldre kravet varselet for posten i versjonen i rekken', () => {
    const { s, eldre } = medEldreKrav();
    expect(
      varseletForKravposten(sakenNaa(s.u()), s.u().spor.vederlag.gjeldendeKrav!, posten(s))
    ).toBe(eldre);
  });

  it('er det fortsatt varselet når det rettes, så lenge det ikke rettes til etter et annet krav', () => {
    const { s, eldre } = medEldreKrav();
    rett(s, eldre, '2026-09-27');
    expect(
      varseletForKravposten(sakenNaa(s.u()), s.u().spor.vederlag.gjeldendeKrav!, posten(s))
    ).toBe(eldre);
  });
});

/**
 * #3411: kravposten skifter mellom justerte enhetspriser og regningsarbeid. Et varsel gjelder bestemmelsen det
 * ble gitt etter, så kravposten har varselet etter bestemmelsen den har nå (VS-U96 punkt 2, 22 og 23, IV-29).
 */
describe('en kravpost som skifter oppgjørsform', () => {
  const former = {
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
    '34.4': { oppgjoersform: 'regningsarbeid' },
    'fast sum': { oppgjoersform: 'tilbud', beloep: 50000 },
  } as const;
  type Form = keyof typeof former;
  type Valg = 'eget varsel' | 'kravet' | 'ikke valgt';

  /** Kravet med P1 i oppgjørsformen, med varselet når det er `valg`. Gir kravversjonen og ID-en til P1. */
  function krev(s: Sak, form: Form, varsel?: Data) {
    s.send(
      'TE',
      vederlagskrav([
        {
          betegnelse: 'P1',
          beskrivelse: 'Riving',
          ...former[form],
          ...(varsel ? { varsel } : {}),
        },
      ])
    );
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    return { krav, p1: kravposterI(krav)[0].id };
  }
  function varsle(s: Sak, hjemmel: '34.3.3' | '34.4') {
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Riving' }] });
    return s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
  }
  /** Varselet i det første kravet, der P1 har `form`. */
  function foersteKrav(form: '34.3.3' | '34.4', valg: Valg) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const eget = valg === 'eget varsel' ? varsle(s, form) : undefined;
    const k1 = krev(
      s,
      form,
      eget ? { art: 'gitt', varsel: eget } : valg === 'kravet' ? { art: 'kravet' } : undefined
    );
    return { s, k1: k1.krav, varselet: eget ?? k1.krav.id };
  }
  const gjelderNaa = (s: Sak) => {
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    return varseletForKravposten(sakenNaa(s.u()), krav, kravposterI(krav)[0].id);
  };
  const forSent = (s: Sak, bareVarselet = false) => {
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    const [p] = kravposterI(krav);
    const justering = p.oppgjoersform === 'enhetspriser' ? { godtar_justering: true } : {};
    const post = { gjelder: p.id, varslet_i_tide: false, ...justering };
    const svaret = bareVarselet
      ? { ...svar('vederlag', krav.id, { kravposter: [post] }, {}, null), bare_varselet: true }
      : svar(
          'vederlag',
          krav.id,
          { kravposter: [{ ...post, aksepterer: true }] },
          {
            resultat: p.oppgjoersform === 'enhetspriser' ? 'delvis_godkjent' : 'godkjent',
            godkjent_beloep: 0,
          },
          null
        );
    return { type: 'brev', svar: [svaret] };
  };

  const skiftene = [
    ['34.3.3', '34.4'],
    ['34.4', '34.3.3'],
  ] as const;
  const valgene: Valg[] = ['eget varsel', 'kravet', 'ikke valgt'];
  const tilfellene = skiftene.flatMap(([fra, til]) => valgene.map((valg) => ({ fra, til, valg })));

  it.each(tilfellene)(
    'er det nye kravet varselet etter punkt $til når varselet etter punkt $fra var «$valg»',
    ({ fra, til, valg }) => {
      const { s, k1, varselet } = foersteKrav(fra, valg);
      expect(gjelderNaa(s)).toBe(varselet);
      const { krav: k2, p1 } = krev(s, til);
      expect(gjelderNaa(s)).toBe(k2.id);
      expect(varseletForKravposten(sakenNaa(s.u()), k1, p1)).toBe(varselet);
      expect(kravposteneSomVarsler(s.u(), k2.id)).toEqual([{ id: p1, hjemmel: til }]);
    }
  );

  it.each(tilfellene)(
    'viser byggherrens innsigelse etter punkt $til ikke til varselet etter punkt $fra som var «$valg»',
    ({ fra, til, valg }) => {
      const { s } = foersteKrav(fra, valg);
      krev(s, til);
      const brevet = laast(s.send('BH', forSent(s))).join('\n');
      expect(brevet).toMatch(
        til === '34.4'
          ? /Varsel før oppstart punkt\u00a034\.4 Byggherren gjør gjeldende at totalentreprenøren ikke/
          : /punkt\u00a034\.3\.3 første ledd Byggherren gjør gjeldende at varselet kom for sent/
      );
      expect(brevet).not.toMatch(/varselet i brev/);
      const { krav: k3 } = krev(s, til);
      expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag', k3.id)).toHaveLength(1);
    }
  );

  it.each(skiftene)(
    'har kravposten igjen varselet etter punkt %s når den skifter til punkt %s og tilbake',
    (fra, til) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      const andre = varsle(s, til);
      krev(s, til, { art: 'gitt', varsel: andre });
      expect(gjelderNaa(s)).toBe(andre);
      krev(s, fra);
      expect(gjelderNaa(s)).toBe(varselet);
    }
  );

  /** Hva kravposten sier om varselet i versjonen imellom, der den har den andre bestemmelsen. */
  const imellom: Valg[] = ['eget varsel', 'kravet', 'ikke valgt'];
  it.each(
    skiftene.flatMap(([fra, til]) =>
      (['eget varsel', 'kravet'] as const).flatMap((foerst) =>
        imellom.map((valg) => ({ fra, til, foerst, valg }))
      )
    )
  )(
    'er det nye kravet varselet etter punkt $fra når totalentreprenøren velger det etter en versjon med punkt $til («$foerst», så «$valg», #3411)',
    ({ fra, til, foerst, valg }) => {
      const { s } = foersteKrav(fra, foerst);
      const andre = valg === 'eget varsel' ? varsle(s, til) : undefined;
      krev(
        s,
        til,
        andre ? { art: 'gitt', varsel: andre } : valg === 'kravet' ? { art: 'kravet' } : undefined
      );
      const rad = s.send(
        'TE',
        vederlagskrav([
          { betegnelse: 'P1', beskrivelse: 'Riving', ...former[fra], varsel: { art: 'kravet' } },
        ])
      );
      const k3 = kravet(rad);
      expect(gjelderNaa(s)).toBe(k3);
      expect(laast(rad).join(' ')).toMatch(
        fra === '34.4'
          ? /Totalentreprenøren varsler at arbeidet i P1 utføres som regningsarbeid/
          : /Totalentreprenøren varsler krav om justering av enhetsprisene for P1/
      );
      expect(iVisningen(s)).toContain(k3);
      krev(s, fra, { art: 'kravet' });
      expect(gjelderNaa(s), 'gjentas valget, er det første av de to kravene varselet').toBe(k3);
    }
  );

  it.each(skiftene)(
    'har kravposten fortsatt varselet etter punkt %s når det går en versjon med fast sum imellom',
    (fra) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      krev(s, 'fast sum');
      expect(gjelderNaa(s)).toBeUndefined();
      krev(s, fra);
      expect(gjelderNaa(s)).toBe(varselet);
    }
  );

  it.each(skiftene)(
    'kan byggherren svare bare på varselet etter punkt %s etter svaret på kravet med punkt %s (VS-U96 punkt 33)',
    (fra) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      krev(s, fra === '34.4' ? '34.3.3' : '34.4');
      s.send('BH', forSent(s));
      expect(hindrerSvaretPaaVarselet(sakenNaa(s.u()), varselet, 'Svaret')).toBeNull();
      // Kontrollsak: P1 får oppgjørsformen tilbake, og byggherren svarer på kravet.
      krev(s, fra);
      s.send('BH', forSent(s));
      expect(hindrerSvaretPaaVarselet(sakenNaa(s.u()), varselet, 'Svaret')?.regel).toBe(
        'KRAVET_ER_BESVART'
      );
    }
  );

  it('er kravet som rettet valget, varselet også når neste versjon sier det på nytt (VS-U96 punkt 23)', () => {
    const { s } = foersteKrav('34.4', 'eget varsel');
    const { krav: k2 } = krev(s, '34.4', { art: 'kravet' });
    expect(gjelderNaa(s)).toBe(k2.id);
    krev(s, '34.4', { art: 'kravet' });
    expect(gjelderNaa(s)).toBe(k2.id);
  });

  it('er kravet som rettet valget, varselet også når neste versjon ikke sier noe om varselet (VS-U96 punkt 23)', () => {
    const { s } = foersteKrav('34.4', 'eget varsel');
    const { krav: k2 } = krev(s, '34.4', { art: 'kravet' });
    krev(s, '34.4');
    expect(gjelderNaa(s)).toBe(k2.id);
  });

  it('står valget om at kravet er varselet, når et eldre krav med P1 legges til (VS-U96 punkt 22 og 23, OV-U120 vilkår 3)', () => {
    const { s } = foersteKrav('34.4', 'eget varsel');
    const { krav: k2, p1 } = krev(s, '34.4', { art: 'kravet' });
    s.send('TE', lagtTil('2026-09-26', 'regningsarbeid'));
    expect(gjelderNaa(s)).toBe(k2.id);
    expect(kravposteneSomVarsler(s.u(), k2.id)).toEqual([{ id: p1, hjemmel: '34.4' }]);
    expect(iVisningen(s)).toContain(k2.id);
  });

  it('er et eldre krav varselet etter punkt 34.4 når P1 har vist til et varsel etter punkt 34.3.3 (VS-U96 punkt 2, OV-U120 vilkår 3, #3411)', () => {
    const { s, k1, varselet } = foersteKrav('34.3.3', 'eget varsel');
    const { krav: k2 } = krev(s, '34.4');
    expect(gjelderNaa(s)).toBe(k2.id);
    const eldre = kravet(s.send('TE', lagtTil('2026-09-26', 'regningsarbeid')));
    expect(gjelderNaa(s)).toBe(eldre);
    expect(iVisningen(s)).toEqual([eldre]);
    expect(varseletForKravposten(sakenNaa(s.u()), k1, posten(s))).toBe(varselet);
  });

  it('er et eldre krav ikke varselet når en senere kravversjon viser til et varsel etter samme bestemmelse (OV-U120 vilkår 3)', () => {
    const { s, k1 } = foersteKrav('34.4', 'kravet');
    const varsel = varsle(s, '34.4');
    krev(s, '34.4', { art: 'gitt', varsel });
    const eldre = kravet(s.send('TE', lagtTil('2026-09-26', 'regningsarbeid')));
    expect(varseletForKravposten(sakenNaa(s.u()), k1, posten(s))).toBe(k1.id);
    expect(gjelderNaa(s)).toBe(varsel);
    expect(iVisningen(s)).not.toContain(eldre);
  });

  /** K1 viser til et varsel for P1, og K2 har P1 uten valg. Kravene er lagt til. */
  function medToKravLagtTil() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Riving' }],
      sendt: '2026-09-25',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    const varsel = s.u().spor.vederlag.kravpostvarsler[0].id;
    const foerste = lagtTil('2026-09-26', 'regningsarbeid');
    const medVarselet = { ...P1('regningsarbeid'), varsel: { art: 'gitt', varsel } };
    const k1 = kravet(s.send('TE', { ...foerste, innhold: { kravposter: [medVarselet] } }));
    const k2 = kravet(s.send('TE', lagtTil('2026-09-28', 'regningsarbeid')));
    return { s, varsel, k1, k2 };
  }

  it('leser brevet for det nye kravet den samme forrige versjonen som saken når en dato er rettet (VS-U96 punkt 23, VS-U115)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const med = (sendt: string, post: Data) =>
      kravet(
        s.send('TE', {
          ...lagtTil(sendt, 'regningsarbeid'),
          innhold: { kravposter: [{ ...P1('regningsarbeid'), ...post }] },
        })
      );
    const valgt = { varsel: { art: 'kravet' } };
    const k1 = med('2026-09-26', valgt);
    med('2026-09-28', former['34.3.3']);
    rett(s, k1, '2026-09-30');
    const nyttKrav = () => {
      const rad = s.send(
        'TE',
        vederlagskrav([{ betegnelse: 'P1', beskrivelse: 'Riving', ...former['34.4'], ...valgt }])
      );
      return { id: kravet(rad), brevet: laast(rad).join(' ') };
    };
    const { id, brevet } = nyttKrav();
    expect(gjelderNaa(s), 'valget gjentar valget i K1').toBe(k1);
    expect(brevet).not.toContain('varsler at arbeidet i P1 utføres som regningsarbeid');
    // Kontrollsak: rettes K1 tilbake, er K2 den forrige versjonen, og det nye kravet er varselet.
    rett(s, k1, '2026-09-26');
    expect(gjelderNaa(s)).toBe(id);
  });

  it('åpner ikke en retting av datoen tidsrommet for svaret på varselet igjen (VS-U96 punkt 33, VS-U137 punkt 13)', () => {
    const { s, varsel, k1, k2 } = medToKravLagtTil();
    const hindret = () => hindrerSvaretPaaVarselet(sakenNaa(s.u()), varsel, 'Svaret')?.regel;
    expect(hindret(), 'kontrollsak: før svaret på kravet').toBeUndefined();
    s.send('BH', forSent(s));
    expect(hindret()).toBe('KRAVET_ER_BESVART');
    rett(s, k1, '2026-09-30');
    expect(gjelderNaa(s), 'Forutsetning: K2 er nå selv varselet').toBe(k2);
    expect(hindret()).toBe('KRAVET_ER_BESVART');
  });

  it('er den første kravversjonen etter rettingen av datoen varselet i den, og den som viser til et varsel, har det varselet (VS-U115)', () => {
    const { s, varsel, k1, k2 } = medToKravLagtTil();
    expect(gjelderNaa(s)).toBe(varsel);
    rett(s, k1, '2026-09-30');
    const kravversjonen = (id: string) => s.u().spor.vederlag.krav.find((k) => k.id === id)!;
    const varseletFor = (id: string) =>
      varseletForKravposten(sakenNaa(s.u()), kravversjonen(id), posten(s));
    expect([k1, k2].map(varseletFor)).toEqual([varsel, k2]);
    expect(iVisningen(s)).toEqual([k2]);
  });
});
