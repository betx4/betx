/* BetX Mine Island — Built-in SVG Asset Manifest (v2.0.3) */
window.MINE_ISLAND_ASSETS = (() => {
  function svgToDataUri(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
  }

  const kangarooSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <!-- Tail -->
      <path d="M24 96 Q10 98 15 82 Q26 85 40 82 Z" fill="#b96d29" stroke="#5e310c" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Back Leg & Foot -->
      <ellipse cx="46" cy="100" rx="14" ry="6.5" fill="#c97a32" stroke="#5e310c" stroke-width="2.5"/>
      <path d="M42 78 L36 97 L52 99 L54 76 Z" fill="#d9893d" stroke="#5e310c" stroke-width="2.5" stroke-linejoin="round"/>
      <!-- Body -->
      <ellipse cx="58" cy="72" rx="19" ry="23" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Tropical Shirt -->
      <path d="M42 58 Q58 50 74 58 L72 78 Q58 82 44 78 Z" fill="#32d458" stroke="#136b27" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="52" cy="65" r="2.8" fill="#ffeb3b"/>
      <circle cx="64" cy="63" r="2.8" fill="#ffeb3b"/>
      <circle cx="58" cy="73" r="2.4" fill="#ffffff"/>
      <!-- Arm -->
      <path d="M70 64 Q83 66 81 74" fill="none" stroke="#c97a32" stroke-width="6" stroke-linecap="round"/>
      <!-- Head -->
      <ellipse cx="67" cy="38" rx="15.5" ry="12.5" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Ears -->
      <ellipse cx="56" cy="20" rx="4.8" ry="12.5" transform="rotate(-14 56 20)" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <ellipse cx="66" cy="19" rx="4.8" ry="12.5" transform="rotate(8 66 19)" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Snout & Eye -->
      <ellipse cx="81" cy="40" rx="7.5" ry="5.5" fill="#f2b26e" stroke="#5e310c" stroke-width="2"/>
      <circle cx="86.5" cy="38" r="2.4" fill="#2e1808"/>
      <circle cx="72" cy="35" r="3" fill="#1f1207"/>
      <circle cx="73" cy="34" r="1" fill="#ffffff"/>
    </svg>
  `);

  // Flatter island platform so stacked stones have more visual separation
  const stoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 62">
      <path d="M10 26 L28 49 Q70 59 112 49 L130 26 Z" fill="#9c6234" stroke="#5a3417" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="70" cy="24" rx="60" ry="18" fill="#e3b178" stroke="#784821" stroke-width="3"/>
      <ellipse cx="70" cy="21" rx="48" ry="11" fill="#f4cf9b" opacity="0.8"/>
      <path d="M32 19 L54 23 L44 29" fill="none" stroke="#b88149" stroke-width="2" stroke-linecap="round"/>
      <path d="M88 18 L106 25" fill="none" stroke="#b88149" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `);

  const crackedStoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 62">
      <path d="M10 26 L28 49 Q70 59 112 49 L130 26 Z" fill="#7d4a26" stroke="#45250e" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="70" cy="24" rx="60" ry="18" fill="#cf935d" stroke="#5e3617" stroke-width="3"/>
      <path d="M40 13 L66 25 L54 39 M66 25 L92 17 L104 34" fill="none" stroke="#3b1e0a" stroke-width="3.2" stroke-linecap="round"/>
    </svg>
  `);

  const barrelSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 86">
      <ellipse cx="40" cy="44" rx="27" ry="33" fill="#a85a26" stroke="#4d250b" stroke-width="3"/>
      <ellipse cx="40" cy="18" rx="20" ry="7.5" fill="#c9793d" stroke="#4d250b" stroke-width="2.5"/>
      <path d="M14 34 Q40 42 66 34 M14 54 Q40 62 66 54" fill="none" stroke="#525a63" stroke-width="5"/>
      <text x="40" y="51" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#ff2e2e" stroke="#4d0000" stroke-width="0.6">TNT</text>
    </svg>
  `);

  const surfboardSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 180">
      <path d="M40 28 C64 60 66 136 52 172 L28 172 C14 136 16 60 40 28 Z" fill="#ffd447" stroke="#c9790e" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 70 Q54 96 34 148" fill="none" stroke="#2ec4b6" stroke-width="7" stroke-linecap="round"/>
      <!-- Toucan -->
      <ellipse cx="40" cy="24" rx="9" ry="12" fill="#1d2228"/>
      <ellipse cx="43" cy="22" rx="5" ry="7" fill="#ffffff"/>
      <path d="M47 16 Q66 14 68 24 Q55 24 47 22 Z" fill="#ff8f00" stroke="#9e3d00" stroke-width="1.5"/>
      <circle cx="44" cy="17" r="1.6" fill="#000000"/>
    </svg>
  `);

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  return {
    sources: {
      kangaroo: kangarooSvg,
      stone: stoneSvg,
      crackedStone: crackedStoneSvg,
      barrel: barrelSvg,
      surfboard: surfboardSvg,
    },
    async loadAll() {
      const entries = await Promise.all(
        Object.entries(this.sources).map(async ([k, src]) => [k, await loadImage(src)])
      );
      return Object.fromEntries(entries);
    },
  };
})();
