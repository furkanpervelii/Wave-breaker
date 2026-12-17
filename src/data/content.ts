import { BiomeId, Language, UltimateId } from '../types/game';

export interface BiomeDef {
  id: BiomeId;
  nameTr: string;
  nameEn: string;
  icon: string;
  bgColor: string;
  gridColor: string;
  borderColor: string;
  ambientGlow: string;
}

export const BIOMES: BiomeDef[] = [
  {
    id: 'obsidian',
    nameTr: 'Obsidyen Arena',
    nameEn: 'Obsidian Arena',
    icon: '🌌',
    bgColor: '#070b14',
    gridColor: 'rgba(56, 189, 248, 0.08)',
    borderColor: 'rgba(56, 189, 248, 0.55)',
    ambientGlow: 'rgba(56, 189, 248, 0.08)',
  },
  {
    id: 'volcano',
    nameTr: 'Volkanik Krater',
    nameEn: 'Volcanic Crater',
    icon: '🌋',
    bgColor: '#160908',
    gridColor: 'rgba(249, 115, 22, 0.11)',
    borderColor: 'rgba(239, 68, 68, 0.65)',
    ambientGlow: 'rgba(249, 115, 22, 0.10)',
  },
  {
    id: 'glacier',
    nameTr: 'Buzul İstasyonu',
    nameEn: 'Glacier Outpost',
    icon: '❄️',
    bgColor: '#07141f',
    gridColor: 'rgba(125, 211, 252, 0.12)',
    borderColor: 'rgba(186, 230, 253, 0.65)',
    ambientGlow: 'rgba(56, 189, 248, 0.12)',
  },
  {
    id: 'cyber',
    nameTr: 'Siber Grid',
    nameEn: 'Cyber Grid',
    icon: '⚡',
    bgColor: '#0f071c',
    gridColor: 'rgba(217, 70, 239, 0.11)',
    borderColor: 'rgba(232, 121, 249, 0.65)',
    ambientGlow: 'rgba(192, 132, 252, 0.10)',
  },
];

export function getBiomeById(id: BiomeId): BiomeDef {
  return BIOMES.find((b) => b.id === id) ?? BIOMES[0];
}

export interface UltimateDef {
  id: UltimateId;
  name: string;
  icon: string;
  color: string;
  shardCost: number;
  descTr: string;
  descEn: string;
}

export const ULTIMATES: UltimateDef[] = [
  {
    id: 'inferno',
    name: 'Inferno',
    icon: '🔥',
    color: '#ef4444',
    shardCost: 0,
    descTr: 'Çevredeki düşmanları ateşe verir.',
    descEn: 'Ignites nearby enemies in flames.',
  },
  {
    id: 'frost_breaker',
    name: 'Frost Breaker',
    icon: '❄️',
    color: '#38bdf8',
    shardCost: 450,
    descTr: 'Düşmanları geçici olarak dondurur.',
    descEn: 'Temporarily freezes nearby enemies.',
  },
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    icon: '⚡',
    color: '#facc15',
    shardCost: 1200,
    descTr: 'Zincirleme yıldırım saldırısı.',
    descEn: 'Unleashes chain-lightning strikes.',
  },
  {
    id: 'dark_guardian',
    name: 'Dark Guardian',
    icon: '🛡️',
    color: '#a855f7',
    shardCost: 2500,
    descTr: 'Geçici kalkan ve alan hasarı.',
    descEn: 'Temporary shield and area blast.',
  },
];

export function getUltimateById(id: UltimateId): UltimateDef {
  return ULTIMATES.find((u) => u.id === id) ?? ULTIMATES[0];
}

export interface SeasonalRewardDef {
  id: string;
  leagueTr: string;
  leagueEn: string;
  pointsRequired: number;
  rewardShards: number;
  rewardBlueStones: number;
  color: string;
}

