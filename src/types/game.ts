export type Rarity = 'common' | 'rare' | 'epic';
export type SynergyTag = 'kinetic' | 'shock' | 'heavy';
export type GamePhase = 'title' | 'playing' | 'levelup' | 'paused' | 'gameover';
export type EnemyKind = 'swarmer' | 'bruiser' | 'spitter' | 'dasher' | 'warden';
export type BossArchetype = 'iron_warden' | 'storm_oracle' | 'hive_queen' | 'omega_titan';
export type DifficultyMode = 'easy' | 'normal' | 'hard';
export type BiomeId = 'obsidian' | 'volcano' | 'glacier' | 'cyber';
export type UltimateId = 'frost_breaker' | 'thunderstorm' | 'dark_guardian';
export type WeaponEvolutionId = 'none' | 'hyper_railcannon' | 'storm_lance' | 'supernova_cannon';
export type Language =
  | 'tr'
  | 'en'
  | 'ru'
  | 'de'
  | 'fr'
  | 'es'
  | 'it'
  | 'pt'
  | 'nl'
  | 'pl'
  | 'uk'
  | 'sv'
  | 'zh'
  | 'hi'
  | 'id'
  | 'ja'
  | 'ko'
  | 'ar';

export interface Vec2 {
  x: number;
  y: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ParticleDensity = 'low' | 'medium' | 'high';

export interface Settings {
  audioEnabled: boolean;
  screenShake: boolean;
  damageNumbers: boolean;
  mouseMove: boolean;
  virtualJoystick: boolean;
  autoPickUpgrades: boolean;
  graphicsQuality: GraphicsQuality;
  neonGlow: boolean;
  particleDensity: ParticleDensity;
  joystickSensitivity: number;
}

export interface ArmoryUpgradeDef {
  id: ArmoryUpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  costs?: number[];
  tier?: 'standard' | 'master' | 'legendary';
  effectLabel: (level: number) => string;
}

export type ArmoryUpgradeId =
  | 'vitality'
  | 'firepower'
  | 'agility'
  | 'magnet'
  | 'rerolls'
  | 'greed'
  | 'rapid_core'
  | 'crit_mastery'
  | 'pierce_core'
  | 'regen_matrix'
  | 'dash_nova'
  | 'xp_booster'
  | 'extra_volley'
  | 'orbital_guard'
  | 'homing_ai'
  | 'chain_overlord'
  | 'nova_emperor'
  | 'golden_surge'
  | 'apex_protocol'
  | 'cosmic_ascension'
  | 'eternal_singularity';

export interface LoadoutDef {
  id: LoadoutId;
  name: string;
  subtitle: string;
  color: string;
  accent: string;
  cost: number; // 0 = unlocked by default
  starterTag: SynergyTag;
  description: string;
  stats: {
    maxHp: number;
    moveSpeed: number;
    damage: number;
    fireRate: number; // shots per second
    projectileCount: number;
    pierce: number;
    dashCooldown: number;
    orbitals: number;
    chainCount: number;
    blastRadius: number;
  };
}

export type SkinId = string;

export type FlagPattern =
  | 'tr'
  | 'az'
  | 'de'
  | 'jp'
  | 'br'
  | 'us'
  | 'gb'
  | 'kr'
  | 'tricolor_h'
  | 'tricolor_v'
  | 'bicolor_h';

export type SkinPattern =
  | 'solid'
  | 'ring'
  | 'split'
  | 'stripes'
  | 'checker'
  | 'star'
  | 'core'
  | 'spiral'
  | 'hex'
  | 'eye'
  | 'smile'
  | 'target'
  | 'plasma';

export interface SkinDef {
  id: SkinId;
  category: 'free' | 'basic' | 'country' | 'paid' | 'unlockable';
  name: string;
  subtitle: string;
  bodyColor: string;
  accentColor: string;
  trailColor: string;
  projectileColor: string;
  pattern?: SkinPattern;
  flagPattern?: FlagPattern;
  flagColors?: string[];
  swatchCss?: string;
  isRainbow?: boolean;
  isFree?: boolean;
  unlockRequirement?: string;
  blueStoneCost?: number;
  shardCost?: number;
  priceTry?: string;
  productId?: string;
  bonusHp?: number;
  bonusDamagePct?: number;
}

export type LoadoutId =
  | 'vanguard'
  | 'volt'
  | 'bastion'
  | 'phantom'
  | 'pyro'
  | 'blade_dancer'
  | 'railgunner'
  | 'storm_caller'
  | 'colossus'
  | 'valkyrie'
  | 'nova_warden'
  | 'wave_emperor'
  | 'eternal_sovereign';

export interface BestRunStats {
  bestWave: number;
  bestTimeSec: number;
  bestKills: number;
  totalRuns: number;
}

export interface PeriodStats {
  kills: number;
  runs: number;
  bestWave: number;
  bossesKilled: number;
  hardBestWave: number;
}

export interface LifetimeStats {
  totalKills: number;
  totalBossesKilled: number;
  maxLevel: number;
  hardBestWave: number;
  megaBossesKilled: number;
}

export interface QuestProgressState {
  dailyDate: string;
  dailyStats: PeriodStats;
  claimedDaily: string[];
  weeklyKey: string;
  weeklyStats: PeriodStats;
  claimedWeekly: string[];
  lifetime: LifetimeStats;
  claimedAchievements: string[];
  claimedSeasonRewards: string[];
}

export interface SaveData {
  version: number;
  playerName: string;
  language: Language;
  difficulty: DifficultyMode;
  selectedBiome: BiomeId;
  selectedUltimate: UltimateId;
  unlockedUltimates: UltimateId[];
  rankPoints: number;
  shards: number;
  blueStones: number;
  selectedLoadout: LoadoutId;
  unlockedLoadouts: LoadoutId[];
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
  adsRemoved: boolean;
  armoryLevels: Record<ArmoryUpgradeId, number>;
  bestRun: BestRunStats;
  settings: Settings;
  quests: QuestProgressState;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  hpRegen: number;
  moveSpeed: number;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  projectileCount: number;
  pierce: number;
  critChance: number;
  critMult: number;
  dashCooldown: number;
  dashDuration: number;
  dashSpeed: number;
  pickupRadius: number;
  orbitals: number;
  orbitalDamage: number;
  chainCount: number;
  chainRange: number;
  blastRadius: number;
  homingStrength: number;
  dashShockwave: number; // 0 = off, >0 = radius multiplier
  novaInterval: number; // 0 = off, >0 = seconds between pulses
  shardBonusMult: number;
  xpBonusMult: number;
  waveFireLevel: number;
  waveFrostLevel: number;
  wavePoisonLevel: number;
  waveDoubleLevel: number;
}

export interface UpgradeCardDef {
  id: string;
  name: string;
  rarity: Rarity;
  tags: SynergyTag[];
  maxStacks: number;
  icon: string;
  description: string;
  apply: (stats: PlayerStats) => void;
}

export interface SynergyBonusDef {
  tag: SynergyTag;
  name: string;
  color: string;
  tier2Desc: string;
  tier4Desc: string;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  color: string;
  accent: string;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  hitFlashTimer: number;
  fireCooldown: number;
  muzzleFlashTimer?: number;
  novaTimer: number;
  orbitalAngle: number;
  stats: PlayerStats;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  shardChance: number;
  color: string;
  hitFlashTimer: number;
  slowTimer: number;
  freezeTimer?: number;
  burnTimer?: number;
  burnDps?: number;
  aiTimer: number;
  aiState: 'chase' | 'telegraph' | 'charge' | 'recover';
  telegraphAngle: number;
  telegraphDuration: number;
  knockbackResist: number;
  isBoss: boolean;
  isFinal?: boolean;
  isElite?: boolean;
  bossKind?: BossArchetype;
  bossPhase?: number;
  bossStep?: number;
  name?: string;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceLeft: number;
  life: number;
  color: string;
  isCrit: boolean;
  chainCount: number;
  blastRadius: number;
  homingStrength: number;
  hitIds: Set<number>;
}

export interface PickupEntity {
  id: number;
  kind: 'xp' | 'shard' | 'blue_stone' | 'heal';
  x: number;
  y: number;
  value: number;
  radius: number;
  magnetized: boolean;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape?: 'square' | 'shard' | 'spark';
  angle?: number;
  spin?: number;
}

export interface FloorFlash {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Afterimage {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface LightningArc {
  points: Vec2[];
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  loadoutId: LoadoutId;
  skinId: SkinId;
  alive: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  level: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  aimAngle: number;
  visualScale: number;
  hitFlashTimer: number;
}

export interface RankedEntry {
  rank: number;
  id: string;
  name: string;
  skinId: SkinId;
  kills: number;
  score: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isBot: boolean;
}

export interface RankedSnapshot {
  onlineCount: number;
  totalCount: number;
  leaderboard: RankedEntry[];
  peers: Array<{
    id: string;
    name: string;
    loadoutId: LoadoutId;
    skinId: SkinId;
    alive: boolean;
    hp: number;
    maxHp: number;
    kills: number;
    level: number;
    x: number;
    y: number;
    aimAngle: number;
    visualScale: number;
  }>;
}

export interface RunSummary {
  wave: number;
  timeSec: number;
  kills: number;
  level: number;
  bossesKilled: number;
  megaBossesKilled: number;
  totalDamageDealt: number;
  critsLanded: number;
  maxCombo: number;
  difficulty: DifficultyMode;
  shardsEarned: number;
  blueStonesEarned: number;
  pickedCards: { card: UpgradeCardDef; count: number }[];
  victory: boolean;
  deathCause?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  wave: number;
  timeSec: number;
  kills: number;
  shardsInRun: number;
  blueStonesInRun: number;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  dashReadyRatio: number; // 0..1
  ultEnergy: number; // 0..100
  ultId: UltimateId;
  comboCount: number;
  weaponEvolution: WeaponEvolutionId;
  rerollsLeft: number;
  synergyCounts: Record<SynergyTag, number>;
  waveBanner: { sub: string; title: string; alpha: number } | null;
  boss: { name: string; hp: number; maxHp: number } | null;
}
