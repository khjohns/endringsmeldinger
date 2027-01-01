/** GR-U34 nr. 11 og 14, VS-U168. Skjemaet og brevet har samme vilkår om forholdet (#3706). */
import { describe, expect, it } from 'vitest';
import { forholdetISvarbrevet } from '../kommandoer/nyttelast.ts';
import { fristskjema } from '../spor/frist/kommando.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import type { Kravspor } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  medFristen,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import {
  DELVIS,
  FAST,
  forhold,
  godta,
  nyPaaberopelseEtterInnsigelsen,
  paaberopt,
  postene,
  tekst,
  type Sak,
} from './omleggingsforloep.ts';

function medInnsigelsen() {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  s.send('TE', FRISTKRAV);
  forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
  return s;
}
function medGodtattInnsigelse() {
  const s = medInnsigelsen();
  godta(s, 'forhold');
  s.send('TE', vederlagskrav([FAST]));
  s.send('TE', FRISTKRAV);
  return s;
}

const utkastet = (s: Sak, spor: Kravspor) =>
  (spor === 'frist'
    ? svar('frist', s.krav('frist'), medFristen(FRIST_FULLT[0]), FRIST_FULLT[1])
    : vederlagssvar(s, { [postene(s)[0]!.betegnelse]: DELVIS })) as unknown as Svarutkast;

const grunneneISkjemaet = (utkast: Svarutkast, s: Sak) => {
  const { standpunkter } =
    utkast.spor === 'frist'
      ? fristskjema(utkast, s.u())
      : vederlagsutkastet(utkast, s.u(), KJERNE.regler);
  const tallet = standpunkter.find((x) => x.art === (utkast.spor === 'frist' ? 'dager' : 'beloep'));
  return tallet!.forutsetninger.flatMap((f) => ('grunn' in f ? [f.grunn] : []));
};

function send(s: Sak, utkast: Svarutkast) {
  const forrige = s.u().spor[utkast.spor].gjeldendeSvar;
  return tekst(
    s.send(
      'BH',
      forrige
        ? { type: 'revisjon', erstatter: forrige.id, svar: utkast }
        : { type: 'brev', svar: [utkast] }
    )
  );
}

describe.each(['frist', 'vederlag'] as const)('vilkåret om forholdet i sporet %s', (spor) => {
  it.each([
    ['ny påberopelse og nye krav', () => nyPaaberopelseEtterInnsigelsen(true)],
    ['ny påberopelse og de samme kravene', () => nyPaaberopelseEtterInnsigelsen(false)],
    ['innsigelsen godtatt før nye krav', medGodtattInnsigelse],
  ])(`%s: svaret i sporet ${spor} har forbeholdet, og ikke den gamle innsigelsen`, (_, saken) => {
    const s = saken();
    const utkast = utkastet(s, spor);
    expect(forholdetISvarbrevet([utkast], s.u()).vilkaar).toEqual({ art: 'ubesvart' });
    expect.soft(grunneneISkjemaet(utkast, s)).toEqual([]);
    const brev = send(s, utkast);
    expect(brev).toMatch(/gjelder bare dersom forholdet gir grunnlag for kravet\./);
    expect(brev).not.toMatch(/32\.2/);
  });

  it('innsigelsen mot gjeldende påberopelse er vilkåret i skjemaet og brevet', () => {
    const s = medInnsigelsen();
    const utkast = utkastet(s, spor);
    expect(grunneneISkjemaet(utkast, s)).toEqual(['prekludert']);
    expect(send(s, utkast)).toMatch(/32\.2/);
  });
});
