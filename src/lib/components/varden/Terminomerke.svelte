<!--
  Kombinasjonsmerket i Termino (#3048, «Merket er Termino» i `.interface-design/system.md`).
  Navnet følger fargen til kalleren og flisen `--symbol`, så merket har fargene fra pakken i begge
  temaene. Høyden settes av kalleren, og bredden følger høyden.
-->
<script lang="ts">
  import { TERMINOMERKE } from './terminomerke';

  const { bredde, hoyde, symbol, navn } = TERMINOMERKE;
</script>

<svg
  role="img"
  aria-label="Termino"
  focusable="false"
  viewBox="0 0 {bredde} {hoyde}"
  width={bredde}
  height={hoyde}
>
  <g transform="scale({symbol.skala})">
    <rect width="16" height="16" rx={symbol.flate.rx} fill={symbol.flate.fill} />
    <path fill={symbol.strek.fill} d={symbol.strek.d} />
    <path fill={symbol.stav.fill} d={symbol.stav.d} />
  </g>
  <path fill="currentColor" transform={navn.transform} d={navn.d} />
</svg>

<style>
  svg {
    display: block;
    flex: none;
    width: auto;
    height: var(--terminomerke-hoyde, 26px);
  }
  rect {
    fill: var(--symbol);
  }
</style>
