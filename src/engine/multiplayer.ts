import { LoadoutId, RankedEntry, RankedSnapshot, SkinId, Vec2 } from '../types/game';

export interface PeerShootMsg {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
}

export interface RankedCallbacks {
  onError: (message: string) => void;
  onRankedJoined: (myId: string, spawn: Vec2, snapshot: RankedSnapshot) => void;
  onRankedSnapshot: (snapshot: RankedSnapshot, myId: string) => void;
  onPeerShoot: (shot: PeerShootMsg) => void;
  onIncomingPvpHit: (fromName: string, damage: number) => void;
  onPvpKillReward: (victimName: string, bonusScore: number) => void;
  onDisconnected: () => void;
}

const BOT_NAMES = [
  'BozkurtTR',
  'Kıvılcım',
  'GölgeAvcı',
  'Fırtına99',
  'DemirYumruk',
  'KızılŞahin',
  'NeonKral',
  'AyYıldız',
  'ValkürX',
];

const BOT_SKINS: SkinId[] = [
  'flag_tr',
  'flag_az',
  'flag_de',
  'flag_jp',
  'flag_br',
  'paid_cyber_0',
  'paid_galaxy_4',
  'paid_plasma_1',
  'paid_prism_0',
];

const BOT_LOADOUTS: LoadoutId[] = ['vanguard', 'volt', 'bastion', 'phantom', 'pyro', 'valkyrie'];

interface LocalBot {
  id: string;
  name: string;
  loadoutId: LoadoutId;
  skinId: SkinId;
  alive: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  score: number;
  level: number;
  x: number;
  y: number;
  aimAngle: number;
  visualScale: number;
  moveAngle: number;
  turnTimer: number;
  shootTimer: number;
  killTimer: number;
  respawnTimer: number;
}

export class RankedClient {
  private ws: WebSocket | null = null;
  private callbacks: RankedCallbacks;
  public myId = '';
  public active = false;
  private pendingJoin: (() => void) | null = null;

  // Harici WS sunucusu erişilemezse (ör. statik Vercel yayını) otomatik yerel 10 kişilik Ranked simülasyonu
  private offlineMode = false;
  private offlineTimer: number | null = null;
  private localBots: LocalBot[] = [];
  private localSelf = {
    name: 'Savaşçı',
    loadoutId: 'vanguard' as LoadoutId,
    skinId: 'classic' as SkinId,
    x: 800,
    y: 550,
    aimAngle: 0,
    hp: 100,
    maxHp: 100,
    kills: 0,
    level: 1,
    visualScale: 1,
    score: 0,
  };

  constructor(callbacks: RankedCallbacks) {
    this.callbacks = callbacks;
  }

  private getServerUrl(): string | null {
    const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_RANKED_WS_URL;
    if (envUrl) return envUrl;
    const host = window.location.hostname || '127.0.0.1';
    // Yerel ağ veya localhost'ta port 5174'ü dene; Vercel gibi HTTPS statik hostta doğrudan yedek Ranked moduna geç
    if (host === 'localhost' || host === '127.0.0.1' || /^192\.168\.|^10\.|^172\./.test(host)) {
      return `ws://${host}:5174`;
    }
    return null;
  }

  public joinRanked(name: string, loadoutId: LoadoutId, skinId: SkinId): void {
    this.localSelf = {
      ...this.localSelf,
      name,
      loadoutId,
      skinId,
      kills: 0,
      level: 1,
      score: 0,
      hp: 100,
      maxHp: 100,
    };

    const url = this.getServerUrl();
    if (!url) {
      this.startOfflineRanked();
      return;
    }

    const doJoin = () => {
      this.offlineMode = false;
      this.active = true;
      this.send({ type: 'join_ranked', name, loadoutId, skinId });
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      doJoin();
      return;
    }

    this.pendingJoin = doJoin;
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;

      const fallbackTimeout = window.setTimeout(() => {
        if (!settled && ws.readyState !== WebSocket.OPEN) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          this.ws = null;
          this.startOfflineRanked();
        }
      }, 1600);

