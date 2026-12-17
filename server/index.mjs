import { WebSocketServer } from 'ws';

const PORT = Number(process.env.MP_PORT || 5174);
const ARENA_W = 1600;
const ARENA_H = 1100;
const TARGET_PLAYERS = 10;

const wss = new WebSocketServer({ port: PORT, host: '0.0.0.0' });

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
  'Süpernova',
  'ZirveAvcı',
  'KartalGöz',
];

const BOT_SKINS = [
  'flag_tr',
  'flag_az',
  'flag_de',
  'flag_jp',
  'flag_br',
  'paid_cyber_0',
  'paid_galaxy_4',
  'paid_plasma_1',
  'paid_prism_0',
  'free_star_2',
];

const BOT_LOADOUTS = ['vanguard', 'volt', 'bastion', 'phantom', 'pyro', 'valkyrie'];

/** @type {Map<string, any>} */
const humans = new Map();
/** @type {Map<string, any>} */
const bots = new Map();
let nextHumanId = 1;
let nextBotId = 1;

function send(ws, payload) {
  if (ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function broadcastAll(payload, excludeId = null) {
  const raw = JSON.stringify(payload);
  for (const h of humans.values()) {
    if (h.id !== excludeId && h.ws.readyState === 1) {
      h.ws.send(raw);
    }
  }
}

function spawnBot() {
  const id = `bot_${nextBotId++}`;
  const idx = (nextBotId - 2) % BOT_NAMES.length;
  const maxHp = 130 + Math.floor(Math.random() * 70);
  const bot = {
    id,
    isBot: true,
    name: BOT_NAMES[idx],
    loadoutId: BOT_LOADOUTS[idx % BOT_LOADOUTS.length],
    skinId: BOT_SKINS[idx % BOT_SKINS.length],
    alive: true,
    hp: maxHp,
    maxHp,
    kills: Math.floor(Math.random() * 5),
    score: 0,
    level: 1 + Math.floor(Math.random() * 3),
    x: 180 + Math.random() * (ARENA_W - 360),
    y: 180 + Math.random() * (ARENA_H - 360),
    vx: 0,
    vy: 0,
    aimAngle: Math.random() * Math.PI * 2,
    visualScale: 1,
    moveAngle: Math.random() * Math.PI * 2,
    turnTimer: 1 + Math.random() * 2,
    shootTimer: 0.7 + Math.random() * 0.9,
    killTimer: 2.5 + Math.random() * 3.5,
    respawnTimer: 0,
  };
  bot.score = bot.kills * 120 + bot.level * 50;
  bots.set(id, bot);
}

function rebalanceBots() {
  const needed = Math.max(0, TARGET_PLAYERS - humans.size);
  while (bots.size < needed) {
    spawnBot();
  }
  while (bots.size > needed) {
    const firstKey = bots.keys().next().value;
    if (!firstKey) break;
    bots.delete(firstKey);
  }
}

function getAllPlayers() {
  return [...humans.values(), ...bots.values()];
}

function buildSnapshot() {
  const all = getAllPlayers();
  const leaderboard = [...all]
    .sort((a, b) => b.score - a.score || b.kills - a.kills)
    .slice(0, 10)
    .map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      skinId: p.skinId,
      kills: p.kills,
      score: Math.round(p.score),
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: Math.round(p.maxHp),
      alive: p.alive,
      isBot: Boolean(p.isBot),
    }));

  const peers = all.map((p) => ({
    id: p.id,
    name: p.name,
    loadoutId: p.loadoutId,
    skinId: p.skinId,
    alive: p.alive,
    hp: Math.max(0, Math.round(p.hp)),
    maxHp: Math.round(p.maxHp),
    kills: p.kills,
    level: p.level,
    x: Math.round(p.x),
    y: Math.round(p.y),
    aimAngle: Number(p.aimAngle.toFixed(2)),
    visualScale: Number((p.visualScale || 1).toFixed(2)),
  }));

  return {
    type: 'ranked_snapshot',
    onlineCount: humans.size,
    totalCount: all.length,
    leaderboard,
    peers,
  };
}

