/** Utprøvingen av varslene gitt før i kravet om vederlagsjustering, bare i demoruta (#3224). */
import { describe, expect, it } from 'vitest';
import type { Kravvalg } from '#lib/components/varden/vederlagskrav.ts';
import {
  manglerIVarslene,
  nyKravpost,
  tomtVarselvalg,
  varsleneFoerKravet,
  vederlagskravet,
} from '#lib/components/varden/vederlagskrav.ts';
import { DEMOPROSJEKT, finnForloep, lagDemosak } from '../demosak';
import { lagKjernesak } from '../kontekst.svelte';
import { medVarsleneIKravet, sendMedVarslene } from '../varsleneikravet';
import { brevfeltene, harTekst } from '../brevtekst';

const REGNING = [{ art: 'kravet', hjemmel: '34.4' }] as const;

async function oppsett() {
  const demosak = lagDemosak(finnForloep('BF-51')!, 'sporene-er-tomme', 'TE');
  const kjernesak = medVarsleneIKravet(
    lagKjernesak({
      sakId: demosak.sakId,
      prosjektId: DEMOPROSJEKT,
      part: 'TE',
      hent: demosak.hent,
      send: sendMedVarslene(demosak),
    }),
    demosak
  );
  await kjernesak.last();
  const fil = await demosak.vedleggForNySak.lastOpp(new File(['referat'], 'referat.pdf'));
  const v: Kravvalg = { poster: [], saerskilt: null, forbehold: '', nye: 0 };
  const p = nyKravpost(v);
  Object.assign(p, { beskrivelse: 'Graving', form: 'regningsarbeid' });
  v.poster = [p];
  v.varsler = {
    '34.1.2': {
      ...tomtVarselvalg(),
      art: 'dokument',
      type: 'moetereferat',
      dato: '2026-09-20',
      vedlegg: [fil],
      beskrivelse: 'Byggemøte 12',
    },
  };
  const kommando = () => ({
    ...vederlagskravet(v, REGNING),
    varsler: varsleneFoerKravet(v, ['34.1.2']),
  });
  return { demosak, kjernesak, v, p, kommando };
}

describe('varslene gitt før i kravet (#3224)', () => {
  it('registrerer varselet i samme handling som kravet, og kravet viser til det (VS-U34)', async () => {
    const { demosak, kjernesak, kommando } = await oppsett();
    const foer = demosak.journal().length;
    const brev = kjernesak.brev(kommando(), demosak.vedlegg, true);
    if (!harTekst(brev as never)) throw new Error(JSON.stringify(brev));
    expect(JSON.stringify(brev)).toContain('møtereferat av 20. september 2026');
    expect(demosak.journal()).toHaveLength(foer);
    expect(await kjernesak.send(kommando(), brevfeltene(brev as never))).toBe(true);
    expect(demosak.journal()).toHaveLength(foer + 2);
  });

  it('registrerer dokumentet én gang når det også er varselet for en kravpost (beslutningsdelen i VS-U96)', async () => {
    const { demosak, kjernesak, p, kommando } = await oppsett();
    p.varsel = { ...tomtVarselvalg(), art: 'samme', som: '34.1.2' };
    const foer = demosak.journal().length;
    const brev = kjernesak.brev(kommando(), demosak.vedlegg, true);
    expect(await kjernesak.send(kommando(), brevfeltene(brev as never))).toBe(true);
    const nye = demosak.journal().slice(foer);
    expect(nye).toHaveLength(2);
    const utsagn = nye[0]!.data.utsagn as { hjemmel: string }[];
    expect(utsagn.map((x) => x.hjemmel)).toEqual(['34.1.2', '34.4']);
  });

  it('skriver ingen av radene når kravet avvises', async () => {
    const { demosak, kommando } = await oppsett();
    const foer = demosak.journal();
    await expect(
      sendMedVarslene(demosak)(demosak.sakId, foer.at(-1)!.versjon, 'x', kommando(), DEMOPROSJEKT)
    ).rejects.toThrow();
    expect(demosak.journal()).toEqual(foer);
  });

  it('sier hva som mangler i et varsel gitt før, og når dokumentet det viser til, er borte (MM-U32)', async () => {
    const { v } = await oppsett();
    expect(manglerIVarslene(v, ['34.1.2'], 'x')).toEqual([]);
    v.varsler!['34.1.2']!.dato = '';
    expect(manglerIVarslene(v, ['34.1.2'], 'x').map((m) => m.felt)).toEqual([
      'x-varsel-dato-34.1.2',
    ]);
    v.varsler!['34.1.2'] = { ...tomtVarselvalg(), art: 'samme', som: 'ny-1' };
    expect(manglerIVarslene(v, ['34.1.2'], 'x').map((m) => m.felt)).toEqual(['x-varsel-34.1.2']);
  });

  it('sender varselet for en kravpost med veien kjernen har, uten varsler etter punkt 34.1.2', async () => {
    const { v } = await oppsett();
    v.varsler = undefined;
    expect(varsleneFoerKravet(v, ['34.1.2'])).toEqual([]);
  });

  it('er av i saksruta', () => {
    expect(lagKjernesak({ sakId: 'x', prosjektId: 'x', part: 'TE' }).varsleneIKravet).toBe(false);
  });
});
