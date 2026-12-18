import { SYNERGY_BONUSES } from '../data/cards';
import { BIOMES, SEASONAL_REWARDS } from '../data/content';
import { ALL_SKINS_VIP_PRODUCT, getSkinById, REMOVE_ADS_PRODUCT, SKINS } from '../data/cosmetics';
import { I18N, isValidLanguage } from '../data/i18n';
import {
  localizeArmoryUpgrade,
  localizeCard,
  localizeEffectText,
  localizeLoadout,
  localizeQuest,
} from '../data/i18nData';
import { ARMORY_UPGRADES, getArmoryUpgradeCost, LOADOUTS } from '../data/loadouts';
import {
  ACHIEVEMENTS,
  applyRunToQuests,
  countClaimableRewards,
  DAILY_QUESTS,
  QuestDef,
  syncQuestPeriods,
  WEEKLY_CHALLENGES,
} from '../data/quests';
import { registerGameFinisher } from '../engine/finishers';
import { persistSaveData, resetSaveData } from '../engine/storage';
import {
  purchaseYandexProduct,
  showYandexInterstitialAd,
  showYandexRewardedAd,
} from '../engine/yandexSdk';
import {
  ArmoryUpgradeId,
  DifficultyMode,
  GamePhase,
  HudSnapshot,
  LoadoutId,
  RankedSnapshot,
  RunSummary,
  SaveData,
  SkinId,
  SynergyTag,
  UpgradeCardDef,
} from '../types/game';

export interface UIActions {
  onStartRun: () => void;
  onStartRanked: () => void;
  onPause: () => void;
  onResume: () => void;
  onQuitRun: () => void;
  onReturnToHub: () => void;
  onChooseCard: (index: number) => void;
  onReroll: () => void;
  onSaveChanged: (save: SaveData) => void;
}

type SkinFilter = 'all' | 'free' | 'basic' | 'country' | 'paid' | 'unlockable';

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatNum(n: number): string {
  return Math.floor(n).toLocaleString('tr-TR');
}

function formatStorePrice(priceTry: string, lang: SaveData['language'] = 'tr'): string {
  if ((lang ?? 'tr') === 'tr') return priceTry;
  if (priceTry.includes('$20') || priceTry.includes('1.000')) return '$20.00';
  const match = priceTry.replace(/\./g, '').match(/(\d+)(?:,(\d+))?/);
  if (!match) return '$1.99';
  const tl = parseFloat(`${match[1]}.${match[2] ?? '0'}`);
  if (tl >= 90) return '$2.99';
  if (tl >= 70) return '$2.49';
  if (tl >= 45) return '$1.49';
  if (tl >= 28) return '$0.99';
  return '$0.79';
}

function getLeagueInfo(points: number, lang: SaveData['language'] = 'tr'): { name: string; color: string } {
  const lg = I18N[lang ?? 'tr'].leagues;
  if (points >= 2500) return { name: lg.legend, color: '#fbbf24' };
  if (points >= 1800) return { name: lg.diamond, color: '#38bdf8' };
  if (points >= 1200) return { name: lg.platinum, color: '#2dd4bf' };
  if (points >= 700) return { name: lg.gold, color: '#facc15' };
  if (points >= 300) return { name: lg.silver, color: '#cbd5e1' };
  return { name: lg.bronze, color: '#fb923c' };
}

export class UIController {
  private save: SaveData;
  private actions: UIActions;
  private armoryReturnPhase: 'title' | 'gameover' = 'title';
  private settingsReturnPhase: 'title' | 'paused' = 'title';
  private activeArmoryTab: 'upgrades' | 'loadouts' | 'store' = 'upgrades';
  private activeQuestTab: 'daily' | 'weekly' | 'achievements' | 'season' = 'daily';
  private activeSkinFilter: SkinFilter = 'all';
  private lastSynergyKey = '';
  private lastGuideTipKey = '';
  private lastRunShardsEarned = 0;
  private doubleShardsClaimed = false;
  private adTimerId: number | null = null;

  // Cached DOM nodes
  private hudEl = document.getElementById('hud')!;
  private screenTitle = document.getElementById('screen-title')!;
  private screenArmory = document.getElementById('screen-armory')!;
  private screenQuests = document.getElementById('screen-quests')!;
  private screenHelp = document.getElementById('screen-help')!;
  private screenSettings = document.getElementById('screen-settings')!;
  private screenLevelUp = document.getElementById('screen-levelup')!;
  private screenPause = document.getElementById('screen-pause')!;
  private screenGameOver = document.getElementById('screen-gameover')!;
  private screenAd = document.getElementById('screen-ad')!;

  private hudWaveNum = document.getElementById('hud-wave-num')!;
  private hudTimer = document.getElementById('hud-timer')!;
  private hudKills = document.getElementById('hud-kills')!;
  private hudShards = document.getElementById('hud-shards')!;
  private hudBlueStones = document.getElementById('hud-blue-stones')!;
  private hudLevel = document.getElementById('hud-level')!;
  private hudHpText = document.getElementById('hud-hp-text')!;
  private hudHpFill = document.getElementById('hud-hp-fill')!;
  private hudDashFill = document.getElementById('hud-dash-fill')!;
  private mobileControlsEl = document.getElementById('mobile-controls')!;
  private btnMobileDash = document.getElementById('btn-mobile-dash')!;
  private rankedBoardEl = document.getElementById('ranked-board')!;
  private rankedOnlineEl = document.getElementById('ranked-online')!;
  private rankedListEl = document.getElementById('ranked-list')!;
  private inputPlayerName = document.getElementById('input-player-name') as HTMLInputElement;
  private lastRankedRank = 0;
  private hudXpFill = document.getElementById('hud-xp-fill')!;
  private hudSynergies = document.getElementById('hud-synergies')!;
  private hudBossBar = document.getElementById('hud-boss-bar')!;
  private hudBossName = document.getElementById('hud-boss-name')!;
  private hudBossHpText = document.getElementById('hud-boss-hp-text')!;
  private hudBossFill = document.getElementById('hud-boss-fill')!;
  private waveBanner = document.getElementById('wave-banner')!;
  private waveBannerSub = document.getElementById('wave-banner-sub')!;
  private waveBannerTitle = document.getElementById('wave-banner-title')!;

  private btnMuteHud = document.getElementById('btn-mute-hud')!;
  private btnMuteHub = document.getElementById('btn-mute-hub')!;
  private guideCardEl = document.getElementById('guide-mini-card')!;
  private btnGuideToggle = document.getElementById('btn-guide-toggle')!;
  private guideLiveTipEl = document.getElementById('guide-live-tip')!;
  private guideTitleEl = document.querySelector('#guide-mini-card .guide-mini-title') as HTMLElement;
  private guideFadeTimer: number | null = null;
  private guideIntroActive = false;
  private showAllLoadouts = false;
  private showAdvancedModes = false;

  constructor(save: SaveData, actions: UIActions) {
    this.save = save;
    this.actions = actions;
    this.bindEvents();
    this.syncSettingsControls();
    this.renderHub();
  }

  public getSave(): SaveData {
    return this.save;
  }

  public setLanguageFromSdk(lang: SaveData['language']): void {
    if (!lang || !isValidLanguage(lang)) return;
    if (this.save.language === lang) return;
    this.save.language = lang;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderHub();
  }

  public setPhase(phase: GamePhase): void {
    this.hudEl.classList.toggle('hidden', phase === 'title');
    this.screenTitle.classList.toggle('hidden', phase !== 'title');
    this.screenLevelUp.classList.toggle('hidden', phase !== 'levelup');
    this.screenPause.classList.toggle('hidden', phase !== 'paused');
    this.screenGameOver.classList.toggle('hidden', phase !== 'gameover');
    this.applyGuideMode(phase);

    if (phase === 'title') {
      this.rankedBoardEl.classList.add('hidden');
      this.screenArmory.classList.add('hidden');
      this.screenQuests.classList.add('hidden');
      this.screenHelp.classList.add('hidden');
      this.screenSettings.classList.add('hidden');
      this.renderHub();
      this.updateTitleGuideTip();
    } else if (phase === 'levelup') {
      this.setGuideTip('levelup', '★ 1, 2 veya 3 ile bir kart seç; farklı seçenek için Yenile (R) kullan!', 'gold');
    } else if (phase === 'paused') {
      this.setGuideTip('paused', '⏸ Mevcut dizilimini incele veya Devam Et ile arenaya dön.', 'info');
    } else if (phase === 'gameover') {
      this.setGuideTip('gameover', '◆ Kazandığın Kristalleri Cephanelik\'te harcayıp daha güçlü başla!', 'gold');
    }
  }

  public updateHud(snap: HudSnapshot): void {
    this.hudWaveNum.textContent = `${snap.wave}/100`;
    this.hudTimer.textContent = formatTime(snap.timeSec);
    this.hudKills.textContent = String(snap.kills);
    this.hudShards.textContent = formatNum(snap.shardsInRun);
    this.hudBlueStones.textContent = formatNum(snap.blueStonesInRun);
    this.hudLevel.textContent = String(snap.level);

    this.hudHpText.textContent = `${snap.hp} / ${snap.maxHp}`;
    const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
    this.hudHpFill.style.width = `${hpPct}%`;

    const dashPct = Math.max(0, Math.min(100, snap.dashReadyRatio * 100));
    this.hudDashFill.style.width = `${dashPct}%`;
    this.hudDashFill.classList.toggle('ready', dashPct >= 99.5);
    this.btnMobileDash.classList.toggle('ready', dashPct >= 99.5);

    // Kombo & Silah Evrimi rozetleri
    const t = I18N[this.save.language ?? 'tr'];
    const comboEl = document.getElementById('hud-combo')!;
    comboEl.classList.toggle('hidden', snap.comboCount < 3);
    if (snap.comboCount >= 3) {
      comboEl.textContent = `🔥 ${snap.comboCount}x ${t.comboWord}`;
    }

    const evoEl = document.getElementById('hud-evo')!;
    evoEl.classList.toggle('hidden', snap.weaponEvolution === 'none');
    if (snap.weaponEvolution !== 'none') {
      evoEl.textContent =
        snap.weaponEvolution === 'hyper_railcannon'
          ? t.ingame.evoBadgeRail
          : snap.weaponEvolution === 'storm_lance'
            ? t.ingame.evoBadgeStorm
            : t.ingame.evoBadgeNova;
    }

    const xpPct = Math.max(0, Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100));
    this.hudXpFill.style.width = `${xpPct}%`;

