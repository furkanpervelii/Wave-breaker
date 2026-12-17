import { PeriodStats, QuestProgressState, RunSummary, SaveData, SkinId } from '../types/game';

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardShards: number;
  rewardBlueStones: number;
  rewardSkinId?: SkinId;
  rewardSkinLabel?: string;
  getProgress: (save: SaveData) => number;
}

export function getTodayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekKey(now = new Date()): string {
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createEmptyPeriodStats(): PeriodStats {
  return {
    kills: 0,
    runs: 0,
    bestWave: 0,
    bossesKilled: 0,
    hardBestWave: 0,
  };
}

export function createDefaultQuestProgress(): QuestProgressState {
  return {
    dailyDate: getTodayKey(),
    dailyStats: createEmptyPeriodStats(),
    claimedDaily: [],
    weeklyKey: getWeekKey(),
    weeklyStats: createEmptyPeriodStats(),
    claimedWeekly: [],
    lifetime: {
      totalKills: 0,
      totalBossesKilled: 0,
      maxLevel: 1,
      hardBestWave: 0,
      megaBossesKilled: 0,
    },
    claimedAchievements: [],
    claimedSeasonRewards: [],
  };
}

export function syncQuestPeriods(save: SaveData): boolean {
  const today = getTodayKey();
  const week = getWeekKey();
  let changed = false;

  if (save.quests.dailyDate !== today) {
    save.quests.dailyDate = today;
    save.quests.dailyStats = createEmptyPeriodStats();
    save.quests.claimedDaily = [];
    changed = true;
  }

  if (save.quests.weeklyKey !== week) {
    save.quests.weeklyKey = week;
    save.quests.weeklyStats = createEmptyPeriodStats();
    save.quests.claimedWeekly = [];
    changed = true;
  }

  return changed;
}

export const DAILY_QUESTS: QuestDef[] = [
  {
    id: 'daily_kills_120',
    title: 'Günün Avcısı',
    description: 'Bugün toplam 120 düşman yok et.',
    target: 120,
    rewardShards: 120,
    rewardBlueStones: 15,
    getProgress: (s) => s.quests.dailyStats.kills,
  },
  {
    id: 'daily_wave_5',
    title: 'Dalga Kıran',
    description: 'Bugün tek koşuda Dalga 5\'e ulaş.',
    target: 5,
    rewardShards: 160,
    rewardBlueStones: 20,
    getProgress: (s) => s.quests.dailyStats.bestWave,
  },
  {
    id: 'daily_boss_1',
    title: 'Patron Avcısı',
    description: 'Bugün en az 1 Boss yen.',
    target: 1,
    rewardShards: 220,
    rewardBlueStones: 25,
    getProgress: (s) => s.quests.dailyStats.bossesKilled,
  },
];

export const WEEKLY_CHALLENGES: QuestDef[] = [
  {
    id: 'weekly_kills_1000',
    title: 'Haftalık Kıyım',
    description: 'Bu hafta toplam 1.000 düşman yok et.',
    target: 1000,
    rewardShards: 1200,
    rewardBlueStones: 80,
    getProgress: (s) => s.quests.weeklyStats.kills,
  },
  {
    id: 'weekly_hard_wave_6',
    title: 'Zor Mod Şampiyonu',
    description: 'Bu hafta ZOR modda Dalga 6\'ya ulaş.',
    target: 6,
    rewardShards: 1800,
    rewardBlueStones: 100,
    getProgress: (s) => s.quests.weeklyStats.hardBestWave,
  },
  {
    id: 'weekly_boss_5',
    title: 'Haftanın Boss Katili',
    description: 'Bu hafta toplam 5 Boss yen.',
    target: 5,
    rewardShards: 2500,
    rewardBlueStones: 120,
    getProgress: (s) => s.quests.weeklyStats.bossesKilled,
  },
];

export const ACHIEVEMENTS: QuestDef[] = [
  {
    id: 'ach_first_run',
    title: 'İlk Kan',
    description: 'Arenada ilk koşunu tamamla.',
    target: 1,
    rewardShards: 60,
    rewardBlueStones: 10,
    getProgress: (s) => s.bestRun.totalRuns,
  },
  {
    id: 'ach_kills_500',
    title: 'Sürü Biçici',
    description: 'Toplam 500 düşman yok et.',
    target: 500,
    rewardShards: 350,
    rewardBlueStones: 30,
    getProgress: (s) => s.quests.lifetime.totalKills,
  },
  {
    id: 'ach_first_boss',
    title: 'Muhafız Avcısı',
    description: 'İlk Boss\'unu yen ve özel kostümü aç.',
    target: 1,
    rewardShards: 300,
    rewardBlueStones: 25,
    rewardSkinId: 'unlock_gold_hunter',
    rewardSkinLabel: '🏆 Altın Avcı',
    getProgress: (s) => s.quests.lifetime.totalBossesKilled,
  },
  {
    id: 'ach_hard_wave_5',
    title: 'Zorlu Hayatta Kalan',
    description: 'ZOR modda Dalga 5\'e ulaş ve özel kostümü aç.',
    target: 5,
    rewardShards: 800,
    rewardBlueStones: 50,
    rewardSkinId: 'unlock_iron_skull',
    rewardSkinLabel: '💀 Demir Kafatası',
    getProgress: (s) => s.quests.lifetime.hardBestWave,
  },
  {
    id: 'ach_wave_10',
    title: 'Dalga 10 Fatihi',
    description: 'Dalga 10 Mega Boss\'unu yen ve Anka kostümünü aç.',
    target: 1,
    rewardShards: 1200,
    rewardBlueStones: 75,
    rewardSkinId: 'unlock_phoenix_champ',
    rewardSkinLabel: '🔥 Anka Şampiyonu',
    getProgress: (s) => s.quests.lifetime.megaBossesKilled,
  },
  {
    id: 'ach_level_20',
    title: 'Seviye Ustası',
    description: 'Tek koşuda Seviye 20\'ye ulaş.',
    target: 20,
    rewardShards: 500,
    rewardBlueStones: 40,
    getProgress: (s) => s.quests.lifetime.maxLevel,
  },
  {
    id: 'ach_collector_10',
    title: 'Kostüm Koleksiyoncusu',
    description: 'En az 10 farklı kostüm sahibi ol.',
    target: 10,
    rewardShards: 600,
    rewardBlueStones: 50,
    getProgress: (s) => s.ownedSkins.length,
  },
  {
    id: 'ach_boss_10',
    title: 'Arena Efsanesi',
    description: 'Toplam 10 Boss yen ve Efsane kostümünü aç.',
    target: 10,
    rewardShards: 3000,
    rewardBlueStones: 150,
    rewardSkinId: 'unlock_arena_legend',
    rewardSkinLabel: '👑 Arena Efsanesi',
    getProgress: (s) => s.quests.lifetime.totalBossesKilled,
  },
];

export function applyRunToQuests(save: SaveData, summary: RunSummary): void {
  syncQuestPeriods(save);
  const ds = save.quests.dailyStats;
  const ws = save.quests.weeklyStats;
  const lt = save.quests.lifetime;

  ds.runs += 1;
  ds.kills += summary.kills;
  ds.bestWave = Math.max(ds.bestWave, summary.wave);
  ds.bossesKilled += summary.bossesKilled;
  if (summary.difficulty === 'hard') {
    ds.hardBestWave = Math.max(ds.hardBestWave, summary.wave);
  }

  ws.runs += 1;
  ws.kills += summary.kills;
  ws.bestWave = Math.max(ws.bestWave, summary.wave);
  ws.bossesKilled += summary.bossesKilled;
  if (summary.difficulty === 'hard') {
    ws.hardBestWave = Math.max(ws.hardBestWave, summary.wave);
  }

  lt.totalKills += summary.kills;
  lt.totalBossesKilled += summary.bossesKilled;
  lt.maxLevel = Math.max(lt.maxLevel, summary.level);
  if (summary.difficulty === 'hard') {
    lt.hardBestWave = Math.max(lt.hardBestWave, summary.wave);
  }
  if (summary.megaBossesKilled > 0) {
    lt.megaBossesKilled += summary.megaBossesKilled;
  }
}

export function countClaimableRewards(save: SaveData): number {
  syncQuestPeriods(save);
  let ready = 0;
  for (const q of DAILY_QUESTS) {
    if (!save.quests.claimedDaily.includes(q.id) && q.getProgress(save) >= q.target) ready += 1;
  }
  for (const q of WEEKLY_CHALLENGES) {
    if (!save.quests.claimedWeekly.includes(q.id) && q.getProgress(save) >= q.target) ready += 1;
  }
  for (const q of ACHIEVEMENTS) {
    if (!save.quests.claimedAchievements.includes(q.id) && q.getProgress(save) >= q.target) ready += 1;
  }
  return ready;
}
