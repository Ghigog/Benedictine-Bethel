/* Campus residents. Original characters: chubby shapes, dot eyes, blush, warm dark outline.
   Each returns inner SVG markup; `p` prefixes gradient ids so several can share a page. */

export const DING = (p: string) => `
<defs><linearGradient id="${p}br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE08A"/><stop offset="1" stop-color="#F2B93B"/></linearGradient></defs>
<ellipse cx="100" cy="166" rx="62" ry="7" fill="#3A4047" opacity=".09"/>
<g class="m-hop m-idlehop">
<rect x="34" y="138" width="132" height="24" rx="12" fill="#FFF6E2" class="ink"/>
<path d="M94 72h12v10H94z" fill="#F2B93B" class="ink"/>
<ellipse cx="100" cy="68" rx="14" ry="7" fill="#FFE08A" class="ink"/>
<path d="M42 140c0-36 26-60 58-60s58 24 58 60z" fill="url(#${p}br)" class="ink"/>
<path d="M58 118c4-14 14-24 26-28" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/>
<g class="m-blink"><ellipse cx="82" cy="112" rx="4.42" ry="5.2" fill="#2E2725"/><ellipse cx="118" cy="112" rx="4.42" ry="5.2" fill="#2E2725"/><circle cx="83.3" cy="110.4" r="1.4" fill="#fff"/><circle cx="119.3" cy="110.4" r="1.4" fill="#fff"/></g>
<ellipse cx="70" cy="124" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/><ellipse cx="130" cy="124" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/>
<path d="M91 119h18q0 13-9 13t-9-13z" fill="#8A3540" class="ink" style="stroke-width:2.4"/><path d="M95 128q5-4 10 0q-5 4-10 0z" fill="#FF8FA0"/>
</g>
<g class="m-ding" stroke="#F2B93B" stroke-width="3.5" stroke-linecap="round"><path d="M64 46l-8-8M100 34v-11M136 46l8-8"/></g>`;

export const WORM = (p: string) => `
<g class="worm-crawl">
<path d="M40 150C56 150 72 150 88 150C104 150 120 150 136 136" stroke="#4A3C38" stroke-width="31" stroke-linecap="round" fill="none"><animate attributeName="d" dur="2s" repeatCount="indefinite" values="M40 150C56 150 72 150 88 150C104 150 120 150 136 136;M60 150C68 150 72 120 92 120C110 120 118 148 136 136;M40 150C56 150 72 150 88 150C104 150 120 150 136 136" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>
<path d="M40 150C56 150 72 150 88 150C104 150 120 150 136 136" stroke="#FFAFB4" stroke-width="25" stroke-linecap="round" fill="none"><animate attributeName="d" dur="2s" repeatCount="indefinite" values="M40 150C56 150 72 150 88 150C104 150 120 150 136 136;M60 150C68 150 72 120 92 120C110 120 118 148 136 136;M40 150C56 150 72 150 88 150C104 150 120 150 136 136" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>
<path d="M40 150C56 150 72 150 88 150C104 150 120 150 136 136" stroke="#F28E9A" stroke-width="25" stroke-dasharray="2.5 11" fill="none" opacity=".55"><animate attributeName="d" dur="2s" repeatCount="indefinite" values="M40 150C56 150 72 150 88 150C104 150 120 150 136 136;M60 150C68 150 72 120 92 120C110 120 118 148 136 136;M40 150C56 150 72 150 88 150C104 150 120 150 136 136" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/></path>
<circle cx="146" cy="124" r="26" fill="#FFAFB4" class="ink"/>
<path d="M130 112a18 18 0 0 1 14-9" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>
<g class="m-blink"><ellipse cx="138" cy="124" rx="3.57" ry="4.2" fill="#2E2725"/><ellipse cx="158" cy="124" rx="3.57" ry="4.2" fill="#2E2725"/><circle cx="139.3" cy="122.4" r="1.4" fill="#fff"/><circle cx="159.3" cy="122.4" r="1.4" fill="#fff"/></g>
<circle cx="158" cy="124" r="9" fill="#fff" fill-opacity=".35" stroke="#E0A81E" stroke-width="3"/>
<path d="M164 131q4 14-6 24" fill="none" stroke="#E0A81E" stroke-width="1.6" stroke-dasharray="2 2"/>
<ellipse cx="132" cy="136" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/><ellipse cx="166" cy="136" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/>
<path d="M144 132q2 4 4 0q2 4 4 0" class="ink" style="stroke-width:2.2" fill="none"/><path d="M133 118h10" class="ink" style="stroke-width:2.2"/>
</g>`;

