import { INFINITE_OVERDRIVE_CARDS, rollUpgradeCards, SYNERGY_BONUSES, UPGRADE_CARDS } from '../data/cards';
import { getBiomeById, getUltimateById } from '../data/content';
import { getSkinById } from '../data/cosmetics';
import { I18N } from '../data/i18n';
import { localizeCard } from '../data/i18nData';
import { getLoadoutById } from '../data/loadouts';
import {
  Afterimage,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  FloorFlash,
  GamePhase,
  HudSnapshot,
  LightningArc,
  Particle,
  PickupEntity,
  PlayerEntity,
  PlayerStats,
  ProjectileEntity,
  RankedSnapshot,
  RemotePlayerState,
  RunSummary,
  SaveData,
  ShockwaveRing,
  SynergyTag,
  UpgradeCardDef,
  Vec2,
  WeaponEvolutionId,
} from '../types/game';
import { AudioEngine } from './audio';

export const ARENA_WIDTH = 1600;
export const ARENA_HEIGHT = 1100;
export const FINAL_WAVE = 10;
const FIXED_DT = 1 / 60;
// Kamera kenar boşlukları: oyuncu arena kenarında bile HUD'un altında kalmasın
const CAM_MARGIN_X = 60;
const CAM_MARGIN_TOP = 110;
const CAM_MARGIN_BOTTOM = 140;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  joyX: number;
  joyY: number;
  dashPressed: boolean;
  mouseDown: boolean;
  mouseScreenX: number;
  mouseScreenY: number;
}

export interface SimulationCallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onLevelUpChoices: (cards: UpgradeCardDef[], rerollsLeft: number, level: number) => void;
  onAutoUpgradePicked?: (card: UpgradeCardDef, level: number) => void;
  onRunEnd: (summary: RunSummary) => void;
  onLocalShoot?: (shot: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    color: string;
  }) => void;
  onPvpHit?: (targetId: string, damage: number) => void;
  onLocalEliminated?: () => void;
}

export class GameSimulation {
  public phase: GamePhase = 'title';
  public isMultiplayer = false;
  public isSpectating = false;
  public remotePlayers = new Map<string, RemotePlayerState>();
  public player: PlayerEntity;
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public pickups: PickupEntity[] = [];
  public particles: Particle[] = [];
  public floorFlashes: FloorFlash[] = [];
  public playerTrail: Array<{ x: number; y: number; life: number; maxLife: number }> = [];
  public afterimages: Afterimage[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public lightningArcs: LightningArc[] = [];
  public floatingTexts: FloatingText[] = [];

  public camera: Vec2 = { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  public shakeTime = 0;
  public shakeMagnitude = 0;
  public hitStopTimer = 0;
  public screenFlashAlpha = 0;
  public screenFlashColor = '#ffffff';
  public damageVignetteTimer = 0;
  public levelUpCelebrationTimer = 0;
  private pendingDoubleWaveTimer = 0;
  private particlePool: Particle[] = [];
  private trailTimer = 0;
  private lastDamageSource = 'Arena kuşatması';

  public wave = 1;
  public waveTimer = 0;
  public waveDuration = 24;
  public runTimeSec = 0;
  public kills = 0;
  public bossesKilledInRun = 0;
  public megaBossesKilledInRun = 0;
  public totalDamageDealt = 0;
  public critsLanded = 0;
  public maxComboInRun = 0;
  public pvpBonusScore = 0;
  public shardsInRun = 0;
  public blueStonesInRun = 0;
  public level = 1;
  public xp = 0;
  public xpToNext = 26;
  public rerollsLeft = 2;
  public ultEnergy = 0;
  public darkShieldTimer = 0;
  public comboCount = 0;
  public comboTimer = 0;
  public weaponEvolution: WeaponEvolutionId = 'none';

  public pickedCards = new Map<string, number>();
  public synergyCounts: Record<SynergyTag, number> = { kinetic: 0, shock: 0, heavy: 0 };
  public currentCardChoices: UpgradeCardDef[] = [];

  private activatedSynergies = new Set<string>();
  private nextEntityId = 1;
  private spawnTimer = 0.35;
  private accumulator = 0;
  private waveBannerTimer = 0;
  private waveBannerSub = '';
  private waveBannerTitle = '';
  private bossSpawnedForWave = 0;
  private waveSpawnedCount = 0;
  private orbitalHitCooldowns = new Map<number, number>();
  private lowHpBeatTimer = 0;

  private audio: AudioEngine;
  private callbacks: SimulationCallbacks;
  private saveData: SaveData;

  constructor(audio: AudioEngine, saveData: SaveData, callbacks: SimulationCallbacks) {
    this.audio = audio;
    this.saveData = saveData;
    this.callbacks = callbacks;
    this.player = this.createPlayer(saveData);
  }

  private getDifficultyConfig() {
    const mode = this.saveData.difficulty ?? 'normal';
    if (mode === 'easy') {
      return {
        label: 'KOLAY',
        hpMult: 0.76,
        dmgMult: 0.72,
        speedMult: 0.9,
        spawnIntervalMult: 1.2,
        maxEnemiesMult: 0.82,
        healChance: 0.075,
        healAmt: 24,
        eliteMinLevel: 6,
        shardMult: 1.0,
        invulnSec: 0.62,
      };
    }
    if (mode === 'hard') {
      return {
        label: 'ZOR',
        hpMult: 2.2,
        dmgMult: 2.05,
        speedMult: 1.28,
        spawnIntervalMult: 0.64,
        maxEnemiesMult: 1.45,
        healChance: 0,
        healAmt: 0,
        eliteMinLevel: 2,
        shardMult: 2.2,
        invulnSec: 0.3,
      };
    }
    return {
      label: 'ORTA',
      hpMult: 1.78,
      dmgMult: 1.68,
      speedMult: 1.22,
      spawnIntervalMult: 0.72,
      maxEnemiesMult: 1.35,
      healChance: 0,
      healAmt: 0,
      eliteMinLevel: 2,
      shardMult: 1.55,
      invulnSec: 0.35,
    };
  }

  public updateSaveData(saveData: SaveData): void {
    this.saveData = saveData;
    this.audio.setEnabled(saveData.settings.audioEnabled);
  }

  private createPlayer(save: SaveData): PlayerEntity {
    const loadout = getLoadoutById(save.selectedLoadout);
    const lv = save.armoryLevels;

    const skin = getSkinById(save.equippedSkin);
    const apex = (lv.apex_protocol ?? 0) > 0;
    const cosmic = (lv.cosmic_ascension ?? 0) > 0;
    const eternal = (lv.eternal_singularity ?? 0) > 0;
    // Dengeli kalıcı gelişim: God Mode / AFK yok, her geliştirme anlamlı ama oyun zorlu kalır
    const skinHpBonus = Math.min(40, Math.round((skin.bonusHp ?? 0) * 0.25));
    const maxHp =
      loadout.stats.maxHp +
      lv.vitality * 8 +
      (apex ? 30 : 0) +
      (cosmic ? 50 : 0) +
      (eternal ? 80 : 0) +
      skinHpBonus;
    const skinDmgBonus = Math.min(0.2, (skin.bonusDamagePct ?? 0) / 400);
    const damageMult =
      1.9 *
      (1 +
        lv.firepower * 0.05 +
        (apex ? 0.2 : 0) +
        (cosmic ? 0.3 : 0) +
        (eternal ? 0.45 : 0) +
        skinDmgBonus);
    const fireRateMult = 2.0 * (1 + (lv.rapid_core ?? 0) * 0.04 + (cosmic ? 0.12 : 0) + (eternal ? 0.18 : 0));
    const speedMult = 1 + lv.agility * 0.035;
    const dashCdMult = Math.max(0.58, 1 - lv.agility * 0.035 - (apex ? 0.12 : 0));
    const goldenMult = 1 + (lv.golden_surge ?? 0) * 0.4;
    const novaLvl = lv.nova_emperor ?? 0;

    const stats: PlayerStats = {
      maxHp,
      hp: maxHp,
      hpRegen: (lv.regen_matrix ?? 0) * 0.25 + (eternal ? 0.5 : 0),
      moveSpeed: loadout.stats.moveSpeed * speedMult,
      damage: loadout.stats.damage * damageMult,
      fireRate: loadout.stats.fireRate * fireRateMult,
      projectileSpeed: 640,
      projectileCount: Math.min(4, loadout.stats.projectileCount + Math.min(2, lv.extra_volley ?? 0) + (eternal ? 1 : 0)),
      pierce: loadout.stats.pierce + Math.min(2, lv.pierce_core ?? 0),
      critChance: Math.min(0.45, 0.06 + (lv.crit_mastery ?? 0) * 0.03),
      critMult: 1.45 + (lv.crit_mastery ?? 0) * 0.08,
      dashCooldown: loadout.stats.dashCooldown * dashCdMult,
      dashDuration: 0.17,
      dashSpeed: 760,
      pickupRadius: 115 * (1 + lv.magnet * 0.18),
      orbitals: Math.min(4, loadout.stats.orbitals + Math.min(2, lv.orbital_guard ?? 0) + (eternal ? 1 : 0)),
      orbitalDamage: 14 * damageMult,
      chainCount: loadout.stats.chainCount + Math.min(3, lv.chain_overlord ?? 0) + (eternal ? 1 : 0),
      chainRange: 165,
      blastRadius: loadout.stats.blastRadius + Math.min(60, novaLvl * 15),
      homingStrength: Math.min(5.5, (lv.homing_ai ?? 0) * 1.8),
      dashShockwave: Math.min(3, lv.dash_nova ?? 0),
      novaInterval: novaLvl > 0 ? Math.max(5.5, 9.0 - novaLvl * 0.8) : 0,
      shardBonusMult:
        (1 + lv.greed * 0.15) *
        goldenMult *
        (apex ? 1.35 : 1) *
        (cosmic ? 1.6 : 1) *
        (eternal ? 2.0 : 1) *
        this.getDifficultyConfig().shardMult,
      xpBonusMult: 1 + (lv.xp_booster ?? 0) * 0.1 + (cosmic ? 0.2 : 0) + (eternal ? 0.3 : 0),
      waveFireLevel: 0,
      waveFrostLevel: 0,
      wavePoisonLevel: 0,
      waveDoubleLevel: 0,
    };

    return {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      aimAngle: 0,
      color: skin.bodyColor || loadout.color,
      accent: skin.accentColor || loadout.accent,
      dashTimer: 0,
      dashCooldownTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      hitFlashTimer: 0,
      fireCooldown: 0.15,
      novaTimer: 0,
      orbitalAngle: 0,
      stats,
    };
  }

  public startRun(): void {
    this.isMultiplayer = false;
    this.isSpectating = false;
    this.remotePlayers.clear();
    const loadout = getLoadoutById(this.saveData.selectedLoadout);
    this.player = this.createPlayer(this.saveData);
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floorFlashes = [];
    this.playerTrail = [];
    this.afterimages = [];
    this.shockwaves = [];
    this.lightningArcs = [];
    this.floatingTexts = [];
    this.orbitalHitCooldowns.clear();

    this.camera = { x: this.player.x, y: this.player.y };
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.hitStopTimer = 0;
    this.screenFlashAlpha = 0;
    this.damageVignetteTimer = 0;
    this.levelUpCelebrationTimer = 0;
    this.pendingDoubleWaveTimer = 0;
    this.lastDamageSource = 'Arena kuşatması';

    this.wave = 1;
    this.waveTimer = 0;
    this.waveDuration = 24;
    this.runTimeSec = 0;
    this.kills = 0;
    this.bossesKilledInRun = 0;
    this.megaBossesKilledInRun = 0;
    this.totalDamageDealt = 0;
    this.critsLanded = 0;
    this.maxComboInRun = 0;
    this.pvpBonusScore = 0;
    this.shardsInRun = 0;
    this.blueStonesInRun = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 31;
    this.rerollsLeft = 2 + this.saveData.armoryLevels.rerolls;
    this.ultEnergy = 45;
    this.darkShieldTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.weaponEvolution = 'none';

    this.pickedCards.clear();
    this.activatedSynergies.clear();
    this.synergyCounts = { kinetic: 0, shock: 0, heavy: 0 };
    this.synergyCounts[loadout.starterTag] = 1;

    this.currentCardChoices = [];
    this.spawnTimer = 1.2;
    this.accumulator = 0;
    this.bossSpawnedForWave = 0;
    this.waveSpawnedCount = 2;
    this.lowHpBeatTimer = 0;

    const t = I18N[this.saveData.language ?? 'tr'];
    const diffMode = this.saveData.difficulty ?? 'normal';
    const diffLabel =
      diffMode === 'easy'
        ? t.easy.replace(/^[^\s]+\s*/, '').toUpperCase()
        : diffMode === 'hard'
          ? t.hard.replace(/^[^\s]+\s*/, '').toUpperCase()
          : t.normal.replace(/^[^\s]+\s*/, '').toUpperCase();
    this.showWaveBanner(`${t.ingame.surviveSub} · ${diffLabel}`, `${t.hudWave} 1 / 100`);
    this.setPhase('playing');
    this.audio.playWaveWarning(false);
    this.spawnShockwave(this.player.x, this.player.y, 160, '#38bdf8', 3);

    // Rahat ve keyifli başlangıç: sadece 2 sürü
    for (let i = 0; i < 2; i++) {
      this.spawnEnemy('swarmer', false, 360);
    }
  }

  public startRankedRun(spawn: Vec2, snapshot: RankedSnapshot, myId: string): void {
    this.startRun();
    this.isMultiplayer = true;
    this.isSpectating = false;
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.camera.x = spawn.x;
    this.camera.y = spawn.y;
    this.applyRankedSnapshot(snapshot, myId);
    const t = I18N[this.saveData.language ?? 'tr'];
    this.showWaveBanner(t.ingame.rankedSub, t.ingame.rankedTitle);
  }

  public applyRankedSnapshot(snapshot: RankedSnapshot, myId: string): void {
    const seen = new Set<string>();
    for (const rp of snapshot.peers) {
      if (rp.id === myId) continue;
      seen.add(rp.id);
      const existing = this.remotePlayers.get(rp.id);
      if (existing) {
        existing.name = rp.name;
        existing.loadoutId = rp.loadoutId;
        existing.skinId = rp.skinId;
        existing.alive = rp.alive;
        existing.hp = rp.hp;
        existing.maxHp = rp.maxHp;
        existing.kills = rp.kills;
        existing.level = rp.level;
        existing.targetX = rp.x;
        existing.targetY = rp.y;
        existing.aimAngle = rp.aimAngle;
        existing.visualScale = rp.visualScale || 1;
      } else {
        this.remotePlayers.set(rp.id, {
          id: rp.id,
          name: rp.name,
          loadoutId: rp.loadoutId,
          skinId: rp.skinId,
          alive: rp.alive,
          hp: rp.hp,
          maxHp: rp.maxHp,
          kills: rp.kills,
          level: rp.level,
          x: rp.x,
          y: rp.y,
          targetX: rp.x,
          targetY: rp.y,
          aimAngle: rp.aimAngle,
          visualScale: rp.visualScale || 1,
          hitFlashTimer: 0,
        });
      }
    }
    for (const id of this.remotePlayers.keys()) {
      if (!seen.has(id)) this.remotePlayers.delete(id);
    }
  }

  public addPvpKillBonus(victimName: string, bonusScore: number): void {
    this.pvpBonusScore += bonusScore;
    this.shardsInRun += Math.round(15 * this.player.stats.shardBonusMult);
    this.blueStonesInRun += 2;
    this.audio.playLevelUp();
    this.spawnFloatingText(this.player.x, this.player.y - 42, `⚔ ${victimName} AVLANDI! +${bonusScore}`, '#fbbf24', 1.3);
  }

  public getRankedScore(): number {
    return Math.round(this.kills * 120 + this.level * 50 + this.wave * 150 + this.pvpBonusScore);
  }

  public spawnPeerProjectile(shot: {
    id: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    color: string;
  }): void {
    if (this.phase !== 'playing') return;
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      x: shot.x,
      y: shot.y,
      vx: shot.vx,
      vy: shot.vy,
      radius: Math.min(10, shot.radius),
      damage: Math.max(4, Math.min(24, shot.damage * 0.25)),
      pierceLeft: 0,
      life: 1.2,
      color: shot.color,
      isCrit: false,
      chainCount: 0,
      blastRadius: 0,
      homingStrength: 0,
      hitIds: new Set<number>(),
    });
  }

