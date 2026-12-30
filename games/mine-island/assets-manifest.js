export const ASSET_VERSION = '20261230_mi1';

export const MULTIPLIERS = [1.1, 1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];

export const MINE_ISLAND_MANIFEST = {
  bg: './assets/bg.png',
  kangarooIdle: './assets/kangaroo-idle.png',
  kangarooJump: './assets/kangaroo-jump.png',
  kangarooFall: './assets/kangaroo-fall.png',
  stone: './assets/stone.png',
  crackedStone: './assets/cracked-stone.png',
  barrel: './assets/barrel.png',
  splash: './assets/splash.png',
  surfboard: './assets/surfboard.png',
  logo: './assets/logo.png',
  leaves: './assets/leaves.png',
};

export function assetUrl(key, version = ASSET_VERSION) {
  const base = MINE_ISLAND_MANIFEST[key];
  if (!base) return '';
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}v=${encodeURIComponent(version)}`;
}