export const TICK = (p: string, dots: { color: string; angle: number }[] = []) => {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const major = i % 3 === 0;
    return `<line x1="100" y1="72" x2="100" y2="${major ? 80 : 77}" stroke="#C9B48A" stroke-width="${major ? 3 : 2}" stroke-linecap="round" transform="rotate(${i * 30} 100 112)"/>`;
  }).join("");
  const sess = dots.map((d) => `<circle cx="100" cy="59.5" r="4.5" fill="${d.color}" stroke="#fff" stroke-width="1.6" transform="rotate(${d.angle} 100 112)"/>`).join("");
  return `
<ellipse cx="100" cy="178" rx="54" ry="7" fill="#3A4047" opacity=".09"/>
<g class="m-tick">
<path d="M66 162l-10 12M134 162l10 12" class="ink" style="stroke-width:5"/>
<circle cx="58" cy="58" r="16" fill="#FFE08A" class="ink"/><circle cx="142" cy="58" r="16" fill="#FFE08A" class="ink"/>
<path d="M96 52h8v8h-8z" fill="#F2B93B" class="ink"/>
<circle cx="100" cy="112" r="58" fill="#F2B93B" class="ink"/>
<circle cx="100" cy="112" r="47" fill="#FFFBF0" class="ink"/>
${ticks}${sess}
<g class="m-blink"><circle cx="84" cy="98" r="6.5" fill="#2E2725"/><circle cx="116" cy="98" r="6.5" fill="#2E2725"/><circle cx="86" cy="95.6" r="2.4" fill="#fff"/><circle cx="118" cy="95.6" r="2.4" fill="#fff"/><circle cx="82" cy="100.4" r="1" fill="#fff"/><circle cx="114" cy="100.4" r="1" fill="#fff"/></g>
<ellipse cx="74" cy="118" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/><ellipse cx="126" cy="118" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/>
<path d="M76 84q8-6 15-2M109 82q7-4 15 2" class="ink" style="stroke-width:2.6" fill="none"/>
<g class="m-hand2"><path d="M100 112v-16" class="ink" style="stroke-width:4"/></g>
<g class="m-hand1"><path d="M100 112h18" stroke="#2FA9DE" stroke-width="3" stroke-linecap="round"/></g>
<circle cx="100" cy="112" r="4.5" fill="#4A3C38"/>
<ellipse cx="100" cy="136" rx="5" ry="6.5" fill="#8A3540" class="ink" style="stroke-width:2.4"/>
</g>`;
};

export const DRAWERS = (p: string) => `
<ellipse cx="100" cy="184" rx="56" ry="7" fill="#3A4047" opacity=".09"/>
<g class="m-roll"><g class="m-bob">
<path d="M88 34l4-12h22l4 6h10v10z" fill="#FFF3C4" class="ink" style="stroke-width:2.4"/>
<rect x="52" y="36" width="96" height="136" rx="22" fill="#EEF3F7" class="ink"/>
<rect x="62" y="46" width="76" height="56" rx="14" fill="#fff" class="ink" style="stroke-width:2.4"/>
<path d="M81 72q5-8 10 0M109 72q5-8 10 0" class="ink" style="stroke-width:3" fill="none"/>
<ellipse cx="74" cy="82" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/><ellipse cx="126" cy="82" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/>
<path class="m-mouth-open" d="M90 82q10 9 20 0" fill="none" stroke="#4A3C38" stroke-width="2.6" stroke-linecap="round"/>
<rect x="62" y="110" width="76" height="26" rx="10" fill="#fff" class="ink" style="stroke-width:2.4"/><rect x="88" y="120" width="24" height="7" rx="3.5" fill="#C9D3DA" stroke="#4A3C38" stroke-width="1.8"/>
<rect x="62" y="140" width="76" height="26" rx="10" fill="#fff" class="ink" style="stroke-width:2.4"/><rect x="88" y="150" width="24" height="7" rx="3.5" fill="#C9D3DA" stroke="#4A3C38" stroke-width="1.8"/>
<path d="M52 112q-14 2-14 14" class="ink" style="stroke-width:5" fill="none"/><path d="M148 112q16-4 18-18" class="ink" style="stroke-width:5" fill="none"/>
<rect x="156" y="74" width="24" height="20" rx="3" fill="#BFE5F6" class="ink" style="stroke-width:2.4" transform="rotate(10 168 84)"/>
</g>
<circle cx="70" cy="178" r="6" fill="#9AA3AA" class="ink" style="stroke-width:2.4"/><circle cx="130" cy="178" r="6" fill="#9AA3AA" class="ink" style="stroke-width:2.4"/>
</g>`;

