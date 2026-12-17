import { SYNERGY_BONUSES } from '../data/cards';
import { BIOMES, getUltimateById, SEASONAL_REWARDS, ULTIMATES } from '../data/content';
import { ALL_SKINS_VIP_PRODUCT, getSkinById, REMOVE_ADS_PRODUCT, SKINS } from '../data/cosmetics';
import { I18N, isValidLanguage } from '../data/i18n';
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
import { persistSaveData, resetSaveData } from '../engine/storage';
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

function getLeagueInfo(points: number): { name: string; color: string } {
  if (points >= 2500) return { name: 'Efsane', color: '#fbbf24' };
  if (points >= 1800) return { name: 'Elmas', color: '#38bdf8' };
  if (points >= 1200) return { name: 'Platin', color: '#2dd4bf' };
  if (points >= 700) return { name: 'Altın', color: '#facc15' };
  if (points >= 300) return { name: 'Gümüş', color: '#cbd5e1' };
  return { name: 'Bronz', color: '#fb923c' };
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
    this.hudWaveNum.textContent = String(snap.wave);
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

    // Wave Breaker Özel Saldırı barı
    const ult = getUltimateById(snap.ultId);
    const ultReady = snap.ultEnergy >= 100;
    const ultBtn = document.getElementById('btn-ult-hud')!;
    const t = I18N[this.save.language ?? 'tr'];
    document.getElementById('hud-ult-name')!.textContent = `${ult.icon} ${ult.name.toUpperCase()}`;
    document.getElementById('hud-ult-pct')!.textContent = ultReady ? t.hudUltReady : `${snap.ultEnergy}/100`;
    (document.getElementById('hud-ult-fill') as HTMLElement).style.width = `${snap.ultEnergy}%`;
    ultBtn.classList.toggle('ready', ultReady);

    const mobUltBtn = document.getElementById('btn-mobile-ult')!;
    document.getElementById('mobile-ult-icon')!.textContent = ult.icon;
    document.getElementById('mobile-ult-label')!.textContent = ultReady ? '100%' : `${snap.ultEnergy}%`;
    mobUltBtn.classList.toggle('ready', ultReady);

    // Kombo & Silah Evrimi rozetleri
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
          ? '⚡ HİPER-RAYLI'
          : snap.weaponEvolution === 'storm_lance'
            ? '🌩️ FIRTINA MIZRAĞI'
            : '☄️ SÜPERNOVA';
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
    const synKey = `${snap.synergyCounts.kinetic}|${snap.synergyCounts.shock}|${snap.synergyCounts.heavy}`;
    if (synKey !== this.lastSynergyKey) {
      this.lastSynergyKey = synKey;
      const tags: SynergyTag[] = ['kinetic', 'shock', 'heavy'];
      this.hudSynergies.innerHTML = tags
        .filter((t) => snap.synergyCounts[t] > 0)
        .map((t) => {
          const def = SYNERGY_BONUSES[t];
          const c = snap.synergyCounts[t];
          const tier = c >= 4 ? 'tier-4' : c >= 2 ? 'tier-2' : '';
          return `<span class="synergy-chip ${tier}" style="--syn-color:${def.color}">${def.name} <strong>${c}</strong></span>`;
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
    document.getElementById('levelup-title')!.textContent = `SEVİYE ${level} — BİR YÜKSELTME SEÇ`;
    document.getElementById('reroll-count')!.textContent = String(rerollsLeft);
    const rerollBtn = document.getElementById('btn-reroll') as HTMLButtonElement;
    rerollBtn.disabled = rerollsLeft <= 0;

    // Sinerji ilerleme özeti
    const synEl = document.getElementById('levelup-synergies')!;
    const tags: SynergyTag[] = ['kinetic', 'shock', 'heavy'];
    synEl.innerHTML = tags
      .map((t) => {
        const def = SYNERGY_BONUSES[t];
        const c = synergyCounts[t];
        const nextGoal = c >= 4 ? 'MAKS' : c >= 2 ? '4' : '2';
        return `<span class="synergy-chip ${c >= 4 ? 'tier-4' : c >= 2 ? 'tier-2' : ''}" style="--syn-color:${def.color}" title="2 parça: ${def.tier2Desc} | 4 parça: ${def.tier4Desc}">${def.name}: <strong>${c}/${nextGoal}</strong></span>`;
      })
      .join('');

    const rarityNames: Record<string, string> = {
      common: 'SIRADAN',
      rare: 'NADİR',
      epic: 'DESTANSI',
    };

    const container = document.getElementById('card-choices')!;
    container.innerHTML = '';
    cards.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `upgrade-card rarity-${card.rarity}`;
      const tagsHtml = card.tags
        .map((t) => `<span class="tag-badge" style="color:${SYNERGY_BONUSES[t].color}">${SYNERGY_BONUSES[t].name.toUpperCase()}</span>`)
        .join('');

      btn.innerHTML = `
        <div class="card-top">
          <span class="rarity-label rarity-text-${card.rarity}">${rarityNames[card.rarity] ?? card.rarity.toUpperCase()}</span>
          <span class="keycap">${idx + 1}</span>
        </div>
        <div class="card-icon">${card.icon}</div>
        <div class="card-name">${card.name}</div>
        <div class="card-tags">${tagsHtml}</div>
        <p class="card-desc">${card.description}</p>
      `;
      btn.addEventListener('click', () => this.actions.onChooseCard(idx));
      container.appendChild(btn);
    });
  }

  public showPauseBuild(pickedCards: Map<string, number>, allCards: UpgradeCardDef[]): void {
    const container = document.getElementById('pause-build-list')!;
    if (pickedCards.size === 0) {
      container.innerHTML = '<span class="muted-text">Bu koşuda henüz yükseltme seçilmedi.</span>';
      return;
    }
    const pills: string[] = [];
    for (const [id, count] of pickedCards.entries()) {
      const def = allCards.find((c) => c.id === id);
      if (def) {
        pills.push(`<span class="build-pill rarity-border-${def.rarity}">${def.icon} ${def.name}${count > 1 ? ` ×${count}` : ''}</span>`);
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

    document.getElementById('gameover-kicker')!.textContent = isRanked
      ? `RANKED SIRALAMA: #${this.lastRankedRank || '-'} (+${cupDelta} 🏆)`
      : summary.victory
        ? 'ZAFER'
        : 'KOŞU TAMAMLANDI';
    document.getElementById('gameover-title')!.textContent =
      isRanked && this.lastRankedRank === 1
        ? '👑 RANKED LİDERİ!'
        : summary.victory
          ? 'ARENA FETHEDİLDİ'
          : 'DALGA KIRICI DÜŞTÜ';
    const causeEl = document.getElementById('gameover-death-cause')!;
    if (!summary.victory && summary.deathCause) {
      const t = I18N[this.save.language ?? 'tr'];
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

    const buildEl = document.getElementById('summary-build')!;
    if (summary.pickedCards.length === 0) {
      buildEl.innerHTML = '<span class="muted-text">Bu koşuda yükseltme alınmadı.</span>';
    } else {
      buildEl.innerHTML = summary.pickedCards
        .map(
          ({ card, count }) =>
            `<span class="build-pill rarity-border-${card.rarity}">${card.icon} ${card.name}${count > 1 ? ` ×${count}` : ''}</span>`
        )
        .join('');
    }
  }

  public renderHub(): void {
    document.getElementById('hub-shards')!.textContent = formatNum(this.save.shards);
    document.getElementById('hub-blue-stones')!.textContent = formatNum(this.save.blueStones);
    const league = getLeagueInfo(this.save.rankPoints);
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

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `loadout-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'} ${onlyVanguard ? 'loadout-featured' : ''}`.trim();
      card.innerHTML = `
        <div class="loadout-head">
          <span class="loadout-dot" style="background:${loadout.color}"></span>
          <div class="loadout-titles">
            <div class="loadout-name">${loadout.name}</div>
            <div class="loadout-sub">${loadout.subtitle}</div>
          </div>
          ${
            unlocked
              ? `<span class="tag-badge" style="color:${syn.color}">${syn.name.toUpperCase()}</span>`
              : `<span class="lock-badge">◆ ${formatNum(loadout.cost)}</span>`
          }
        </div>
        <div class="loadout-desc">${loadout.description}</div>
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
        ? `Diğer donanımları gör (+${LOADOUTS.length - 1} kilitli)`
        : "Sadece Öncü'yü Göster";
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
    const langSel = document.getElementById('lang-select') as HTMLSelectElement | null;
    if (langSel && langSel.value !== lang) langSel.value = lang;
    const setText = (sel: string, val: string) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = val;
    };
    setText('#screen-title .brand-kicker', t.brandKicker);
    setText('#screen-title .brand-title', t.brandTitle);
    setText('#screen-title .brand-sub', t.brandSub);
    setText('#btn-start-run', t.playBtn);
    setText('#btn-armory-open', t.armoryBtn);
    setText('#btn-store-open', t.storeBtn);
    setText('#btn-settings-open', t.settingsBtn);
    setText('#lbl-select-loadout', t.selectLoadout);
    setText('#lbl-biome-title', `🗺️ ${t.biomeTitle}`);
    setText('#lbl-ultimate-title', `${t.ultimateTitle} (Q)`);
    setText('#tab-q-daily', t.tabDaily);
    setText('#tab-q-weekly', t.tabWeekly);
    setText('#tab-q-ach', t.tabAch);
    setText('#tab-q-season', t.tabSeason);
    setText('#screen-quests h2', t.questsTitle);
    setText('#screen-armory h2', t.armoryTitle);
    setText('#screen-settings h2', t.settingsTitle);
    setText('#screen-pause h2', t.pauseTitle);
    setText('#btn-resume', t.resumeBtn);
    setText('#btn-quit-run', t.quitBtn);
    setText('#btn-play-again', t.playAgainBtn);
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
    const ultWrap = document.getElementById('ultimate-picker')!;
    ultWrap.innerHTML = '';
    for (const u of ULTIMATES) {
      const unlocked = this.save.unlockedUltimates.includes(u.id);
      const active = unlocked && (this.save.selectedUltimate ?? 'frost_breaker') === u.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ult-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`.trim();
      btn.style.setProperty('--ult-color', u.color);
      btn.innerHTML = `
        <div class="ult-card-head">
          <span>${u.icon}</span> <strong>${u.name}</strong>
          ${unlocked ? '' : `<span class="lock-badge" style="margin-left:auto;">◆ ${formatNum(u.shardCost)}</span>`}
        </div>
        <div class="ult-card-desc">${t.ultDesc[u.id]}</div>
      `;
      btn.addEventListener('click', () => {
        if (unlocked) {
          this.save.selectedUltimate = u.id;
          persistSaveData(this.save);
          this.actions.onSaveChanged(this.save);
          this.renderBiomesAndUltimates();
        } else {
          this.openArmory('title', 'store');
        }
      });
      ultWrap.appendChild(btn);
    }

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

    if (this.activeQuestTab === 'season') {
      const lang = this.save.language ?? 'tr';
      const league = getLeagueInfo(this.save.rankPoints);
      infoEl.innerHTML = `<span>🏆 Sezon 1 · Lig: <strong style="color:${league.color}">${league.name}</strong></span><span>Kupa Puanı: <strong>${formatNum(this.save.rankPoints)}</strong></span>`;
      listEl.innerHTML = '';
      for (const sr of SEASONAL_REWARDS) {
        const progress = Math.min(sr.pointsRequired, this.save.rankPoints);
        const pct = Math.min(100, Math.round((progress / sr.pointsRequired) * 100));
        const claimed = this.save.quests.claimedSeasonRewards.includes(sr.id);
        const ready = !claimed && this.save.rankPoints >= sr.pointsRequired;
        const card = document.createElement('div');
        card.className = `quest-card ${ready ? 'quest-ready' : claimed ? 'quest-claimed' : ''}`;
        card.innerHTML = `
          <div class="quest-main">
            <div class="quest-head">
              <span class="quest-title" style="color:${sr.color}">🏆 ${lang === 'en' ? sr.leagueEn : sr.leagueTr}</span>
              <span class="mono quest-progress-text">${formatNum(progress)} / ${formatNum(sr.pointsRequired)} 🏆</span>
            </div>
            <div class="quest-desc">${lang === 'en' ? 'Reach this Ranked tier in Season 1 to claim seasonal loot.' : 'Sezon 1\'de bu Ranked ligine ulaş ve sezon ödülünü al.'}</div>
            <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
            <div class="quest-rewards">
              <span class="quest-reward-pill">+${formatNum(sr.rewardShards)} ◆</span>
              <span class="quest-reward-pill">+${formatNum(sr.rewardBlueStones)} 💠</span>
            </div>
          </div>
          <div class="quest-action">
            ${
              claimed
                ? '<span class="quest-done-tag">ALINDI ✔</span>'
                : `<button type="button" class="quest-claim-btn" ${ready ? '' : 'disabled'}>${ready ? 'ÖDÜLÜ AL' : `%${pct}`}</button>`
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
      infoEl.innerHTML = `<span>📅 Tarih: <strong>${this.save.quests.dailyDate}</strong></span><span>Bugün Yok Edilen: <strong>${formatNum(this.save.quests.dailyStats.kills)}</strong></span><span>Bugün Boss: <strong>${this.save.quests.dailyStats.bossesKilled}</strong></span>`;
    } else if (this.activeQuestTab === 'weekly') {
      defs = WEEKLY_CHALLENGES;
      claimedList = this.save.quests.claimedWeekly;
      infoEl.innerHTML = `<span>🔥 Hafta: <strong>${this.save.quests.weeklyKey}</strong></span><span>Haftalık Yok Edilen: <strong>${formatNum(this.save.quests.weeklyStats.kills)}</strong></span><span>Haftalık Boss: <strong>${this.save.quests.weeklyStats.bossesKilled}</strong></span>`;
    } else {
      defs = ACHIEVEMENTS;
      claimedList = this.save.quests.claimedAchievements;
      infoEl.innerHTML = `<span>🏅 Açılan: <strong>${claimedList.length}/${defs.length}</strong></span><span>Toplam Yok Edilen: <strong>${formatNum(this.save.quests.lifetime.totalKills)}</strong></span><span>Toplam Boss: <strong>${this.save.quests.lifetime.totalBossesKilled}</strong></span>`;
    }

    listEl.innerHTML = '';
    for (const q of defs) {
      const progress = Math.min(q.target, q.getProgress(this.save));
      const pct = Math.min(100, Math.round((progress / Math.max(1, q.target)) * 100));
      const claimed = claimedList.includes(q.id);
      const ready = !claimed && progress >= q.target;

      const rewardParts = [`+${formatNum(q.rewardShards)} ◆`, `+${formatNum(q.rewardBlueStones)} 💠`];
      if (q.rewardSkinLabel) rewardParts.push(`🎁 ${q.rewardSkinLabel}`);

      const card = document.createElement('div');
      card.className = `quest-card ${ready ? 'quest-ready' : claimed ? 'quest-claimed' : ''}`;
      card.innerHTML = `
        <div class="quest-main">
          <div class="quest-head">
            <span class="quest-title">${q.title}</span>
            <span class="mono quest-progress-text">${formatNum(progress)} / ${formatNum(q.target)}</span>
          </div>
          <div class="quest-desc">${q.description}</div>
          <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          <div class="quest-rewards">${rewardParts.map((r) => `<span class="quest-reward-pill">${r}</span>`).join('')}</div>
        </div>
        <div class="quest-action">
          ${
            claimed
              ? '<span class="quest-done-tag">ALINDI ✔</span>'
              : `<button type="button" class="quest-claim-btn" ${ready ? '' : 'disabled'}>${ready ? 'ÖDÜLÜ AL' : `%${pct}`}</button>`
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
      (lv.vitality ?? 0) * 25 +
      (apex ? 250 : 0) +
      (cosmic ? 500 : 0) +
      (eternal ? 1500 : 0) +
      (activeSkin.bonusHp ?? 0);
    const skinDmgMult = 1 + (activeSkin.bonusDamagePct ?? 0) / 100;
    const dmgPct = Math.round(
      ((1 + (lv.firepower ?? 0) * 0.15) * (apex ? 2.2 : 1) * (cosmic ? 3.5 : 1) * (eternal ? 5 : 1) * skinDmgMult - 1) *
        100
    );
    const shardMult = (
      (1 + (lv.greed ?? 0) * 0.25) *
      (1 + (lv.golden_surge ?? 0)) *
      (apex ? 2 : 1) *
      (cosmic ? 3 : 1) *
      (eternal ? 5 : 1)
    ).toFixed(2);
    summaryBar.innerHTML = `
      <span>Geliştirme: <strong>${totalRanks}/${maxRanks}</strong></span>
      <span>Can: <strong>+${bonusHp}</strong></span>
      <span>Hasar: <strong>+%${dmgPct}</strong></span>
      <span>Kristal: <strong>${shardMult}x</strong></span>
      <span>Donanım: <strong>${this.save.unlockedLoadouts.length}/${LOADOUTS.length}</strong></span>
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
      const lvl = this.save.armoryLevels[def.id] ?? 0;
      const maxed = lvl >= def.maxLevel;
      const cost = getArmoryUpgradeCost(def, lvl);
      const canAfford = !maxed && this.save.shards >= cost;

      const el = document.createElement('div');
      const tierClass = def.tier === 'legendary' ? ' armory-legendary' : def.tier === 'master' ? ' armory-master' : '';
      const effectText = maxed
        ? `MAKS · ${def.effectLabel(lvl)}`
        : lvl === 0
          ? `Sonraki: ${def.effectLabel(1)}`
          : `${def.effectLabel(lvl)} → ${def.effectLabel(lvl + 1)}`;
      el.className = `armory-item${tierClass}`;
      el.innerHTML = `
        <div class="armory-item-head">
          <div class="armory-item-name">${def.name}</div>
          <span class="mono armory-lvl">${lvl}/${def.maxLevel}</span>
        </div>
        <div class="armory-item-desc">${def.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${effectText}</span>
          <button type="button" class="buy-btn" ${canAfford ? '' : 'disabled'}>
            ${maxed ? 'MAKS.' : `◆ ${formatNum(cost)}`}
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
      const unlocked = this.save.unlockedLoadouts.includes(loadout.id);
      const canAfford = !unlocked && this.save.shards >= loadout.cost;

      const el = document.createElement('div');
      const tierCls = loadout.cost >= 10000 ? ' armory-legendary' : loadout.cost >= 1000 ? ' armory-master' : '';
      el.className = `armory-item${tierCls}`;
      el.innerHTML = `
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:${loadout.color}">${loadout.name}</div>
          <span class="muted-text">${loadout.subtitle}</span>
        </div>
        <div class="armory-item-desc">${loadout.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">CAN ${loadout.stats.maxHp} · HASAR ${loadout.stats.damage}</span>
          <button type="button" class="buy-btn" ${unlocked || !canAfford ? 'disabled' : ''}>
            ${unlocked ? 'AÇIK' : `◆ ${formatNum(loadout.cost)}`}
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
    const topRow = document.getElementById('store-monetization-row')!;
    const adsRemoved = this.save.adsRemoved;
    const allSkinsOwned = this.save.ownedSkins.length >= SKINS.length;

    topRow.innerHTML = `
      <div class="store-offer ${allSkinsOwned ? 'offer-owned' : 'offer-vip'}">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#fde047">${ALL_SKINS_VIP_PRODUCT.name}</div>
          <span class="tag-badge" style="color:${allSkinsOwned ? '#4ade80' : '#fde047'}">${allSkinsOwned ? 'TÜMÜ AÇIK ✔' : ALL_SKINS_VIP_PRODUCT.priceTry}</span>
        </div>
        <div class="armory-item-desc">${ALL_SKINS_VIP_PRODUCT.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${allSkinsOwned ? `${SKINS.length}/${SKINS.length} kostüm açık` : `${SKINS.length} kostüm + Reklamsız VIP`}</span>
          <button id="btn-buy-ultra-vip" type="button" class="cash-btn" ${allSkinsOwned ? 'disabled' : ''}>
            ${allSkinsOwned ? 'ULTRA VIP ✔' : `VIP Al · ${ALL_SKINS_VIP_PRODUCT.priceTry}`}
          </button>
        </div>
      </div>

      <div class="store-offer ${adsRemoved ? 'offer-owned' : 'offer-vip'}">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#fbbf24">${REMOVE_ADS_PRODUCT.name}</div>
          <span class="tag-badge" style="color:${adsRemoved ? '#4ade80' : '#fbbf24'}">${adsRemoved ? 'AKTİF ✔' : REMOVE_ADS_PRODUCT.priceTry}</span>
        </div>
        <div class="armory-item-desc">${REMOVE_ADS_PRODUCT.description}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">${adsRemoved ? 'Tüm reklamlar kaldırıldı' : 'Tek seferlik ödeme'}</span>
          <button id="btn-buy-remove-ads" type="button" class="cash-btn" ${adsRemoved ? 'disabled' : ''}>
            ${adsRemoved ? 'SAHİPSİN ✔' : `Satın Al · ${REMOVE_ADS_PRODUCT.priceTry}`}
          </button>
        </div>
      </div>

      <div class="store-offer">
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:#38bdf8">📺 ÜCRETSİZ KRİSTAL</div>
          <span class="tag-badge" style="color:#fbbf24">+150 ◆</span>
        </div>
        <div class="armory-item-desc">Kısa bir ödüllü reklam izleyerek anında +150 ◆ Kristal kazan${adsRemoved ? ' (VIP olarak beklemeden al!)' : ''}.</div>
        <div class="armory-item-foot">
          <span class="armory-effect">Sınırsız destek</span>
          <button id="btn-store-watch-ad" type="button" class="ad-reward-btn-sm">
            ${adsRemoved ? '👑 +150 ◆ Al' : '📺 İzle · +150 ◆'}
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

    // Wave Breaker Özel Saldırı Sistemleri (Oyun Parası / Kristal ile Satın Alım)
    let ultStoreEl = document.getElementById('store-ultimates-section');
    if (!ultStoreEl) {
      ultStoreEl = document.createElement('div');
      ultStoreEl.id = 'store-ultimates-section';
      ultStoreEl.className = 'store-ult-section';
      topRow.insertAdjacentElement('afterend', ultStoreEl);
    }
    const lang = this.save.language ?? 'tr';
    ultStoreEl.innerHTML = `
      <div class="section-title" style="margin: 10px 0 8px;">⚡ WAVE BREAKER ÖZEL SALDIRILARI (◆ KRİSTAL İLE AÇ)</div>
      <div class="armory-grid" id="store-ult-grid"></div>
    `;
    const ultGrid = ultStoreEl.querySelector('#store-ult-grid')!;
    for (const u of ULTIMATES) {
      const unlocked = this.save.unlockedUltimates.includes(u.id);
      const equipped = unlocked && this.save.selectedUltimate === u.id;
      const canAfford = !unlocked && this.save.shards >= u.shardCost;
      const card = document.createElement('div');
      card.className = `armory-item ${u.shardCost >= 1200 ? 'armory-master' : ''}`;
      card.innerHTML = `
        <div class="armory-item-head">
          <div class="armory-item-name" style="color:${u.color}">${u.icon} ${u.name}</div>
          <span class="tag-badge" style="color:${unlocked ? '#4ade80' : '#fbbf24'}">${unlocked ? 'AÇIK' : 'ÖZEL SALDIRI'}</span>
        </div>
        <div class="armory-item-desc">${lang === 'en' ? u.descEn : u.descTr}</div>
        <div class="armory-item-foot">
          <span class="armory-effect">Tuş: Q / E · 100 Enerji</span>
          ${
            unlocked
              ? `<button type="button" class="${equipped ? 'buy-btn' : 'secondary-btn'} ult-store-btn" ${equipped ? 'disabled' : ''}>${equipped ? 'KUŞANILDI ✔' : 'KUŞAN'}</button>`
              : `<button type="button" class="buy-btn ult-store-btn" ${canAfford ? '' : 'disabled'}>◆ ${formatNum(u.shardCost)}</button>`
          }
        </div>
      `;
      card.querySelector('.ult-store-btn')!.addEventListener('click', () => {
        if (unlocked) {
          this.save.selectedUltimate = u.id;
          persistSaveData(this.save);
          this.actions.onSaveChanged(this.save);
          this.renderArmory();
          this.renderHub();
        } else if (this.save.shards >= u.shardCost) {
          this.save.shards -= u.shardCost;
          this.save.unlockedUltimates.push(u.id);
          this.save.selectedUltimate = u.id;
          persistSaveData(this.save);
          this.actions.onSaveChanged(this.save);
          this.renderArmory();
          this.renderHub();
        }
      });
      ultGrid.appendChild(card);
    }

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
      { id: 'all', label: `Tümü (${counts.all})` },
      { id: 'free', label: `🎁 Ücretsiz (${counts.free})` },
      { id: 'unlockable', label: `🏅 Başarım (${counts.unlockable})` },
      { id: 'basic', label: `💠 Mavi Taş (${counts.basic})` },
      { id: 'country', label: `🌍 Ülkeler (${counts.country})` },
      { id: 'paid', label: `💎 Ücretli (${counts.paid})` },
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
        actionsHtml = `<button type="button" class="${equipped ? 'buy-btn' : 'secondary-btn'} skin-equip-btn" ${equipped ? 'disabled' : ''}>${equipped ? 'KUŞANILDI ✔' : 'KUŞAN'}</button>`;
      } else if (skin.category === 'unlockable') {
        actionsHtml = `<span class="skin-locked-badge" title="${skin.unlockRequirement ?? 'Başarımla açılır'}">🔒 Başarımla Açılır</span>`;
      } else if (skin.isFree) {
        actionsHtml = `<button type="button" class="free-claim-btn skin-claim-free">📺 REKLAM İZLE KAZAN</button>`;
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
          ? `<button type="button" class="cash-btn skin-buy-cash">${skin.priceTry}</button>`
          : '';
        actionsHtml = `<div class="skin-btn-group">${blueBtn}${shardBtn}${cashBtn}</div>`;
      }

      const bonusText =
        (skin.bonusHp || skin.bonusDamagePct)
          ? `+${skin.bonusHp ?? 0} Can · +%${skin.bonusDamagePct ?? 0} Hasar`
          : 'Standart Görünüm';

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
    const ok = window.confirm(
      `${ALL_SKINS_VIP_PRODUCT.name} (${ALL_SKINS_VIP_PRODUCT.priceTry})\n\nOyundaki tüm ${SKINS.length} kostümü ve Reklamsız VIP ayrıcalığını kalıcı olarak açmak istiyor musun?\n(Not: Web önizleme modunda gerçek ücret çekilmez; mobilde App Store / Google Play ödeme ekranı açılır.)`
    );
    if (!ok) return;
    this.save.ownedSkins = SKINS.map((s) => s.id);
    this.save.adsRemoved = true;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.renderArmory();
    this.renderHub();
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
    const ok = window.confirm(
      `[Mağaza Satın Alma Önizlemesi]\n"${REMOVE_ADS_PRODUCT.name}" paketini ${REMOVE_ADS_PRODUCT.priceTry} karşılığında satın almak istiyor musun?\n(Tüm reklamlar kalkar ve 2x Kristal anında açılır.)`
    );
    if (!ok) return;
    this.save.adsRemoved = true;
    persistSaveData(this.save);
    this.actions.onSaveChanged(this.save);
    this.syncAdBanners();
    this.updateDoubleShardsButton();
    this.renderArmory();
    this.renderHub();
  }

  private syncAdBanners(): void {
    const hidden = this.save.adsRemoved;
    document.getElementById('hub-ad-banner')?.classList.toggle('hidden', hidden);
    document.getElementById('gameover-ad-banner')?.classList.toggle('hidden', hidden);
  }

  private updateDoubleShardsButton(): void {
    const btn = document.getElementById('btn-double-shards') as HTMLButtonElement | null;
    if (!btn) return;
    if (this.doubleShardsClaimed) {
      btn.disabled = true;
      btn.textContent = `✔ 2x Kristal Alındı (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    } else if (this.save.adsRemoved) {
      btn.disabled = false;
      btn.textContent = `👑 VIP Reklamsız → 2x Kristal Al (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    } else {
      btn.disabled = false;
      btn.textContent = `📺 Reklam İzle → Kristali 2x Yap (+◆ ${formatNum(this.lastRunShardsEarned)})`;
    }
  }

  private playRewardedAd(rewardLabel: string, onComplete: () => void): void {
    if (this.save.adsRemoved) {
      onComplete();
      return;
    }
    this.screenAd.classList.remove('hidden');
    document.getElementById('ad-modal-title')!.textContent = rewardLabel;
    const fill = document.getElementById('ad-progress-fill')!;
    const cd = document.getElementById('ad-countdown')!;

    let remaining = 5;
    fill.style.width = '0%';
    cd.textContent = `${remaining} sn`;

    if (this.adTimerId !== null) window.clearInterval(this.adTimerId);
    this.adTimerId = window.setInterval(() => {
      remaining -= 1;
      const pct = ((5 - remaining) / 5) * 100;
      fill.style.width = `${pct}%`;
      cd.textContent = remaining > 0 ? `${remaining} sn` : 'Ödül Verildi!';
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
    this.btnMuteHud.textContent = on ? '🔊' : '🔇';
    this.btnMuteHub.textContent = on ? '🔊 Ses' : '🔇 Sessiz';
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
      window.alert('Satın alımlar kontrol edildi. (Mobilde App Store / Google Play geçmişinden otomatik geri yüklenir.)');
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
      if (window.confirm('Tüm Kristaller, Cephanelik geliştirmeleri, açılan donanımlar ve En İyi Koşu kayıtları sıfırlansın mı?')) {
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
