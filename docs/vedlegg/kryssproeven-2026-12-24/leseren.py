"""Kryssprøven (#3462): lar leseren i målingen også skrive ut innsigelsen. leseren.py <arbeidskopien av kjernen>"""
import sys
p=sys.argv[1]+'/kjerne/tester/rekkefoelgenproeve.ts'; t=open(p).read()
t=t.replace("export type Lest = Omit<Fasit, 'aapent' | 'subsidiaert'> & {","export type Lest = Omit<Fasit, 'aapent' | 'subsidiaert'> & { innsigelse: 'åpen' | null; gjeldendeGodtatt: boolean;")
t=t.replace("  return {\n    vederlag: sporet('vederlag'),","  return {\n    // Kryssprøven (#3462): innsigelsen mot varselet etter punkt 33.4 som står nå, for kravet som gjelder.\n    innsigelse: u.spor.frist.gjeldendeKrav && innsigelseneFoer(sakenPaaDagen(u, null), 'frist').some((x) => x.hjemmel === '33.4') ? 'åpen' : null,\n    gjeldendeGodtatt: !!u.spor.frist.enighet?.aksept,\n    vederlag: sporet('vederlag'),")
open(p,'w').write(t)
