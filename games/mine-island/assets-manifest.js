/* BetX Mine Island — Built-in SVG Asset Manifest */
window.MINE_ISLAND_ASSETS = (() => {
  function svgToDataUri(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
  }

  const kangarooSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <!-- Tail -->
      <path d="M22 92 Q8 96 14 78 Q24 82 38 78 Z" fill="#b96d29" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Back Legs -->
      <ellipse cx="44" cy="96" rx="14" ry="7" fill="#c97a32" stroke="#5e310c" stroke-width="2.5"/>
      <path d="M40 76 L34 94 L50 96 L52 74 Z" fill="#d9893d" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Body -->
      <ellipse cx="56" cy="70" rx="20" ry="24" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Tropical Shirt -->
      <path d="M40 56 Q56 48 72 56 L70 76 Q56 80 42 76 Z" fill="#32d458" stroke="#136b27" stroke-width="2.2"/>
      <circle cx="50" cy="64" r="3" fill="#ffeb3b"/>
      <circle cx="62" cy="62" r="3" fill="#ffeb3b"/>
      <circle cx="56" cy="72" r="2.5" fill="#fff"/>
      <!-- Arms -->
      <path d="M68 62 Q82 64 80 72" fill="none" stroke="#c97a32" stroke-width="6" stroke-linecap="round"/>
      <!-- Head -->
      <ellipse cx="66" cy="36" rx="16" ry="13" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Ears -->
      <ellipse cx="54" cy="18" rx="5" ry="13" transform="rotate(-14 54 18)" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <ellipse cx="64" cy="17" rx="5" ry="13" transform="rotate(8 64 17)" fill="#e09142" stroke="#5e310c" stroke-width="2.5"/>
      <!-- Snout & Eye -->
      <ellipse cx="80" cy="38" rx="8" ry="6" fill="#f2b26e" stroke="#5e310c" stroke-width="2"/>
      <circle cx="86" cy="36" r="2.5" fill="#2e1808"/>
      <circle cx="71" cy="33" r="3" fill="#1f1207"/>
      <circle cx="72" cy="32" r="1" fill="#fff"/>
    </svg>
  `);

  const stoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 76">
      <path d="M12 34 L34 62 Q70 72 108 60 L128 34 Z" fill="#9c6234" stroke="#5a3417" stroke-width="3"/>
      <ellipse cx="70" cy="30" rx="60" ry="22" fill="#e3b178" stroke="#784821" stroke-width="3"/>
      <ellipse cx="70" cy="27" rx="48" ry="14" fill="#f2ca94" opacity="0.7"/>
      <path d="M32 24 L54 28 L44 36" fill="none" stroke="#b88149" stroke-width="2" stroke-linecap="round"/>
      <path d="M88 22 L106 30" fill="none" stroke="#b88149" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `);

  const crackedStoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 76">
      <path d="M12 34 L34 62 Q70 72 108 60 L128 34 Z" fill="#7d4a26" stroke="#45250e" stroke-width="3"/>
      <ellipse cx="70" cy="30" rx="60" ry="22" fill="#cf935d" stroke="#5e3617" stroke-width="3"/>
      <path d="M40 16 L66 32 L54 48 M66 32 L92 22 L104 42" fill="none" stroke="#3b1e0a" stroke-width="3.5" stroke-linecap="round"/>
    </svg>
  `);

  const barrelSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 86">
      <ellipse cx="40" cy="44" rx="28" ry="34" fill="#a85a26" stroke="#4d250b" stroke-width="3"/>
      <ellipse cx="40" cy="18" rx="21" ry="8" fill="#c9793d" stroke="#4d250b" stroke-width="2.5"/>
      <path d="M14 34 Q40 42 66 34 M14 54 Q40 62 66 54" fill="none" stroke="#525a63" stroke-width="5"/>
      <text x="40" y="51" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#ff2e2e" stroke="#4d0000" stroke-width="0.6">TNT</text>
    </svg>
  `);

  const surfboardSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 180">
      <path d="M40 28 C64 60 66 136 52 172 L28 172 C14 136 16 60 40 28 Z" fill="#ffd447" stroke="#c9790e" stroke-width="3"/>
      <path d="M26 70 Q54 96 34 148" fill="none" stroke="#2ec4b6" stroke-width="7" stroke-linecap="round"/>
      <!-- Toucan -->
      <ellipse cx="40" cy="24" rx="9" ry="12" fill="#1d2228"/>
      <ellipse cx="43" cy="22" rx="5" ry="7" fill="#fff"/>
      <path d="M47 16 Q66 14 68 24 Q55 24 47 22 Z" fill="#ff8f00" stroke="#9e3d00" stroke-width="1.5"/>
      <circle cx="44" cy="17" r="1.6" fill="#000"/>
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
