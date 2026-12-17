import { Rarity, SynergyBonusDef, SynergyTag, UpgradeCardDef } from '../types/game';

export const SYNERGY_BONUSES: Record<SynergyTag, SynergyBonusDef> = {
  kinetic: {
    tag: 'kinetic',
    name: 'Kinetik',
    color: '#38bdf8',
    tier2Desc: '+%12 Atış Hızı ve +%6 Hareket Hızı',
    tier4Desc: '+1 Ek Mermi ve +%10 Kritik Şansı',
  },
  shock: {
    tag: 'shock',
    name: 'Şok',
    color: '#c084fc',
    tier2Desc: 'Atışlar +1 Zincir Yıldırım sıçraması kazanır',
    tier4Desc: '+1 Zincir sıçraması ve Şok düşmanları %30 yavaşlatır',
  },
  heavy: {
    tag: 'heavy',
    name: 'Ağır',
    color: '#fb923c',
    tier2Desc: '+%15 Temel Hasar ve +15 Maks. Can',
    tier4Desc: 'Atışlar +28px Patlama yapar ve +1 Can/sn yenilenme',
  },
};

export const UPGRADE_CARDS: UpgradeCardDef[] = [
  // --- KİNETİK ---
  {
    id: 'split_barrel',
    name: 'Çift Namlu',
    rarity: 'epic',
    tags: ['kinetic'],
    maxStacks: 3,
    icon: '⫸',
    description: 'Her salvoda +1 ek mermi ateşler, mermi başı hasar %12 dengelenir.',
    apply: (s) => {
      s.projectileCount += 1;
      s.damage *= 0.88;
    },
  },
  {
    id: 'overclock_trigger',
    name: 'Hız Aşırtma Tetiği',
    rarity: 'common',
    tags: ['kinetic'],
    maxStacks: 5,
    icon: '⚡',
    description: '+%14 Atış Hızı ve +%8 mermi hızı kazandırır.',
    apply: (s) => {
      s.fireRate *= 1.14;
      s.projectileSpeed *= 1.08;
    },
  },
  {
    id: 'rail_piercer',
    name: 'Raylı Delici',
    rarity: 'rare',
    tags: ['kinetic', 'heavy'],
    maxStacks: 4,
    icon: '➶',
    description: '+1 Mermi Delme (ek düşmandan geçer) ve +%8 Hasar.',
    apply: (s) => {
      s.pierce += 1;
      s.damage *= 1.08;
    },
  },
  {
    id: 'phase_thrusters',
    name: 'Faz İticileri',
    rarity: 'common',
    tags: ['kinetic'],
    maxStacks: 4,
    icon: '»',
    description: '+%10 Hareket Hızı ve Atılma bekleme süresinde %14 azalma.',
    apply: (s) => {
      s.moveSpeed *= 1.1;
      s.dashCooldown = Math.max(0.55, s.dashCooldown * 0.86);
    },
  },
  {
    id: 'deadeye_optics',
    name: 'Keskin Nişan Optiği',
    rarity: 'rare',
    tags: ['kinetic'],
    maxStacks: 3,
    icon: '◎',
    description: '+%10 Kritik Şansı ve +0.25x Kritik Hasar çarpanı.',
    apply: (s) => {
      s.critChance = Math.min(0.75, s.critChance + 0.1);
      s.critMult += 0.25;
    },
  },
  {
    id: 'seeker_microchips',
    name: 'Güdümlü Çipler',
    rarity: 'epic',
    tags: ['kinetic', 'shock'],
    maxStacks: 2,
    icon: '✦',
    description: 'Mermiler yakındaki düşmanlara kilitlenerek kıvrılır ve +%10 Hasar verir.',
    apply: (s) => {
      s.homingStrength += 4.2;
      s.damage *= 1.1;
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
    description: 'Vuruşlar yakındaki +1 düşmana %55 silah hasarıyla yıldırım sıçratır.',
    apply: (s) => {
      s.chainCount += 1;
      s.chainRange += 18;
    },
  },
  {
    id: 'orbit_blades',
    name: 'Kalkan Bıçakları',
    rarity: 'rare',
    tags: ['shock', 'kinetic'],
    maxStacks: 4,
    icon: '❂',
    description: 'Etrafında dönen +1 plazma bıçağı çağırır; yaklaşan sürüleri biçer.',
    apply: (s) => {
      s.orbitals += 1;
      s.orbitalDamage += 8;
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
      s.dashCooldown = Math.max(0.55, s.dashCooldown * 0.92);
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
      s.novaInterval = s.novaInterval === 0 ? 5.2 : Math.max(2.6, s.novaInterval * 0.82);
    },
  },
  {
    id: 'flux_magnet',
    name: 'Akı Mıknatısı',
    rarity: 'common',
    tags: ['shock'],
    maxStacks: 3,
    icon: '🧲',
    description: '+%45 XP ve Kristal çekim menzili, ayrıca +%7 Atış Hızı.',
    apply: (s) => {
      s.pickupRadius *= 1.45;
      s.fireRate *= 1.07;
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
    description: '+%16 Silah Hasarı ve +1 Mermi Delme kazandırır.',
    apply: (s) => {
      s.damage *= 1.16;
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
    description: 'Mermiler isabet ettiğinde patlayarak alan hasarı verir (+36px patlama çapı).',
    apply: (s) => {
      s.blastRadius += 36;
    },
  },
  {
    id: 'titan_plating',
    name: 'Titan Zırhı',
    rarity: 'common',
    tags: ['heavy'],
    maxStacks: 5,
    icon: '⛨',
    description: '+20 Maks. Can, anında 20 Can yeniler ve +0.6 Can/sn pasif yenilenme verir.',
    apply: (s) => {
      s.maxHp += 20;
      s.hp = Math.min(s.maxHp, s.hp + 20);
      s.hpRegen += 0.6;
    },
  },
  {
    id: 'juggernaut_overdrive',
    name: 'Balyoz Çekirdeği',
    rarity: 'epic',
    tags: ['heavy', 'kinetic'],
    maxStacks: 2,
    icon: '★',
    description: '+%22 Hasar, +25 Maks. Can ve her atışta +28px patlama dalgası.',
    apply: (s) => {
      s.damage *= 1.22;
      s.maxHp += 25;
      s.hp = Math.min(s.maxHp, s.hp + 25);
      s.blastRadius += 28;
    },
  },

  // --- DALGA KIRICI (WAVE BREAKER) ÖZEL DALGA KARTLARI ---
  {
    id: 'wb_fire_wave',
    name: 'Ateş Dalgası',
    rarity: 'rare',
    tags: ['heavy'],
    maxStacks: 3,
    icon: '🔥',
    description: 'Dalga Kırıcı patlaması tüm düşmanları 4 sn yakar ve dalga menzilini büyütür.',
    apply: (s) => {
      s.waveFireLevel += 1;
    },
  },
  {
    id: 'wb_frost_wave',
    name: 'Buz Dalgası',
    rarity: 'rare',
    tags: ['shock'],
    maxStacks: 3,
    icon: '❄️',
    description: 'Dalga Kırıcı patlaması düşmanları 2.5 sn dondurur ve yavaşlatır.',
    apply: (s) => {
      s.waveFrostLevel += 1;
    },
  },
  {
    id: 'wb_poison_wave',
    name: 'Zehir Dalgası',
    rarity: 'rare',
    tags: ['heavy', 'shock'],
    maxStacks: 3,
    icon: '☠️',
    description: 'Dalga Kırıcı patlaması düşmanları zehirleyip 5 sn boyunca eritir.',
    apply: (s) => {
      s.wavePoisonLevel += 1;
    },
  },
  {
    id: 'wb_double_wave',
    name: 'Çift Enerji Dalgası',
    rarity: 'epic',
    tags: ['kinetic', 'shock'],
    maxStacks: 2,
    icon: '⚡',
    description: 'Dalga Kırıcı kullanıldığında peş peşe 2 enerji dalgası patlar ve enerji %25 hızlı dolar!',
    apply: (s) => {
      s.waveDoubleLevel += 1;
    },
  },
];

const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 67,
  rare: 26,
  epic: 7,
};

export const INFINITE_OVERDRIVE_CARDS: UpgradeCardDef[] = [
  {
    id: 'inf_power',
    name: 'Sonsuz Güç',
    rarity: 'epic',
    tags: ['heavy'],
    maxStacks: 999,
    icon: '⚔',
    description: '+%8 Silah Hasarı ve +12 Maks. Can (anında 12 Can yeniler). Sınırsız yığın.',
    apply: (s) => {
      s.damage *= 1.08;
      s.maxHp += 12;
      s.hp = Math.min(s.maxHp, s.hp + 12);
    },
  },
  {
    id: 'inf_tempo',
    name: 'Sonsuz Tempo',
    rarity: 'rare',
    tags: ['kinetic'],
    maxStacks: 999,
    icon: '⚡',
    description: '+%6 Atış Hızı, +%2 Kritik Şansı ve +0.1x Kritik Hasar. Sınırsız yığın.',
    apply: (s) => {
      s.fireRate *= 1.06;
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