    if (snap.boss) {
      this.hudBossBar.classList.remove('hidden');
      this.hudBossName.textContent = snap.boss.name;
      this.hudBossHpText.textContent = `${snap.boss.hp} / ${snap.boss.maxHp}`;
      this.hudBossFill.style.width = `${Math.max(0, (snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100)}%`;
    } else {
      this.hudBossBar.classList.add('hidden');
    }

    if (snap.waveBanner) {
      this.waveBanner.classList.remove('hidden');
      this.waveBanner.style.opacity = String(snap.waveBanner.alpha);
      this.waveBannerSub.textContent = snap.waveBanner.sub;
      this.waveBannerTitle.textContent = snap.waveBanner.title;
    } else {
      this.waveBanner.classList.add('hidden');
    }

    // Sinerji rozetlerini yalnızca değiştiğinde güncelle (60 FPS DOM optimizasyonu)
    const synKey = `${this.save.language}|${snap.synergyCounts.kinetic}|${snap.synergyCounts.shock}|${snap.synergyCounts.heavy}`;
    if (synKey !== this.lastSynergyKey) {
      this.lastSynergyKey = synKey;
      const tags: SynergyTag[] = ['kinetic', 'shock', 'heavy'];
      this.hudSynergies.innerHTML = tags
        .filter((tTag) => snap.synergyCounts[tTag] > 0)
        .map((tTag) => {
          const def = SYNERGY_BONUSES[tTag];
          const c = snap.synergyCounts[tTag];
          const tier = c >= 4 ? 'tier-4' : c >= 2 ? 'tier-2' : '';
          return `<span class="synergy-chip ${tier}" style="--syn-color:${def.color}">${t.synergies[tTag]} <strong>${c}</strong></span>`;
        })
        .join('');
    }

    // İlk koşuda ilk 12 saniye tam rehber açık kalsın, sonra küçük ipucu moduna geçsin
    const intro = this.save.bestRun.totalRuns === 0 && snap.timeSec < 12;
    if (intro !== this.guideIntroActive) {
      this.guideIntroActive = intro;
      this.guideCardEl.classList.toggle('intro-open', intro);
      this.syncGuideToggleLabel();
    }

