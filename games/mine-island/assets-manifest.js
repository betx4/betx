/* BetX Mine Island — Rich SVG Asset Manifest (v2.1.0) */
window.MINE_ISLAND_ASSETS = (() => {
  function svgToDataUri(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
  }

  const kangarooSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
      <defs>
        <linearGradient id="fur" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#c97d4b"/>
          <stop offset="100%" stop-color="#7c4220"/>
        </linearGradient>
        <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe94d"/>
          <stop offset="100%" stop-color="#77d624"/>
        </linearGradient>
      </defs>
      <path d="M22 114 Q4 118 10 92 Q28 96 48 92 Z" fill="#8b4b25" stroke="#46220e" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="58" cy="122" rx="18" ry="8" fill="#8f4f28" stroke="#46220e" stroke-width="3"/>
      <path d="M46 84 L38 118 L60 120 L66 84 Z" fill="url(#fur)" stroke="#46220e" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="68" cy="82" rx="24" ry="30" fill="url(#fur)" stroke="#46220e" stroke-width="3"/>
      <path d="M48 66 Q68 56 88 68 L84 94 Q68 98 50 92 Z" fill="url(#shirt)" stroke="#2b6e12" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M58 74 L63 82 L55 83 Z" fill="#ff5a36"/>
      <path d="M74 72 L80 79 L72 82 Z" fill="#ff5a36"/>
      <circle cx="67" cy="86" r="3" fill="#fff"/>
      <path d="M84 74 Q102 68 106 58" fill="none" stroke="#9e5a30" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="78" cy="42" rx="18" ry="15" fill="url(#fur)" stroke="#46220e" stroke-width="3"/>
      <ellipse cx="63" cy="20" rx="6" ry="16" transform="rotate(-18 63 20)" fill="url(#fur)" stroke="#46220e" stroke-width="3"/>
      <ellipse cx="76" cy="18" rx="6" ry="16" transform="rotate(10 76 18)" fill="url(#fur)" stroke="#46220e" stroke-width="3"/>
      <ellipse cx="95" cy="45" rx="10" ry="7" fill="#dba074" stroke="#46220e" stroke-width="2.4"/>
      <circle cx="102" cy="43" r="2.6" fill="#2b160a"/>
      <circle cx="84" cy="38" r="3.4" fill="#1b0f08"/>
      <circle cx="85.2" cy="36.8" r="1.2" fill="#fff"/>
    </svg>
  `);

  const stoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96">
      <defs>
        <linearGradient id="rockTop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2d39c"/>
          <stop offset="100%" stop-color="#c99356"/>
        </linearGradient>
        <linearGradient id="rockSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9e6638"/>
          <stop offset="100%" stop-color="#5c3518"/>
        </linearGradient>
      </defs>
      <path d="M12 42 L34 80 Q90 94 146 80 L168 42 Z" fill="url(#rockSide)" stroke="#3e220d" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="90" cy="38" rx="78" ry="28" fill="url(#rockTop)" stroke="#683d1b" stroke-width="3.5"/>
      <path d="M36 34 L72 42 L58 50 M102 28 L142 36 M48 48 L96 44" fill="none" stroke="#8f5b2d" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="90" cy="34" rx="56" ry="15" fill="#fff3d1" opacity="0.28"/>
    </svg>
  `);

  const crackedStoneSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 96">
      <path d="M12 42 L34 80 Q90 94 146 80 L168 42 Z" fill="#6b3d1e" stroke="#361b09" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="90" cy="38" rx="78" ry="28" fill="#be854d" stroke="#573114" stroke-width="3.5"/>
      <path d="M52 18 L86 38 L70 58 M86 38 L124 26 L138 52 M86 38 L104 62" fill="none" stroke="#2c1406" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `);

  const barrelSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 106">
      <defs>
        <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#693413"/>
          <stop offset="45%" stop-color="#c9783b"/>
          <stop offset="100%" stop-color="#5c2d10"/>
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="56" rx="34" ry="42" fill="url(#wood)" stroke="#3b1b08" stroke-width="3.5"/>
      <ellipse cx="50" cy="22" rx="27" ry="10" fill="#d99357" stroke="#3b1b08" stroke-width="3"/>
      <path d="M18 42 Q50 52 82 42 M18 68 Q50 78 82 68" fill="none" stroke="#485058" stroke-width="6.5"/>
      <text x="50" y="63" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="#ff3b30" stroke="#3d0000" stroke-width="1.2">TNT</text>
    </svg>
  `);

  const surfboardSvg = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 240">
      <defs>
        <linearGradient id="board" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffe259"/>
          <stop offset="100%" stop-color="#f29b1d"/>
        </linearGradient>
      </defs>
      <path d="M52 54 C84 96 86 184 68 230 L36 230 C18 184 20 96 52 54 Z" fill="url(#board)" stroke="#9e5a08" stroke-width="3.5"/>
      <path d="M36 105 Q70 135 44 198" fill="none" stroke="#18b7c9" stroke-width="9" stroke-linecap="round"/>
      <ellipse cx="52" cy="42" rx="14" ry="18" fill="#181c22"/>
      <ellipse cx="57" cy="40" rx="7" ry="10" fill="#fff"/>
      <path d="M62 28 Q98 22 102 40 Q76 44 62 39 Z" fill="#ff9500" stroke="#7c3300" stroke-width="2"/>
      <circle cx="97" cy="36" r="3" fill="#181c22"/>
      <circle cx="58" cy="33" r="2.2" fill="#000"/>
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
