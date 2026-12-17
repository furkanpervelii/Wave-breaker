import { isValidLanguage } from '../data/i18n';
import { createDefaultQuestProgress, createEmptyPeriodStats, syncQuestPeriods } from '../data/quests';
import { ArmoryUpgradeId, BiomeId, DifficultyMode, Language, LoadoutId, QuestProgressState, SaveData, Settings, SkinId, UltimateId } from '../types/game';

const STORAGE_KEY = 'dalga_kirici_save_v1';

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    playerName: 'Savaşçı',
    language: 'tr',
    difficulty: 'normal',
    selectedBiome: 'obsidian',
    selectedUltimate: 'frost_breaker',
    unlockedUltimates: ['frost_breaker'],
    rankPoints: 0,
    shards: 0,
    blueStones: 0,
    selectedLoadout: 'vanguard',
    unlockedLoadouts: ['vanguard'],
    ownedSkins: ['classic'],
    equippedSkin: 'classic',
    adsRemoved: false,
    armoryLevels: {
      vitality: 0,
      firepower: 0,
      agility: 0,
      magnet: 0,
      rerolls: 0,
      greed: 0,
      rapid_core: 0,
      crit_mastery: 0,
      pierce_core: 0,
      regen_matrix: 0,
      dash_nova: 0,
      xp_booster: 0,
      extra_volley: 0,
      orbital_guard: 0,
      homing_ai: 0,
      chain_overlord: 0,
      nova_emperor: 0,
      golden_surge: 0,
      apex_protocol: 0,
      cosmic_ascension: 0,
      eternal_singularity: 0,
    },
    bestRun: {
      bestWave: 0,
      bestTimeSec: 0,
      bestKills: 0,
      totalRuns: 0,
    },
    settings: {
      audioEnabled: true,
      screenShake: true,
      damageNumbers: true,
      mouseMove: true,
      virtualJoystick: true,
      autoPickUpgrades: true,
      graphicsQuality: 'high',
      neonGlow: true,
      particleDensity: 'high',
      joystickSensitivity: 1.0,
    },
    quests: createDefaultQuestProgress(),
  };
}

export function loadSaveData(): SaveData {
  const defaults = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const armoryLevels: Record<ArmoryUpgradeId, number> = {
      ...defaults.armoryLevels,
      ...(parsed.armoryLevels ?? {}),
    };

    const settings: Settings = {
      ...defaults.settings,
      ...(parsed.settings ?? {}),
    };
    if ((parsed.version ?? 1) < 2) {
      settings.virtualJoystick = true;
    }

    const unlocked: LoadoutId[] = Array.isArray(parsed.unlockedLoadouts) && parsed.unlockedLoadouts.length > 0
      ? Array.from(new Set(['vanguard' as LoadoutId, ...parsed.unlockedLoadouts]))
      : ['vanguard'];

    const selectedLoadout: LoadoutId =
      parsed.selectedLoadout && unlocked.includes(parsed.selectedLoadout)
        ? parsed.selectedLoadout
        : 'vanguard';

    const ownedSkins: SkinId[] =
      Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length > 0
        ? Array.from(new Set(['classic' as SkinId, ...parsed.ownedSkins]))
        : ['classic'];

    const equippedSkin: SkinId =
      parsed.equippedSkin && ownedSkins.includes(parsed.equippedSkin) ? parsed.equippedSkin : 'classic';

    const difficulty: DifficultyMode =
      parsed.difficulty === 'easy' || parsed.difficulty === 'normal' || parsed.difficulty === 'hard'
        ? parsed.difficulty
        : 'normal';

    const language: Language = isValidLanguage(parsed.language) ? parsed.language : 'tr';
    const selectedBiome: BiomeId =
      parsed.selectedBiome === 'volcano' || parsed.selectedBiome === 'glacier' || parsed.selectedBiome === 'cyber'
        ? parsed.selectedBiome
        : 'obsidian';
    const validUlts = new Set<UltimateId>(['frost_breaker', 'thunderstorm', 'dark_guardian']);
    const unlockedUltimates: UltimateId[] =
      Array.isArray(parsed.unlockedUltimates) && parsed.unlockedUltimates.length > 0
        ? Array.from(
            new Set([
              'frost_breaker' as UltimateId,
              ...parsed.unlockedUltimates.filter((u): u is UltimateId => validUlts.has(u as UltimateId)),
            ])
          )
        : ['frost_breaker'];
    const rawUlt: UltimateId =
      parsed.selectedUltimate === 'thunderstorm' || parsed.selectedUltimate === 'dark_guardian'
        ? parsed.selectedUltimate
        : 'frost_breaker';
    const selectedUltimate: UltimateId = unlockedUltimates.includes(rawUlt) ? rawUlt : 'frost_breaker';

    const pq = parsed.quests;
    const defaultQuests = createDefaultQuestProgress();
    const quests: QuestProgressState = pq
      ? {
          dailyDate: typeof pq.dailyDate === 'string' ? pq.dailyDate : defaultQuests.dailyDate,
          dailyStats: { ...createEmptyPeriodStats(), ...(pq.dailyStats ?? {}) },
          claimedDaily: Array.isArray(pq.claimedDaily) ? pq.claimedDaily : [],
          weeklyKey: typeof pq.weeklyKey === 'string' ? pq.weeklyKey : defaultQuests.weeklyKey,
          weeklyStats: { ...createEmptyPeriodStats(), ...(pq.weeklyStats ?? {}) },
          claimedWeekly: Array.isArray(pq.claimedWeekly) ? pq.claimedWeekly : [],
          lifetime: { ...defaultQuests.lifetime, ...(pq.lifetime ?? {}) },
          claimedAchievements: Array.isArray(pq.claimedAchievements) ? pq.claimedAchievements : [],
          claimedSeasonRewards: Array.isArray(pq.claimedSeasonRewards) ? pq.claimedSeasonRewards : [],
        }
      : defaultQuests;

    const loaded: SaveData = {
      version: 2,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 16)
          : 'Savaşçı',
      language,
      difficulty,
      selectedBiome,
      selectedUltimate,
      unlockedUltimates,
      rankPoints:
        typeof parsed.rankPoints === 'number' && Number.isFinite(parsed.rankPoints)
          ? Math.max(0, Math.floor(parsed.rankPoints))
          : 0,
      shards: typeof parsed.shards === 'number' && Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(parsed.shards)) : 0,
      blueStones:
        typeof parsed.blueStones === 'number' && Number.isFinite(parsed.blueStones)
          ? Math.max(0, Math.floor(parsed.blueStones))
          : 0,
      selectedLoadout,
      unlockedLoadouts: unlocked,
      ownedSkins,
      equippedSkin,
      adsRemoved: Boolean(parsed.adsRemoved),
      armoryLevels,
      bestRun: {
        bestWave: parsed.bestRun?.bestWave ?? 0,
        bestTimeSec: parsed.bestRun?.bestTimeSec ?? 0,
        bestKills: parsed.bestRun?.bestKills ?? 0,
        totalRuns: parsed.bestRun?.totalRuns ?? 0,
      },
      settings,
      quests,
    };
    syncQuestPeriods(loaded);
    return loaded;
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode storage errors cleanly
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  persistSaveData(fresh);
  return fresh;
}