  public applyIncomingPvpHit(fromName: string, damage: number): void {
    if (!this.isMultiplayer || this.isSpectating || this.phase !== 'playing') return;
    this.spawnFloatingText(this.player.x, this.player.y - 32, `${fromName} -${Math.round(damage)}`, '#fb7185', 1.0);
    this.damagePlayer(damage);
  }

  public endMultiplayerMatch(victory: boolean): void {
    if (!this.isMultiplayer) return;
    if (victory) {
      this.shardsInRun += Math.round(100 * this.player.stats.shardBonusMult);
      this.blueStonesInRun += 15;
    }
    this.finishRun(victory);
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.callbacks.onPhaseChange(phase);
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public quitToGameOver(): void {
    if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'levelup') {
      this.finishRun(false);
    }
  }

  public returnToTitle(): void {
    this.setPhase('title');
  }

  public chooseCard(index: number): void {
    if (this.phase !== 'levelup') return;
    const card = this.currentCardChoices[index];
    if (!card) return;

    this.applyUpgradeCard(card);
    this.currentCardChoices = [];
    this.setPhase('playing');
  }

  private applyUpgradeCard(card: UpgradeCardDef): void {
    card.apply(this.player.stats);
    this.pickedCards.set(card.id, (this.pickedCards.get(card.id) ?? 0) + 1);

    for (const tag of card.tags) {
      this.synergyCounts[tag] += 1;
      this.checkSynergyUnlock(tag);
    }

    this.spawnShockwave(this.player.x, this.player.y, 110, '#38bdf8', 3);
    this.audio.playPickup(true);
  }

  private pickBestAutoCard(choices: UpgradeCardDef[]): UpgradeCardDef {
    const rarityScore: Record<UpgradeCardDef['rarity'], number> = {
      common: 6,
      rare: 16,
      epic: 30,
    };

    let best = choices[0];
    let bestScore = -Infinity;

    for (const card of choices) {
      let score = rarityScore[card.rarity] + Math.random() * 6;
      for (const tag of card.tags) {
        const c = this.synergyCounts[tag];
        if (c === 1 || c === 3) score += 18; // Sinerji II veya IV açar
        else if (c > 0) score += 7;
      }
      if (score > bestScore) {
        bestScore = score;
        best = card;
      }
    }
    return best;
  }

  public rerollCards(): boolean {
    if (this.phase !== 'levelup' || this.rerollsLeft <= 0) return false;
    this.rerollsLeft -= 1;
    this.currentCardChoices = rollUpgradeCards(this.pickedCards, 3, this.level);
    this.audio.playDash();
    this.callbacks.onLevelUpChoices(this.currentCardChoices, this.rerollsLeft, this.level);
    return true;
  }

  public getSelectedBiome() {
    return getBiomeById(this.saveData.selectedBiome ?? 'obsidian');
  }

  public getGraphicsSettings() {
    return {
      quality: this.saveData.settings.graphicsQuality ?? 'high',
      neonGlow: this.saveData.settings.neonGlow ?? true,
      particleDensity: this.saveData.settings.particleDensity ?? 'high',
    };
  }

  public getSelectedUltimate() {
    return getUltimateById(this.saveData.selectedUltimate ?? 'frost_breaker');
  }

  public triggerWaveBreakerUltimate(): boolean {
    if (this.phase !== 'playing' || this.ultEnergy < 100) return false;
    this.ultEnergy = 0;
    this.fireWaveBreakerPulse(false);
    if (this.player.stats.waveDoubleLevel > 0) {
      this.pendingDoubleWaveTimer = 0.36;
    }
    return true;
  }