      ws.addEventListener('message', (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        if (msg.type === 'welcome') {
          settled = true;
          window.clearTimeout(fallbackTimeout);
          this.myId = String(msg.id ?? '');
          const fn = this.pendingJoin;
          this.pendingJoin = null;
          fn?.();
        } else if (msg.type === 'ranked_joined') {
          this.myId = String(msg.id ?? this.myId);
          this.callbacks.onRankedJoined(
            this.myId,
            (msg.spawn as Vec2) ?? { x: 800, y: 550 },
            msg.snapshot as RankedSnapshot
          );
        } else if (msg.type === 'ranked_snapshot') {
          this.callbacks.onRankedSnapshot(msg as unknown as RankedSnapshot, this.myId);
        } else if (msg.type === 'peer_shoot') {
          this.callbacks.onPeerShoot(msg as unknown as PeerShootMsg);
        } else if (msg.type === 'incoming_pvp_hit') {
          this.callbacks.onIncomingPvpHit(String(msg.fromName ?? 'Rakip'), Number(msg.damage ?? 8));
        } else if (msg.type === 'pvp_kill_reward') {
          this.callbacks.onPvpKillReward(String(msg.victimName ?? 'Rakip'), Number(msg.bonusScore ?? 350));
        }
      });

      ws.addEventListener('close', () => {
        window.clearTimeout(fallbackTimeout);
        this.ws = null;
        if (this.active && !this.offlineMode) {
          this.active = false;
          this.callbacks.onDisconnected();
        }
      });