/** Sprout grows with the streak: stage 0 (seedling) to 3 (in bloom). */
export const SPROUT = (p: string, stage = 2) => `
<ellipse cx="100" cy="180" rx="52" ry="7" fill="#3A4047" opacity=".09"/>
<path d="M100 104V${[88, 80, 70, 62][stage]}" class="ink" style="stroke-width:4" fill="none"/>
${stage >= 1 ? `<g class="m-leafL"><path d="M100 ${stage >= 2 ? 82 : 92}c-10-18-30-20-42-12 8 16 28 20 42 12z" fill="#8EDBA6" class="ink"/></g>` : ""}
<g class="m-leafR"><path d="M100 ${[88, 84, 72, 70][stage]}c8-20 28-24 42-16-6 18-26 24-42 16z" fill="#8EDBA6" class="ink"/></g>
${stage >= 3 ? `<circle cx="100" cy="58" r="8" fill="#FFD3DC" class="ink" style="stroke-width:2.4"><animate attributeName="r" values="7;9;7" dur="3s" repeatCount="indefinite"/></circle><circle cx="100" cy="58" r="3" fill="#FFD25C"/>` : stage === 2 ? `<circle cx="100" cy="62" r="5" fill="#C8F0D4" class="ink" style="stroke-width:2.2"/>` : ""}
<g class="m-squish">
<path d="M54 106h92l-8 62q-2 10-12 10H74q-10 0-12-10z" fill="#F6B08A" class="ink"/>
<rect x="48" y="96" width="104" height="20" rx="10" fill="#F8C3A3" class="ink"/>
<path d="M66 128q2 18 4 30" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" fill="none"/>
<g class="m-blink"><ellipse cx="84" cy="140" rx="3.74" ry="4.4" fill="#2E2725"/><ellipse cx="110" cy="140" rx="3.74" ry="4.4" fill="#2E2725"/><circle cx="85.3" cy="138.4" r="1.4" fill="#fff"/><circle cx="111.3" cy="138.4" r="1.4" fill="#fff"/></g>
<ellipse cx="76" cy="151" rx="10" ry="5.5" fill="#FF8FA0" opacity=".6"/><ellipse cx="122" cy="151" rx="10" ry="5.5" fill="#FF8FA0" opacity=".6"/>
<path d="M70 153l3-5M75 153l3-5M80 153l3-5M116 153l3-5M121 153l3-5M126 153l3-5" stroke="#E2607A" stroke-width="1.4" stroke-linecap="round"/>
<path d="M91 154q3-3 5 0t5 0t5 0" class="ink" style="stroke-width:2.2" fill="none"/>
</g>`;

