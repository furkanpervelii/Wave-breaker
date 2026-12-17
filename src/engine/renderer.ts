import { getSkinById } from '../data/cosmetics';
import { getLoadoutById } from '../data/loadouts';
import { EnemyEntity, FlagPattern, SkinDef } from '../types/game';
import { ARENA_HEIGHT, ARENA_WIDTH, GameSimulation } from './simulation';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    const canvas = this.ctx.canvas;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(sim: GameSimulation): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Deep obsidian backdrop
    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, w, h);

    // Camera transform + micro screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (sim.shakeTime > 0) {
      const mag = sim.shakeMagnitude * Math.min(1, sim.shakeTime * 5);
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeY = (Math.random() - 0.5) * 2 * mag;
    }

    const camOffsetX = Math.round(w / 2 - sim.camera.x + shakeX);
    const camOffsetY = Math.round(h / 2 - sim.camera.y + shakeY);

    ctx.save();
    ctx.translate(camOffsetX, camOffsetY);

    this.drawArenaFloor(ctx, sim);
    this.drawShockwaves(ctx, sim);
    this.drawPickups(ctx, sim);
    this.drawAfterimages(ctx, sim);
    this.drawEnemyTelegraphs(ctx, sim);
    this.drawEnemies(ctx, sim);
    if (sim.phase !== 'title') {
      this.drawRemotePlayers(ctx, sim);
      if (!sim.isSpectating) {
        this.drawOrbitals(ctx, sim);
        this.drawPlayer(ctx, sim);
      }
    }
    this.drawProjectiles(ctx, sim);
    this.drawLightningArcs(ctx, sim);
    this.drawParticles(ctx, sim);
    this.drawFloatingTexts(ctx, sim);

    ctx.restore();

    // Subtle vignette for focus & depth + low HP red pulse warning
    const hpRatio = sim.player.stats.hp / Math.max(1, sim.player.stats.maxHp);
    const lowHp = sim.phase === 'playing' && hpRatio > 0 && hpRatio <= 0.3;
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    if (lowHp) {
      const pulse = 0.28 + Math.abs(Math.sin(performance.now() * 0.007)) * 0.24;
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(2)})`);
    } else {
      grad.addColorStop(1, 'rgba(3,6,12,0.52)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dalga Kırıcı / Boss girişi ekran aydınlanma parlaması (Screen Flash)
    if (sim.screenFlashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = sim.screenFlashAlpha;
      ctx.fillStyle = sim.screenFlashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const biome = sim.getSelectedBiome();
    // Arena interior biome surface
    ctx.fillStyle = biome.bgColor;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle biome ambient radial glow
    const centerGlow = ctx.createRadialGradient(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      80,
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2,
      700
    );
    centerGlow.addColorStop(0, biome.ambientGlow);
    centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle geometric grid
    const gridSize = 64;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= ARENA_WIDTH; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_HEIGHT);
    }
    for (let y = 0; y <= ARENA_HEIGHT; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
    }
    ctx.stroke();

    // Major sector lines
    const major = 256;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = major; x < ARENA_WIDTH; x += major) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_HEIGHT);
    }
    for (let y = major; y < ARENA_HEIGHT; y += major) {
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
    }
    ctx.stroke();

    // Merkez neon reaktör halkaları + köşe enerji sütunları (arenayı zenginleştirir)
    const pulse = 0.65 + Math.sin(performance.now() * 0.0025) * 0.35;
    ctx.strokeStyle = biome.borderColor;
    ctx.globalAlpha = 0.22 * pulse;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 145, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 260, 0, Math.PI * 2);
    ctx.stroke();

    // Merkez sekizgen reaktör deseni
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = ARENA_WIDTH / 2 + Math.cos(a) * 86;
      const py = ARENA_HEIGHT / 2 + Math.sin(a) * 86;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // 4 köşede neon enerji sütunları (dekoratif çevresel objeler)
    const pylons = [
      [180, 160],
      [ARENA_WIDTH - 180, 160],
      [180, ARENA_HEIGHT - 160],
      [ARENA_WIDTH - 180, ARENA_HEIGHT - 160],
    ];
    for (const [px, py] of pylons) {
      ctx.fillStyle = biome.ambientGlow;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Crisp outer arena border
    ctx.strokeStyle = biome.borderColor;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(1.5, 1.5, ARENA_WIDTH - 3, ARENA_HEIGHT - 3);
  }

  private drawPickups(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const t = performance.now() * 0.008;
    const pulse = Math.sin(t) * 0.9;
    for (const item of sim.pickups) {
      ctx.save();
      ctx.translate(item.x, item.y);

      // Yumuşak zemin gölgesi: toplanabilirleri zeminden ve mermilerden ayırır
      ctx.fillStyle = 'rgba(4, 8, 16, 0.58)';
      ctx.beginPath();
      ctx.arc(0, 0, item.radius + 3.5, 0, Math.PI * 2);
      ctx.fill();

      if (item.kind === 'xp') {
        ctx.rotate(Math.PI / 4);
        const s = Math.max(4.5, item.radius * 0.88 + pulse * 0.25);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
      } else if (item.kind === 'shard') {
        ctx.rotate(Math.PI / 4);
        const s = item.radius + pulse * 0.35;
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        // Parıltı yıldızı (toplanabilir ganimet işareti)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6);
      } else if (item.kind === 'blue_stone') {
        const s = item.radius + 1 + pulse * 0.4;
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = Math.cos(a) * s;
          const py = Math.sin(a) * s;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Parlak yeşil sağlık küresi + beyaz artı (+)
        const r = item.radius + 2 + pulse * 0.35;
        ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        const c = r * 0.6;
        ctx.fillRect(-c, -c * 0.3, c * 2, c * 0.6);
        ctx.fillRect(-c * 0.3, -c, c * 0.6, c * 2);
      }
      ctx.restore();
    }
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const img of sim.afterimages) {
      const alpha = (img.life / img.maxLife) * 0.42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = img.color;
      ctx.beginPath();
      ctx.arc(img.x, img.y, img.radius * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const e of sim.enemies) {
      if (e.aiState !== 'telegraph') continue;
      const len = e.isBoss ? 340 : 250;
      const progress = 1 - e.aiTimer / Math.max(0.01, e.telegraphDuration);
      const halfW = e.radius * 0.58;

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);

      // Net kırmızı tehlike koridoru + parlak yan şeritler
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + progress * 0.24})`;
      ctx.fillRect(0, -halfW, len, halfW * 2);

      ctx.strokeStyle = `rgba(255, 70, 95, ${0.65 + progress * 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(0, -halfW, len, halfW * 2);

      // Merkez hedef çizgisi + uç yön oku
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = `rgba(254, 202, 202, ${0.7 + progress * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(len + 10, 0);
      ctx.lineTo(len - 6, -9);
      ctx.lineTo(len - 6, 9);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const e of sim.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      const fill =
        e.hitFlashTimer > 0
          ? '#ffffff'
          : e.freezeTimer && e.freezeTimer > 0
            ? '#7dd3fc'
            : e.burnTimer && e.burnTimer > 0
              ? '#fb923c'
              : e.slowTimer > 0
                ? '#a5f3fc'
                : e.color;
      // Neon dış parlama halesi (düşmanları zeminden keskin ayırır)
      ctx.save();
      ctx.globalAlpha = e.isBoss ? 0.34 : 0.2;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * (e.isBoss ? 1.45 : 1.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = fill;
      ctx.strokeStyle =
        e.hitFlashTimer > 0
          ? '#ffffff'
          : e.freezeTimer && e.freezeTimer > 0
            ? '#e0f2fe'
            : e.burnTimer && e.burnTimer > 0
              ? '#ef4444'
              : e.isElite
                ? '#fbbf24'
                : 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = e.isElite ? 3 : 2.2;

      this.traceEnemyShape(ctx, e);
      ctx.fill();
      ctx.stroke();

      // Inner core highlight for crisp readability
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Health bar for damaged bruisers, dashers, or bosses
      if (!e.isBoss && e.hp < e.maxHp && e.maxHp >= 45) {
        const bw = e.radius * 2.1;
        const bh = 4;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(-bw / 2, -e.radius - 11, bw, bh);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(-bw / 2, -e.radius - 11, bw * ratio, bh);
      }

      ctx.restore();
    }
  }

  private traceEnemyShape(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const r = e.radius;
    ctx.beginPath();
    if (e.kind === 'swarmer') {
      // Hızlı dönen neon elmas
      ctx.rotate(performance.now() * 0.0045 + e.id);
      ctx.moveTo(0, -r * 1.08);
      ctx.lineTo(r * 0.92, 0);
      ctx.lineTo(0, r * 1.08);
      ctx.lineTo(-r * 0.92, 0);
      ctx.closePath();
    } else if (e.kind === 'bruiser') {
      // Ağır dönen zırh altıgeni
      ctx.rotate(performance.now() * 0.001 + e.id * 0.3);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (e.kind === 'spitter') {
      // Ranged triangle pointing toward velocity or upward
      const rot = Math.atan2(e.vy, e.vx) || 0;
      for (let i = 0; i < 3; i++) {
        const a = rot + (i * Math.PI * 2) / 3;
        const px = Math.cos(a) * r * 1.1;
        const py = Math.sin(a) * r * 1.1;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (e.kind === 'dasher') {
      // Sleek chevron
      const angle = e.aiState === 'telegraph' || e.aiState === 'charge' ? e.telegraphAngle : Math.atan2(e.vy, e.vx);
      ctx.rotate(angle);
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(-r * 0.9, -r * 0.85);
      ctx.lineTo(-r * 0.4, 0);
      ctx.lineTo(-r * 0.9, r * 0.85);
      ctx.closePath();
    } else if (e.bossKind === 'storm_oracle') {
      // Voltaj Kâhini: 6 köşeli dönen elektrik kristali
      ctx.rotate(performance.now() * 0.0022);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.65;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (e.bossKind === 'hive_queen') {
      // Sürü Anası: 10 loplu organik zümrüt kovan çekirdeği
      ctx.rotate(performance.now() * 0.0012);
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        const rad = i % 2 === 0 ? r * 1.06 : r * 0.84;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (e.bossKind === 'omega_titan') {
      // Nihai Muhafız (Omega Titan): 12 köşeli taçlı dev yıldız
      ctx.rotate(performance.now() * ((e.bossPhase ?? 1) >= 2 ? 0.0032 : 0.0014));
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        const rad = i % 2 === 0 ? r * 1.12 : r * 0.74;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      // Demir Muhafız: 8 köşeli ağır zırh yıldızı
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const rad = i % 2 === 0 ? r * 1.08 : r * 0.78;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }

  private drawRemotePlayers(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const rp of sim.remotePlayers.values()) {
      if (!rp.alive) continue;
      const r = 16 * rp.visualScale;
      const skin = getSkinById(rp.skinId);
      const loadout = getLoadoutById(rp.loadoutId);
      const bodyColor = skin.isRainbow
        ? `hsl(${(performance.now() * 0.18) % 360}, 90%, 62%)`
        : skin.bodyColor || loadout.color;
      const accent = skin.accentColor || loadout.accent;

      ctx.save();
      ctx.translate(rp.x, rp.y);

      // Rakip dış halkası (kırmızımsı PvP vurgusu)
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();

      if (skin.flagPattern && rp.hitFlashTimer <= 0) {
        this.drawFlagHull(ctx, r, skin.flagPattern, skin.flagColors);
      } else if (skin.pattern && skin.pattern !== 'solid' && rp.hitFlashTimer <= 0) {
        this.drawPatternHull(ctx, r, skin, bodyColor);
      } else {
        ctx.fillStyle = rp.hitFlashTimer > 0 ? '#ffffff' : bodyColor;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.rotate(rp.aimAngle);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(r + 7, 0);
      ctx.lineTo(r - 5, -5);
      ctx.lineTo(r - 5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // İsim etiketi ve canlı Can çubuğu
      const bw = 46;
      const hpRatio = Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-bw / 2, -r - 15, bw, 5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-bw / 2, -r - 15, bw * hpRatio, 5);

      ctx.font = '700 11px "Inter", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(rp.name, 0, -r - 21);

      ctx.restore();
    }
  }

  private drawOrbitals(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const p = sim.player;
    const count = p.stats.orbitals;
    if (count <= 0) return;

    const orbitRadius = 66;
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, orbitRadius, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < count; i++) {
      const angle = p.orbitalAngle + (i * Math.PI * 2) / count;
      const ox = p.x + Math.cos(angle) * orbitRadius;
      const oy = p.y + Math.sin(angle) * orbitRadius;

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = '#d8b4fe';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const p = sim.player;
    // Seviye atladıkça kontrol ettiğimiz yuvarlak da büyür
    const r = p.radius * sim.getPlayerVisualScale();

    ctx.save();
    ctx.translate(p.x, p.y);

    // Dark Guardian Özel Kalkan Halesi
    if (sim.darkShieldTimer > 0) {
      const sp = 0.65 + Math.sin(performance.now() * 0.015) * 0.35;
      ctx.strokeStyle = `rgba(192, 132, 252, ${sp})`;
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Seviye ilerledikçe görsel güçlenme auraları (Seviye 3+, 6+, 10+ & Evrim)
    const now = performance.now() * 0.002;
    if (sim.level >= 3) {
      ctx.save();
      ctx.rotate(now);
      ctx.strokeStyle = sim.weaponEvolution !== 'none' ? 'rgba(250, 204, 21, 0.65)' : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = sim.level >= 8 ? 2.4 : 1.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (sim.level >= 6) {
      ctx.save();
      ctx.rotate(-now * 1.3);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Invulnerability ring
    if (p.invulnTimer > 0) {
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle outer glow
    ctx.fillStyle = p.hitFlashTimer > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.fill();

    // Directional aim indicator + hull (or country flag pattern)
    const skin = sim.getEquippedSkin();
    const bodyColor = sim.isRainbowSkinActive()
      ? `hsl(${(performance.now() * 0.18) % 360}, 90%, 62%)`
      : p.color;

    if (skin.flagPattern && p.hitFlashTimer <= 0) {
      this.drawFlagHull(ctx, r, skin.flagPattern, skin.flagColors);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(p.aimAngle);
    } else if (skin.pattern && skin.pattern !== 'solid' && p.hitFlashTimer <= 0) {
      this.drawPatternHull(ctx, r, skin, bodyColor);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(p.aimAngle);
    } else {
      ctx.rotate(p.aimAngle);
      ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : bodyColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crisp forward turret nose
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(r + 7, 0);
    ctx.lineTo(r - 5, -6);
    ctx.lineTo(r - 5, 6);
    ctx.closePath();
    ctx.fill();

    // Center core (bayrak ve özel desen skinlerinde deseni kapatmamak için gizlenir)
    if (!skin.flagPattern && (!skin.pattern || skin.pattern === 'solid')) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPatternHull(ctx: CanvasRenderingContext2D, r: number, skin: SkinDef, bodyColor: string): void {
    const accent = skin.accentColor || '#ffffff';
    const pat = skin.pattern;
    const t = performance.now() * 0.003;

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = bodyColor;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    if (pat === 'ring') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pat === 'split') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r, r);
      ctx.lineTo(r, -r);
      ctx.lineTo(r, r);
      ctx.closePath();
      ctx.fill();
    } else if (pat === 'stripes') {
      ctx.fillStyle = accent;
      ctx.rotate(-Math.PI / 4);
      for (let x = -r * 1.5; x < r * 1.5; x += r * 0.55) {
        ctx.fillRect(x, -r * 1.5, r * 0.22, r * 3);
      }
    } else if (pat === 'checker') {
      ctx.fillStyle = accent;
      ctx.fillRect(0, -r, r, r);
      ctx.fillRect(-r, 0, r, r);
    } else if (pat === 'star') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.68 : r * 0.3;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (pat === 'core') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.34 + Math.sin(t * 2) * 0.06), 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'spiral' || pat === 'plasma') {
      ctx.rotate(t * (pat === 'plasma' ? 1.8 : 0.8));
      ctx.strokeStyle = accent;
      ctx.lineWidth = r * 0.2;
      for (let k = 0; k < 3; k++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(r * 0.32, 0, r * 0.42, 0, Math.PI);
        ctx.stroke();
      }
    } else if (pat === 'hex') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * r * 0.62;
        const py = Math.sin(a) * r * 0.62;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (pat === 'eye') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.68, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (pat === 'smile') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.18, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.18, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, r * 0.05, r * 0.38, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (pat === 'target') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawFlagHull(ctx: CanvasRenderingContext2D, r: number, flag: FlagPattern, colors?: string[]): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    if (flag === 'tr') {
      ctx.fillStyle = '#e30a17';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      // Hilal
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.16, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e30a17';
      ctx.beginPath();
      ctx.arc(-r * 0.04, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      // Yıldız
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.34, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (flag === 'az') {
      ctx.fillStyle = '#00b5e2';
      ctx.fillRect(-r, -r, r * 2, r * 0.67);
      ctx.fillStyle = '#ef3340';
      ctx.fillRect(-r, -r * 0.33, r * 2, r * 0.66);
      ctx.fillStyle = '#509e2f';
      ctx.fillRect(-r, r * 0.33, r * 2, r * 0.67);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.06, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef3340';
      ctx.beginPath();
      ctx.arc(r * 0.02, 0, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
    } else if (flag === 'de') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(-r, -r, r * 2, r * 0.67);
      ctx.fillStyle = '#dd0000';
      ctx.fillRect(-r, -r * 0.33, r * 2, r * 0.66);
      ctx.fillStyle = '#ffce00';
      ctx.fillRect(-r, r * 0.33, r * 2, r * 0.67);
    } else if (flag === 'jp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else if (flag === 'br') {
      ctx.fillStyle = '#009c3b';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.82, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.lineTo(-r * 0.82, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    } else if (flag === 'us') {
      for (let s = 0; s < 7; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#b22234' : '#ffffff';
        ctx.fillRect(-r, -r + (s * r * 2) / 7, r * 2, (r * 2) / 7 + 1);
      }
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(-r, -r, r * 1.05, r * 1.05);
    } else if (flag === 'gb') {
      ctx.fillStyle = '#012169';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.36;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      ctx.strokeStyle = '#c8102e';
      ctx.lineWidth = r * 0.2;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    } else if (flag === 'kr') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = '#cd2e3a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047a0';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.5, 0, Math.PI);
      ctx.fill();
    } else if (flag === 'tricolor_h' && colors && colors.length >= 3) {
      ctx.fillStyle = colors[0];
      ctx.fillRect(-r, -r, r * 2, r * 0.67);
      ctx.fillStyle = colors[1];
      ctx.fillRect(-r, -r * 0.33, r * 2, r * 0.66);
      ctx.fillStyle = colors[2];
      ctx.fillRect(-r, r * 0.33, r * 2, r * 0.67);
    } else if (flag === 'tricolor_v' && colors && colors.length >= 3) {
      ctx.fillStyle = colors[0];
      ctx.fillRect(-r, -r, r * 0.67, r * 2);
      ctx.fillStyle = colors[1];
      ctx.fillRect(-r * 0.33, -r, r * 0.66, r * 2);
      ctx.fillStyle = colors[2];
      ctx.fillRect(r * 0.33, -r, r * 0.67, r * 2);
    } else if (flag === 'bicolor_h' && colors && colors.length >= 2) {
      ctx.fillStyle = colors[0];
      ctx.fillRect(-r, -r, r * 2, r);
      ctx.fillStyle = colors[1];
      ctx.fillRect(-r, 0, r * 2, r);
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    // 1. Katman: Oyuncu mermileri — şık, uzatılmış lazer kapsülleri (ekranı boğmaz)
    for (const proj of sim.projectiles) {
      if (!proj.fromPlayer) continue;
      ctx.save();
      const angle = Math.atan2(proj.vy, proj.vx);
      ctx.translate(proj.x, proj.y);
      ctx.rotate(angle);
      ctx.globalAlpha = 0.86;

      const rx = Math.max(proj.radius * 1.55, 8);
      const ry = Math.max(proj.radius * 0.72, 3.5);
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(rx * 0.15, 0, rx * 0.48, ry * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Katman (EN ÜSTTE): Düşman mermileri — parlak kırmızı tehlike halkası + beyaz çekirdek
    const dangerPulse = 1 + Math.sin(performance.now() * 0.018) * 0.14;
    for (const proj of sim.projectiles) {
      if (proj.fromPlayer) continue;
      ctx.save();
      ctx.translate(proj.x, proj.y);

      // Dış tehlike halesi
      ctx.fillStyle = 'rgba(255, 30, 86, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, (proj.radius + 5) * dangerPulse, 0, Math.PI * 2);
      ctx.fill();

      // Koyu kontrast çerçeve + canlı tehlike rengi
      ctx.fillStyle = '#ff1e56';
      ctx.strokeStyle = '#14030a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Parlak beyaz çekirdek
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const sw of sim.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.42;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLightningArcs(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const arc of sim.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    for (const pt of sim.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of sim.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(13 * ft.scale)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(7, 11, 18, 0.8)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
