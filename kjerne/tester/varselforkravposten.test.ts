/**
 * Hvilket krav som er varselet for en kravpost når posten står i flere versjoner, eller et eldre
 * krav utenfor rekken er varselet (VS-U87 punkt 22, OV-U120). `datoerVedSvar` og svarskjemaet i
 * Varden leser varselet derfra, så den rettede datoen står ved varselet og ikke ved versjonen som
 * viderefører posten (U-6 og U-7 i BF-50, #2515).
 */

import { describe, expect, it } from 'vitest';
import { kravposterI, varselhjemmel, stedetForVarselet } from '../spor/vederlag/format.ts';
import { hindrerSvaretPaaVarselet } from '../spor/vederlag/kommando.ts';
import { varseletForKravposten as valgtVarsel } from '../spor/vederlag/utledning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { varsleneIVederlaget } from '../utledning/visning.ts';
import { type Data, laast, PAABEROPELSE, sak, svar, vederlagskrav } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

function varseletForKravposten(
  u: ReturnType<Sak['u']>,
  krav: ReturnType<Sak['u']>['spor']['vederlag']['krav'][number],
  id: string
) {
  const post = kravposterI(krav).find((p) => p.id === id)!;
  const hjemmel = varselhjemmel(post);
  const varsel = hjemmel && valgtVarsel(post, hjemmel);
  if (!varsel) return undefined;
  return (
    u.spor.vederlag.krav.find((k) => k.dokument === stedetForVarselet(varsel))?.id ?? varsel.id
  );
}

const P1 = (oppgjoersform: string) => ({
  betegnelse: 'P1',
  beskrivelse: 'Riving',
  oppgjoersform,
  ...(oppgjoersform === 'tilbud' ? { beloep: 50000 } : {}),
});
const fraLoesningen = (s: Sak) => {
  const foer = s.u().spor.vederlag.gjeldendeKrav;
  const varsel = foer && kravposterI(foer)[0].varsler?.[0]?.id;
  return s.send('TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { ...P1('regningsarbeid'), ...(varsel ? { varsler: [{ hjemmel: '34.4', varsel }] } : {}) },
      ],
    },
  });
};
const kravet = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
/** Kravene som er varselet for en kravpost, i visningen av varslene. */
const iVisningen = (s: Sak) => {
  const u = s.u();
  return varsleneIVederlaget(u).flatMap((v) =>
    v.gitt === 'kravet' && v.kravpost
      ? u.spor.vederlag.krav.filter((k) => k.dokument === v.dokument).map((k) => k.id)
      : []
  );
};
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
    expect(varseletForKravposten(s.u(), k2, posten(s))).toBe(k1.id);
  });

  it('er første versjon varselet for posten i seg selv', () => {
    const { s, k1 } = medToVersjoner();
    expect(varseletForKravposten(s.u(), k1, posten(s))).toBe(k1.id);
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
    expect(varseletForKravposten(s.u(), k, posten(s))).toBeUndefined();
  });
});

/**
 * #3411: kravposten skifter mellom justerte enhetspriser og regningsarbeid. Et varsel gjelder bestemmelsen det
 * ble gitt etter, så kravposten har varselet etter bestemmelsen den har nå (VS-U96 punkt 2, 22 og 23, IV-29).
 */
