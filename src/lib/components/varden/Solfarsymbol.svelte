<!--
  Symbolet i Solfar: buen og solskiven (#2688). Samme geometri i stien, på «Om Solfar», på steinen
  i innloggingen og i `static/solfar.svg`; bare farge og størrelse varierer. Symbolet er alltid
  dekorativt, så lenken eller teksten ved siden av bærer navnet.
-->
<script lang="ts">
  let { storrelse }: { storrelse: number } = $props();
</script>

<svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width={storrelse} height={storrelse}>
  <path
    d="M1.65 11.7Q3.4 6.6 7.25 5.6"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
  />
  <circle cx="12.35" cy="5.4" r="2.65" fill="currentColor" />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