export const COMPASS = (p: string) => {
  const grid =
    Array.from({ length: 11 }, (_, i) => `<path d="M${36 + i * 14} 128v44" stroke="#8FD0EE" stroke-width="1" opacity=".6"/>`).join("") +
    [136, 148, 160].map((y) => `<path d="M24 ${y}h152" stroke="#8FD0EE" stroke-width="1" opacity=".6"/>`).join("");
  return `
<ellipse cx="100" cy="184" rx="74" ry="7" fill="#3A4047" opacity=".09"/>
<path d="M24 128h152v44a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6z" fill="#3E9FD6" class="ink"/>${grid}
<path class="m-arc" d="M72 166A52 52 0 0 1 124 166" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" transform="translate(0 -12)"/>
<g class="m-rock">
<path d="M92 76L72 166" class="ink" style="stroke-width:9"/><path d="M92 76L72 166" stroke="#DDE3E8" stroke-width="4" stroke-linecap="round"/>
<path d="M108 76l14 66" class="ink" style="stroke-width:9"/><path d="M108 76l14 66" stroke="#DDE3E8" stroke-width="4" stroke-linecap="round"/>
<path d="M118 138l12 2-4 20z" fill="#FFD36E" class="ink" style="stroke-width:2.4"/>
<circle cx="100" cy="56" r="30" fill="#FFE08A" class="ink"/>
<path d="M94 22h12v8H94z" fill="#F2B93B" class="ink" style="stroke-width:2.4"/>
<path d="M80 44a20 20 0 0 1 12-10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M84 51l8 5-8 5" class="ink" style="stroke-width:3" fill="none"/>
<g class="m-blink"><ellipse cx="111" cy="56" rx="3.74" ry="4.4" fill="#2E2725"/><circle cx="112.3" cy="54.4" r="1.4" fill="#fff"/></g>
<ellipse cx="80" cy="68" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/><ellipse cx="120" cy="68" rx="7" ry="4" fill="#FF8FA0" opacity=".45"/>
<path d="M95 66h10" class="ink" style="stroke-width:2.6"/>
</g>`;
};

/* The Examiner: a big, finely carved bald stone head. All face, no fuss. */
function grain(): string {
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  let out = "";
  for (let i = 0; i < 90; i++) {
    out += `<circle cx="${(66 + rnd() * 108).toFixed(1)}" cy="${(46 + rnd() * 150).toFixed(1)}" r="${(0.4 + rnd() * 0.7).toFixed(1)}" fill="#8F8A83" opacity="${(0.15 + rnd() * 0.25).toFixed(2)}"/>`;
  }
  return out;
}
const GRAIN = grain();
const HEAD = "M120 28C156 28 180 50 180 84C180 92 175 96 174 102C178 110 178 122 174 132C172 144 170 156 166 166L157 186C149 196 136 204 125 207L115 207C104 204 91 196 83 186L74 166C70 156 68 144 66 132C62 122 62 110 66 102C65 96 60 92 60 84C60 50 84 28 120 28Z";