describe('en kravpost som skifter oppgjørsform', () => {
  const former = {
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' },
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
          ...(varsel ? { varsler: [{ hjemmel: form, ...varsel }] } : {}),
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
      eget ? { varsel: eget } : valg === 'kravet' ? { kravet: true } : undefined
    );
    return { s, k1: k1.krav, varselet: eget ?? k1.krav.id };
  }
  const gjelderNaa = (s: Sak) => {
    const krav = s.u().spor.vederlag.gjeldendeKrav!;
    return varseletForKravposten(s.u(), krav, kravposterI(krav)[0].id);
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
      expect(varseletForKravposten(s.u(), k1, p1)).toBe(varselet);
      const varsel = valgtVarsel(kravposterI(k2)[0], til)!;
      expect(hindrerSvaretPaaVarselet(s.u(), varsel.id, 'Svaret')?.regel).toBe(
        'KRAVET_BYGGER_PAA_VARSELET'
      );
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
          : /punkt\u00a034\.3\.3 første ledd Byggherren gjør gjeldende at varselet i kravet kom for sent/
      );
      expect(brevet).not.toMatch(/varselet i brev/);
      const forrige = s.u().spor.vederlag.gjeldendeKrav!;
      const { krav: k3 } = krev(s, til, { varsel: kravposterI(forrige)[0].varsler![0].id });
      expect(innsigelseneFoer(s.u(), 'vederlag', k3.id)).toHaveLength(1);
    }
  );

  it.each(skiftene)(
    'har kravposten igjen varselet etter punkt %s når den skifter til punkt %s og tilbake',
    (fra, til) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      const andre = varsle(s, til);
      krev(s, til, { varsel: andre });
      expect(gjelderNaa(s)).toBe(andre);
      krev(s, fra, { varsel: varselet });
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
      krev(s, til, andre ? { varsel: andre } : valg === 'kravet' ? { kravet: true } : undefined);
      const rad = s.send(
        'TE',
        vederlagskrav([
          {
            betegnelse: 'P1',
            beskrivelse: 'Riving',
            ...former[fra],
            varsler: [{ hjemmel: fra, kravet: true }],
          },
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
      krev(s, fra, { kravet: true });
      expect(gjelderNaa(s), 'gjentas valget, er det nye kravet varselet').toBe(s.krav('vederlag'));
    }
  );

  it.each(skiftene)(
    'har kravposten fortsatt varselet etter punkt %s når det går en versjon med fast sum imellom',
    (fra) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      krev(s, 'fast sum');
      expect(gjelderNaa(s)).toBeUndefined();
      krev(s, fra, { varsel: varselet });
      expect(gjelderNaa(s)).toBe(varselet);
    }
  );

  it.each(skiftene)(
    'kan byggherren svare bare på varselet etter punkt %s etter svaret på kravet med punkt %s (VS-U96 punkt 33)',
    (fra) => {
      const { s, varselet } = foersteKrav(fra, 'eget varsel');
      krev(s, fra === '34.4' ? '34.3.3' : '34.4');
      s.send('BH', forSent(s));
      expect(hindrerSvaretPaaVarselet(s.u(), varselet, 'Svaret')).toBeNull();
      // Kontrollsak: P1 får oppgjørsformen tilbake, og byggherren svarer på kravet.
      krev(s, fra, { varsel: varselet });
      s.send('BH', forSent(s));
      expect(hindrerSvaretPaaVarselet(s.u(), varselet, 'Svaret')?.regel).toBe(
        'KRAVET_BYGGER_PAA_VARSELET'
      );
    }
  );

  it('er neste krav et nytt varsel når det velges uttrykkelig (VS-U146 punkt 9)', () => {
    const { s } = foersteKrav('34.4', 'eget varsel');
    const { krav: k2 } = krev(s, '34.4', { kravet: true });
    expect(gjelderNaa(s)).toBe(k2.id);
    const { krav: k3 } = krev(s, '34.4', { kravet: true });
    expect(gjelderNaa(s)).toBe(k3.id);
  });

  it('må neste versjon velge varsel igjen (VS-U146 punkt 9)', () => {
    const { s } = foersteKrav('34.4', 'eget varsel');
    const { krav: k2 } = krev(s, '34.4', { kravet: true });
    expect(s.avvist('TE', vederlagskrav([{ ...P1('regningsarbeid') }]))).toBe(
      'VARSELVALGET_MANGLER'
    );
    expect(gjelderNaa(s)).toBe(k2.id);
  });
});