  private fireWaveBreakerPulse(isEcho: boolean): void {
    const ult = this.getSelectedUltimate();
    const p = this.player;
    const s = p.stats;
    const baseDmg = s.damage * (isEcho ? 0.85 : 1);
    const radiusBoost = 1 + s.waveFireLevel * 0.16;

    // Ekran kısa süreliğine aydınlanır + güçlü sarsıntı + geri savurma dalgası
    this.screenFlashAlpha = isEcho ? 0.34 : 0.52;
    this.screenFlashColor = ult.color;
    this.triggerScreenShake(isEcho ? 0.24 : 0.36, isEcho ? 8 : 12);
    this.audio.playLevelUp();

    // Kartlarla geliştirilebilen ek dalga etkilerini (ateş/buz/zehir) her patlamada uygula
    const applyCardMods = (e: EnemyEntity) => {
      if (s.waveFireLevel > 0) {
        e.burnTimer = Math.max(e.burnTimer ?? 0, 4.0);
        e.burnDps = Math.max(e.burnDps ?? 0, baseDmg * (0.7 + s.waveFireLevel * 0.35));
      }
      if (s.waveFrostLevel > 0) {
        e.freezeTimer = Math.max(e.freezeTimer ?? 0, e.isBoss ? 1.2 : 2.2 + s.waveFrostLevel * 0.5);
        e.slowTimer = Math.max(e.slowTimer, 4.0);
      }
      if (s.wavePoisonLevel > 0) {
        e.burnTimer = Math.max(e.burnTimer ?? 0, 5.0);
        e.burnDps = Math.max(e.burnDps ?? 0, baseDmg * (0.85 + s.wavePoisonLevel * 0.4));
        e.slowTimer = Math.max(e.slowTimer, 3.5);
      }
    };

    if (ult.id === 'frost_breaker') {
      const radius = 470 * radiusBoost;
      this.spawnShockwave(p.x, p.y, radius, '#38bdf8', 6);
      this.spawnShockwave(p.x, p.y, radius * 0.65, '#e0f2fe', 4);
      this.spawnParticles(p.x, p.y, 50, '#bae6fd', 320);
      this.spawnFloatingText(p.x, p.y - 46, isEcho ? '❄️ ÇİFT BUZ DALGASI!' : '❄️ FROST BREAKER!', '#7dd3fc', 1.5);
      this.audio.playShock();
      for (const e of this.enemies.slice()) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
          e.freezeTimer = e.isBoss ? 1.9 : 3.8;
          applyCardMods(e);
          this.damageEnemy(e, baseDmg * 1.5, false, p.x, p.y, 460);
        }
      }
    } else if (ult.id === 'thunderstorm') {
      const radius = 360 * radiusBoost;
      this.spawnShockwave(p.x, p.y, radius, '#facc15', 5.5);
      this.spawnFloatingText(p.x, p.y - 46, isEcho ? '⚡ ÇİFT FIRTINA!' : '⚡ THUNDERSTORM!', '#fde047', 1.5);
      this.audio.playShock();
      const targets = this.enemies
        .filter((e) => e.hp > 0)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 15);
      let prev: Vec2 = { x: p.x, y: p.y };
      for (const target of targets) {
        const midX = (prev.x + target.x) / 2 + (Math.random() - 0.5) * 34;
        const midY = (prev.y + target.y) / 2 + (Math.random() - 0.5) * 34;
        this.lightningArcs.push({
          points: [prev, { x: midX, y: midY }, { x: target.x, y: target.y }],
          color: '#fde047',
          life: 0.3,
          maxLife: 0.3,
        });
        prev = { x: target.x, y: target.y };
        applyCardMods(target);
        this.damageEnemy(target, baseDmg * 2.4, true, p.x, p.y, 440);
      }
    } else {
      const radius = 320 * radiusBoost;
      this.darkShieldTimer = Math.max(this.darkShieldTimer, 4.4);
      this.spawnShockwave(p.x, p.y, radius, '#a855f7', 6);
      this.spawnShockwave(p.x, p.y, radius * 0.65, '#f0abfc', 4);
      this.spawnParticles(p.x, p.y, 46, '#c084fc', 310);
      this.spawnFloatingText(p.x, p.y - 46, isEcho ? '🛡️ ÇİFT KALKAN!' : '🛡️ DARK GUARDIAN!', '#d8b4fe', 1.5);
      this.audio.playExplosion();
      for (const e of this.enemies.slice()) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
          applyCardMods(e);
          this.damageEnemy(e, baseDmg * 2.5, true, p.x, p.y, 560);
        }
      }
    }
  }

  private checkSynergyUnlock(tag: SynergyTag): void {
    const count = this.synergyCounts[tag];
    const s = this.player.stats;
    const def = SYNERGY_BONUSES[tag];

    if (count >= 2 && !this.activatedSynergies.has(`${tag}:2`)) {
      this.activatedSynergies.add(`${tag}:2`);
      if (tag === 'kinetic') {
        s.fireRate *= 1.12;
        s.moveSpeed *= 1.06;
      } else if (tag === 'shock') {
        s.chainCount += 1;
      } else if (tag === 'heavy') {
        s.damage *= 1.15;
      }
      const t = I18N[this.saveData.language ?? 'tr'];
      this.spawnFloatingText(this.player.x, this.player.y - 34, `${t.synergies[tag].toUpperCase()} II ${t.ingame.synergyActive}`, def.color, 1.25);
    }

    if (count >= 4 && !this.activatedSynergies.has(`${tag}:4`)) {
      this.activatedSynergies.add(`${tag}:4`);
      const t = I18N[this.saveData.language ?? 'tr'];
      if (tag === 'kinetic') {
        s.projectileCount += 1;
        s.critChance = Math.min(0.85, s.critChance + 0.1);
        if (this.weaponEvolution === 'none') {
          this.weaponEvolution = 'hyper_railcannon';
          s.pierce += 2;
          s.fireRate *= 1.15;
          this.spawnFloatingText(this.player.x, this.player.y - 72, t.ingame.evoRail, '#38bdf8', 1.45);
        }
      } else if (tag === 'shock') {
        s.chainCount += 1;
        if (this.weaponEvolution === 'none') {
          this.weaponEvolution = 'storm_lance';
          s.chainCount += 2;
          s.damage *= 1.18;
          this.spawnFloatingText(this.player.x, this.player.y - 72, t.ingame.evoStorm, '#c084fc', 1.45);
        }
      } else if (tag === 'heavy') {
        s.blastRadius += 28;
        if (this.weaponEvolution === 'none') {
          this.weaponEvolution = 'supernova_cannon';
          s.blastRadius += 35;
          s.damage *= 1.22;
          this.spawnFloatingText(this.player.x, this.player.y - 72, t.ingame.evoNova, '#fb923c', 1.45);
        }
      }
      this.spawnFloatingText(this.player.x, this.player.y - 52, `${t.synergies[tag].toUpperCase()} IV ${t.ingame.synergyPeak}`, def.color, 1.4);
    }
  }

  public step(rawDt: number, input: InputState, viewportW: number, viewportH: number): void {
    // Clamp dt so tab switching never causes huge jumps
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.phase === 'title') {
      // Gentle ambient camera drift on title screen
      this.camera.x = ARENA_WIDTH / 2 + Math.cos(performance.now() * 0.00025) * 90;
      this.camera.y = ARENA_HEIGHT / 2 + Math.sin(performance.now() * 0.0002) * 60;
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    this.accumulator += dt;
    let subSteps = 0;
    while (this.accumulator >= FIXED_DT && subSteps < 4) {
      this.fixedUpdate(FIXED_DT, input, viewportW, viewportH);
      this.accumulator -= FIXED_DT;
      subSteps++;
      if (this.phase !== 'playing') {
        this.accumulator = 0;
        break;
      }
    }
  }

  private fixedUpdate(dt: number, input: InputState, viewportW: number, viewportH: number): void {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateVisualEffects(dt * 0.35);
      return;
    }

    this.runTimeSec += dt;
    this.waveTimer += dt;
    if (this.screenFlashAlpha > 0) this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 1.85);
    if (this.pendingDoubleWaveTimer > 0) {
      this.pendingDoubleWaveTimer -= dt;
      if (this.pendingDoubleWaveTimer <= 0) {
        this.fireWaveBreakerPulse(true);
      }
    }
    if (this.darkShieldTimer > 0) this.darkShieldTimer = Math.max(0, this.darkShieldTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    }

    this.updateWaveDirector(dt);
    this.updateRemotePlayers(dt);
    if (!this.isSpectating) {
      this.updatePlayer(dt, input, viewportW, viewportH);
      this.updateLowHpWarning(dt);
      this.updateOrbitals(dt);
    }
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    if (!this.isSpectating) {
      this.updatePickups(dt);
    }
    this.updateVisualEffects(dt);
    this.updateCamera(dt, viewportW, viewportH);
  }

  private updateRemotePlayers(dt: number): void {
    const smooth = Math.min(1, dt * 14);
    for (const rp of this.remotePlayers.values()) {
      rp.x += (rp.targetX - rp.x) * smooth;
      rp.y += (rp.targetY - rp.y) * smooth;
      if (rp.hitFlashTimer > 0) rp.hitFlashTimer = Math.max(0, rp.hitFlashTimer - dt);
    }
  }

  private getWaveEnemyQuota(wave: number): number {
    if (wave === 1) return 5;
    if (wave === 2) return 12;
    if (wave === 3) return 24;
    if (wave === 4) return 38;
    return 38 + (wave - 4) * 14;
  }

  private updateWaveDirector(dt: number): void {
    const MAX_WAVES = 100;
    const currentQuota = this.getWaveEnemyQuota(this.wave);
    const waveClearedEarly = this.waveSpawnedCount >= currentQuota && this.enemies.length === 0 && this.waveTimer >= 2.5;
    if (this.wave < MAX_WAVES && (this.waveTimer >= this.waveDuration || waveClearedEarly)) {
      this.wave += 1;
      this.waveTimer = 0;
      this.waveSpawnedCount = 0;
      this.waveDuration = Math.min(34, 24 + Math.min(10, this.wave - 1) * 1.0);

      // Dalga temizleme kristal ödülü (yüksek dalgalarda katlanır)
      const waveScale = 4 + this.wave * 3 + Math.floor(this.wave / 10) * 18;
      const bonus = Math.round(waveScale * this.player.stats.shardBonusMult);
      this.shardsInRun += bonus;
      const waveBlue = 1 + Math.floor(this.wave / 4);
      this.blueStonesInRun += waveBlue;
      this.spawnFloatingText(this.player.x, this.player.y - 28, `+${bonus}◆  +${waveBlue}💠`, '#38bdf8', 1.15);

      const t = I18N[this.saveData.language ?? 'tr'];
      const isFinalWave = this.wave === MAX_WAVES;
      const isMegaBossWave = this.wave % 10 === 0;
      const isBossWave = !isMegaBossWave && this.wave % 3 === 0;
      if (isFinalWave) {
        this.showWaveBanner(t.ingame.finalWaveSub, `${t.hudWave} 100 — ${t.ingame.bossFinal}`);
      } else if (isMegaBossWave) {
        this.showWaveBanner(t.ingame.megaBossSub, `${t.hudWave} ${this.wave}/100 — ${t.ingame.bossFinal}`);
      } else {
        this.showWaveBanner(
          isBossWave ? t.ingame.bossWarnSub : t.ingame.threatSub,
          isBossWave ? `${t.hudWave} ${this.wave}/100 — ${t.ingame.bossIron}` : `${t.hudWave} ${this.wave} / 100`
        );
      }
      this.audio.playWaveWarning(isBossWave || isMegaBossWave);

      if (isMegaBossWave && this.bossSpawnedForWave !== this.wave) {
        this.bossSpawnedForWave = this.wave;
        this.spawnEnemy('warden', true);
      } else if (isBossWave && this.bossSpawnedForWave !== this.wave) {
        this.bossSpawnedForWave = this.wave;
        this.spawnEnemy('warden');
      }
    }

    // Dalga başına net düşman kotası:
    // 1. Dalga: 5 düşman (maks 3) | 2. Dalga: 12 düşman (maks 5) | 3-4+ Dalgalarda levelle artan yoğunluk
    const quota = this.getWaveEnemyQuota(this.wave);
    if (this.waveSpawnedCount >= quota) return;

    const diff = this.getDifficultyConfig();
    this.spawnTimer -= dt;
    const maxEnemies =
      this.wave === 1
        ? 3
        : this.wave === 2
          ? 5
          : this.wave === 3
            ? Math.min(18, 10 + Math.floor(this.level * 1.1))
            : Math.min(115, Math.floor((16 + this.wave * 4.5 + (this.level - 1) * 1.5) * diff.maxEnemiesMult));

    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval =
        this.wave === 1
          ? 1.45
          : this.wave === 2
            ? 0.82
            : Math.max(0.18, (0.95 - this.wave * 0.06 - (this.level - 1) * 0.015) * diff.spawnIntervalMult);
      this.spawnTimer = interval;

      const baseBatch =
        this.wave <= 2
          ? 1
          : (this.wave >= 4 ? 2 : 1) + (this.level >= 4 ? 1 : 0) + (this.level >= 12 ? 1 : 0);
      const toSpawn = Math.min(baseBatch, quota - this.waveSpawnedCount, maxEnemies - this.enemies.length);
      for (let i = 0; i < toSpawn; i++) {
        this.spawnEnemy(this.pickEnemyKindForWave());
        this.waveSpawnedCount += 1;
      }
    }
  }

  private pickEnemyKindForWave(): EnemyKind {
    const r = Math.random();
    // İlk 2 dalga rahat ve keyifli: 1. dalgada sadece sürü + nadir ağır, 2. dalgada hafif menzilli, 3+ dalgada tam kadro
    if (this.wave === 1) {
      return r < 0.85 ? 'swarmer' : 'bruiser';
    }
    if (this.wave === 2) {
      if (r < 0.62) return 'swarmer';
      if (r < 0.86) return 'bruiser';
      return 'spitter';
    }
    if (r < 0.38) return 'swarmer';
    if (r < 0.62) return 'bruiser';
    if (r < 0.81) return 'spitter';
    return 'dasher';
  }

  private spawnEnemy(kind: EnemyKind, isFinal = false, customMinDist?: number): void {
    // Güvenli doğma noktası: arena sınırına kırpıldıktan sonra bile oyuncudan uzak olmalı
    const { x, y } = this.pickSpawnPoint(customMinDist ?? (kind === 'warden' ? 460 : 340));

    // Seçilen zorluk moduna göre (Kolay / Orta / Zor) ölçekleme + İlk 2 dalgada keyifli yumuşak giriş eğrisi
    const diff = this.getDifficultyConfig();
    const earlyHpEase = this.wave === 1 ? 0.6 : this.wave === 2 ? 0.78 : 1;
    const earlyDmgEase = this.wave === 1 ? 0.65 : this.wave === 2 ? 0.8 : 1;
    const earlySpdEase = this.wave === 1 ? 0.84 : this.wave === 2 ? 0.92 : 1;
    const lvl = this.level - 1;
    const hpScale =
      (1 + (this.wave - 1) * 0.32 + lvl * (kind === 'warden' ? 0.065 : 0.13)) *
      (1 + Math.max(0, lvl - 2) * 0.035) *
      diff.hpMult *
      earlyHpEase;
    const dmgScale = (1 + (this.wave - 1) * 0.19 + lvl * 0.06) * diff.dmgMult * earlyDmgEase;
    const speedBonus = Math.min(76, lvl * 2.8);

    let radius = 14;
    let hp = 29 * hpScale;
    let speed = (138 + this.wave * 4.2 + speedBonus) * earlySpdEase;
    let damage = 11 * dmgScale;
    let xpValue = 8;
    let shardChance = 0.12;
    let color = '#FF3158';
    let knockbackResist = 0;
    let isBoss = false;
    let isElite = false;
    let bossKind: EnemyEntity['bossKind'];
    let name: string | undefined;

    if (kind === 'bruiser') {
      radius = 22;
      hp = 90 * hpScale;
      speed = 80 + this.wave * 2.2 + speedBonus * 0.58;
      damage = 19 * dmgScale;
      xpValue = 18;
      shardChance = 0.3;
      color = '#B34BFA';
      knockbackResist = 0.66;
    } else if (kind === 'spitter') {
      radius = 15;
      hp = 41 * hpScale;
      speed = 105 + this.wave * 2.8 + speedBonus * 0.7;
      damage = 13 * dmgScale;
      xpValue = 14;
      shardChance = 0.22;
      color = '#FFD700';
      knockbackResist = 0.16;
    } else if (kind === 'dasher') {
      radius = 15;
      hp = 50 * hpScale;
      speed = 130 + this.wave * 3.2 + speedBonus * 0.85;
      damage = 17 * dmgScale;
      xpValue = 16;
      shardChance = 0.28;
      color = '#FF8A2B';
      knockbackResist = 0.26;
    } else if (kind === 'warden') {
      radius = 34;
      hp = 1020 * hpScale;
      speed = 94 + this.wave * 2.2 + speedBonus * 0.42;
      damage = 25 * dmgScale;
      xpValue = 95;
      shardChance = 1;
      knockbackResist = 0.88;
      isBoss = true;

      const t = I18N[this.saveData.language ?? 'tr'];
      if (isFinal) {
        bossKind = 'omega_titan';
        radius = 52;
        hp = 2750 * hpScale;
        speed = 90 + speedBonus * 0.38;
        damage = 31 * dmgScale;
        color = '#dc2626';
        knockbackResist = 0.95;
        name = `${t.ingame.bossFinal} (${this.wave}/100)`;
      } else {
        const cycle = Math.floor(this.wave / 3) % 3;
        if (cycle === 2) {
          bossKind = 'storm_oracle';
          color = '#a855f7';
          speed = 86 + this.wave * 2 + speedBonus * 0.38;
          hp = 960 * hpScale;
          name = `${t.ingame.bossStorm} (${this.wave}/100)`;
        } else if (cycle === 0) {
          bossKind = 'hive_queen';
          color = '#10b981';
          speed = 82 + this.wave * 2 + speedBonus * 0.35;
          hp = 1100 * hpScale;
          name = `${t.ingame.bossHive} (${this.wave}/100)`;
        } else {
          bossKind = 'iron_warden';
          color = '#ef4444';
          name = `${t.ingame.bossIron} (${this.wave}/100)`;
        }
      }
    }

    // Zorluk hız çarpanı
    speed *= diff.speedMult;

    // Seçilen moda göre normal düşmanlar artan olasılıkla Elit olarak doğar
    if (!isBoss && this.level >= diff.eliteMinLevel) {
      const eliteChance = Math.min(0.32, (this.level - (diff.eliteMinLevel - 1)) * 0.026);
      if (Math.random() < eliteChance) {
        isElite = true;
        radius = Math.round(radius * 1.18);
        hp *= 1.82;
        damage *= 1.26;
        speed *= 1.08;
        xpValue = Math.round(xpValue * 2.2);
        shardChance = Math.min(1, shardChance + 0.45);
        knockbackResist = Math.min(0.85, knockbackResist + 0.25);
      }
    }

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed,
      damage,
      xpValue,
      shardChance,
      color,
      hitFlashTimer: 0,
      slowTimer: 0,
      aiTimer: kind === 'warden' ? 0.9 : 1.2 + Math.random() * 1.1,
      aiState: 'chase',
      telegraphAngle: 0,
      telegraphDuration: 0,
      knockbackResist,
      isBoss,
      isFinal,
      isElite,
      bossKind,
      bossPhase: 1,
      bossStep: 0,
      name,
    });

    // Boss özel giriş animasyonu: şok dalgası, kısa kızıl ekran aydınlanması ve sarsıntı
    if (isBoss) {
      this.screenFlashAlpha = isFinal ? 0.42 : 0.28;
      this.screenFlashColor = color;
      this.triggerScreenShake(0.32, isFinal ? 12 : 8);
      this.spawnShockwave(x, y, isFinal ? 260 : 180, color, 5);
      this.spawnParticles(x, y, 36, color, 280);
    }
  }

  private pickSpawnPoint(minDist: number): Vec2 {
    const p = this.player;
    const pad = 40;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = minDist + 40 + Math.random() * 220;
      const x = Math.max(pad, Math.min(ARENA_WIDTH - pad, p.x + Math.cos(angle) * dist));
      const y = Math.max(pad, Math.min(ARENA_HEIGHT - pad, p.y + Math.sin(angle) * dist));
      if (Math.hypot(x - p.x, y - p.y) >= minDist) return { x, y };
    }
    // Yedek: oyuncuya en uzak köşe
    const corners: Vec2[] = [
      { x: pad, y: pad },
      { x: ARENA_WIDTH - pad, y: pad },
      { x: pad, y: ARENA_HEIGHT - pad },
      { x: ARENA_WIDTH - pad, y: ARENA_HEIGHT - pad },
    ];
    let best = corners[0];
    let bestD = -1;
    for (const c of corners) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    return { x: best.x + (Math.random() - 0.5) * 60, y: best.y + (Math.random() - 0.5) * 60 };
  }

  private updatePlayer(dt: number, input: InputState, viewportW: number, viewportH: number): void {
    const p = this.player;
    const s = p.stats;

    // Passive HP regen
    if (s.hp < s.maxHp && s.hpRegen > 0) {
      s.hp = Math.min(s.maxHp, s.hp + s.hpRegen * dt);
    }

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.muzzleFlashTimer && p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    if (p.dashCooldownTimer > 0) p.dashCooldownTimer = Math.max(0, p.dashCooldownTimer - dt);

    // Movement vector (WASD/Oklar -> Sanal Joystick -> Fare)
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (mx === 0 && my === 0 && Math.hypot(input.joyX, input.joyY) > 0.12) {
      mx = input.joyX;
      my = input.joyY;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
    } else if (mx === 0 && my === 0 && input.mouseDown && this.saveData.settings.mouseMove) {
      const worldMouseX = this.camera.x - viewportW / 2 + input.mouseScreenX;
      const worldMouseY = this.camera.y - viewportH / 2 + input.mouseScreenY;
      const dx = worldMouseX - p.x;
      const dy = worldMouseY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 18) {
        mx = dx / dist;
        my = dy / dist;
      }
    } else if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
    }

    // Trigger Dash
    if (input.dashPressed && p.dashCooldownTimer <= 0 && p.dashTimer <= 0) {
      input.dashPressed = false;
      p.dashTimer = s.dashDuration;
      p.dashCooldownTimer = s.dashCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, s.dashDuration + 0.14);
      if (mx !== 0 || my !== 0) {
        p.dashDirX = mx;
        p.dashDirY = my;
      } else {
        p.dashDirX = Math.cos(p.aimAngle);
        p.dashDirY = Math.sin(p.aimAngle);
      }
      this.audio.playDash();
      this.spawnParticles(p.x, p.y, 10, p.accent, 180);

      if (s.dashShockwave > 0) {
        const radius = 115 + s.dashShockwave * 32;
        this.triggerAreaBlast(p.x, p.y, radius, s.damage * (1.25 + s.dashShockwave * 0.45), '#c084fc', true);
      }
    } else {
      input.dashPressed = false;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDirX * s.dashSpeed;
      p.vy = p.dashDirY * s.dashSpeed;
      const skin = getSkinById(this.saveData.equippedSkin);
      const trailColor = skin.isRainbow
        ? `hsl(${(performance.now() * 0.25) % 360}, 92%, 65%)`
        : skin.trailColor || p.color;
      this.afterimages.push({
        x: p.x,
        y: p.y,
        radius: p.radius * this.getPlayerVisualScale(),
        color: trailColor,
        life: 0.22,
        maxLife: 0.22,
      });
    } else {
      p.vx = mx * s.moveSpeed;
      p.vy = my * s.moveSpeed;
    }

    const edgePad = Math.max(p.radius + 14, p.radius * this.getPlayerVisualScale() + 8);
    p.x = Math.max(edgePad, Math.min(ARENA_WIDTH - edgePad, p.x + p.vx * dt));
    p.y = Math.max(edgePad, Math.min(ARENA_HEIGHT - edgePad, p.y + p.vy * dt));

    // Hareket ederken arkada kısa neon enerji izi
    if (Math.hypot(p.vx, p.vy) > 40) {
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = 0.032;
        if (this.playerTrail.length < 22) {
          this.playerTrail.push({ x: p.x, y: p.y, life: 0.24, maxLife: 0.24 });
        }
      }
    }

    // Pulse Reactor Nova
    if (s.novaInterval > 0) {
      p.novaTimer += dt;
      if (p.novaTimer >= s.novaInterval) {
        p.novaTimer = 0;
        this.triggerAreaBlast(p.x, p.y, 185, s.damage * 1.9, '#c084fc', true);
        this.audio.playShock();
      }
    }

    // Smart Auto-Aim & Firing
    const target = this.findNearestEnemy(p.x, p.y, 680);
    if (target) {
      p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
    } else if (mx !== 0 || my !== 0) {
      p.aimAngle = Math.atan2(my, mx);
    }

    p.fireCooldown -= dt;
    if (p.fireCooldown <= 0 && target) {
      p.fireCooldown = 1 / s.fireRate;
      this.firePlayerVolley(p.aimAngle);
    }
  }

  private firePlayerVolley(baseAngle: number): void {
    const p = this.player;
    const s = p.stats;
    p.muzzleFlashTimer = 0.09;
    const count = s.projectileCount;
    const spreadStep = count > 1 ? Math.min(0.16, 0.42 / count) : 0;
    // Seviye atladıkça mermiler büyür (görsel + isabet alanı), en fazla 2.2 kat
    const sizeMult = Math.min(2.2, 1 + (this.level - 1) * 0.07) * (this.weaponEvolution !== 'none' ? 1.18 : 1);
    const comboCritBonus = Math.min(0.22, Math.floor(this.comboCount / 3) * 0.015);

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spreadStep;
      const angle = baseAngle + offset;
      const isCrit = Math.random() < Math.min(0.95, s.critChance + comboCritBonus);
      const dmg = s.damage * (isCrit ? s.critMult : 1);

      const skin = getSkinById(this.saveData.equippedSkin);
      const evoColor =
        this.weaponEvolution === 'hyper_railcannon'
          ? '#22d3ee'
          : this.weaponEvolution === 'storm_lance'
            ? '#d8b4fe'
            : this.weaponEvolution === 'supernova_cannon'
              ? '#fb923c'
              : '';
      const projColor = isCrit
        ? '#fde047'
        : evoColor ||
          (skin.isRainbow
            ? `hsl(${(performance.now() * 0.25 + i * 32) % 360}, 92%, 66%)`
            : skin.projectileColor || p.color);

      const sx = p.x + Math.cos(angle) * (p.radius * this.getPlayerVisualScale() + 6);
      const sy = p.y + Math.sin(angle) * (p.radius * this.getPlayerVisualScale() + 6);
      const svx = Math.cos(angle) * s.projectileSpeed;
      const svy = Math.sin(angle) * s.projectileSpeed;
      const srad = (isCrit ? 6.5 : 5) * sizeMult;

      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: svx,
        vy: svy,
        radius: srad,
        damage: dmg,
        pierceLeft: s.pierce,
        life: 1.4,
        color: projColor,
        isCrit,
        chainCount: s.chainCount,
        blastRadius: s.blastRadius,
        homingStrength: s.homingStrength,
        hitIds: new Set<number>(),
      });

      if (this.isMultiplayer && i === 0) {
        this.callbacks.onLocalShoot?.({
          x: sx,
          y: sy,
          vx: svx,
          vy: svy,
          radius: srad,
          damage: dmg,
          color: projColor,
        });
      }
    }

    this.audio.playShoot(s.blastRadius > 0);
  }

  private updateOrbitals(dt: number): void {
    const p = this.player;
    const count = p.stats.orbitals;
    if (count <= 0) return;

    p.orbitalAngle += dt * 3.4;
    const orbitRadius = 66;

    for (const [id, cd] of this.orbitalHitCooldowns.entries()) {
      if (cd - dt <= 0) this.orbitalHitCooldowns.delete(id);
      else this.orbitalHitCooldowns.set(id, cd - dt);
    }

    for (let i = 0; i < count; i++) {
      const angle = p.orbitalAngle + (i * Math.PI * 2) / count;
      const ox = p.x + Math.cos(angle) * orbitRadius;
      const oy = p.y + Math.sin(angle) * orbitRadius;

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (!e || e.hp <= 0) continue;
        if (this.orbitalHitCooldowns.has(e.id)) continue;
        const dist = Math.hypot(e.x - ox, e.y - oy);
        if (dist <= e.radius + 13) {
          this.orbitalHitCooldowns.set(e.id, 0.25);
          this.damageEnemy(e, p.stats.orbitalDamage, false, ox, oy, 120);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Optional homing steering for player shots
      if (proj.fromPlayer && proj.homingStrength > 0) {
        const nearest = this.findNearestEnemy(proj.x, proj.y, 260, proj.hitIds);
        if (nearest) {
          const desiredAngle = Math.atan2(nearest.y - proj.y, nearest.x - proj.x);
          const curAngle = Math.atan2(proj.vy, proj.vx);
          const speed = Math.hypot(proj.vx, proj.vy);
          let diff = desiredAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAngle = curAngle + Math.max(-proj.homingStrength * dt, Math.min(proj.homingStrength * dt, diff));
          proj.vx = Math.cos(nextAngle) * speed;
          proj.vy = Math.sin(nextAngle) * speed;
        }
      }

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (proj.x < 0 || proj.x > ARENA_WIDTH || proj.y < 0 || proj.y > ARENA_HEIGHT) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromPlayer) {
        let destroyed = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          // Patlama/zincir aynı karede birden fazla düşmanı silebilir; dizin geçersiz kalabilir
          const e = this.enemies[j];
          if (!e || e.hp <= 0) continue;
          if (proj.hitIds.has(e.id)) continue;
          const dist = Math.hypot(e.x - proj.x, e.y - proj.y);
          if (dist <= e.radius + proj.radius) {
            proj.hitIds.add(e.id);
            this.damageEnemy(e, proj.damage, proj.isCrit, proj.x, proj.y, 90);

            if (proj.chainCount > 0) {
              this.triggerChainLightning(e, proj.damage * 0.65, proj.chainCount);
            }
            if (proj.blastRadius > 0) {
              this.triggerAreaBlast(proj.x, proj.y, proj.blastRadius, proj.damage * 0.6, '#fb923c', false);
            }

            if (proj.pierceLeft > 0) {
              proj.pierceLeft -= 1;
            } else {
              destroyed = true;
              break;
            }
          }
        }
        if (!destroyed && this.isMultiplayer) {
          // Çok oyunculu PvP: rakiplere isabet kontrolü
          for (const rp of this.remotePlayers.values()) {
            if (!rp.alive) continue;
            const rpDist = Math.hypot(rp.x - proj.x, rp.y - proj.y);
            if (rpDist <= 18 * rp.visualScale + proj.radius) {
              const pvpDmg = Math.max(4, Math.min(26, proj.damage * 0.22));
              rp.hitFlashTimer = 0.12;
              this.callbacks.onPvpHit?.(rp.id, pvpDmg);
              if (this.saveData.settings.damageNumbers) {
                this.spawnFloatingText(rp.x, rp.y - 24, `-${Math.round(pvpDmg)}`, '#fb7185', 1.05);
              }
              this.audio.playHit(true);
              destroyed = true;
              break;
            }
          }
        }
        if (destroyed) {
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy projectile hitting player
        const dist = Math.hypot(p.x - proj.x, p.y - proj.y);
        if (dist <= p.radius + proj.radius) {
          this.damagePlayer(proj.damage, I18N[this.saveData.language ?? 'tr'].ingame.causeProjectile);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private triggerChainLightning(origin: EnemyEntity, damage: number, jumps: number): void {
    const visited = new Set<number>([origin.id]);
    let current: Vec2 = { x: origin.x, y: origin.y };
    const range = this.player.stats.chainRange;
    const applySlow = this.synergyCounts.shock >= 4;

    for (let step = 0; step < jumps; step++) {
      let best: EnemyEntity | null = null;
      let bestDist = range;
      for (const e of this.enemies) {
        if (visited.has(e.id) || e.hp <= 0) continue;
        const d = Math.hypot(e.x - current.x, e.y - current.y);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (!best) break;
      visited.add(best.id);

      // Jagged lightning polyline
      const midX = (current.x + best.x) / 2 + (Math.random() - 0.5) * 24;
      const midY = (current.y + best.y) / 2 + (Math.random() - 0.5) * 24;
      this.lightningArcs.push({
        points: [
          { x: current.x, y: current.y },
          { x: midX, y: midY },
          { x: best.x, y: best.y },
        ],
        color: '#d8b4fe',
        life: 0.16,
        maxLife: 0.16,
      });

      if (applySlow) {
        best.slowTimer = Math.max(best.slowTimer, 1.5);
      }

      const nextPos = { x: best.x, y: best.y };
      this.damageEnemy(best, damage, false, current.x, current.y, 40);
      current = nextPos;
    }
    this.audio.playShock();
  }

  private triggerAreaBlast(
    x: number,
    y: number,
    radius: number,
    damage: number,
    color: string,
    knockback: boolean
  ): void {
    this.spawnShockwave(x, y, radius, color, 3);
    this.spawnFloorFlash(x, y, radius * 1.15, color, 0.34);
    this.audio.playExplosion();
    const targets = this.enemies.slice();
    for (const e of targets) {
      if (e.hp <= 0) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.radius) {
        this.damageEnemy(e, damage, false, x, y, knockback ? 240 : 60);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.burnTimer && e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.hp -= (e.burnDps ?? 15) * dt;
        if (Math.random() < 0.22) this.spawnParticles(e.x, e.y, 1, '#f97316', 65);
        if (e.hp <= 0) {
          this.killEnemy(e);
          continue;
        }
      }
      if (e.freezeTimer && e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        e.vx *= 0.8;
        e.vy *= 0.8;
        continue;
      }

      const speedMult = e.slowTimer > 0 ? 0.65 : 1;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;

      if (e.kind === 'spitter') {
        e.aiTimer -= dt;
        const desiredDist = 270;
        const moveSign = dist < desiredDist - 35 ? -0.6 : dist > desiredDist + 45 ? 1 : 0;
        e.vx += (dirX * e.speed * speedMult * moveSign - e.vx) * Math.min(1, dt * 7);
        e.vy += (dirY * e.speed * speedMult * moveSign - e.vy) * Math.min(1, dt * 7);

        if (e.aiTimer <= 0 && dist < 520) {
          e.aiTimer = Math.max(1.1, 2.5 - this.wave * 0.08 - (this.level - 1) * 0.03);
          const angle = Math.atan2(dy, dx);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x + Math.cos(angle) * (e.radius + 4),
            y: e.y + Math.sin(angle) * (e.radius + 4),
            vx: Math.cos(angle) * 280,
            vy: Math.sin(angle) * 280,
            radius: 6,
            damage: e.damage,
            pierceLeft: 0,
            life: 2.6,
            color: '#e879f9',
            isCrit: false,
            chainCount: 0,
            blastRadius: 0,
            homingStrength: 0,
            hitIds: new Set<number>(),
          });
        }
      } else if (e.kind === 'warden') {
        this.updateBossAi(e, dt, dx, dy, dist, dirX, dirY, speedMult);
      } else if (e.kind === 'dasher') {
        e.aiTimer -= dt;
        if (e.aiState === 'chase') {
          e.vx += (dirX * e.speed * speedMult - e.vx) * Math.min(1, dt * 6);
          e.vy += (dirY * e.speed * speedMult - e.vy) * Math.min(1, dt * 6);

          if (e.aiTimer <= 0 && dist < 440) {
            e.aiState = 'telegraph';
            e.telegraphAngle = Math.atan2(dy, dx);
            e.telegraphDuration = 0.5;
            e.aiTimer = e.telegraphDuration;
            e.vx *= 0.2;
            e.vy *= 0.2;
          }
        } else if (e.aiState === 'telegraph') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.aiTimer <= 0) {
            e.aiState = 'charge';
            e.aiTimer = 0.34;
            e.vx = Math.cos(e.telegraphAngle) * 490;
            e.vy = Math.sin(e.telegraphAngle) * 490;
          }
        } else if (e.aiState === 'charge') {
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.45;
          }
        } else {
          e.vx *= 0.88;
          e.vy *= 0.88;
          if (e.aiTimer <= 0) {
            e.aiState = 'chase';
            e.aiTimer = 2.1;
          }
        }
      } else {
        // Swarmer & Bruiser: ilk 2 dalgada kuşatma yok; 3. dalgadan itibaren anti-kiting kuşatma davranışı devreye girer
        let tx = dirX;
        let ty = dirY;
        if (this.wave >= 3 && e.kind === 'swarmer' && dist > 110) {
          if (e.id % 3 === 0) {
            const leadX = p.x + p.vx * 0.45 - e.x;
            const leadY = p.y + p.vy * 0.45 - e.y;
            const ld = Math.hypot(leadX, leadY) || 1;
            tx = leadX / ld;
            ty = leadY / ld;
          } else if (e.id % 3 === 1) {
            // Yandan kuşatma eğrisi
            tx = dirX - dirY * 0.32;
            ty = dirY + dirX * 0.32;
            const ld = Math.hypot(tx, ty) || 1;
            tx /= ld;
            ty /= ld;
          }
        }
        e.vx += (tx * e.speed * speedMult - e.vx) * Math.min(1, dt * 7);
        e.vy += (ty * e.speed * speedMult - e.vy) * Math.min(1, dt * 7);
      }

      // Soft separation from neighboring enemies
      for (let j = i - 1; j >= Math.max(0, i - 10); j--) {
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const minDist = e.radius + other.radius;
        const sq = sdx * sdx + sdy * sdy;
        if (sq > 0.01 && sq < minDist * minDist) {
          const d = Math.sqrt(sq);
          const push = (minDist - d) * 0.45;
          const nx = sdx / d;
          const ny = sdy / d;
          e.x += nx * push;
          e.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }

      e.x = Math.max(e.radius, Math.min(ARENA_WIDTH - e.radius, e.x + e.vx * dt));
      e.y = Math.max(e.radius, Math.min(ARENA_HEIGHT - e.radius, e.y + e.vy * dt));

      // Contact damage with player
      const pDist = Math.hypot(p.x - e.x, p.y - e.y);
      if (pDist < p.radius + e.radius - 2) {
        const t = I18N[this.saveData.language ?? 'tr'];
        const label = e.isBoss
          ? (e.name ?? t.ingame.causeBoss)
          : e.isElite
            ? t.ingame.causeElite
            : e.kind === 'bruiser'
              ? t.ingame.causeBruiser
              : e.kind === 'dasher'
                ? t.ingame.causeDasher
                : t.ingame.causeSwarm;
        this.damagePlayer(e.damage, label);
      }
    }
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: string,
    radius = 7
  ): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage,
      pierceLeft: 0,
      life: 3.1,
      color,
      isCrit: false,
      chainCount: 0,
      blastRadius: 0,
      homingStrength: 0,
      hitIds: new Set<number>(),
    });
  }

  private updateBossAi(
    e: EnemyEntity,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    dirX: number,
    dirY: number,
    speedMult: number
  ): void {
    const kind = e.bossKind ?? 'iron_warden';

    // Omega Titan %50 can altında Öfke Fazı'na geçer
    if (kind === 'omega_titan' && (e.bossPhase ?? 1) === 1 && e.hp <= e.maxHp * 0.5) {
      e.bossPhase = 2;
      this.spawnShockwave(e.x, e.y, 200, '#fbbf24', 5);
      this.spawnFloatingText(e.x, e.y - e.radius - 16, I18N[this.saveData.language ?? 'tr'].ingame.ragePhase, '#fbbf24', 1.45);
      this.audio.playWaveWarning(true);
    }

    const enraged = (e.bossPhase ?? 1) >= 2;
    e.aiTimer -= dt;

    if (e.aiState === 'chase') {
      const moveFactor = kind === 'storm_oracle' && dist < 240 ? -0.45 : kind === 'hive_queen' && dist < 220 ? 0.35 : 1;
      e.vx += (dirX * e.speed * speedMult * moveFactor - e.vx) * Math.min(1, dt * 6);
      e.vy += (dirY * e.speed * speedMult * moveFactor - e.vy) * Math.min(1, dt * 6);

      if (e.aiTimer <= 0 && dist < 560) {
        e.aiState = 'telegraph';
        e.telegraphAngle = Math.atan2(dy, dx);
        e.telegraphDuration = enraged ? 0.52 : 0.65;
        e.aiTimer = e.telegraphDuration;
        e.vx *= 0.2;
        e.vy *= 0.2;
      }
      return;
    }

    if (e.aiState === 'telegraph') {
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (e.aiTimer > 0) return;

      const step = e.bossStep ?? 0;
      e.bossStep = step + 1;

      if (kind === 'iron_warden') {
        e.aiState = 'charge';
        e.aiTimer = 0.44;
        e.vx = Math.cos(e.telegraphAngle) * 520;
        e.vy = Math.sin(e.telegraphAngle) * 520;
        this.spawnShockwave(e.x, e.y, 110, '#ef4444', 3);
      } else if (kind === 'storm_oracle') {
        e.aiState = 'recover';
        e.aiTimer = 0.72;
        const bolts = 12;
        const baseSpin = step * 0.42;
        for (let b = 0; b < bolts; b++) {
          const a = baseSpin + (b * Math.PI * 2) / bolts;
          this.spawnEnemyProjectile(e.x, e.y, a, 240, e.damage * 0.72, '#c084fc', 7);
          this.spawnEnemyProjectile(e.x, e.y, a + Math.PI / bolts, 185, e.damage * 0.65, '#38bdf8', 6);
        }
        this.spawnShockwave(e.x, e.y, 150, '#a855f7', 3.5);
        this.audio.playShock();
      } else if (kind === 'hive_queen') {
        e.aiState = 'recover';
        e.aiTimer = 0.8;
        for (let m = 0; m < 3; m++) this.spawnEnemy('swarmer');
        for (let f = -2; f <= 2; f++) {
          const a = e.telegraphAngle + f * 0.22;
          this.spawnEnemyProjectile(e.x, e.y, a, 275, e.damage * 0.72, '#34d399', 7.5);
        }
        this.spawnShockwave(e.x, e.y, 145, '#10b981', 3.5);
      } else {
        const pattern = step % 3;
        if (pattern === 0) {
          e.aiState = 'charge';
          e.aiTimer = enraged ? 0.46 : 0.4;
          const spd = enraged ? 540 : 470;
          e.vx = Math.cos(e.telegraphAngle) * spd;
          e.vy = Math.sin(e.telegraphAngle) * spd;
          const bolts = enraged ? 16 : 12;
          for (let b = 0; b < bolts; b++) {
            const a = e.telegraphAngle + (b * Math.PI * 2) / bolts;
            this.spawnEnemyProjectile(e.x, e.y, a, 250, e.damage * 0.75, '#fb7185', 7);
          }
          this.spawnShockwave(e.x, e.y, 160, '#ef4444', 4);
        } else if (pattern === 1) {
          e.aiState = 'recover';
          e.aiTimer = enraged ? 0.55 : 0.72;
          const bolts = enraged ? 18 : 14;
          for (let b = 0; b < bolts; b++) {
            const a = step * 0.35 + (b * Math.PI * 2) / bolts;
            this.spawnEnemyProjectile(e.x, e.y, a, 265, e.damage * 0.72, '#facc15', 7.5);
            this.spawnEnemyProjectile(e.x, e.y, a + 0.16, 200, e.damage * 0.65, '#fb7185', 6.5);
          }
          this.spawnShockwave(e.x, e.y, 180, '#fbbf24', 4);
          this.audio.playShock();
        } else {
          e.aiState = 'recover';
          e.aiTimer = enraged ? 0.6 : 0.78;
          const minions = enraged ? 4 : 3;
          for (let m = 0; m < minions; m++) this.spawnEnemy('swarmer');
          for (let f = -3; f <= 3; f++) {
            const a = e.telegraphAngle + f * 0.17;
            this.spawnEnemyProjectile(e.x, e.y, a, 290, e.damage * 0.75, '#f97316', 7.5);
          }
          this.spawnShockwave(e.x, e.y, 165, '#f97316', 4);
        }
      }
      return;
    }

    if (e.aiState === 'charge') {
      if (e.aiTimer <= 0) {
        if (kind === 'iron_warden') {
          for (let b = 0; b < 8; b++) {
            const a = (b * Math.PI * 2) / 8;
            this.spawnEnemyProjectile(e.x, e.y, a, 235, e.damage * 0.7, '#fb923c', 7);
          }
          this.spawnShockwave(e.x, e.y, 140, '#f97316', 4);
          this.audio.playExplosion();
        }
        e.aiState = 'recover';
        e.aiTimer = enraged ? 0.45 : 0.6;
      }
      return;
    }

    e.vx *= 0.88;
    e.vy *= 0.88;
    if (e.aiTimer <= 0) {
      e.aiState = 'chase';
      e.aiTimer = enraged ? 1.55 : kind === 'storm_oracle' ? 2.0 : 2.25;
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    amount: number,
    isCrit: boolean,
    sourceX: number,
    sourceY: number,
    knockbackForce: number
  ): void {
    if (e.hp <= 0) return;

    e.hp -= amount;
    this.totalDamageDealt += amount;
    if (isCrit) this.critsLanded += 1;
    e.hitFlashTimer = 0.09;

    const dx = e.x - sourceX;
    const dy = e.y - sourceY;
    const d = Math.hypot(dx, dy) || 1;
    const kb = knockbackForce * (1 - e.knockbackResist);
    e.vx += (dx / d) * kb;
    e.vy += (dy / d) * kb;

    if (this.saveData.settings.damageNumbers) {
      this.spawnFloatingText(
        e.x + (Math.random() - 0.5) * 14,
        e.y - e.radius - 4,
        Math.round(amount).toString() + (isCrit ? '!' : ''),
        isCrit ? '#fde047' : '#f8fafc',
        isCrit ? 1.18 : 0.92
      );
    }

    this.audio.playHit(isCrit);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) {
      this.enemies.splice(idx, 1);
    }

    this.orbitalHitCooldowns.delete(e.id);
    this.kills += 1;
    this.comboCount += 1;
    if (this.comboCount > this.maxComboInRun) this.maxComboInRun = this.comboCount;
    this.comboTimer = 3.2;
    const ultGainMult = 1 + this.player.stats.waveDoubleLevel * 0.25;
    this.ultEnergy = Math.min(100, this.ultEnergy + (e.isBoss ? 30 : e.isElite ? 12 : 5) * ultGainMult);
    const t = I18N[this.saveData.language ?? 'tr'];
    if (this.comboCount === 10 || this.comboCount === 25 || this.comboCount === 50 || this.comboCount === 100) {
      this.spawnFloatingText(this.player.x, this.player.y - 44, `🔥 ${this.comboCount}x ${t.comboWord}!`, '#fbbf24', 1.3);
    }
    if (e.isBoss) this.bossesKilledInRun += 1;
    if (e.isFinal) this.megaBossesKilledInRun += 1;
    this.audio.playKill(e.isBoss);
    // Güçlü neon patlama: geometrik parçalanma kıymıkları + ölüm şok halkası + zemin aydınlanması
    this.spawnParticles(e.x, e.y, e.isBoss ? 44 : 14, e.color, e.isBoss ? 330 : 220, 'shard');
    this.spawnFloorFlash(e.x, e.y, e.isBoss ? 220 : e.radius * 3.4, e.color, e.isBoss ? 0.55 : 0.24);
    if (!e.isBoss) {
      this.spawnShockwave(e.x, e.y, e.radius * 2.2, e.color, 2);
    }

    if (e.isFinal) {
      this.triggerScreenShake(0.42, 14);
      this.spawnShockwave(e.x, e.y, 320, '#fbbf24', 6);
      this.spawnParticles(e.x, e.y, 60, '#fbbf24', 360);
      const megaBonus = Math.round((80 + this.wave * 12) * this.player.stats.shardBonusMult);
      this.shardsInRun += megaBonus;
      this.audio.playVictory();
      this.spawnFloatingText(e.x, e.y - 30, `${t.ingame.megaBossDefeated} +${megaBonus}◆`, '#fbbf24', 1.45);
      for (let i = 0; i < 8; i++) {
        this.spawnPickup('shard', e.x + (Math.random() - 0.5) * 80, e.y + (Math.random() - 0.5) * 80, Math.max(5, Math.floor(this.wave / 2)));
      }
      for (let i = 0; i < 4; i++) {
        this.spawnPickup('blue_stone', e.x + (Math.random() - 0.5) * 70, e.y + (Math.random() - 0.5) * 70, 3);
      }
      if (this.wave >= 100) {
        this.shardsInRun += Math.round(5000 * this.player.stats.shardBonusMult);
        this.blueStonesInRun += 250;
        this.finishRun(true);
      }
      return;
    }

    if (e.isBoss) {
      this.triggerScreenShake(0.32, 11);
      this.hitStopTimer = this.saveData.settings.screenShake ? 0.06 : 0;
      this.spawnShockwave(e.x, e.y, 200, '#fbbf24', 4);
      this.spawnFloatingText(e.x, e.y - 24, t.ingame.bossDefeated, '#fbbf24', 1.45);
      // Drop shower of XP, Shards, and Blue Stones
      for (let i = 0; i < 6; i++) {
        this.spawnPickup('shard', e.x + (Math.random() - 0.5) * 50, e.y + (Math.random() - 0.5) * 50, 3);
      }
      for (let i = 0; i < 2; i++) {
        this.spawnPickup('blue_stone', e.x + (Math.random() - 0.5) * 50, e.y + (Math.random() - 0.5) * 50, 2);
      }
      for (let i = 0; i < 4; i++) {
        this.spawnPickup('xp', e.x + (Math.random() - 0.5) * 50, e.y + (Math.random() - 0.5) * 50, Math.round(e.xpValue / 4));
      }
    } else {
      this.spawnPickup('xp', e.x, e.y, e.xpValue);
      if (Math.random() < e.shardChance) {
        const shardVal = 1 + Math.floor(this.wave / 6);
        this.spawnPickup('shard', e.x + (Math.random() - 0.5) * 14, e.y + (Math.random() - 0.5) * 14, shardVal);
      }
      if (e.isElite || Math.random() < 0.04) {
        this.spawnPickup('blue_stone', e.x + (Math.random() - 0.5) * 16, e.y + (Math.random() - 0.5) * 16, e.isElite ? 2 : 1);
      }
    }
  }

  private damagePlayer(amount: number, source?: string): void {
    const p = this.player;
    if (this.phase !== 'playing' || p.invulnTimer > 0 || this.darkShieldTimer > 0) return;

    this.lastDamageSource = source ?? I18N[this.saveData.language ?? 'tr'].ingame.causeArena;
    p.stats.hp = Math.max(0, p.stats.hp - amount);
    p.invulnTimer = this.getDifficultyConfig().invulnSec;
    p.hitFlashTimer = 0.16;
    this.damageVignetteTimer = 0.42;
    this.triggerScreenShake(0.22, 8);
    if (this.saveData.settings.screenShake) {
      this.hitStopTimer = 0.04;
    }
    this.audio.playHurt();
    this.spawnParticles(p.x, p.y, 14, '#ef4444', 220);

    if (p.stats.hp <= 0) {
      this.finishRun(false);
    }
  }

  private spawnPickup(kind: PickupEntity['kind'], x: number, y: number, value: number): void {
    const px = Math.max(20, Math.min(ARENA_WIDTH - 20, x));
    const py = Math.max(20, Math.min(ARENA_HEIGHT - 20, y));

    // Kristal & XP kalabalığını önle: yakındaki aynı tür toplanabilirleri birleştir
    if (kind !== 'heal') {
      const mergeDistSq = 54 * 54;
      for (const existing of this.pickups) {
        if (existing.kind !== kind || existing.magnetized) continue;
        const dx = existing.x - px;
        const dy = existing.y - py;
        if (dx * dx + dy * dy <= mergeDistSq) {
          existing.value += value;
          existing.radius = Math.min(10.5, existing.radius + 0.45);
          existing.age = 0;
          return;
        }
      }
    }

    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x: px,
      y: py,
      value,
      radius: kind === 'xp' ? 5.5 : kind === 'shard' ? 7 : 8,
      magnetized: false,
      age: 0,
    });
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    const magnetRadius = p.stats.pickupRadius;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.age += dt;
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist < magnetRadius) {
        item.magnetized = true;
      }

      if (item.magnetized) {
        const pullSpeed = 480 + item.age * 35;
        item.x += (dx / dist) * pullSpeed * dt;
        item.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist <= p.radius + item.radius + 6) {
        this.pickups.splice(i, 1);
        if (item.kind === 'xp') {
          this.audio.playPickup(false);
          this.spawnParticles(item.x, item.y, 4, '#35E4FF', 110, 'spark');
          this.gainXp(item.value);
        } else if (item.kind === 'shard') {
          const gained = Math.max(1, Math.round(item.value * p.stats.shardBonusMult));
          this.shardsInRun += gained;
          this.audio.playPickup(true);
          this.spawnParticles(item.x, item.y, 6, '#FFD700', 140, 'spark');
          this.spawnFloatingText(p.x, p.y - 22, `+${gained}◆`, '#FFD700', 0.95);
        } else if (item.kind === 'blue_stone') {
          this.blueStonesInRun += item.value;
          this.audio.playPickup(true);
          this.spawnParticles(item.x, item.y, 6, '#35E4FF', 145, 'spark');
          this.spawnFloatingText(p.x, p.y - 24, `+${item.value}💠`, '#38bdf8', 1.0);
        }
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount * this.player.stats.xpBonusMult;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.levelUpCelebrationTimer = 0.65;
      this.spawnFloorFlash(this.player.x, this.player.y, 190, '#35E4FF', 0.45);
      // 50, 100, 200+ seviyelere kadar dengeli tırmanış eğrisi
      this.xpToNext = Math.round(30 + this.level * 17 + Math.min(1020, Math.pow(this.level, 1.3) * 4.1));
      this.audio.playLevelUp();

      const choices = rollUpgradeCards(this.pickedCards, 3, this.level);
      if (choices.length === 0) continue;

      if (this.saveData.settings.autoPickUpgrades !== false) {
        const picked = this.pickBestAutoCard(choices);
        this.applyUpgradeCard(picked);
        const lang = this.saveData.language ?? 'tr';
        const t = I18N[lang];
        const lc = localizeCard(picked, lang);
        const rarityColor = picked.rarity === 'epic' ? '#c084fc' : picked.rarity === 'rare' ? '#38bdf8' : '#fbbf24';
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 36,
          `★ ${t.ingame.lvlShort}.${this.level} ${picked.icon} ${lc.name}`,
          rarityColor,
          1.15
        );
        this.callbacks.onAutoUpgradePicked?.(picked, this.level);
      } else {
        this.currentCardChoices = choices;
        this.setPhase('levelup');
        this.callbacks.onLevelUpChoices(choices, this.rerollsLeft, this.level);
        break;
      }
    }
  }

  private finishRun(victory: boolean): void {
    if (this.phase === 'gameover') return;
    if (victory) {
      this.audio.playVictory();
      this.shardsInRun += Math.round(100 * this.player.stats.shardBonusMult);
    } else {
      this.audio.playGameOver();
    }
    // Base participation/survival shard payout so every run fuels Armory progress
    const survivalShards = Math.round((this.wave * 3 + Math.floor(this.kills / 10)) * this.player.stats.shardBonusMult);
    const totalShards = Math.max(3, this.shardsInRun + survivalShards);

    const allCardDefs = [...UPGRADE_CARDS, ...INFINITE_OVERDRIVE_CARDS];
    const cardList: { card: UpgradeCardDef; count: number }[] = [];
    for (const [id, count] of this.pickedCards.entries()) {
      const def = allCardDefs.find((c) => c.id === id);
      if (def) cardList.push({ card: def, count });
    }

    const summary: RunSummary = {
      wave: this.wave,
      timeSec: this.runTimeSec,
      kills: this.kills,
      level: this.level,
      bossesKilled: this.bossesKilledInRun,
      megaBossesKilled: this.megaBossesKilledInRun,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      critsLanded: this.critsLanded,
      maxCombo: this.maxComboInRun,
      difficulty: this.saveData.difficulty ?? 'normal',
      shardsEarned: totalShards,
      blueStonesEarned: Math.max(2, this.blueStonesInRun + this.wave),
      pickedCards: cardList,
      victory,
      deathCause: victory ? undefined : this.lastDamageSource,
    };

    this.setPhase('gameover');
    this.callbacks.onRunEnd(summary);
  }

  private updateVisualEffects(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
    if (this.damageVignetteTimer > 0) {
      this.damageVignetteTimer = Math.max(0, this.damageVignetteTimer - dt);
    }
    if (this.levelUpCelebrationTimer > 0) {
      this.levelUpCelebrationTimer = Math.max(0, this.levelUpCelebrationTimer - dt);
    }

    for (let i = this.floorFlashes.length - 1; i >= 0; i--) {
      this.floorFlashes[i].life -= dt;
      if (this.floorFlashes[i].life <= 0) this.floorFlashes.splice(i, 1);
    }

    for (let i = this.playerTrail.length - 1; i >= 0; i--) {
      this.playerTrail[i].life -= dt;
      if (this.playerTrail[i].life <= 0) this.playerTrail.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        if (this.particlePool.length < 480) this.particlePool.push(pt);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.92;
        pt.vy *= 0.92;
        if (pt.spin) pt.angle = (pt.angle ?? 0) + pt.spin * dt;
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const img = this.afterimages[i];
      img.life -= dt;
      if (img.life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - sw.life / sw.maxLife;
        sw.radius = sw.maxRadius * (1 - Math.pow(1 - t, 3));
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      } else {
        ft.y += ft.vy * dt;
      }
    }
  }

  private updateLowHpWarning(dt: number): void {
    const s = this.player.stats;
    if (s.hp > 0 && s.hp / s.maxHp <= 0.3) {
      this.lowHpBeatTimer -= dt;
      if (this.lowHpBeatTimer <= 0) {
        this.lowHpBeatTimer = 0.85;
        this.audio.playHeartbeat();
      }
    } else {
      this.lowHpBeatTimer = 0;
    }
  }

  private updateCamera(dt: number, viewportW: number, viewportH: number): void {
    let focusX = this.player.x;
    let focusY = this.player.y;
    if (this.isSpectating) {
      const alivePeer = Array.from(this.remotePlayers.values()).find((rp) => rp.alive);
      if (alivePeer) {
        focusX = alivePeer.x;
        focusY = alivePeer.y;
      }
    }
    const smooth = 1 - Math.exp(-8 * dt);
    this.camera.x += (focusX - this.camera.x) * smooth;
    this.camera.y += (focusY - this.camera.y) * smooth;

    const halfW = viewportW / 2;
    const halfH = viewportH / 2;
    if (ARENA_WIDTH + CAM_MARGIN_X * 2 > viewportW) {
      this.camera.x = Math.max(halfW - CAM_MARGIN_X, Math.min(ARENA_WIDTH - halfW + CAM_MARGIN_X, this.camera.x));
    } else {
      this.camera.x = ARENA_WIDTH / 2;
    }
    if (ARENA_HEIGHT + CAM_MARGIN_TOP + CAM_MARGIN_BOTTOM > viewportH) {
      this.camera.y = Math.max(halfH - CAM_MARGIN_TOP, Math.min(ARENA_HEIGHT - halfH + CAM_MARGIN_BOTTOM, this.camera.y));
    } else {
      this.camera.y = ARENA_HEIGHT / 2 + (CAM_MARGIN_BOTTOM - CAM_MARGIN_TOP) / 2;
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, excludeIds?: Set<number>): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDistSq = maxRange * maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (excludeIds && excludeIds.has(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  private spawnFloorFlash(x: number, y: number, radius: number, color: string, life = 0.28): void {
    const q = this.saveData.settings.graphicsQuality ?? 'high';
    if (q === 'low') return;
    if (this.floorFlashes.length >= (q === 'ultra' ? 28 : 16)) {
      this.floorFlashes.shift();
    }
    this.floorFlashes.push({ x, y, radius, color, life, maxLife: life });
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    shape: Particle['shape'] = 'square'
  ): void {
    const q = this.saveData.settings.graphicsQuality ?? 'high';
    const dens = this.saveData.settings.particleDensity ?? 'high';
    const maxCap = q === 'low' ? 75 : q === 'medium' ? 170 : q === 'ultra' ? 460 : 300;
    const densityMult = dens === 'low' ? 0.45 : dens === 'medium' ? 0.72 : 1;
    const spawnCount = Math.max(1, Math.round(count * densityMult));

    for (let i = 0; i < spawnCount; i++) {
      if (this.particles.length >= maxCap) break;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.65);
      const maxLife = 0.22 + Math.random() * 0.3;
      const pt = this.particlePool.pop() ?? ({} as Particle);
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(a) * sp;
      pt.vy = Math.sin(a) * sp;
      pt.life = maxLife;
      pt.maxLife = maxLife;
      pt.size = shape === 'shard' ? 3.5 + Math.random() * 4.5 : 2 + Math.random() * 3.2;
      pt.color = color;
      pt.shape = shape;
      pt.angle = Math.random() * Math.PI * 2;
      pt.spin = shape === 'shard' ? (Math.random() - 0.5) * 14 : 0;
      this.particles.push(pt);
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, lineWidth: number): void {
    if (this.shockwaves.length >= 36) this.shockwaves.shift();
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: 0.28,
      maxLife: 0.28,
      lineWidth,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    if (this.floatingTexts.length >= 45) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale,
    });
  }

  private triggerScreenShake(duration: number, magnitude: number): void {
    if (!this.saveData.settings.screenShake) return;
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  private showWaveBanner(sub: string, title: string): void {
    this.waveBannerSub = sub;
    this.waveBannerTitle = title;
    this.waveBannerTimer = 2.6;
  }

  public getEquippedSkin() {
    return getSkinById(this.saveData.equippedSkin);
  }

  public isRainbowSkinActive(): boolean {
    return getSkinById(this.saveData.equippedSkin).isRainbow === true;
  }

  public getPlayerVisualScale(): number {
    // Karakter %30 daha büyük başlar ve seviye ilerledikçe güçlenerek büyür
    return Math.min(1.85, 1.28 + (this.level - 1) * 0.045);
  }

  public getHudSnapshot(): HudSnapshot {
    const p = this.player;
    const activeBoss = this.enemies.find((e) => e.isBoss && e.hp > 0);
    return {
      phase: this.phase,
      wave: this.wave,
      timeSec: this.runTimeSec,
      kills: this.kills,
      shardsInRun: this.shardsInRun,
      blueStonesInRun: this.blueStonesInRun,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      hp: Math.ceil(p.stats.hp),
      maxHp: Math.ceil(p.stats.maxHp),
      dashReadyRatio: p.stats.dashCooldown > 0 ? 1 - p.dashCooldownTimer / p.stats.dashCooldown : 1,
      ultEnergy: Math.floor(this.ultEnergy),
      ultId: this.saveData.selectedUltimate ?? 'frost_breaker',
      comboCount: this.comboCount,
      weaponEvolution: this.weaponEvolution,
      rerollsLeft: this.rerollsLeft,
      synergyCounts: { ...this.synergyCounts },
      waveBanner:
        this.waveBannerTimer > 0
          ? {
              sub: this.waveBannerSub,
              title: this.waveBannerTitle,
              alpha: Math.min(1, this.waveBannerTimer * 1.4),
            }
          : null,
      boss: activeBoss
        ? {
            name: activeBoss.name ?? 'MUHAFIZ',
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: Math.ceil(activeBoss.maxHp),
          }
        : null,
    };
  }
}