    // Canlı duruma göre oyuncuyu yönlendiren ipucu (seviye atlamada sürekli kutu açmaz)
    const hpRatio = snap.hp / Math.max(1, snap.maxHp);
    if (snap.boss) {
      this.setGuideTip('boss', '⚠ MUHAFIZ SAHADA! Kırmızı saldırı hatlarından Boşluk ile sıyrıl!', 'warn');
    } else if (hpRatio <= 0.35) {
      this.setGuideTip('lowhp', '❤ CANIN KRİTİK! Yeşil + can kürelerini topla ve sürüden uzak dur!', 'warn');
    } else if (snap.wave === 1 && snap.level === 1) {
      this.setGuideTip('start', '⚡ Hareket halinde kal — silah otomatik nişan alır, seviyeler otomatik eklenir!', 'info');
    }
  }

  public showAutoUpgradeToast(_card: UpgradeCardDef, _level: number): void {
    // Seviye atlamada ekrana sürekli bildirim kutusu açma; yalnızca karakter üstünde hafif uçuşan yazı gösterilir.
  }

  public showLevelUp(
    cards: UpgradeCardDef[],
    rerollsLeft: number,
    level: number,
    synergyCounts: Record<SynergyTag, number>
  ): void {
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    document.getElementById('levelup-title')!.textContent = `${t.hudLevel} ${level} — ${t.levelUpTitle}`;
    document.getElementById('reroll-count')!.textContent = String(rerollsLeft);
    const rerollBtn = document.getElementById('btn-reroll') as HTMLButtonElement;
    rerollBtn.disabled = rerollsLeft <= 0;

    // Sinerji ilerleme özeti
    const synEl = document.getElementById('levelup-synergies')!;
    const tags: SynergyTag[] = ['kinetic', 'shock', 'heavy'];
    synEl.innerHTML = tags
      .map((tag) => {
        const def = SYNERGY_BONUSES[tag];
        const c = synergyCounts[tag];
        const nextGoal = c >= 4 ? t.maxLabel : c >= 2 ? '4' : '2';
        return `<span class="synergy-chip ${c >= 4 ? 'tier-4' : c >= 2 ? 'tier-2' : ''}" style="--syn-color:${def.color}">${t.synergies[tag]}: <strong>${c}/${nextGoal}</strong></span>`;
      })
      .join('');

    const rarityNames: Record<string, string> = {
      common: t.rarityCommon,
      rare: t.rarityRare,
      epic: t.rarityEpic,
    };

    const container = document.getElementById('card-choices')!;
    container.innerHTML = '';
    cards.forEach((card, idx) => {
      const lc = localizeCard(card, lang);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `upgrade-card rarity-${card.rarity}`;
      const tagsHtml = card.tags
        .map((tag) => `<span class="tag-badge" style="color:${SYNERGY_BONUSES[tag].color}">${t.synergies[tag].toUpperCase()}</span>`)
        .join('');

      btn.innerHTML = `
        <div class="card-top">
          <span class="rarity-label rarity-text-${card.rarity}">${rarityNames[card.rarity] ?? card.rarity.toUpperCase()}</span>
          <span class="keycap">${idx + 1}</span>
        </div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${lc.name}</div>
        <div class="card-tags">${tagsHtml}</div>
        <p class="card-desc">${lc.description}</p>
      `;
      btn.addEventListener('click', () => this.actions.onChooseCard(idx));
      container.appendChild(btn);
    });
  }

  public showPauseBuild(pickedCards: Map<string, number>, allCards: UpgradeCardDef[]): void {
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    const container = document.getElementById('pause-build-list')!;
    if (pickedCards.size === 0) {
      container.innerHTML = `<span class="muted-text">${t.noUpgradesYet}</span>`;
      return;
    }
    const pills: string[] = [];
    for (const [id, count] of pickedCards.entries()) {
      const def = allCards.find((c) => c.id === id);
      if (def) {
        const lc = localizeCard(def, lang);
        pills.push(`<span class="build-pill rarity-border-${def.rarity}">${def.icon} ${lc.name}${count > 1 ? ` ×${count}` : ''}</span>`);
      }
    }
    container.innerHTML = pills.join('');
  }

  public setRankedVisible(visible: boolean): void {
    this.rankedBoardEl.classList.toggle('hidden', !visible);
    if (!visible) this.lastRankedRank = 0;
  }

  public updateRankedBoard(snapshot: RankedSnapshot, myId: string): void {
    this.rankedBoardEl.classList.remove('hidden');
    this.rankedOnlineEl.textContent = `🌐 ${snapshot.totalCount}`;
    const me = snapshot.leaderboard.find((e) => e.id === myId);
    if (me) this.lastRankedRank = me.rank;

    this.rankedListEl.innerHTML = snapshot.leaderboard
      .map((entry) => {
        const isMe = entry.id === myId;
        const crown = entry.rank === 1 ? '👑 ' : '';
        return `
          <div class="ranked-row ${isMe ? 'is-me' : ''} ${entry.alive ? '' : 'is-dead'}">
            <span class="ranked-pos mono">#${entry.rank}</span>
            <span class="ranked-name">${crown}${entry.name}</span>
            <span class="ranked-score mono">${formatNum(entry.score)}</span>
          </div>
        `;
      })
      .join('');
  }

  public showRunSummary(summary: RunSummary, isRanked = false): void {
    // Kristal, Mavi Taş, Ranked Kupa ve en iyi koşu istatistiklerini kaydet
    this.save.shards += summary.shardsEarned;
    this.save.blueStones += summary.blueStonesEarned;
    let cupDelta = 0;
    if (isRanked) {
      cupDelta =
        this.lastRankedRank === 1
          ? 60
          : this.lastRankedRank === 2
            ? 40
            : this.lastRankedRank === 3
              ? 28
              : this.lastRankedRank > 0 && this.lastRankedRank <= 5
                ? 18
                : 8;
      this.save.rankPoints += cupDelta;
    }
    this.save.bestRun.totalRuns += 1;
    this.save.bestRun.bestWave = Math.max(this.save.bestRun.bestWave, summary.wave);
    this.save.bestRun.bestTimeSec = Math.max(this.save.bestRun.bestTimeSec, Math.floor(summary.timeSec));
    this.save.bestRun.bestKills = Math.max(this.save.bestRun.bestKills, summary.kills);
    applyRunToQuests(this.save, summary);
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);

    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    document.getElementById('gameover-kicker')!.textContent = isRanked
      ? `RANKED #${this.lastRankedRank || '-'} (+${cupDelta} 🏆)`
      : summary.victory
        ? t.victoryKicker
        : t.gameoverKicker;
    document.getElementById('gameover-title')!.textContent =
      isRanked && this.lastRankedRank === 1
        ? '👑 #1 RANKED!'
        : summary.victory
          ? t.victoryTitle
          : t.gameoverTitle;
    const causeEl = document.getElementById('gameover-death-cause')!;
    causeEl.classList.remove('victory-finisher-badge');
    if (summary.victory) {
      causeEl.classList.add('victory-finisher-badge');
      causeEl.textContent = t.victoryFinisherRank.replace('{n}', '...');
      causeEl.classList.remove('hidden');
      void registerGameFinisher().then((finisherNum) => {
        causeEl.textContent = t.victoryFinisherRank.replace('{n}', formatNum(finisherNum));
      });
    } else if (summary.deathCause) {
      causeEl.textContent = `${t.deathCausePrefix} ${summary.deathCause}`;
      causeEl.classList.remove('hidden');
    } else {
      causeEl.classList.add('hidden');
    }
    this.animateCounter(document.getElementById('summary-shards')!, summary.shardsEarned);
    this.animateCounter(document.getElementById('summary-blue-stones')!, summary.blueStonesEarned);
    document.getElementById('summary-wave')!.textContent = String(summary.wave);
    document.getElementById('summary-time')!.textContent = formatTime(summary.timeSec);
    document.getElementById('summary-kills')!.textContent = String(summary.kills);
    document.getElementById('summary-level')!.textContent = String(summary.level);
    document.getElementById('summary-damage')!.textContent = formatNum(summary.totalDamageDealt);
    document.getElementById('summary-crits')!.textContent = formatNum(summary.critsLanded);
    document.getElementById('summary-combo')!.textContent = `${summary.maxCombo}x`;
    document.getElementById('summary-bosses')!.textContent = String(summary.bossesKilled);

    this.lastRunShardsEarned = summary.shardsEarned;
    this.doubleShardsClaimed = false;
    this.updateDoubleShardsButton();
    this.syncAdBanners();
    if (!this.save.adsRemoved) {
      showYandexInterstitialAd();
    }

    const buildEl = document.getElementById('summary-build')!;
    if (summary.pickedCards.length === 0) {
      buildEl.innerHTML = `<span class="muted-text">${t.noUpgradesYet}</span>`;
    } else {
      buildEl.innerHTML = summary.pickedCards
        .map(({ card, count }) => {
          const lc = localizeCard(card, lang);
          return `<span class="build-pill rarity-border-${card.rarity}">${card.icon} ${lc.name}${count > 1 ? ` ×${count}` : ''}</span>`;
        })
        .join('');
    }
  }

  public renderHub(): void {
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    document.getElementById('hub-shards')!.textContent = formatNum(this.save.shards);
    document.getElementById('hub-blue-stones')!.textContent = formatNum(this.save.blueStones);
    const league = getLeagueInfo(this.save.rankPoints, lang);
    const leagueNameEl = document.getElementById('hub-league-name')!;
    leagueNameEl.textContent = league.name;
    leagueNameEl.style.color = league.color;
    document.getElementById('hub-rank-points')!.textContent = formatNum(this.save.rankPoints);
    if (this.inputPlayerName.value !== this.save.playerName) {
      this.inputPlayerName.value = this.save.playerName;
    }
    document.getElementById('best-wave')!.textContent = String(this.save.bestRun.bestWave);
    document.getElementById('best-time')!.textContent = formatTime(this.save.bestRun.bestTimeSec);
    document.getElementById('best-kills')!.textContent = String(this.save.bestRun.bestKills);
    document.getElementById('total-runs')!.textContent = String(this.save.bestRun.totalRuns);
    this.updateMuteButtons();
    this.syncAdBanners();
    this.syncQuestsBadge();
    this.applyLanguage();
    this.renderBiomesAndUltimates();

    const isFirstTime = this.save.bestRun.totalRuns === 0 && this.save.unlockedLoadouts.length <= 1;
    const compactStart = isFirstTime && !this.showAdvancedModes;
    this.screenTitle.classList.toggle('first-run-mode', compactStart);
    document.getElementById('hub-side-stats')!.classList.toggle('hidden', compactStart);
    document.getElementById('hub-league-badge')!.classList.toggle('hidden', compactStart);
    document.getElementById('btn-start-ranked')!.classList.toggle('hidden', compactStart);
    this.inputPlayerName.classList.add('hidden');
    document.getElementById('btn-show-ranked')!.classList.toggle('hidden', !compactStart);

    const listEl = document.getElementById('loadout-list')!;
    listEl.innerHTML = '';
    const onlyVanguard = isFirstTime && !this.showAllLoadouts;
    const visibleLoadouts = onlyVanguard ? LOADOUTS.filter((l) => l.id === 'vanguard') : LOADOUTS;

    for (const loadout of visibleLoadouts) {
      const unlocked = this.save.unlockedLoadouts.includes(loadout.id);
      const selected = this.save.selectedLoadout === loadout.id;
      const syn = SYNERGY_BONUSES[loadout.starterTag];
      const ll = localizeLoadout(loadout, lang);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `loadout-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'} ${onlyVanguard ? 'loadout-featured' : ''}`.trim();
      card.innerHTML = `
        <div class="loadout-head">
          <span class="loadout-dot" style="background:${loadout.color}"></span>
          <div class="loadout-titles">
            <div class="loadout-name">${ll.name}</div>
            <div class="loadout-sub">${ll.subtitle}</div>
          </div>
          ${
            unlocked
              ? `<span class="tag-badge" style="color:${syn.color}">${t.synergies[loadout.starterTag].toUpperCase()}</span>`
              : `<span class="lock-badge">◆ ${formatNum(loadout.cost)}</span>`
          }
        </div>
        <div class="loadout-desc">${ll.description}</div>
      `;

      card.addEventListener('click', () => {
        if (unlocked) {
          this.save.selectedLoadout = loadout.id;
          persistSaveData(this.save);
          this.actions.onSaveChanged(this.save);
          this.renderHub();
        } else {
          this.openArmory('title', 'loadouts');
        }
      });
      listEl.appendChild(card);
    }

    if (isFirstTime) {
      const toggleBtn = document.createElement('button');
      toggleBtn.id = 'btn-toggle-loadouts';
      toggleBtn.type = 'button';
      toggleBtn.className = 'loadout-expand-btn';
      toggleBtn.textContent = onlyVanguard
        ? t.seeOtherLoadouts.replace('{n}', String(LOADOUTS.length - 1))
        : t.onlyVanguard;
      toggleBtn.addEventListener('click', () => {
        this.showAllLoadouts = !this.showAllLoadouts;
        this.renderHub();
      });
      listEl.appendChild(toggleBtn);
    }
  }

  private applyLanguage(): void {
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    document.documentElement.lang = lang;
    document.title = `${t.brandTitle} — ${t.brandKicker}`;
    const langSel = document.getElementById('lang-select') as HTMLSelectElement | null;
    if (langSel && langSel.value !== lang) langSel.value = lang;
    const setText = (sel: string, val: string) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = val;
    };
    const setAllText = (sel: string, val: string) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.textContent = val;
      });
    };

    // Hub
    setText('#screen-title .brand-kicker', t.brandKicker);
    setText('#screen-title .brand-title', t.brandTitle);
    setText('#screen-title .brand-sub', t.brandSub);
    setText('#btn-start-run', t.playBtn);
    setText('#btn-armory-open', t.armoryBtn);
    setText('#btn-store-open', t.storeBtn);
    setText('#btn-settings-open', t.settingsBtn);
    setText('#lbl-select-loadout', t.selectLoadout);
    setText('#lbl-biome-title', `🗺️ ${t.biomeTitle}`);
    setText('#btn-start-ranked', t.rankedBtn);
    setText('#btn-show-ranked', t.rankedShort);
    setAllText('.shard-label', t.shardsLabel);
    setAllText('.blue-label', t.blueStonesLabel);
    setAllText('.ad-tag', t.adTag);
    setText('#hub-ad-banner .ad-copy', t.adHubCopy);
    setText('#btn-remove-ads-hub', t.removeAdsBtn);
    setText('#gameover-ad-banner .ad-copy', t.adGameoverCopy);
    setText('#btn-remove-ads-gameover', t.removeAdsBtn);

    // Hub stats
    setText('#hub-side-stats .section-title', t.bestRun);
    const hubStatLabels = document.querySelectorAll('#hub-side-stats .stat-label');
    if (hubStatLabels.length >= 4) {
      hubStatLabels[0].textContent = t.bestWave;
      hubStatLabels[1].textContent = t.bestTime;
      hubStatLabels[2].textContent = t.bestKills;
      hubStatLabels[3].textContent = t.totalRuns;
    }

    // Difficulty & Quests button
    setText('.diff-btn.diff-easy', t.easy);
    setText('.diff-btn.diff-normal', t.normal);
    const hardBtn = document.querySelector('.diff-btn.diff-hard');
    if (hardBtn) hardBtn.innerHTML = `${t.hard} <span class="diff-bonus">+%60◆</span>`;
    const questsBtn = document.getElementById('btn-quests-open');
    if (questsBtn) {
      const badge = document.getElementById('quests-badge')!;
      questsBtn.childNodes[0].textContent = `${t.questsBtn} `;
      if (!questsBtn.contains(badge)) questsBtn.appendChild(badge);
    }

    // HUD labels
    const hudTopLabels = document.querySelectorAll('#hud .hud-top .hud-label');
    if (hudTopLabels.length >= 4) {
      hudTopLabels[0].textContent = t.hudWave;
      hudTopLabels[1].textContent = t.hudTime;
      hudTopLabels[2].textContent = t.hudKills;
      hudTopLabels[3].textContent = t.hudLevel;
    }
    setText('#hud .hp-header .hud-label', t.hudHp);
    setText('#hud .dash-header .hud-label', t.hudDash);
    setText('#btn-mobile-dash .mobile-dash-label', t.mobileDash);

    // Help Modal
    setText('#screen-help h2', t.helpTitle);
    setText('#btn-help-close', t.closeBtn);
    setText('#btn-help-done', t.gotItBtn);
    const helpSpans = document.querySelectorAll('#screen-help .guide-row > span:last-child');
    helpSpans.forEach((el, idx) => {
      if (t.helpRows[idx]) el.textContent = t.helpRows[idx];
    });
    setText('#screen-help .controls-box .section-title', t.controls);
    const ctrlRows = document.querySelectorAll('#screen-help .control-row');
    if (ctrlRows.length >= 3) {
      ctrlRows[0].innerHTML = `<span class="keycap">WASD</span> / <span class="keycap">↑↓←→</span> <span>${t.ctrlMove}</span>`;
      ctrlRows[1].innerHTML = `<span class="keycap">SPACE</span> / <span class="keycap">SHIFT</span> <span>${t.ctrlDash}</span>`;
      ctrlRows[2].innerHTML = `<span class="keycap">ESC</span> <span>${t.ctrlPause}</span> <span class="keycap">M</span> <span>${t.ctrlMute}</span>`;
    }

    // Settings Modal
    setText('#screen-settings h2', t.settingsTitle);
    setText('#btn-settings-close', t.closeBtn);
    setText('#btn-settings-done', t.saveCloseBtn);
    const setRows = document.querySelectorAll('#screen-settings .setting-row > span');
    const setLabels = [
      t.setAudio,
      t.setShake,
      t.setDmgNums,
      t.setMouseMove,
      t.setJoystick,
      t.setAutoPick,
      t.setNeonGlow,
      t.setGfxQuality,
      t.setPartDensity,
    ];
    setLabels.forEach((lbl, i) => {
      if (setRows[i]) setRows[i].textContent = lbl;
    });
    if (setRows[9]) {
      const sensVal = document.getElementById('lbl-joy-sens')?.textContent ?? '1.0x';
      setRows[9].innerHTML = `${t.setJoySens} (<span id="lbl-joy-sens" class="mono">${sensVal}</span>)`;
    }
    const gfxOpts = document.querySelectorAll('#opt-graphics-quality option');
    if (gfxOpts.length >= 4) {
      gfxOpts[0].textContent = t.optLowFps;
      gfxOpts[1].textContent = t.optMed;
      gfxOpts[2].textContent = t.optHigh;
      gfxOpts[3].textContent = t.optUltra;
    }
    const partOpts = document.querySelectorAll('#opt-particle-density option');
    if (partOpts.length >= 3) {
      partOpts[0].textContent = t.optLow;
      partOpts[1].textContent = t.optMed;
      partOpts[2].textContent = t.optHigh;
    }

    // Armory Modal
    setText('#screen-armory .brand-kicker', t.armoryKicker);
    setText('#screen-armory h2', t.armoryTitle);
    setText('#btn-armory-close', t.backBtn);
    setText('#btn-armory-done', t.doneBtn);
    setText('#tab-upgrades', t.tabUpgrades);
    setText('#tab-loadouts', t.tabLoadouts);
    setText('#tab-store', t.tabStore);
    setText('#btn-reset-save', t.resetSaveBtn);
    setText('#btn-restore-purchases', t.restorePurchasesBtn);

    // Quests Modal
    setText('#screen-quests .brand-kicker', t.questsKicker);
    setText('#screen-quests h2', t.questsTitle);
    setText('#btn-quests-close', t.backBtn);
    setText('#btn-quests-done', t.doneBtn);
    setText('#tab-q-daily', t.tabDaily);
    setText('#tab-q-weekly', t.tabWeekly);
    setText('#tab-q-ach', t.tabAch);
    setText('#tab-q-season', t.tabSeason);
    setText('#screen-quests .modal-footer .muted-text', t.questsFooter);

    // Level Up Modal
    setText('#screen-levelup .brand-kicker', t.levelUpKicker);
    const rerollBtn = document.getElementById('btn-reroll');
    if (rerollBtn) {
      const cnt = document.getElementById('reroll-count')?.textContent ?? '2';
      rerollBtn.innerHTML = `${t.rerollBtn} (<span id="reroll-count" class="mono">${cnt}</span>)`;
    }
    setText('#screen-levelup .hint-text', t.levelUpHint);

    // Pause Modal
    setText('#screen-pause h2', t.pauseTitle);
    setText('#btn-resume', t.resumeBtn);
    setText('#btn-pause-settings', t.settingsBtn);
    setText('#btn-quit-run', t.quitBtn);

    // Game Over Modal
    setText('#btn-summary-hub', t.mainHubBtn);
    setText('#btn-summary-armory', t.armoryBtn);
    setText('#btn-play-again', t.playAgainBtn);
    setText('#screen-gameover .section-title', t.buildSummary);
    const goStatLabels = document.querySelectorAll('#screen-gameover .stat-label');
    const goKeys = [
      t.statWave,
      t.statTime,
      t.statKills,
      t.statLevel,
      t.statDamage,
      t.statCrits,
      t.statCombo,
      t.statBosses,
    ];
    goKeys.forEach((lbl, i) => {
      if (goStatLabels[i]) goStatLabels[i].textContent = lbl;
    });

    // Ad Modal
    setText('#screen-ad .ad-modal-badge', t.adModalBadge);
    setText('#ad-modal-title', t.adModalTitle);
    setText('#ad-modal-desc', t.adModalDesc);
    setText('#btn-ad-cancel', t.cancelBtn);

    // RTL support for Arabic on cards/modals without breaking canvas/joystick
    document.querySelectorAll('.hub-card, .modal-card').forEach((el) => {
      (el as HTMLElement).dir = lang === 'ar' ? 'rtl' : 'ltr';
    });
  }

  private animateCounter(el: HTMLElement, target: number): void {
    const start = performance.now();
    const duration = 550;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatNum(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private renderBiomesAndUltimates(): void {
    const t = I18N[this.save.language ?? 'tr'];
    const biomeWrap = document.getElementById('biome-picker')!;
    biomeWrap.innerHTML = '';
    for (const b of BIOMES) {
      const active = (this.save.selectedBiome ?? 'obsidian') === b.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `biome-pill ${active ? 'active' : ''}`;
      btn.textContent = `${b.icon} ${t.biomes[b.id]}`;
      btn.addEventListener('click', () => {
        this.save.selectedBiome = b.id;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        this.renderBiomesAndUltimates();
      });
      biomeWrap.appendChild(btn);
    }
  }

  private syncQuestsBadge(): void {
    const badge = document.getElementById('quests-badge')!;
    let ready = countClaimableRewards(this.save);
    for (const sr of SEASONAL_REWARDS) {
      if (!this.save.quests.claimedSeasonRewards.includes(sr.id) && this.save.rankPoints >= sr.pointsRequired) {
        ready += 1;
      }
    }
    badge.textContent = String(ready);
    badge.classList.toggle('hidden', ready <= 0);
  }

  private openQuests(): void {
    if (syncQuestPeriods(this.save)) {
      persistSaveData(this.save);
    }
    this.screenTitle.classList.add('hidden');
    this.screenQuests.classList.remove('hidden');
    this.renderQuests();
  }

  private closeQuests(): void {
    this.screenQuests.classList.add('hidden');
    this.screenTitle.classList.remove('hidden');
    this.renderHub();
  }

  private renderQuests(): void {
    const tabD = document.getElementById('tab-q-daily')!;
    const tabW = document.getElementById('tab-q-weekly')!;
    const tabA = document.getElementById('tab-q-ach')!;
    const tabS = document.getElementById('tab-q-season')!;
    tabD.classList.toggle('active', this.activeQuestTab === 'daily');
    tabW.classList.toggle('active', this.activeQuestTab === 'weekly');
    tabA.classList.toggle('active', this.activeQuestTab === 'achievements');
    tabS.classList.toggle('active', this.activeQuestTab === 'season');

    const infoEl = document.getElementById('quests-period-info')!;
    const listEl = document.getElementById('quests-list')!;

    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];

    if (this.activeQuestTab === 'season') {
      const league = getLeagueInfo(this.save.rankPoints, lang);
      infoEl.innerHTML = `<span>${t.seasonLeagueLabel}: <strong style="color:${league.color}">${league.name}</strong></span><span>${t.trophyPointsLabel}: <strong>${formatNum(this.save.rankPoints)}</strong></span>`;
      listEl.innerHTML = '';
      for (const sr of SEASONAL_REWARDS) {
        const progress = Math.min(sr.pointsRequired, this.save.rankPoints);
        const pct = Math.min(100, Math.round((progress / sr.pointsRequired) * 100));
        const claimed = this.save.quests.claimedSeasonRewards.includes(sr.id);
        const ready = !claimed && this.save.rankPoints >= sr.pointsRequired;
        const leagueLabel =
          sr.id.includes('silver')
            ? t.leagues.silver
            : sr.id.includes('gold')
              ? t.leagues.gold
              : sr.id.includes('plat')
                ? t.leagues.platinum
                : sr.id.includes('diamond')
                  ? t.leagues.diamond
                  : t.leagues.legend;
        const card = document.createElement('div');
        card.className = `quest-card ${ready ? 'quest-ready' : claimed ? 'quest-claimed' : ''}`;
        card.innerHTML = `
          <div class="quest-main">
            <div class="quest-head">
              <span class="quest-title" style="color:${sr.color}">🏆 ${leagueLabel}</span>
              <span class="mono quest-progress-text">${formatNum(progress)} / ${formatNum(sr.pointsRequired)} 🏆</span>
            </div>
            <div class="quest-desc">${t.seasonReachDesc}</div>
            <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
            <div class="quest-rewards">
              <span class="quest-reward-pill">+${formatNum(sr.rewardShards)} ◆</span>
              <span class="quest-reward-pill">+${formatNum(sr.rewardBlueStones)} 💠</span>
            </div>
          </div>
          <div class="quest-action">
            ${
              claimed
                ? `<span class="quest-done-tag">${t.claimedLabel}</span>`
                : `<button type="button" class="quest-claim-btn" ${ready ? '' : 'disabled'}>${ready ? t.claimReward : `${pct}%`}</button>`
            }
          </div>
        `;
        if (ready) {
          card.querySelector('.quest-claim-btn')!.addEventListener('click', () => {
            this.save.quests.claimedSeasonRewards.push(sr.id);
            this.save.shards += sr.rewardShards;
            this.save.blueStones += sr.rewardBlueStones;
            persistSaveData(this.save);
            this.actions.onSaveChanged(this.save);
            this.renderQuests();
            this.renderHub();
          });
        }
        listEl.appendChild(card);
      }
      this.syncQuestsBadge();
      return;
    }

    let defs: QuestDef[];
    let claimedList: string[];
    if (this.activeQuestTab === 'daily') {
      defs = DAILY_QUESTS;
      claimedList = this.save.quests.claimedDaily;
      infoEl.innerHTML = `<span>${t.dateLabel}: <strong>${this.save.quests.dailyDate}</strong></span><span>${t.todayKillsLabel}: <strong>${formatNum(this.save.quests.dailyStats.kills)}</strong></span><span>${t.todayBossLabel}: <strong>${this.save.quests.dailyStats.bossesKilled}</strong></span>`;
    } else if (this.activeQuestTab === 'weekly') {
      defs = WEEKLY_CHALLENGES;
      claimedList = this.save.quests.claimedWeekly;
      infoEl.innerHTML = `<span>${t.weekLabel}: <strong>${this.save.quests.weeklyKey}</strong></span><span>${t.weeklyKillsLabel}: <strong>${formatNum(this.save.quests.weeklyStats.kills)}</strong></span><span>${t.weeklyBossLabel}: <strong>${this.save.quests.weeklyStats.bossesKilled}</strong></span>`;
    } else {
      defs = ACHIEVEMENTS;
      claimedList = this.save.quests.claimedAchievements;
      infoEl.innerHTML = `<span>${t.unlockedCountLabel}: <strong>${claimedList.length}/${defs.length}</strong></span><span>${t.totalKillsLabel}: <strong>${formatNum(this.save.quests.lifetime.totalKills)}</strong></span><span>${t.totalBossLabel}: <strong>${this.save.quests.lifetime.totalBossesKilled}</strong></span>`;
    }

    listEl.innerHTML = '';
    for (const q of defs) {
      const lq = localizeQuest(q, lang);
      const progress = Math.min(q.target, q.getProgress(this.save));
      const pct = Math.min(100, Math.round((progress / Math.max(1, q.target)) * 100));
      const claimed = claimedList.includes(q.id);
      const ready = !claimed && progress >= q.target;

      const rewardParts = [`+${formatNum(q.rewardShards)} ◆`, `+${formatNum(q.rewardBlueStones)} 💠`];
      if (lq.skinLabel) rewardParts.push(`🎁 ${lq.skinLabel}`);

      const card = document.createElement('div');
      card.className = `quest-card ${ready ? 'quest-ready' : claimed ? 'quest-claimed' : ''}`;
      card.innerHTML = `
        <div class="quest-main">
          <div class="quest-head">
            <span class="quest-title">${lq.title}</span>
            <span class="mono quest-progress-text">${formatNum(progress)} / ${formatNum(q.target)}</span>
          </div>
          <div class="quest-desc">${lq.description}</div>
          <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          <div class="quest-rewards">${rewardParts.map((r) => `<span class="quest-reward-pill">${r}</span>`).join('')}</div>
        </div>
        <div class="quest-action">
          ${
            claimed
              ? `<span class="quest-done-tag">${t.claimedLabel}</span>`
              : `<button type="button" class="quest-claim-btn" ${ready ? '' : 'disabled'}>${ready ? t.claimReward : `${pct}%`}</button>`
          }
        </div>
      `;
      if (ready) {
        const claimKind = this.activeQuestTab as 'daily' | 'weekly' | 'achievements';
        card.querySelector('.quest-claim-btn')!.addEventListener('click', () => this.claimQuest(claimKind, q));
      }
      listEl.appendChild(card);
    }
    this.syncQuestsBadge();
  }

  private claimQuest(kind: 'daily' | 'weekly' | 'achievements', q: QuestDef): void {
    const list =
      kind === 'daily'
        ? this.save.quests.claimedDaily
        : kind === 'weekly'
          ? this.save.quests.claimedWeekly
          : this.save.quests.claimedAchievements;
    if (list.includes(q.id)) return;
    if (q.getProgress(this.save) < q.target) return;

    list.push(q.id);
    this.save.shards += q.rewardShards;
    this.save.blueStones += q.rewardBlueStones;
    if (q.rewardSkinId && !this.save.ownedSkins.includes(q.rewardSkinId)) {
      this.save.ownedSkins.push(q.rewardSkinId);
    }
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderQuests();
    this.renderHub();
  }

  public openArmory(returnPhase: 'title' | 'gameover', tab: 'upgrades' | 'loadouts' | 'store' = 'upgrades'): void {
    this.armoryReturnPhase = returnPhase;
    this.activeArmoryTab = tab;
    this.screenTitle.classList.add('hidden');
    this.screenGameOver.classList.add('hidden');
    this.screenArmory.classList.remove('hidden');
    this.renderArmory();
  }

  private closeArmory(): void {
    this.screenArmory.classList.add('hidden');
    if (this.armoryReturnPhase === 'gameover') {
      this.screenGameOver.classList.remove('hidden');
    } else {
      this.screenTitle.classList.remove('hidden');
      this.renderHub();
    }
  }

  private renderArmory(): void {
    document.getElementById('armory-shards')!.textContent = formatNum(this.save.shards);
    document.getElementById('armory-blue-stones')!.textContent = formatNum(this.save.blueStones);
    const summaryBar = document.getElementById('armory-summary-bar')!;
    const lv = this.save.armoryLevels;
    const totalRanks = ARMORY_UPGRADES.reduce((acc, d) => acc + (lv[d.id] ?? 0), 0);
    const maxRanks = ARMORY_UPGRADES.reduce((acc, d) => acc + d.maxLevel, 0);
    const apex = (lv.apex_protocol ?? 0) > 0;
    const cosmic = (lv.cosmic_ascension ?? 0) > 0;
    const eternal = (lv.eternal_singularity ?? 0) > 0;
    const activeSkin = getSkinById(this.save.equippedSkin);
    const bonusHp =
      (lv.vitality ?? 0) * 8 +
      (apex ? 30 : 0) +
      (cosmic ? 50 : 0) +
      (eternal ? 80 : 0) +
      Math.min(40, Math.round((activeSkin.bonusHp ?? 0) * 0.25));
    const skinDmgBonus = Math.min(0.2, (activeSkin.bonusDamagePct ?? 0) / 400);
    const dmgPct = Math.round(
      ((lv.firepower ?? 0) * 0.05 + (apex ? 0.2 : 0) + (cosmic ? 0.3 : 0) + (eternal ? 0.45 : 0) + skinDmgBonus) * 100
    );
    const shardMult = (
      (1 + (lv.greed ?? 0) * 0.15) *
      (1 + (lv.golden_surge ?? 0) * 0.4) *
      (apex ? 1.35 : 1) *
      (cosmic ? 1.6 : 1) *
      (eternal ? 2.0 : 1)
    ).toFixed(2);
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    summaryBar.innerHTML = `
      <span>${t.sumUpgrades}: <strong>${totalRanks}/${maxRanks}</strong></span>
      <span>${t.sumHp}: <strong>+${bonusHp}</strong></span>
      <span>${t.sumDmg}: <strong>+${dmgPct}%</strong></span>
      <span>${t.sumShards}: <strong>${shardMult}x</strong></span>
      <span>${t.sumLoadouts}: <strong>${this.save.unlockedLoadouts.length}/${LOADOUTS.length}</strong></span>
    `;
    const upgGrid = document.getElementById('armory-upgrades-grid')!;
    const loadGrid = document.getElementById('armory-loadouts-grid')!;
    const storeWrap = document.getElementById('armory-store-wrap')!;
    const tabUpg = document.getElementById('tab-upgrades')!;
    const tabLoad = document.getElementById('tab-loadouts')!;
    const tabStore = document.getElementById('tab-store')!;

    tabUpg.classList.toggle('active', this.activeArmoryTab === 'upgrades');
    tabLoad.classList.toggle('active', this.activeArmoryTab === 'loadouts');
    tabStore.classList.toggle('active', this.activeArmoryTab === 'store');
    upgGrid.classList.toggle('hidden', this.activeArmoryTab !== 'upgrades');
    loadGrid.classList.toggle('hidden', this.activeArmoryTab !== 'loadouts');
    storeWrap.classList.toggle('hidden', this.activeArmoryTab !== 'store');

    // Permanent perks
    upgGrid.innerHTML = '';
    for (const def of ARMORY_UPGRADES) {
      const lu = localizeArmoryUpgrade(def, lang);
      const lvl = this.save.armoryLevels[def.id] ?? 0;
      const maxed = lvl >= def.maxLevel;
      const cost = getArmoryUpgradeCost(def, lvl);
      const canAfford = !maxed && this.save.shards >= cost;

      const el = document.createElement('div');
      const tierClass = def.tier === 'legendary' ? ' armory-legendary' : def.tier === 'master' ? ' armory-master' : '';
      const curEff = localizeEffectText(def.effectLabel(lvl), lang);
      const nextEff = localizeEffectText(def.effectLabel(lvl + 1), lang);
      const effectText = maxed
        ? `${t.maxLabel} · ${curEff}`
        : lvl === 0
          ? `${t.nextLabel}: ${localizeEffectText(def.effectLabel(1), lang)}`
          : `${curEff} → ${nextEff}`;
      el.className = `armory-item${tierClass}`;
      el.innerHTML = `
        <div class="armory-item-head">
          <div class="armory-item-name">${lu.name}</div>
          <span class="mono armory-lvl">${lvl}/${def.maxLevel}</span>
        </div>
        <div class="armory-item-desc">${lu.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${effectText}</span>
          <button type="button" class="buy-btn" ${canAfford ? '' : 'disabled'}>
            ${maxed ? t.maxLabel : `◆ ${formatNum(cost)}`}
          </button>
        </div>
      `;

      const buyBtn = el.querySelector('.buy-btn') as HTMLButtonElement;
      buyBtn.addEventListener('click', () => this.buyArmoryUpgrade(def.id, cost));
      upgGrid.appendChild(el);
    }

    // Unlock loadouts
    loadGrid.innerHTML = '';
    for (const loadout of LOADOUTS) {
      const ll = localizeLoadout(loadout, lang);
      const unlocked = this.save.unlockedLoadouts.includes(loadout.id);
      const canAfford = !unlocked && this.save.shards >= loadout.cost;

      const el = document.createElement('div');
      const tierCls = loadout.cost >= 10000 ? ' armory-legendary' : loadout.cost >= 1000 ? ' armory-master' : '';
      el.className = `armory-item${tierCls}`;
      el.innerHTML = `
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:${loadout.color}">${ll.name}</div>
          <span class="muted-text">${ll.subtitle}</span>
        </div>
        <div class="armory-item-desc">${ll.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${t.sumHp} ${loadout.stats.maxHp} · ${t.sumDmg} ${loadout.stats.damage}</span>
          <button type="button" class="buy-btn" ${unlocked || !canAfford ? 'disabled' : ''}>
            ${unlocked ? t.unlockedLabel : `◆ ${formatNum(loadout.cost)}`}
          </button>
        </div>
      `;

      const buyBtn = el.querySelector('.buy-btn') as HTMLButtonElement;
      buyBtn.addEventListener('click', () => this.unlockLoadout(loadout.id, loadout.cost));
      loadGrid.appendChild(el);
    }

    // Skinler & Mağaza sekmesi
    this.renderStore();
  }

  private renderStore(): void {
    const lang = this.save.language ?? 'tr';
    const t = I18N[lang];
    const topRow = document.getElementById('store-monetization-row')!;
    const adsRemoved = this.save.adsRemoved;
    const allSkinsOwned = this.save.ownedSkins.length >= SKINS.length;

    const vipPrice = formatStorePrice(ALL_SKINS_VIP_PRODUCT.priceTry, lang);
    const removeAdsPrice = formatStorePrice(REMOVE_ADS_PRODUCT.priceTry, lang);

    topRow.innerHTML = `
      <div class="store-offer ${allSkinsOwned ? 'offer-owned' : 'offer-vip'}">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#fde047">${t.vipAllTitle}</div>
          <span class="tag-badge" style="color:${allSkinsOwned ? '#4ade80' : '#fde047'}">${allSkinsOwned ? t.allUnlockedLabel : vipPrice}</span>
        </div>
        <div class="armory-item-desc">${t.vipAllDesc}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${allSkinsOwned ? `${SKINS.length}/${SKINS.length}` : `${SKINS.length} ${t.vipCostumesNote}`}</span>
          <button id="btn-buy-ultra-vip" type="button" class="cash-btn" ${allSkinsOwned ? 'disabled' : ''}>
            ${allSkinsOwned ? 'ULTRA VIP ✔' : `${t.vipBuyBtn} · ${vipPrice}`}
          </button>
        </div>
      </div>

      <div class="store-offer ${adsRemoved ? 'offer-owned' : 'offer-vip'}">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#fbbf24">${t.removeAdsTitle}</div>
          <span class="tag-badge" style="color:${adsRemoved ? '#4ade80' : '#fbbf24'}">${adsRemoved ? t.activeLabel : removeAdsPrice}</span>
        </div>
        <div class="armory-item-desc">${t.removeAdsDesc}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${adsRemoved ? t.allAdsRemoved : t.oneTimePayment}</span>
          <button id="btn-buy-remove-ads" type="button" class="cash-btn" ${adsRemoved ? 'disabled' : ''}>
            ${adsRemoved ? t.ownedLabel : `${t.buyLabel} · ${removeAdsPrice}`}
          </button>
        </div>
      </div>

      <div class="store-offer">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#38bdf8">${t.freeCrystalTitle}</div>
          <span class="tag-badge" style="color:#fbbf24">+150 ◆</span>
        </div>
        <div class="armory-item-desc">${t.freeCrystalDesc}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${t.unlimitedSupport}</span>
          <button id="btn-store-watch-ad" type="button" class="ad-reward-btn-sm">
            ${adsRemoved ? t.vipClaimShort : t.watchAdShort}
          </button>
        </div>
      </div>
    `;

    topRow.querySelector('#btn-buy-ultra-vip')!.addEventListener('click', () => this.purchaseUltraVip());
    topRow.querySelector('#btn-buy-remove-ads')!.addEventListener('click', () => this.purchaseRemoveAds());
    topRow.querySelector('#btn-store-watch-ad')!.addEventListener('click', () => {
      this.playRewardedAd('+150 ◆ Ücretsiz Kristal', () => {
        this.save.shards += 150;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        this.renderArmory();
        this.renderHub();
      });
    });

    // Kategori Filtre Çubuğu (330+ Skin)
    const filterBar = document.getElementById('skin-filter-bar')!;
    const counts = {
      all: SKINS.length,
      free: SKINS.filter((s) => s.isFree).length,
      basic: SKINS.filter((s) => !s.isFree && typeof s.blueStoneCost === 'number' && s.blueStoneCost > 0).length,
      unlockable: SKINS.filter((s) => s.category === 'unlockable').length,
      country: SKINS.filter((s) => s.category === 'country').length,
      paid: SKINS.filter((s) => Boolean(s.priceTry)).length,
    };
    const filters: Array<{ id: SkinFilter; label: string }> = [
      { id: 'all', label: `${t.filterAll} (${counts.all})` },
      { id: 'free', label: `${t.filterFree} (${counts.free})` },
      { id: 'unlockable', label: `${t.filterAch} (${counts.unlockable})` },
      { id: 'basic', label: `${t.filterBlue} (${counts.basic})` },
      { id: 'country', label: `${t.filterCountry} (${counts.country})` },
      { id: 'paid', label: `${t.filterPaid} (${counts.paid})` },
    ];
    filterBar.innerHTML = filters
      .map(
        (f) =>
          `<button type="button" class="filter-pill ${this.activeSkinFilter === f.id ? 'active' : ''}" data-filter="${f.id}">${f.label}</button>`
      )
      .join('');
    filterBar.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeSkinFilter = (btn as HTMLElement).dataset.filter as SkinFilter;
        this.renderStore();
      });
    });

    const filteredSkins = SKINS.filter((s) => {
      if (this.activeSkinFilter === 'free') return Boolean(s.isFree);
      if (this.activeSkinFilter === 'unlockable') return s.category === 'unlockable';
      if (this.activeSkinFilter === 'basic') return !s.isFree && typeof s.blueStoneCost === 'number' && s.blueStoneCost > 0;
      if (this.activeSkinFilter === 'country') return s.category === 'country';
      if (this.activeSkinFilter === 'paid') return Boolean(s.priceTry);
      return true;
    });

    const skinsGrid = document.getElementById('armory-skins-grid')!;
    skinsGrid.innerHTML = '';
    for (const skin of filteredSkins) {
      const owned = this.save.ownedSkins.includes(skin.id);
      const equipped = this.save.equippedSkin === skin.id;
      const swatchStyle =
        skin.swatchCss ||
        (skin.isRainbow
          ? 'background: conic-gradient(#ef4444, #fbbf24, #4ade80, #38bdf8, #c084fc, #ef4444);'
          : skin.bodyColor
            ? `background: radial-gradient(circle at 35% 35%, ${skin.accentColor}, ${skin.bodyColor});`
            : 'background: linear-gradient(135deg, #38bdf8, #c084fc, #fb923c);');

      const el = document.createElement('div');
      el.className = `armory-item ${skin.isRainbow ? 'armory-legendary' : skin.priceTry ? 'armory-master' : ''}`;

      let actionsHtml = '';
      if (owned) {
        actionsHtml = `<button type="button" class="${equipped ? 'buy-btn' : 'secondary-btn'} skin-equip-btn" ${equipped ? 'disabled' : ''}>${equipped ? t.equippedLabel : t.equipLabel}</button>`;
      } else if (skin.category === 'unlockable') {
        actionsHtml = `<span class="skin-locked-badge">${t.lockedAchLabel}</span>`;
      } else if (skin.isFree) {
        actionsHtml = `<button type="button" class="free-claim-btn skin-claim-free">${t.watchAdEarn}</button>`;
      } else {
        const blueBtn =
          typeof skin.blueStoneCost === 'number' && skin.blueStoneCost > 0
            ? `<button type="button" class="blue-buy-btn skin-buy-blue" ${this.save.blueStones >= skin.blueStoneCost ? '' : 'disabled'}>💠 ${formatNum(skin.blueStoneCost)}</button>`
            : '';
        const shardBtn =
          typeof skin.shardCost === 'number' && skin.shardCost > 0
            ? `<button type="button" class="buy-btn skin-buy-shard" ${this.save.shards >= skin.shardCost ? '' : 'disabled'}>◆ ${formatNum(skin.shardCost)}</button>`
            : '';
        const cashBtn = skin.priceTry
          ? `<button type="button" class="cash-btn skin-buy-cash">${formatStorePrice(skin.priceTry, lang)}</button>`
          : '';
        actionsHtml = `<div class="skin-btn-group">${blueBtn}${shardBtn}${cashBtn}</div>`;
      }

      const bonusText =
        (skin.bonusHp || skin.bonusDamagePct)
          ? `+${skin.bonusHp ?? 0} ${t.sumHp} · +${skin.bonusDamagePct ?? 0}% ${t.sumDmg}`
          : t.standardLook;

      el.innerHTML = `
        <div class="armory-item-head">
          <div class="skin-title-row">
            <span class="skin-swatch ${skin.isRainbow ? 'rainbow-spin' : ''}" style="${swatchStyle}"></span>
            <div>
              <div class="armory-item-name">${skin.name}</div>
              <div class="muted-text" style="font-size:0.74rem;">${skin.subtitle}</div>
            </div>
          </div>
        </div>
        <div class="armory-item-foot" style="margin-top: 8px;">
          <span class="armory-effect">${bonusText}</span>
          ${actionsHtml}
        </div>
      `;

      el.querySelector('.skin-equip-btn')?.addEventListener('click', () => this.equipSkin(skin.id));
      el.querySelector('.skin-claim-free')?.addEventListener('click', () => this.claimFreeSkin(skin.id, skin.name));
      el.querySelector('.skin-buy-blue')?.addEventListener('click', () => {
        if (typeof skin.blueStoneCost === 'number') this.buySkinWithBlueStones(skin.id, skin.blueStoneCost);
      });
      el.querySelector('.skin-buy-shard')?.addEventListener('click', () => {
        if (typeof skin.shardCost === 'number') this.buySkinWithShards(skin.id, skin.shardCost);
      });
      el.querySelector('.skin-buy-cash')?.addEventListener('click', () => {
        if (skin.priceTry) this.buySkinWithMoney(skin.id, skin.name, skin.priceTry);
      });
      skinsGrid.appendChild(el);
    }
  }

  private claimFreeSkin(id: SkinId, name: string): void {
    this.playRewardedAd(`${name} Kostümü`, () => {
      if (!this.save.ownedSkins.includes(id)) {
        this.save.ownedSkins.push(id);
      }
      this.save.equippedSkin = id;
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
      this.renderArmory();
      this.renderHub();
    });
  }

  private purchaseUltraVip(): void {
    if (this.save.ownedSkins.length >= SKINS.length) return;
    const grant = () => {
      this.save.ownedSkins = SKINS.map((s) => s.id);
      this.save.adsRemoved = true;
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
      this.renderArmory();
      this.renderHub();
    };
    if (purchaseYandexProduct('ultra_vip_all_skins', grant)) return;
    const priceLabel = formatStorePrice(ALL_SKINS_VIP_PRODUCT.priceTry, this.save.language);
    const ok = window.confirm(`${I18N[this.save.language ?? 'tr'].vipAllTitle} (${priceLabel})\n\n${I18N[this.save.language ?? 'tr'].vipAllDesc}`);
    if (!ok) return;
    grant();
  }

  private buySkinWithBlueStones(id: SkinId, cost: number): void {
    if (this.save.ownedSkins.includes(id) || this.save.blueStones < cost) return;
    this.save.blueStones -= cost;
    this.save.ownedSkins.push(id);
    this.save.equippedSkin = id;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
  }

  private equipSkin(id: SkinId): void {
    if (!this.save.ownedSkins.includes(id)) return;
    this.save.equippedSkin = id;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderStore();
  }

  private buySkinWithShards(id: SkinId, cost: number): void {
    if (this.save.ownedSkins.includes(id) || this.save.shards < cost) return;
    this.save.shards -= cost;
    this.save.ownedSkins.push(id);
    this.save.equippedSkin = id;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
  }

  private buySkinWithMoney(id: SkinId, name: string, priceTry: string): void {
    if (this.save.ownedSkins.includes(id)) return;
    const ok = window.confirm(
      `[Mağaza Satın Alma Önizlemesi]\n"${name}" skinini ${priceTry} karşılığında açmak istiyor musun?\n(Mobilde Apple/Google ödeme penceresi açılır.)`
    );
    if (!ok) return;
    this.save.ownedSkins.push(id);
    this.save.equippedSkin = id;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
  }

  private purchaseRemoveAds(): void {
    if (this.save.adsRemoved) return;
    const grant = () => {
      this.save.adsRemoved = true;
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
      this.syncAdBanners();
      this.updateDoubleShardsButton();
      this.renderArmory();
      this.renderHub();
    };
    if (purchaseYandexProduct('remove_ads_vip', grant)) return;
    const priceLabel = formatStorePrice(REMOVE_ADS_PRODUCT.priceTry, this.save.language);
    const ok = window.confirm(`${I18N[this.save.language ?? 'tr'].removeAdsTitle} (${priceLabel})\n\n${I18N[this.save.language ?? 'tr'].removeAdsDesc}`);
    if (!ok) return;
    grant();
  }

  private syncAdBanners(): void {
    const hidden = this.save.adsRemoved;
    document.getElementById('hub-ad-banner')?.classList.toggle('hidden', hidden);
    document.getElementById('gameover-ad-banner')?.classList.toggle('hidden', hidden);
  }

  private updateDoubleShardsButton(): void {
    const btn = document.getElementById('btn-double-shards') as HTMLButtonElement | null;
    if (!btn) return;
    const t = I18N[this.save.language ?? 'tr'];
    if (this.doubleShardsClaimed) {
      btn.disabled = true;
      btn.textContent = `${t.doubleShardsDone} (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    } else if (this.save.adsRemoved) {
      btn.disabled = false;
      btn.textContent = `${t.doubleShardsVip} (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    } else {
      btn.disabled = false;
      btn.textContent = `${t.doubleShardsWatch} (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    }
  }

  private playRewardedAd(rewardLabel: string, onComplete: () => void): void {
    if (this.save.adsRemoved) {
      onComplete();
      return;
    }
    if (showYandexRewardedAd(onComplete)) {
      return;
    }
    const t = I18N[this.save.language ?? 'tr'];
    this.screenAd.classList.remove('hidden');
    document.getElementById('ad-modal-title')!.textContent = rewardLabel;
    const fill = document.getElementById('ad-progress-fill')!;
    const cd = document.getElementById('ad-countdown')!;

    let remaining = 5;
    fill.style.width = '0%';
    cd.textContent = `${remaining} ${t.secUnit}`;

    if (this.adTimerId !== null) window.clearInterval(this.adTimerId);
    this.adTimerId = window.setInterval(() => {
      remaining -= 1;
      const pct = ((5 - remaining) / 5) * 100;
      fill.style.width = `${pct}%`;
      cd.textContent = remaining > 0 ? `${remaining} ${t.secUnit}` : t.adRewardGranted;
      if (remaining <= 0) {
        if (this.adTimerId !== null) window.clearInterval(this.adTimerId);
        this.adTimerId = null;
        this.screenAd.classList.add('hidden');
        onComplete();
      }
    }, 1000);
  }

  private cancelRewardedAd(): void {
    if (this.adTimerId !== null) {
      window.clearInterval(this.adTimerId);
      this.adTimerId = null;
    }
    this.screenAd.classList.add('hidden');
  }

  private buyArmoryUpgrade(id: ArmoryUpgradeId, cost: number): void {
    if (this.save.shards < cost) return;
    this.save.shards -= cost;
    this.save.armoryLevels[id] = (this.save.armoryLevels[id] ?? 0) + 1;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
  }

  private unlockLoadout(id: LoadoutId, cost: number): void {
    if (this.save.unlockedLoadouts.includes(id) || this.save.shards < cost) return;
    this.save.shards -= cost;
    this.save.unlockedLoadouts.push(id);
    this.save.selectedLoadout = id;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
  }

  public openSettings(returnPhase: 'title' | 'paused'): void {
    this.settingsReturnPhase = returnPhase;
    this.syncSettingsControls();
    this.screenTitle.classList.add('hidden');
    this.screenPause.classList.add('hidden');
    this.screenSettings.classList.remove('hidden');
  }

  private closeSettings(): void {
    this.screenSettings.classList.add('hidden');
    if (this.settingsReturnPhase === 'paused') {
      this.screenPause.classList.remove('hidden');
    } else {
      this.screenTitle.classList.remove('hidden');
      this.renderHub();
    }
  }

  public toggleMute(): void {
    this.save.settings.audioEnabled = !this.save.settings.audioEnabled;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.syncSettingsControls();
    this.updateMuteButtons();
  }

  public toggleGuideCard(): void {
    const card = this.guideCardEl;
    if (card.classList.contains('in-game')) {
      card.classList.remove('intro-open');
      card.classList.toggle('force-open');
    } else {
      card.classList.toggle('collapsed');
    }
    this.syncGuideToggleLabel();
  }

  private syncGuideToggleLabel(): void {
    const card = this.guideCardEl;
    const open = card.classList.contains('in-game')
      ? card.classList.contains('force-open') || card.classList.contains('intro-open')
      : !card.classList.contains('collapsed');
    this.btnGuideToggle.textContent = open ? '−' : '+';
  }

  private applyGuideMode(phase: GamePhase): void {
    const card = this.guideCardEl;
    const inGame = phase !== 'title';
    const wasInGame = card.classList.contains('in-game');
    card.classList.toggle('in-game', inGame);
    if (!inGame || !wasInGame) {
      card.classList.remove('force-open', 'intro-open', 'tip-faded');
      this.guideIntroActive = false;
    }
    this.guideTitleEl.textContent = inGame ? '? İPUCU · H' : '? NASIL OYNANIR';
    this.dockGuide();
    this.syncGuideToggleLabel();
  }

  // Dar ekranlarda ana menüde rehberi Ana Üs kartının içine yerleştir (çakışma olmasın)
  private dockGuide(): void {
    const card = this.guideCardEl;
    const docked = !card.classList.contains('in-game') && window.innerWidth < 1080;
    const target = docked ? document.getElementById('guide-dock')! : document.getElementById('app')!;
    if (card.parentElement !== target) target.appendChild(card);
    card.classList.toggle('docked', docked);
  }

  private setGuideTip(key: string, text: string, tone: 'info' | 'warn' | 'gold'): void {
    if (this.lastGuideTipKey === key) return;
    this.lastGuideTipKey = key;
    this.guideLiveTipEl.textContent = text;
    this.guideLiveTipEl.classList.toggle('tip-warn', tone === 'warn');
    this.guideLiveTipEl.classList.toggle('tip-gold', tone === 'gold');

    // Oyun içinde ipucu kısa süre görünür, sonra küçük bir rozete dönüşür
    this.guideCardEl.classList.remove('tip-faded');
    if (this.guideFadeTimer !== null) window.clearTimeout(this.guideFadeTimer);
    const holdMs = tone === 'warn' ? 6500 : 4500;
    this.guideFadeTimer = window.setTimeout(() => {
      this.guideFadeTimer = null;
      if (this.guideCardEl.classList.contains('in-game')) {
        this.guideCardEl.classList.add('tip-faded');
      }
    }, holdMs);
  }

  private updateTitleGuideTip(): void {
    const canBuyAny = ARMORY_UPGRADES.some((def) => {
      const lvl = this.save.armoryLevels[def.id] ?? 0;
      return lvl < def.maxLevel && this.save.shards >= getArmoryUpgradeCost(def, lvl);
    });
    const isFirstTime = this.save.bestRun.totalRuns === 0 && this.save.unlockedLoadouts.length <= 1;
    if (canBuyAny) {
      this.setGuideTip('title-buy', '◆ Cephanelik\'te yeni yükseltme alabilecek Kristalin var!', 'gold');
    } else if (isFirstTime) {
      this.setGuideTip('title-start', '▶ Öncü hazır! Hemen <strong>Oyna</strong> düğmesine basıp arenaya gir.', 'info');
    } else {
      this.setGuideTip('title-start', '▶ Donanımını seç ve "Oyna" ile arenaya gir!', 'info');
    }
  }

  private updateMuteButtons(): void {
    const on = this.save.settings.audioEnabled;
    const t = I18N[this.save.language ?? 'tr'];
    this.btnMuteHud.textContent = on ? '🔊' : '🔇';
    this.btnMuteHub.textContent = on ? t.soundOn : t.soundOff;
  }

  private syncSettingsControls(): void {
    (document.getElementById('opt-audio') as HTMLInputElement).checked = this.save.settings.audioEnabled;
    (document.getElementById('opt-shake') as HTMLInputElement).checked = this.save.settings.screenShake;
    (document.getElementById('opt-dmg-nums') as HTMLInputElement).checked = this.save.settings.damageNumbers;
    (document.getElementById('opt-mouse-move') as HTMLInputElement).checked = this.save.settings.mouseMove;
    (document.getElementById('opt-virtual-joystick') as HTMLInputElement).checked = this.save.settings.virtualJoystick;
    (document.getElementById('opt-auto-pick') as HTMLInputElement).checked = this.save.settings.autoPickUpgrades;
    (document.getElementById('opt-neon-glow') as HTMLInputElement).checked = this.save.settings.neonGlow ?? true;
    (document.getElementById('opt-graphics-quality') as HTMLSelectElement).value = this.save.settings.graphicsQuality ?? 'high';
    (document.getElementById('opt-particle-density') as HTMLSelectElement).value = this.save.settings.particleDensity ?? 'high';
    const sens = this.save.settings.joystickSensitivity ?? 1.0;
    (document.getElementById('opt-joy-sens') as HTMLInputElement).value = String(sens);
    document.getElementById('lbl-joy-sens')!.textContent = `${sens.toFixed(1)}x`;
    this.mobileControlsEl.classList.toggle('hidden', !this.save.settings.virtualJoystick);
    this.syncDifficultyButtons();
    this.updateMuteButtons();
  }

  private syncDifficultyButtons(): void {
    const mode = this.save.difficulty ?? 'normal';
    document.querySelectorAll<HTMLButtonElement>('#difficulty-picker .diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === mode);
    });
  }

  private bindEvents(): void {
    document.getElementById('btn-start-run')!.addEventListener('click', () => this.actions.onStartRun());
    document.querySelectorAll<HTMLButtonElement>('#difficulty-picker .diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.diff as DifficultyMode;
        if (mode !== 'easy' && mode !== 'normal' && mode !== 'hard') return;
        this.save.difficulty = mode;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        this.syncDifficultyButtons();
      });
    });
    document.getElementById('btn-start-ranked')!.addEventListener('click', () => this.actions.onStartRanked());
    document.getElementById('btn-show-ranked')!.addEventListener('click', () => {
      this.showAdvancedModes = true;
      this.renderHub();
    });
    this.inputPlayerName.addEventListener('change', () => {
      const val = this.inputPlayerName.value.trim().slice(0, 16) || 'Savaşçı';
      this.save.playerName = val;
      this.inputPlayerName.value = val;
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
    });
    document.getElementById('btn-play-again')!.addEventListener('click', () => this.actions.onStartRun());
    document.getElementById('btn-pause')!.addEventListener('click', () => this.actions.onPause());
    document.getElementById('btn-resume')!.addEventListener('click', () => this.actions.onResume());
    document.getElementById('btn-quit-run')!.addEventListener('click', () => this.actions.onQuitRun());
    document.getElementById('btn-summary-hub')!.addEventListener('click', () => this.actions.onReturnToHub());
    document.getElementById('btn-reroll')!.addEventListener('click', () => this.actions.onReroll());

    this.btnMuteHud.addEventListener('click', () => this.toggleMute());
    this.btnMuteHub.addEventListener('click', () => this.toggleMute());
    this.btnGuideToggle.addEventListener('click', () => this.toggleGuideCard());
    window.addEventListener('resize', () => this.dockGuide());

    document.getElementById('btn-armory-open')!.addEventListener('click', () => this.openArmory('title', 'upgrades'));
    document.getElementById('btn-store-open')!.addEventListener('click', () => this.openArmory('title', 'store'));
    document.getElementById('btn-quests-open')!.addEventListener('click', () => this.openQuests());
    document.getElementById('btn-quests-close')!.addEventListener('click', () => this.closeQuests());
    document.getElementById('btn-quests-done')!.addEventListener('click', () => this.closeQuests());
    document.getElementById('tab-q-daily')!.addEventListener('click', () => {
      this.activeQuestTab = 'daily';
      this.renderQuests();
    });
    document.getElementById('tab-q-weekly')!.addEventListener('click', () => {
      this.activeQuestTab = 'weekly';
      this.renderQuests();
    });
    document.getElementById('tab-q-ach')!.addEventListener('click', () => {
      this.activeQuestTab = 'achievements';
      this.renderQuests();
    });
    document.getElementById('tab-q-season')!.addEventListener('click', () => {
      this.activeQuestTab = 'season';
      this.renderQuests();
    });
    const langSel = document.getElementById('lang-select') as HTMLSelectElement | null;
    langSel?.addEventListener('change', () => {
      if (isValidLanguage(langSel.value)) {
        this.save.language = langSel.value;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        this.renderHub();
      }
    });
    document.getElementById('btn-summary-armory')!.addEventListener('click', () => this.openArmory('gameover', 'upgrades'));
    document.getElementById('btn-armory-close')!.addEventListener('click', () => this.closeArmory());
    document.getElementById('btn-armory-done')!.addEventListener('click', () => this.closeArmory());

    document.getElementById('btn-remove-ads-hub')!.addEventListener('click', () => this.purchaseRemoveAds());
    document.getElementById('btn-remove-ads-gameover')!.addEventListener('click', () => this.purchaseRemoveAds());
    document.getElementById('btn-ad-cancel')!.addEventListener('click', () => this.cancelRewardedAd());
    document.getElementById('btn-double-shards')!.addEventListener('click', () => {
      if (this.doubleShardsClaimed || this.lastRunShardsEarned <= 0) return;
      this.playRewardedAd(`+◆ ${formatNum(this.lastRunShardsEarned)} Bonus Kristal`, () => {
        this.doubleShardsClaimed = true;
        this.save.shards += this.lastRunShardsEarned;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        document.getElementById('summary-shards')!.textContent = formatNum(this.lastRunShardsEarned * 2);
        this.updateDoubleShardsButton();
        this.renderHub();
      });
    });

    document.getElementById('btn-restore-purchases')!.addEventListener('click', () => {
      window.alert(I18N[this.save.language ?? 'tr'].restoreAlert);
    });

    document.getElementById('tab-upgrades')!.addEventListener('click', () => {
      this.activeArmoryTab = 'upgrades';
      this.renderArmory();
    });
    document.getElementById('tab-loadouts')!.addEventListener('click', () => {
      this.activeArmoryTab = 'loadouts';
      this.renderArmory();
    });
    document.getElementById('tab-store')!.addEventListener('click', () => {
      this.activeArmoryTab = 'store';
      this.renderArmory();
    });

    document.getElementById('btn-reset-save')!.addEventListener('click', () => {
      if (window.confirm(I18N[this.save.language ?? 'tr'].resetConfirm)) {
        this.save = resetSaveData();
        this.actions.onSaveChanged(this.save);
        this.syncSettingsControls();
        this.renderArmory();
        this.renderHub();
      }
    });

    document.getElementById('btn-help-open')!.addEventListener('click', () => {
      this.screenTitle.classList.add('hidden');
      this.screenHelp.classList.remove('hidden');
    });
    const closeHelp = () => {
      this.screenHelp.classList.add('hidden');
      this.screenTitle.classList.remove('hidden');
    };
    document.getElementById('btn-help-close')!.addEventListener('click', closeHelp);
    document.getElementById('btn-help-done')!.addEventListener('click', closeHelp);

    document.getElementById('btn-settings-open')!.addEventListener('click', () => this.openSettings('title'));
    document.getElementById('btn-pause-settings')!.addEventListener('click', () => this.openSettings('paused'));
    document.getElementById('btn-settings-close')!.addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-settings-done')!.addEventListener('click', () => this.closeSettings());

    type BooleanSettingKey =
      | 'audioEnabled'
      | 'screenShake'
      | 'damageNumbers'
      | 'mouseMove'
      | 'virtualJoystick'
      | 'autoPickUpgrades'
      | 'neonGlow';
    const bindSetting = (id: string, key: BooleanSettingKey) => {
      const el = document.getElementById(id) as HTMLInputElement;
      el.addEventListener('change', () => {
        this.save.settings[key] = el.checked;
        persistSaveData(this.save);
        this.actions.onSaveChanged(this.save);
        this.mobileControlsEl.classList.toggle('hidden', !this.save.settings.virtualJoystick);
        this.updateMuteButtons();
      });
    };

    bindSetting('opt-audio', 'audioEnabled');
    bindSetting('opt-shake', 'screenShake');
    bindSetting('opt-dmg-nums', 'damageNumbers');
    bindSetting('opt-mouse-move', 'mouseMove');
    bindSetting('opt-virtual-joystick', 'virtualJoystick');
    bindSetting('opt-auto-pick', 'autoPickUpgrades');
    bindSetting('opt-neon-glow', 'neonGlow');

    const gfxEl = document.getElementById('opt-graphics-quality') as HTMLSelectElement;
    gfxEl.addEventListener('change', () => {
      this.save.settings.graphicsQuality = gfxEl.value as SaveData['settings']['graphicsQuality'];
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
    });

    const partEl = document.getElementById('opt-particle-density') as HTMLSelectElement;
    partEl.addEventListener('change', () => {
      this.save.settings.particleDensity = partEl.value as SaveData['settings']['particleDensity'];
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
    });

    const joySensEl = document.getElementById('opt-joy-sens') as HTMLInputElement;
    joySensEl.addEventListener('input', () => {
      const v = Math.max(0.6, Math.min(1.6, parseFloat(joySensEl.value) || 1.0));
      this.save.settings.joystickSensitivity = v;
      document.getElementById('lbl-joy-sens')!.textContent = `${v.toFixed(1)}x`;
      persistSaveData(this.save);
      this.actions.onSaveChanged(this.save);
    });
  }
}
