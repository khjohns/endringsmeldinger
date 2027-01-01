/** Hvilke kravposter byggherren tar stilling til varselet for, og hva brevet sier (VS-U184 og VS-U167). */
import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  PAABEROPELSE,
  sak,
  svar as enkeltsvar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

const INGEN = 'Byggherren har ingen innsigelse mot varselet.';
const fast = { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 100000 };
const produktivitet = { ...fast, beskrivelse: 'Produktivitet', saerskilt: 'produktivitet' };
const enhetspriser = { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' };
const justert = { ...enhetspriser, justert: true, enhetspris: '100 kr per enhet' };

/**
 * P1 krever justeringen etter `hjemmel`, og P2 er en vanlig kravpost. Byggherren har hatt
 * innsigelsen mot varselet for P1.
 */
const TILFELLENE = [
  {
    hjemmel: '34.1.3',
    krever: produktivitet,
    vanlig: fast,
    felt: 'saerskilt_varslet_i_tide',
    svaret: { aksepterer: true, vurdering: 'godkjent' },
    forSent: { saerskilt_varslet_i_tide: false, begrenset_beloep: 20000 },
  },
  {
    hjemmel: '34.3.3',
    krever: justert,
    vanlig: enhetspriser,
    felt: 'varslet_i_tide',
    svaret: { aksepterer: true },
    forSent: { varslet_i_tide: false, godtar_justering: true },
  },
] as const;
type Tilfellet = (typeof TILFELLENE)[number];

/** Brevteksten i svaret, som kjernen må godta. */
function brevet(s: ReturnType<typeof sak>, kommando: Data): string {
  expect(s.avvist('BH', kommando)).toBeNull();
  return s.vis('BH', kommando)!.join(' ').replace(/\s+/g, ' ');
}

function etterInnsigelsen({ krever, vanlig, svaret, forSent }: Tilfellet) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([krever, vanlig]));
  const poster = (p1: Data, p2: Data) => ({
    P1: { ...svaret, ...p1 },
    P2: { ...svaret, ...p2 },
  });
  const svar = (p1: Data, p2: Data = {}): Data => {
    const innhold = vederlagssvar(s, poster(p1, p2));
    const foer = s.u().spor.vederlag.gjeldendeSvar;
    return foer
      ? { type: 'revisjon', erstatter: foer.id, svar: innhold }
      : { type: 'brev', svar: [innhold] };
  };
  const utkast = (p1: Data, p2: Data = {}) =>
    vederlagsutkastet(
      vederlagssvar(s, poster(p1, p2)) as Parameters<typeof vederlagsutkastet>[0],
      s.u(),
      KJERNE.regler
    );
  s.send('BH', svar(forSent));
  const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => p.id);
  const teksten = (kommando: Data) => brevet(s, kommando);
  return { s, svar, utkast, teksten, p1: p1!, p2: p2! };
}
const iTide = ({ hjemmel, felt }: Tilfellet): Data => ({
  [felt]: true,
  ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}),
});
const antall = (tekst: string) => tekst.split(INGEN).length - 1;

