import { Rarity, SynergyBonusDef, SynergyTag, UpgradeCardDef } from '../types/game';

export const SYNERGY_BONUSES: Record<SynergyTag, SynergyBonusDef> = {
  kinetic: {
    tag: 'kinetic',
    name: 'Kinetik',
    color: '#38bdf8',
    tier2Desc: '+%20 Atış Hızı ve +%10 Hareket Hızı',
    tier4Desc: '+1 Ek Mermi ve +%15 Kritik Şansı',
  },
  shock: {
    tag: 'shock',
    name: 'Şok',
    color: '#c084fc',
    tier2Desc: 'Atışlar +1 Zincir Yıldırım sıçraması kazanır',
    tier4Desc: '+2 Zincir sıçraması ve Şok düşmanları %35 yavaşlatır',
  },
  heavy: {
    tag: 'heavy',
    name: 'Ağır',
    color: '#fb923c',
    tier2Desc: '+%25 Temel Hasar ve +25 Maks. Can',
    tier4Desc: 'Atışlar +45px Patlama yapar ve +2 Can/sn yenilenme',
  },
};

export const UPGRADE_CARDS: UpgradeCardDef[] = [
  // --- KİNETİK ---
  {
    id: 'split_barrel',
    name: 'Çift Namlu',
    rarity: 'rare',
    tags: ['kinetic'],
    maxStacks: 4,
    icon: '⫸',
    description: 'Her salvoda +1 ek mermi ateşler. Geniş açılı dalga temizliği sağlar.',
    apply: (s) => {
      s.projectileCount += 1;
    },
  },
  {
    id: 'overclock_trigger',
    name: 'Hız Aşırtma Tetiği',
    rarity: 'common',
    tags: ['kinetic'],
    maxStacks: 5,
    icon: '⚡',
    description: '+%24 Atış Hızı ve +%12 mermi hızı kazandırır.',
    apply: (s) => {
      s.fireRate *= 1.24;
      s.projectileSpeed *= 1.12;
    },
  },
  {
    id: 'rail_piercer',
    name: 'Raylı Delici',
    rarity: 'rare',
    tags: ['kinetic', 'heavy'],
    maxStacks: 4,
    icon: '➶',
    description: '+2 Mermi Delme (ek düşmandan geçer) ve +%15 Hasar.',
    apply: (s) => {
      s.pierce += 2;
      s.damage *= 1.15;
    },
  },
  {
    id: 'phase_thrusters',
    name: 'Faz İticileri',
    rarity: 'common',
    tags: ['kinetic'],
    maxStacks: 4,
    icon: '»',
    description: '+%14 Hareket Hızı ve Atılma bekleme süresinde %22 azalma.',
    apply: (s) => {
      s.moveSpeed *= 1.14;
      s.dashCooldown = Math.max(0.45, s.dashCooldown * 0.78);
    },
  },
  {
    id: 'deadeye_optics',
    name: 'Keskin Nişan Optiği',
    rarity: 'rare',
    tags: ['kinetic'],
    maxStacks: 3,
    icon: '◎',
    description: '+%18 Kritik Şansı ve +0.45x Kritik Hasar çarpanı.',
    apply: (s) => {
      s.critChance = Math.min(0.85, s.critChance + 0.18);
      s.critMult += 0.45;
    },
  },
  {
    id: 'seeker_microchips',
    name: 'Güdümlü Çipler',
    rarity: 'epic',
    tags: ['kinetic', 'shock'],
    maxStacks: 2,
    icon: '✦',
    description: 'Mermiler yakındaki düşmanlara kilitlenerek kıvrılır ve +1 mermi ekler.',
    apply: (s) => {
      s.homingStrength += 5.5;
      s.projectileCount += 1;
    },
  },

  // --- ŞOK ---
  {
    id: 'arc_coil',
    name: 'Ark Bobini',
    rarity: 'rare',
    tags: ['shock'],
    maxStacks: 4,
    icon: '↯',
    description: 'Vuruşlar yakındaki +2 düşmana %65 silah hasarıyla yıldırım sıçratır.',
    apply: (s) => {
      s.chainCount += 2;
      s.chainRange += 25;
    },
  },
  {
    id: 'orbit_blades',
    name: 'Kalkan Bıçakları',
    rarity: 'rare',
    tags: ['shock', 'kinetic'],
    maxStacks: 4,
    icon: '❂',
    description: 'Etrafında dönen +2 plazma bıçağı çağırır; yaklaşan sürüleri biçer.',
    apply: (s) => {
      s.orbitals += 2;
      s.orbitalDamage += 12;
    },
  },
  {
    id: 'voltaic_dash',
    name: 'Voltaj Atılması',
    rarity: 'epic',
    tags: ['shock'],
    maxStacks: 3,
    icon: '◈',
    description: 'Atılma yaptığında çevrendeki düşmanları savuran elektrik şok dalgası yayar.',
    apply: (s) => {
      s.dashShockwave += 1;
      s.dashCooldown = Math.max(0.45, s.dashCooldown * 0.88);
    },
  },
  {
    id: 'pulse_reactor',
    name: 'Darbe Reaktörü',
    rarity: 'epic',
    tags: ['shock', 'heavy'],
    maxStacks: 3,
    icon: '◉',
    description: 'Belirli aralıklarla etrafında yüksek voltajlı nova halkası patlatır.',
    apply: (s) => {
      s.novaInterval = s.novaInterval === 0 ? 4.2 : Math.max(1.8, s.novaInterval * 0.76);
    },
  },
  {
    id: 'flux_magnet',
    name: 'Akı Mıknatısı',
    rarity: 'common',
    tags: ['shock'],
    maxStacks: 3,
    icon: '🧲',
    description: '+%65 XP ve Kristal çekim menzili, ayrıca +%12 Atış Hızı.',
    apply: (s) => {
      s.pickupRadius *= 1.65;
      s.fireRate *= 1.12;
    },
  },

  // --- AĞIR ---
  {
    id: 'tungsten_rounds',
    name: 'Tungsten Çekirdek',
    rarity: 'common',
    tags: ['heavy'],
    maxStacks: 5,
    icon: '◆',
    description: '+%28 Silah Hasarı ve +1 Mermi Delme kazandırır.',
    apply: (s) => {
      s.damage *= 1.28;
      s.pierce += 1;
    },
  },
  {
    id: 'shrapnel_core',
    name: 'Şarapnel Çekirdeği',
    rarity: 'rare',
    tags: ['heavy'],
    maxStacks: 4,
    icon: '✹',
    description: 'Mermiler isabet ettiğinde patlayarak alan hasarı verir (+58px patlama çapı).',
    apply: (s) => {
      s.blastRadius += 58;
    },
  },
  {
    id: 'titan_plating',
    name: 'Titan Zırhı',
    rarity: 'common',
    tags: ['heavy'],
    maxStacks: 5,
    icon: '⛨',
    description: '+35 Maks. Can, anında 35 Can yeniler ve +1.2 Can/sn pasif yenilenme verir.',
    apply: (s) => {
      s.maxHp += 35;
      s.hp = Math.min(s.maxHp, s.hp + 35);
      s.hpRegen += 1.2;
    },
  },
  {
    id: 'juggernaut_overdrive',
    name: 'Balyoz Çekirdeği',
    rarity: 'epic',
    tags: ['heavy', 'kinetic'],
    maxStacks: 2,
    icon: '★',
    description: '+%40 Hasar, +40 Maks. Can ve her atışta +45px patlama dalgası.',
    apply: (s) => {
      s.damage *= 1.4;
      s.maxHp += 40;
      s.hp = Math.min(s.maxHp, s.hp + 40);
      s.blastRadius += 45;
    },
  },
];