export const SEASONAL_REWARDS: SeasonalRewardDef[] = [
  { id: 's1_silver', leagueTr: 'Gümüş Ligi', leagueEn: 'Silver League', pointsRequired: 300, rewardShards: 400, rewardBlueStones: 30, color: '#cbd5e1' },
  { id: 's1_gold', leagueTr: 'Altın Ligi', leagueEn: 'Gold League', pointsRequired: 700, rewardShards: 900, rewardBlueStones: 60, color: '#facc15' },
  { id: 's1_plat', leagueTr: 'Platin Ligi', leagueEn: 'Platinum League', pointsRequired: 1200, rewardShards: 1800, rewardBlueStones: 100, color: '#2dd4bf' },
  { id: 's1_diamond', leagueTr: 'Elmas Ligi', leagueEn: 'Diamond League', pointsRequired: 1800, rewardShards: 3500, rewardBlueStones: 160, color: '#38bdf8' },
  { id: 's1_legend', leagueTr: 'Efsane Ligi', leagueEn: 'Legend League', pointsRequired: 2500, rewardShards: 8000, rewardBlueStones: 300, color: '#fbbf24' },
];

export const I18N: Record<Language, Record<string, string>> = {
  tr: {
    brandKicker: 'ARENA HAYATTA KALMA ROGUELIKE · SONSUZ MOD',
    brandTitle: 'DALGA KIRICI',
    brandSub: 'SÜRÜYÜ YAR · SİLAH EVRİMİ · HAYATTA KAL',
    playBtn: '▶ OYNA',
    armoryBtn: '⚔ CEPHANELİK',
    storeBtn: '✨ SKİNLER & MAĞAZA',
    questsBtn: '🏅 GÖREVLER',
    settingsBtn: '⚙ Ayarlar',
    selectLoadout: 'DONANIM SEÇ',
    bestRun: 'EN İYİ KOŞU',
    controls: 'KONTROLLER',
    biomeTitle: 'HARİTA / BİYOM',
    ultimateTitle: '⚡ WAVE BREAKER ÖZEL SALDIRI',
    easy: '🟢 Kolay',
    normal: '🟡 Orta',
    hard: '🔴 Zor',
    hudWave: 'DALGA',
    hudKills: 'LEŞ',
    hudLevel: 'SEVİYE',
    hudHp: 'CAN',
    hudDash: 'ATILMA',
    hudUltReady: 'HAZIR! (Q)',
    tabDaily: '📅 Günlük Görevler',
    tabWeekly: '🔥 Haftalık Mücadeleler',
    tabAch: '🏅 Başarımlar',
    tabSeason: '🏆 Sezon 1 Ödülleri',
    questsTitle: 'GÖREVLER & BAŞARIMLAR',
    armoryTitle: 'CEPHANELİK',
    settingsTitle: 'AYARLAR',
    pauseTitle: 'DURAKLATILDI',
    resumeBtn: '▶ DEVAM ET',
    quitBtn: 'KOŞUYU BİTİR',
  },
  en: {
    brandKicker: 'ARENA SURVIVAL ROGUELIKE · ENDLESS MODE',
    brandTitle: 'WAVE BREAKER',
    brandSub: 'SHRED THE SWARM · EVOLVE WEAPONS · SURVIVE',
    playBtn: '▶ PLAY',
    armoryBtn: '⚔ ARMORY',
    storeBtn: '✨ SKINS & STORE',
    questsBtn: '🏅 QUESTS',
    settingsBtn: '⚙ Settings',
    selectLoadout: 'SELECT LOADOUT',
    bestRun: 'BEST RUN',
    controls: 'CONTROLS',
    biomeTitle: 'MAP / BIOME',
    ultimateTitle: '⚡ WAVE BREAKER SPECIAL',
    easy: '🟢 Easy',
    normal: '🟡 Normal',
    hard: '🔴 Hard',
    hudWave: 'WAVE',
    hudKills: 'KILLS',
    hudLevel: 'LEVEL',
    hudHp: 'HP',
    hudDash: 'DASH',
    hudUltReady: 'READY! (Q)',
    tabDaily: '📅 Daily Quests',
    tabWeekly: '🔥 Weekly Challenges',
    tabAch: '🏅 Achievements',
    tabSeason: '🏆 Season 1 Rewards',
    questsTitle: 'QUESTS & ACHIEVEMENTS',
    armoryTitle: 'ARMORY',
    settingsTitle: 'SETTINGS',
    pauseTitle: 'PAUSED',
    resumeBtn: '▶ RESUME',
    quitBtn: 'END RUN',
  },
};
