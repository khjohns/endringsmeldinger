/** Del 1: forløpene målingen ikke svarer på i sett A og B, med grunnen, og hvor A og B gir ulikt svar. `KILDER=<mappa> node utelatt.ts` */
import { readFileSync } from 'node:fs';
import { maalingen, modellen, regelA, regelABareKravet, regelBNyttSvar, ulike } from './oversett.ts';
const sum: Record<string, any> = {};
let alle = 0, abUlike = 0, abUlikeUtenAapen = 0, halvUlike = 0, nyttSvarUlike = 0;
for (const nr of [1, 2, 3])
  for (const f of JSON.parse(readFileSync(`${process.env.KILDER}/maaling/sett-${nr}.json`, 'utf8'))) {
    if (f.sett === 'C') continue;
    const m = maalingen(f.brev), b = modellen(f.brev), a = modellen(f.brev, { regel: regelA }), ab = ulike(a, b).length > 0;
    alle++; abUlike += +ab; abUlikeUtenAapen += +(ab && !m.aapent.length);
    halvUlike += +(ulike(modellen(f.brev, { regel: regelABareKravet }), b).length > 0);
    nyttSvarUlike += +(ulike(modellen(f.brev, { regel: regelBNyttSvar }), b).length > 0);
    for (const g of m.aapent) {
      const x = (sum[`${f.sett}: ${g}`] ??= { forløp: 0, 'samme som regel B i målingen': 0, 'A og B gir ulikt svar': 0 });
      x.forløp++; x['samme som regel B i målingen'] += +!ulike(m, b).length; x['A og B gir ulikt svar'] += +ab;
    }
  }
console.table(sum);
console.log({ alle, 'A og B gir ulikt svar': abUlike, 'av dem der målingen svarer': abUlikeUtenAapen, 'svaret på selve kravet holder det i live': halvUlike, 'B med og uten kravet om et nytt svar': nyttSvarUlike });