const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 58,
  rare: 30,
  epic: 12,
};

export const INFINITE_OVERDRIVE_CARDS: UpgradeCardDef[] = [
  {
    id: 'inf_power',
    name: 'Sonsuz Güç',
    rarity: 'epic',
    tags: ['heavy'],
    maxStacks: 999,
    icon: '⚔',
    description: '+%14 Silah Hasarı ve +20 Maks. Can (anında 20 Can yeniler). Sınırsız yığın.',
    apply: (s) => {
      s.damage *= 1.14;
      s.maxHp += 20;
      s.hp = Math.min(s.maxHp, s.hp + 20);
    },
  },
  {
    id: 'inf_tempo',
    name: 'Sonsuz Tempo',
    rarity: 'rare',
    tags: ['kinetic'],
    maxStacks: 999,
    icon: '⚡',
    description: '+%10 Atış Hızı, +%3 Kritik Şansı ve +0.15x Kritik Hasar. Sınırsız yığın.',
    apply: (s) => {
      s.fireRate *= 1.1;
      s.critChance = Math.min(0.95, s.critChance + 0.03);
      s.critMult += 0.15;
    },
  },
  {
    id: 'inf_greed',
    name: 'Sonsuz Hazine',
    rarity: 'epic',
    tags: ['shock'],
    maxStacks: 999,
    icon: '◆',
    description: '+%20 Kristal Kazancı, +1.5 Can/sn yenilenme ve tam can tazeleme. Sınırsız yığın.',
    apply: (s) => {
      s.shardBonusMult *= 1.2;
      s.hpRegen += 1.5;
      s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.25);
    },
  },
];

export function rollUpgradeCards(
  pickedCounts: Map<string, number>,
  count = 3,
  playerLevel = 1
): UpgradeCardDef[] {
  const pool = UPGRADE_CARDS.filter((card) => {
    const current = pickedCounts.get(card.id) ?? 0;
    return current < card.maxStacks;
  });

  // Normal kartlar azalınca (yüksek seviyelerde 50/100/200+) sınırsız zirve kartlarını havuza ekle
  if (pool.length < count) {
    for (const inf of INFINITE_OVERDRIVE_CARDS) {
      if (pool.length >= count) break;
      pool.push(inf);
    }
  }

  if (pool.length <= count) return [...pool];

  const levelBoost = Math.min(1.8, 1 + (playerLevel - 1) * 0.08);

  const chosen: UpgradeCardDef[] = [];
  const available = [...pool];

  for (let i = 0; i < count && available.length > 0; i++) {
    let totalWeight = 0;
    const weights = available.map((c) => {
      let w = RARITY_WEIGHTS[c.rarity];
      if (c.rarity === 'rare') w *= levelBoost;
      if (c.rarity === 'epic') w *= levelBoost * 1.15;
      totalWeight += w;
      return w;
    });

    let r = Math.random() * totalWeight;
    let pickedIdx = 0;
    for (let j = 0; j < available.length; j++) {
      r -= weights[j];
      if (r <= 0) {
        pickedIdx = j;
        break;
      }
    }

    chosen.push(available[pickedIdx]);
    available.splice(pickedIdx, 1);
  }

  return chosen;
}
