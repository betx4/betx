import { MINE_ISLAND_ASSETS } from './assets-manifest.js';

export class MineIslandRenderer {
  constructor(stageEl) {
    this.stageEl = stageEl;
    this.app = null;
    this.world = null;
    this.hero = null;
    this.surfboard = null;
    this.tiles = [];
    this.barrels = [];
    this.textures = {};
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.time = 0;
    this.hopAnim = 0;
  }

  async init(multipliers) {
    const PIXI = window.PIXI;
    this.app = new PIXI.Application();
    await this.app.init({
      resizeTo: this.stageEl,
      background: '#0a2b44',
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2)
    });
    this.stageEl.appendChild(this.app.canvas);

    const entries = Object.entries(MINE_ISLAND_ASSETS);
    await Promise.all(entries.map(async ([k, uri]) => {
      try { this.textures[k] = await PIXI.Assets.load(uri); } catch (_) {}
    }));

    this.bg = new PIXI.Graphics();
    this.app.stage.addChild(this.bg);

    this.world = new PIXI.Container();
    this.app.stage.addChild(this.world);

    this.drawBackdrop();
    this.buildWaterBarrels(PIXI);
    this.buildTiles(PIXI, multipliers);
    this.buildHero(PIXI);

    this.app.ticker.add((ticker) => this.update(ticker.deltaTime));
    window.addEventListener('resize', () => this.layout());
  }

  drawBackdrop() {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.bg.clear();
    this.bg.rect(0, 0, w, h * 0.55).fill(0x0c3554);
    this.bg.rect(0, h * 0.55, w, h * 0.45).fill(0x071d30);
  }

  buildWaterBarrels(PIXI) {
    for (let i = 0; i < 4; i++) {
      const sp = this.textures.barrel
        ? new PIXI.Sprite(this.textures.barrel)
        : new PIXI.Graphics().roundRect(-20, -24, 40, 48, 8).fill(0xdc2626);
      sp.anchor?.set?.(0.5);
      sp.width = 44;
      sp.height = 52;
      sp.x = (i * 110) % Math.max(240, this.app.screen.width);
      sp.y = this.app.screen.height * 0.84 - i * 160;
      sp.speed = (i % 2 === 0 ? 1 : -1) * (0.65 + i * 0.15);
      this.world.addChild(sp);
      this.barrels.push(sp);
    }
  }

  buildTiles(PIXI, multipliers) {
    this.tiles.forEach((t) => this.world.removeChild(t.container));
    this.tiles = [];
    const cx = this.app.screen.width * 0.5;
    const baseY = this.app.screen.height * 0.74;

    multipliers.forEach((mult, idx) => {
      const container = new PIXI.Container();
      const sprite = this.textures.stone
        ? new PIXI.Sprite(this.textures.stone)
        : new PIXI.Graphics().roundRect(-64, -18, 128, 36, 12).fill(0x64748b);
      sprite.anchor?.set?.(0.5);
      sprite.width = 126;
      sprite.height = 42;
      container.addChild(sprite);

      const label = new PIXI.Text({
        text: `${mult}x`,
        style: { fill: '#ffffff', fontSize: 13, fontWeight: '900' }
      });
      label.anchor.set(0.5);
      label.y = 2;
      container.addChild(label);

      container.x = cx + (idx % 2 === 0 ? -18 : 18);
      container.y = baseY - idx * 68;
      this.world.addChild(container);
      this.tiles.push({ container, sprite, label, idx, cracked: false });
    });
  }

  buildHero(PIXI) {
    if (this.textures.surfboard) {
      this.surfboard = new PIXI.Sprite(this.textures.surfboard);
      this.surfboard.anchor.set(0.5);
      this.surfboard.width = 110;
      this.surfboard.height = 30;
      this.world.addChild(this.surfboard);
    }
    this.hero = this.textures.kangaroo
      ? new PIXI.Sprite(this.textures.kangaroo)
      : new PIXI.Graphics().circle(0, 0, 22).fill(0x00e701);
    this.hero.anchor?.set?.(0.5);
    this.hero.width = 68;
    this.hero.height = 68;
    this.world.addChild(this.hero);
    this.setStep(0);
  }

  setStep(stepIndex) {
    const tile = this.tiles[Math.min(stepIndex, this.tiles.length - 1)];
    if (!tile) return;
    this.hero.x = tile.container.x;
    this.hero.y = tile.container.y - 36;
    if (this.surfboard) {
      this.surfboard.x = tile.container.x;
      this.surfboard.y = tile.container.y - 8;
    }
    this.hopAnim = 1;
    const idealCam = Math.max(0, (this.app.screen.height * 0.62) - this.hero.y);
    this.targetCameraY = idealCam;
  }

  crackTile(stepIndex) {
    const tile = this.tiles[stepIndex];
    if (!tile || tile.cracked) return;
    tile.cracked = true;
    if (this.textures.crackedStone && tile.sprite?.texture) {
      tile.sprite.texture = this.textures.crackedStone;
    }
  }

  resetRound() {
    this.tiles.forEach((t) => {
      t.cracked = false;
      if (this.textures.stone && t.sprite?.texture) t.sprite.texture = this.textures.stone;
    });
    this.targetCameraY = 0;
    this.setStep(0);
  }

  layout() {
    if (!this.app) return;
    this.drawBackdrop();
  }

  update(dt) {
    this.time += dt * 0.04;
    this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 0.14);
    this.world.y = this.cameraY;

    if (this.hopAnim > 0) {
      this.hopAnim = Math.max(0, this.hopAnim - dt * 0.08);
      this.hero.scale.y = 1 + Math.sin(this.hopAnim * Math.PI) * 0.22;
    } else {
      this.hero.scale.y = 1;
    }

    const w = this.app.screen.width;
    this.barrels.forEach((b) => {
      b.x += b.speed * dt;
      if (b.x > w + 40) b.x = -40;
      if (b.x < -40) b.x = w + 40;
    });
  }
}