export const EXAMINER = (p: string, mood: string) => `
<defs>
<radialGradient id="${p}stone" cx=".42" cy=".36" r=".75"><stop offset="0" stop-color="#F4F2EE"/><stop offset=".55" stop-color="#DEDAD3"/><stop offset="1" stop-color="#B4AEA5"/></radialGradient>
<linearGradient id="${p}neck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B9B3AA"/><stop offset=".45" stop-color="#E3E0DA"/><stop offset="1" stop-color="#ADA79E"/></linearGradient>
<radialGradient id="${p}sock" cx=".5" cy=".45" r=".55"><stop offset="0" stop-color="#9F988E" stop-opacity=".55"/><stop offset="1" stop-color="#9F988E" stop-opacity="0"/></radialGradient>
<radialGradient id="${p}hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="${p}shd" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#8E877D" stop-opacity=".5"/><stop offset="1" stop-color="#8E877D" stop-opacity="0"/></radialGradient>
<radialGradient id="${p}eyeb" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#FBFAF8"/><stop offset="1" stop-color="#D5D0C8"/></radialGradient>
<clipPath id="${p}hc"><path d="${HEAD}"/></clipPath>
<clipPath id="${p}eL"><path d="M82 112q14-12 28 0q-14 9-28 0z"/></clipPath>
<clipPath id="${p}eR"><path d="M130 112q14-12 28 0q-14 9-28 0z"/></clipPath>
</defs>
<ellipse cx="120" cy="236" rx="62" ry="6" fill="#3A4047" opacity=".1"/>
<path d="M92 182L84 228h72l-8-46z" fill="url(#${p}neck)" stroke="#4A433E" stroke-width="3" stroke-linejoin="round"/>
<path d="M98 204q3 12 2 22M142 204q-3 12-2 22" stroke="#A39C92" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M112 214q8 5 16 0" stroke="#A39C92" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M88 228l6-4 5 3 7-5 6 4 8-3 6 4 7-4 6 3 8-4 4 3" fill="none" stroke="#4A433E" stroke-width="2" stroke-linejoin="round"/>
<g class="m-bob">
<path d="M66 108c-13-6-18 6-16 18s8 22 18 22" fill="url(#${p}stone)" stroke="#4A433E" stroke-width="2.8"/><path d="M60 118c-6 2-6 12-2 20M58 128q4 2 4 8" stroke="#9F988E" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M174 108c13-6 18 6 16 18s-8 22-18 22" fill="url(#${p}stone)" stroke="#4A433E" stroke-width="2.8"/><path d="M180 118c6 2 6 12 2 20M182 128q-4 2-4 8" stroke="#9F988E" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="${HEAD}" fill="url(#${p}stone)" stroke="#4A433E" stroke-width="3"/>
<g clip-path="url(#${p}hc)">${GRAIN}
<path d="M65 84L73 100C69 112 69 122 72 132L80 160L74 166C70 156 68 144 66 132C62 122 62 110 67 100z" fill="#9F988E" opacity=".16"/>
<path d="M175 84L167 100C171 112 171 122 168 132L160 160L166 166C170 156 172 144 174 132C178 122 178 110 173 100z" fill="#9F988E" opacity=".16"/>
<path d="M74 140C86 150 96 152 100 150L96 176L83 186L74 166z" fill="#9F988E" opacity=".12"/>
<path d="M166 140C154 150 144 152 140 150L144 176L157 186L166 166z" fill="#9F988E" opacity=".12"/>
<path d="M76 104Q120 88 164 104L162 98Q120 84 78 98z" fill="#fff" opacity=".55"/>
<path d="M104 196L115 207H125L136 196Q120 200 104 196z" fill="#fff" opacity=".5"/>
<path d="M75 134Q84 128 98 132" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/><path d="M165 134Q156 128 142 132" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M76 140Q88 150 100 148M164 140Q152 150 140 148" stroke="#8F887E" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M86 186L96 192M154 186L144 192" stroke="#8F887E" stroke-width="1.8" stroke-linecap="round"/>
<ellipse cx="68" cy="112" rx="12" ry="26" fill="url(#${p}shd)"/><ellipse cx="172" cy="112" rx="12" ry="26" fill="url(#${p}shd)"/>
<ellipse cx="90" cy="176" rx="22" ry="24" fill="url(#${p}shd)" opacity=".7"/><ellipse cx="150" cy="176" rx="22" ry="24" fill="url(#${p}shd)" opacity=".7"/>
<ellipse cx="96" cy="112" rx="24" ry="17" fill="url(#${p}sock)"/><ellipse cx="144" cy="112" rx="24" ry="17" fill="url(#${p}sock)"/>
<ellipse cx="108" cy="48" rx="26" ry="12" fill="url(#${p}hl)"/><path d="M86 48q14-14 34-14" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>
<path d="M70 70q-4 14 0 26M170 70q4 14 0 26" stroke="#A39C92" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".6"/>
<ellipse cx="86" cy="138" rx="13" ry="8" fill="url(#${p}hl)"/><ellipse cx="154" cy="138" rx="13" ry="8" fill="url(#${p}hl)"/>
<ellipse cx="120" cy="190" rx="14" ry="6" fill="url(#${p}hl)" opacity=".7"/>
</g>
<path d="M100 88q20-4 40 0M106 94q14-3 28 0" stroke="#A39C92" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>
<g class="ex-brow ex-brow-l"><path d="M78 104q14-12 32-4" stroke="#6E675F" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M84 100q8-4 16-3" stroke="#A39C92" stroke-width="1.4" fill="none"/></g>
<g class="ex-brow ex-brow-r"><path d="M130 100q18-6 32 6" stroke="#6E675F" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M138 98q8-1 16 3" stroke="#A39C92" stroke-width="1.4" fill="none"/></g>
<path d="M115 100l3 7M125 100l-3 7" stroke="#9F988E" stroke-width="1.8" stroke-linecap="round"/>
<path d="M82 112q14-12 28 0q-14 9-28 0z" fill="url(#${p}eyeb)"/><path d="M130 112q14-12 28 0q-14 9-28 0z" fill="url(#${p}eyeb)"/>
<g class="m-glance ex-eyes"><g clip-path="url(#${p}eL)"><circle cx="97" cy="110" r="6.5" fill="#6E675F"/><circle cx="97" cy="110" r="3.4" fill="#2E2A27"/><circle cx="99" cy="107.6" r="1.8" fill="#fff"/></g>
<g clip-path="url(#${p}eR)"><circle cx="145" cy="110" r="6.5" fill="#6E675F"/><circle cx="145" cy="110" r="3.4" fill="#2E2A27"/><circle cx="147" cy="107.6" r="1.8" fill="#fff"/></g></g>
<path d="M81 112q15-14 30 0M129 112q15-14 30 0" stroke="#4A433E" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M84 114q12 7 24 0M132 114q12 7 24 0" stroke="#8F887E" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<path d="M84 104q12-6 24 0M132 104q12-6 24 0" stroke="#A39C92" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<path d="M86 121q10 4 20 0M134 121q10 4 20 0" stroke="#B4AEA5" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<path d="M114 112q-2 20-8 32" stroke="#A39C92" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M120 110q1 18 2 28" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M104 146q-6 4 0 9q4 3 9 0q7 4 14 0q5 3 9 0q6-5 0-9" fill="#E3E0DA" stroke="#4A433E" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
<ellipse cx="112" cy="153" rx="3" ry="1.6" fill="#5E574F"/><ellipse cx="128" cy="153" rx="3" ry="1.6" fill="#5E574F"/>
<circle cx="120" cy="145" r="3" fill="#fff" opacity=".7"/>
<path d="M100 150q-8 10-6 22M140 150q8 10 6 22" stroke="#A39C92" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<ellipse cx="84" cy="146" rx="10" ry="5.5" fill="#E89A8C" opacity="${mood === "proud" ? ".32" : ".14"}"/><ellipse cx="156" cy="146" rx="10" ry="5.5" fill="#E89A8C" opacity="${mood === "proud" ? ".32" : ".14"}"/>
<path d="M116 158v8M124 158v8" stroke="#B4AEA5" stroke-width="1.6" stroke-linecap="round"/>
${
  mood === "proud" || mood === "impressed"
    ? `<path d="M100 168q20 ${mood === "proud" ? 22 : 12} 40 0q-20 ${mood === "proud" ? 8 : 4} -40 0z" fill="${mood === "proud" ? "#FBFAF8" : "#D9D5CE"}" stroke="#4A433E" stroke-width="2.6" stroke-linejoin="round"/>
       <path d="M98 167l4 2M142 167l-4 2" stroke="#4A433E" stroke-width="2.4" stroke-linecap="round"/>`
    : mood === "unconvinced"
      ? `<path d="M106 174q14-6 28 2" stroke="#4A433E" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M110 178q10 3 20 0" stroke="#A39C92" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
      : `<path d="M104 172q8-6 13-4q3-2 3 0q0-2 3 0q5-2 13 4q-16 3-32 0z" fill="#CFC9C1" stroke="#4A433E" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M104 172q16 4 32 0" stroke="#4A433E" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M107 174q13 12 26 0" fill="#D9D5CE" stroke="#4A433E" stroke-width="2.2"/>
<path d="M112 178q8 3 16 0" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M101 171l3 1M139 171l-3 1" stroke="#4A433E" stroke-width="2.2" stroke-linecap="round"/>`
}
<path d="M108 194q12 5 24 0" stroke="#A39C92" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M120 196v6" stroke="#A39C92" stroke-width="1.6" stroke-linecap="round"/>
</g>`;

/* Simple line icons for course covers (no illustrations, per the design spec). */
export const COURSE_ICONS: Record<string, string> = {
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>`,
  flask: `<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>`,
  eye: `<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>`,
  book: `<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V4.5M8 7h8"/>`,
  leaf: `<path d="M5 19c0-9 6-14 15-15-1 9-6 15-15 15z"/><path d="M5 19l8-8"/>`,
  compass: `<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>`,
  music: `<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>`,
  atom: `<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>`,
};