describe.each(TILFELLENE)('varselet etter punkt $hjemmel', (t) => {
  it('byggherren må ta stilling for P1, som krever justeringen, og ikke for P2 (VS-U184)', () => {
    const { s, svar, utkast, p1, p2 } = etterInnsigelsen(t);
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(utkast({}).ubesvart).toContainEqual({ spoersmaal: t.felt, gjelder: p1 });
    const { ubesvart, valgfri } = utkast(iTide(t));
    expect(ubesvart).toEqual([]);
    expect(valgfri).toContainEqual({ spoersmaal: t.felt, gjelder: p2 });
    expect(s.avvist('BH', svar(iTide(t)))).toBeNull();
  });

  it.each([
    ['ikke svarer', false],
    ['svarer «ingen innsigelse»', true],
  ])(
    'brevet sier ingenting om et varsel for P2 når byggherren %s for den (VS-U184)',
    (_, svarer) => {
      const { s, svar, utkast, teksten, p1, p2 } = etterInnsigelsen(t);
      const p2svar = svarer ? { [t.felt]: true } : {};
      expect(antall(teksten(svar(iTide(t), p2svar)))).toBe(1);
      const iBrevet = utkast(iTide(t), p2svar)
        .standpunkter.filter((x) => x.art === 'rettidighet' && x.hjemmel === t.hjemmel && x.besvart)
        .map((x) => [x.gjelder, x.iBrevet]);
      expect(iBrevet).toEqual([[p1, true], ...(svarer ? [[p2, false]] : [])]);
      s.send('BH', svar(iTide(t), p2svar));
      expect(s.u().forstaatt).toBe(true);
    }
  );

  it('byggherren kan fortsatt gjøre innsigelsen gjeldende for P2, og brevet sier det (VS-U167)', () => {
    const { s, svar, teksten, p2 } = etterInnsigelsen(t);
    // P2 har ingen justering å ta stilling til.
    const innsigelsen: Data = { ...t.forSent, godtar_justering: undefined };
    const forSentForP2 = svar(iTide(t), innsigelsen);
    expect(teksten(svar(iTide(t)))).not.toMatch(/kom for sent/);
    expect(teksten(forSentForP2)).toMatch(/kom for sent/);
    s.send('BH', forSentForP2);
    expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({ hjemmel: t.hjemmel, gjelder: p2, iTide: false })
    );
  });
});

it('etter punkt 34.4 tar byggherren stilling for hver kravpost med regningsarbeid (VS-U178 og VS-U179)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const regning = { oppgjoersform: 'regningsarbeid' };
  s.send(
    'TE',
    vederlagskrav([
      { beskrivelse: 'Rigging', ...regning },
      { beskrivelse: 'Riving', ...regning },
    ])
  );
  const svar = (p1: Data, p2: Data) =>
    vederlagssvar(s, { P1: { aksepterer: true, ...p1 }, P2: { aksepterer: true, ...p2 } });
  s.send('BH', { type: 'brev', svar: [svar({ varslet_i_tide: false }, { varslet_i_tide: true })] });
  const { id: erstatter } = s.u().spor.vederlag.gjeldendeSvar!;
  const revisjon = (p2: Data) => ({
    type: 'revisjon',
    erstatter,
    svar: svar({ varslet_i_tide: true }, p2),
  });
  expect(s.avvist('BH', revisjon({}))).toBe('UGYLDIG_VURDERING');
  const tekst = brevet(s, revisjon({ varslet_i_tide: true }));
  expect(antall(tekst)).toBe(2);
});

it.each(TILFELLENE)(
  'en vanlig kravpost som viser til et varsel etter punkt $hjemmel, må ha et svar (VS-U184)',
  ({ hjemmel, vanlig, felt, svaret }) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const rad = s.send('TE', {
      type: 'send_varsel',
      varsler: [
        hjemmel === '34.1.3'
          ? { hjemmel, gjelder: 'Forstyrrelser', utgifter: 'produktivitet' }
          : { hjemmel, arbeid: 'Graving' },
      ],
    });
    const varsel = (rad.data.utsagn as Data[])[0]!.id as string;
    s.send('BH', {
      type: 'brev',
      svar: [
        enkeltsvar(
          'vederlag',
          varsel,
          { varslet_i_tide: false, ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}) },
          {},
          null
        ),
      ],
    });
    s.send('TE', vederlagskrav([{ ...vanlig, varsler: [{ hjemmel, varsel }] }, vanlig]));
    const svar = (p1: Data) => ({
      type: 'brev',
      svar: [vederlagssvar(s, { P1: { ...svaret, ...p1 }, P2: { ...svaret } })],
    });
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(antall(brevet(s, svar({ [felt]: true })))).toBe(1);
  }
);