      ws.addEventListener('error', () => {
        window.clearTimeout(fallbackTimeout);
        if (!settled) {
          settled = true;
          this.ws = null;
          this.startOfflineRanked();
        }
      });
    } catch {
      this.startOfflineRanked();
    }
  }

  private startOfflineRanked(): void {
    this.stopOfflineRanked();
    this.offlineMode = true;
    this.active = true;
    this.myId = 'local_player';

    const spawn: Vec2 = {
      x: Math.round(280 + Math.random() * 1040),
      y: Math.round(240 + Math.random() * 620),
    };
    this.localSelf.x = spawn.x;
    this.localSelf.y = spawn.y;

    this.localBots = BOT_NAMES.map((bName, i) => {
      const maxHp = 130 + Math.floor(Math.random() * 70);
      const kills = Math.floor(Math.random() * 4);
      const level = 1 + Math.floor(Math.random() * 2);
      return {
        id: `sim_bot_${i}`,
        name: bName,
        loadoutId: BOT_LOADOUTS[i % BOT_LOADOUTS.length],
        skinId: BOT_SKINS[i % BOT_SKINS.length],
        alive: true,
        hp: maxHp,
        maxHp,
        kills,
        level,
        score: kills * 120 + level * 50,
        x: 180 + Math.random() * 1240,
        y: 180 + Math.random() * 740,
        aimAngle: Math.random() * Math.PI * 2,
        visualScale: 1,
        moveAngle: Math.random() * Math.PI * 2,
        turnTimer: 1 + Math.random() * 2,
        shootTimer: 0.9 + Math.random() * 1.1,
        killTimer: 2.5 + Math.random() * 3.5,
        respawnTimer: 0,
      };
    });

    this.callbacks.onRankedJoined(this.myId, spawn, this.buildOfflineSnapshot());

    this.offlineTimer = window.setInterval(() => {
      if (!this.active || !this.offlineMode) return;
      this.tickOfflineBots(0.1);
      this.callbacks.onRankedSnapshot(this.buildOfflineSnapshot(), this.myId);
    }, 100);
  }

  private tickOfflineBots(dt: number): void {
    for (const bot of this.localBots) {
      if (!bot.alive) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          bot.alive = true;
          bot.hp = bot.maxHp;
          bot.kills = Math.max(0, Math.floor(bot.kills * 0.4));
          bot.score = bot.kills * 120;
          bot.x = 160 + Math.random() * 1280;
          bot.y = 160 + Math.random() * 780;
        }
        continue;
      }

      bot.turnTimer -= dt;
      if (bot.turnTimer <= 0) {
        bot.turnTimer = 1.2 + Math.random() * 2;
        bot.moveAngle += (Math.random() - 0.5) * 2.1;
      }

      bot.x += Math.cos(bot.moveAngle) * 150 * dt;
      bot.y += Math.sin(bot.moveAngle) * 150 * dt;
      if (bot.x < 90 || bot.x > 1510) {
        bot.moveAngle = Math.PI - bot.moveAngle;
        bot.x = Math.max(90, Math.min(1510, bot.x));
      }
      if (bot.y < 90 || bot.y > 1010) {
        bot.moveAngle = -bot.moveAngle;
        bot.y = Math.max(90, Math.min(1010, bot.y));
      }

      bot.killTimer -= dt;
      if (bot.killTimer <= 0) {
        bot.killTimer = 2.6 + Math.random() * 3.4;
        bot.kills += 1;
        bot.level = Math.min(30, 1 + Math.floor(bot.kills / 5));
        bot.visualScale = Math.min(1.45, 1 + (bot.level - 1) * 0.03);
        bot.score += 120;
      }

      const distToSelf = Math.hypot(this.localSelf.x - bot.x, this.localSelf.y - bot.y);
      if (distToSelf < 420) {
        bot.aimAngle = Math.atan2(this.localSelf.y - bot.y, this.localSelf.x - bot.x);
        bot.shootTimer -= dt;
        if (bot.shootTimer <= 0) {
          bot.shootTimer = 1.2 + Math.random() * 0.9;
          this.callbacks.onPeerShoot({
            id: bot.id,
            x: bot.x + Math.cos(bot.aimAngle) * 22,
            y: bot.y + Math.sin(bot.aimAngle) * 22,
            vx: Math.cos(bot.aimAngle) * 370,
            vy: Math.sin(bot.aimAngle) * 370,
            radius: 5.5,
            damage: 20,
            color: '#fb7185',
          });
        }
      } else {
        bot.aimAngle = bot.moveAngle;
      }
    }
  }

  private buildOfflineSnapshot(): RankedSnapshot {
    const entries: RankedEntry[] = [
      {
        rank: 1,
        id: this.myId,
        name: this.localSelf.name,
        skinId: this.localSelf.skinId,
        kills: this.localSelf.kills,
        score: Math.round(this.localSelf.score),
        hp: Math.round(this.localSelf.hp),
        maxHp: Math.round(this.localSelf.maxHp),
        alive: this.localSelf.hp > 0,
        isBot: false,
      },
      ...this.localBots.map((b) => ({
        rank: 1,
        id: b.id,
        name: b.name,
        skinId: b.skinId,
        kills: b.kills,
        score: Math.round(b.score),
        hp: Math.round(b.hp),
        maxHp: Math.round(b.maxHp),
        alive: b.alive,
        isBot: true,
      })),
    ];

    entries.sort((a, b) => b.score - a.score || b.kills - a.kills);
    entries.forEach((e, idx) => {
      e.rank = idx + 1;
    });

    return {
      onlineCount: 1,
      totalCount: entries.length,
      leaderboard: entries.slice(0, 10),
      peers: this.localBots.map((b) => ({
        id: b.id,
        name: b.name,
        loadoutId: b.loadoutId,
        skinId: b.skinId,
        alive: b.alive,
        hp: Math.round(b.hp),
        maxHp: Math.round(b.maxHp),
        kills: b.kills,
        level: b.level,
        x: Math.round(b.x),
        y: Math.round(b.y),
        aimAngle: b.aimAngle,
        visualScale: b.visualScale,
      })),
    };
  }

  private stopOfflineRanked(): void {
    if (this.offlineTimer !== null) {
      window.clearInterval(this.offlineTimer);
      this.offlineTimer = null;
    }
    this.offlineMode = false;
  }

  public leaveRanked(): void {
    this.active = false;
    this.stopOfflineRanked();
    this.send({ type: 'leave_ranked' });
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendState(state: {
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
    kills: number;
    level: number;
    visualScale: number;
    score: number;
  }): void {
    if (!this.active) return;
    if (this.offlineMode) {
      Object.assign(this.localSelf, state);
      return;
    }
    this.send({ type: 'state', ...state });
  }

  public sendShoot(shot: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    damage: number;
    color: string;
  }): void {
    if (!this.active || this.offlineMode) return;
    this.send({ type: 'shoot', ...shot });
  }

  public sendPvpHit(targetId: string, damage: number): void {
    if (!this.active) return;
    if (this.offlineMode) {
      const bot = this.localBots.find((b) => b.id === targetId && b.alive);
      if (bot) {
        bot.hp -= damage;
        if (bot.hp <= 0) {
          bot.alive = false;
          bot.hp = 0;
          bot.respawnTimer = 4.5;
          this.callbacks.onPvpKillReward(bot.name, 350);
        }
      }
      return;
    }
    this.send({ type: 'pvp_hit', targetId, damage });
  }
}