// 10 Hz sunucu simülasyon döngüsü (bot hareketi, atışlar ve canlı 1-10 sıralama yayını)
const TICK_DT = 0.1;
setInterval(() => {
  if (humans.size === 0) return;

  const all = getAllPlayers();

  for (const bot of bots.values()) {
    if (!bot.alive) {
      bot.respawnTimer -= TICK_DT;
      if (bot.respawnTimer <= 0) {
        bot.alive = true;
        bot.hp = bot.maxHp;
        bot.kills = Math.max(0, Math.floor(bot.kills * 0.4));
        bot.score = bot.kills * 120;
        bot.x = 160 + Math.random() * (ARENA_W - 320);
        bot.y = 160 + Math.random() * (ARENA_H - 320);
      }
      continue;
    }

    bot.turnTimer -= TICK_DT;
    if (bot.turnTimer <= 0) {
      bot.turnTimer = 1.2 + Math.random() * 2.2;
      bot.moveAngle += (Math.random() - 0.5) * 2.2;
    }

    const speed = 155;
    bot.vx = Math.cos(bot.moveAngle) * speed;
    bot.vy = Math.sin(bot.moveAngle) * speed;
    bot.x += bot.vx * TICK_DT;
    bot.y += bot.vy * TICK_DT;

    if (bot.x < 90 || bot.x > ARENA_W - 90) {
      bot.moveAngle = Math.PI - bot.moveAngle;
      bot.x = Math.max(90, Math.min(ARENA_W - 90, bot.x));
    }
    if (bot.y < 90 || bot.y > ARENA_H - 90) {
      bot.moveAngle = -bot.moveAngle;
      bot.y = Math.max(90, Math.min(ARENA_H - 90, bot.y));
    }

    // Bot pasif skor & leş artışı (dalgalarla savaşıyor hissi)
    bot.killTimer -= TICK_DT;
    if (bot.killTimer <= 0) {
      bot.killTimer = 2.6 + Math.random() * 3.4;
      bot.kills += 1;
      bot.level = Math.min(30, 1 + Math.floor(bot.kills / 5));
      bot.visualScale = Math.min(1.45, 1 + (bot.level - 1) * 0.03);
      bot.score += 120;
    }

    // En yakın rakibe nişan al ve ara sıra ateş et
    let nearest = null;
    let bestD = 420;
    for (const other of all) {
      if (other.id === bot.id || !other.alive) continue;
      const d = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (d < bestD) {
        bestD = d;
        nearest = other;
      }
    }

    if (nearest) {
      bot.aimAngle = Math.atan2(nearest.y - bot.y, nearest.x - bot.x);
      bot.shootTimer -= TICK_DT;
      if (bot.shootTimer <= 0) {
        bot.shootTimer = 1.15 + Math.random() * 0.9;
        broadcastAll({
          type: 'peer_shoot',
          id: bot.id,
          x: Math.round(bot.x + Math.cos(bot.aimAngle) * 22),
          y: Math.round(bot.y + Math.sin(bot.aimAngle) * 22),
          vx: Math.round(Math.cos(bot.aimAngle) * 380),
          vy: Math.round(Math.sin(bot.aimAngle) * 380),
          radius: 5.5,
          damage: 22,
          color: '#fb7185',
        });
      }
    } else {
      bot.aimAngle = bot.moveAngle;
    }
  }

  broadcastAll(buildSnapshot());
}, 100);

wss.on('connection', (ws) => {
  const id = `p_${nextHumanId++}`;
  send(ws, { type: 'welcome', id });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === 'join_ranked') {
      const spawnX = 240 + Math.random() * (ARENA_W - 480);
      const spawnY = 240 + Math.random() * (ARENA_H - 480);
      const player = {
        id,
        ws,
        isBot: false,
        name: String(msg.name || 'Savaşçı').slice(0, 16),
        loadoutId: String(msg.loadoutId || 'vanguard'),
        skinId: String(msg.skinId || 'classic'),
        alive: true,
        hp: 100,
        maxHp: 100,
        kills: 0,
        score: 0,
        level: 1,
        x: spawnX,
        y: spawnY,
        aimAngle: 0,
        visualScale: 1,
      };
      humans.set(id, player);
      rebalanceBots();
      send(ws, {
        type: 'ranked_joined',
        id,
        spawn: { x: Math.round(spawnX), y: Math.round(spawnY) },
        snapshot: buildSnapshot(),
      });
      return;
    }

    if (msg.type === 'leave_ranked') {
      humans.delete(id);
      rebalanceBots();
      return;
    }

    const self = humans.get(id);
    if (!self) return;

    if (msg.type === 'state') {
      self.x = Number(msg.x) || self.x;
      self.y = Number(msg.y) || self.y;
      self.aimAngle = Number(msg.aimAngle) || 0;
      self.hp = Number(msg.hp) || 0;
      self.maxHp = Number(msg.maxHp) || self.maxHp;
      self.kills = Number(msg.kills) || 0;
      self.level = Number(msg.level) || 1;
      self.visualScale = Number(msg.visualScale) || 1;
      self.score = Number(msg.score) || self.kills * 120 + self.level * 50;
      self.alive = self.hp > 0;
      return;
    }

    if (msg.type === 'shoot') {
      if (!self.alive) return;
      broadcastAll(
        {
          type: 'peer_shoot',
          id: self.id,
          x: Number(msg.x) || self.x,
          y: Number(msg.y) || self.y,
          vx: Number(msg.vx) || 0,
          vy: Number(msg.vy) || 0,
          radius: Number(msg.radius) || 5,
          damage: Number(msg.damage) || 10,
          color: String(msg.color || '#38bdf8'),
        },
        self.id
      );
      return;
    }

    if (msg.type === 'pvp_hit') {
      const targetId = String(msg.targetId || '');
      const dmg = Math.min(38, Math.max(4, Number(msg.damage) || 8));

      const targetHuman = humans.get(targetId);
      if (targetHuman && targetHuman.alive) {
        send(targetHuman.ws, {
          type: 'incoming_pvp_hit',
          fromId: self.id,
          fromName: self.name,
          damage: dmg,
        });
        return;
      }

      const targetBot = bots.get(targetId);
      if (targetBot && targetBot.alive) {
        targetBot.hp -= dmg;
        if (targetBot.hp <= 0) {
          targetBot.alive = false;
          targetBot.hp = 0;
          targetBot.respawnTimer = 4.5;
          self.score += 350;
          send(ws, {
            type: 'pvp_kill_reward',
            victimName: targetBot.name,
            bonusScore: 350,
          });
        }
      }
    }
  });

  ws.on('close', () => {
    humans.delete(id);
    rebalanceBots();
  });
});

console.log(`[DALGA KIRICI RANKED] 10 Kişilik Global Sunucu ws://0.0.0.0:${PORT} üzerinde hazır.`);
