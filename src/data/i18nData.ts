import { ArmoryUpgradeDef, Language, LoadoutDef, UpgradeCardDef } from '../types/game';
import { QuestDef } from './quests';

interface LoadoutText {
  name: string;
  subtitle: string;
  description: string;
}

interface SimpleText {
  name: string;
  description: string;
}

const LOADOUT_EN: Record<string, LoadoutText> = {
  vanguard: {
    name: 'VANGUARD',
    subtitle: 'Balanced Kinetic Fighter',
    description: 'High fire rate, short dash cooldown, and piercing kinetic bolts. Ideal for agile kiting.',
  },
  volt: {
    name: 'VOLT RAIDER',
    subtitle: 'Chain Lightning & Blade Specialist',
    description: 'Starts with 1 orbiting plasma blade and chain lightning that shreds dense swarms.',
  },
  bastion: {
    name: 'BASTION',
    subtitle: 'Heavy Explosive Juggernaut',
    description: 'Reinforced hull with twin explosive shells that blast enemy packs apart.',
  },
  phantom: {
    name: 'PHANTOM',
    subtitle: 'High-Speed Kinetic Assassin',
    description: 'Ultra-agile movement, 0.9s dash cooldown, and rapid piercing twin shots.',
  },
  pyro: {
    name: 'EMBER ARTILLERY',
    subtitle: 'Wide-Area Blast Specialist',
    description: 'High-damage shells with a massive 75px blast radius to scorch crowds at once.',
  },
  blade_dancer: {
    name: 'BLADE DANCER',
    subtitle: 'Close-Range Plasma Storm',
    description: 'Surrounded by spinning plasma blades and agile dashes to carve through swarms.',
  },
  railgunner: {
    name: 'RAILGUNNER',
    subtitle: 'Hyper-Piercing Sniper',
    description: 'Fires devastating rail shots that punch straight through entire enemy lines.',
  },
  storm_caller: {
    name: 'STORM CALLER',
    subtitle: 'High-Voltage Arc Master',
    description: 'Unleashes multi-target chain lightning across the arena with every salvo.',
  },
  colossus: {
    name: 'COLOSSUS',
    subtitle: 'Armored Siege Fortress',
    description: 'Enormous health pool and heavy concussive rounds built to endure endless waves.',
  },
  valkyrie: {
    name: 'VALKYRIE',
    subtitle: 'Orbital Strike Interceptor',
    description: 'Fast twin volleys backed by orbiting defense blades and quick tactical dashes.',
  },
  nova_warden: {
    name: 'NOVA WARDEN',
    subtitle: 'Shockwave & Plasma Hybrid',
    description: 'Combines explosive blasts, chain arcs, and orbital blades for total arena control.',
  },
  wave_emperor: {
    name: 'WAVE EMPEROR',
    subtitle: 'Apex Arena Sovereign',
    description: 'Overwhelming multi-shot firepower, chain lightning, and heavy explosive cores.',
  },
  eternal_sovereign: {
    name: 'UNIVERSE SOVEREIGN',
    subtitle: 'Mythic Endgame Titan',
    description: 'The ultimate 1,000,000 ◆ chassis: godlike firepower, orbitals, chains, and blasts.',
  },
};

const LOADOUT_NAMES: Partial<Record<Language, Record<string, string>>> = {
  ru: {
    vanguard: 'АВАНГАРД',
    volt: 'ВОЛЬТ-РЕЙДЕР',
    bastion: 'БАСТИОН',
    phantom: 'ФАНТОМ',
    pyro: 'ПИРО-АРТИЛЛЕРИЯ',
    blade_dancer: 'ТАНЦОР КЛИНКОВ',
    railgunner: 'РЕЛЬСОТРОНЩИК',
    storm_caller: 'ПОВЕЛИТЕЛЬ БУРИ',
    colossus: 'КОЛОСС',
    valkyrie: 'ВАЛЬКИРИЯ',
    nova_warden: 'СТРАЖ НОВЫ',
    wave_emperor: 'ИМПЕРАТОР ВОЛН',
    eternal_sovereign: 'ВЛАДЫКА ВСЕЛЕННОЙ',
  },
  de: {
    vanguard: 'VORHUT',
    volt: 'VOLT-STÜRMER',
    bastion: 'BASTION',
    phantom: 'PHANTOM',
    pyro: 'GLUT-ARTILLERIE',
    blade_dancer: 'KLINGENTÄNZER',
    railgunner: 'RAILGUNNER',
    storm_caller: 'STURMRUFER',
    colossus: 'KOLOSS',
    valkyrie: 'WALKÜRE',
    nova_warden: 'NOVA-WÄCHTER',
    wave_emperor: 'WELLENKAISER',
    eternal_sovereign: 'UNIVERSUMS-HERRSCHER',
  },
  fr: {
    vanguard: 'AVANT-GARDE',
    volt: 'RAIDER VOLT',
    bastion: 'BASTION',
    phantom: 'FANTÔME',
    pyro: 'ARTILLEUR BRAISE',
    blade_dancer: 'DANSEUR DE LAMES',
    railgunner: 'TIREUR RAILGUN',
    storm_caller: 'MAÎTRE D’ORAGE',
    colossus: 'COLOSSE',
    valkyrie: 'VALKYRIE',
    nova_warden: 'GARDIEN NOVA',
    wave_emperor: 'EMPEREUR DES VAGUES',
    eternal_sovereign: 'SOUVERAIN COSMIQUE',
  },
  es: {
    vanguard: 'VANGUARDIA',
    volt: 'ASALTANTE VOLT',
    bastion: 'BASTIÓN',
    phantom: 'FANTASMA',
    pyro: 'ARTILLERO ÍGNEO',
    blade_dancer: 'DANZARÍN DE HOJAS',
    railgunner: 'FRANCOTIRADOR RAIL',
    storm_caller: 'INVOCATORMENTAS',
    colossus: 'COLOSO',
    valkyrie: 'VALQUIRIA',
    nova_warden: 'GUARDIÁN NOVA',
    wave_emperor: 'EMPERADOR DE OLEADAS',
    eternal_sovereign: 'SOBERANO UNIVERSAL',
  },
  zh: {
    vanguard: '先锋',
    volt: '雷电突袭者',
    bastion: '堡垒',
    phantom: '幻影',
    pyro: '烈焰炮手',
    blade_dancer: '剑舞者',
    railgunner: '磁轨狙击手',
    storm_caller: '风暴召唤者',
    colossus: '巨像',
    valkyrie: '女武神',
    nova_warden: '新星守卫',
    wave_emperor: '浪潮帝王',
    eternal_sovereign: '宇宙主宰',
  },
  ja: {
    vanguard: 'ヴァンガード',
    volt: 'ボルトレイダー',
    bastion: 'バスティオン',
    phantom: 'ファントム',
    pyro: 'エンバー砲手',
    blade_dancer: 'ブレイドダンサー',
    railgunner: 'レールガンナー',
    storm_caller: 'ストームコーラー',
    colossus: 'コロッサス',
    valkyrie: 'ヴァルキリー',
    nova_warden: 'ノヴァ・ウォーデン',
    wave_emperor: 'ウェーブエンペラー',
    eternal_sovereign: '宇宙の覇者',
  },
  ko: {
    vanguard: '선봉대',
    volt: '볼트 레이더',
    bastion: '바스티온',
    phantom: '팬텀',
    pyro: '화염 포병',
    blade_dancer: '블레이드 댄서',
    railgunner: '레일거너',
    storm_caller: '스톰 콜러',
    colossus: '콜로서스',
    valkyrie: '발키리',
    nova_warden: '노바 워든',
    wave_emperor: '웨이브 엠페러',
    eternal_sovereign: '우주의 지배자',
  },
  ar: {
    vanguard: 'الطليعة',
    volt: 'مغير الفولت',
    bastion: 'الحصن',
    phantom: 'الشبح',
    pyro: 'مدفعي اللهب',
    blade_dancer: 'راقص النصال',
    railgunner: 'قناص الكهرومغناطيسي',
    storm_caller: 'سيد العاصفة',
    colossus: 'العملاق',
    valkyrie: 'فالكيري',
    nova_warden: 'حارس النوفا',
    wave_emperor: 'إمبراطور الموجات',
    eternal_sovereign: 'سيد الكون',
  },
};

const ARMORY_EN: Record<string, SimpleText> = {
  vitality: { name: 'Reinforced Hull', description: 'Permanently increases starting Max HP on every run.' },
  firepower: { name: 'Core Overclock', description: 'Permanently boosts all weapon and ability damage.' },
  agility: { name: 'Thruster Calibration', description: 'Permanently increases movement speed and reduces dash cooldown.' },
  magnet: { name: 'Vacuum Extractor', description: 'Expands XP and Shard pickup magnet radius.' },
  rerolls: { name: 'Tactical Reroll', description: 'Grants extra card Rerolls during each run.' },
  greed: { name: 'Shard Harvester', description: 'Increases Shards earned from enemies and waves.' },
  rapid_core: { name: 'Rapid-Fire Core', description: 'Permanently increases weapon fire rate.' },
  crit_mastery: { name: 'Critical Mastery', description: 'Increases critical hit chance and critical damage.' },
  pierce_core: { name: 'Armor Piercer', description: 'Projectiles pierce additional enemies.' },
  regen_matrix: { name: 'Regen Matrix', description: 'Passively restores HP every second during combat.' },
  dash_nova: { name: 'Dash Shockwave', description: 'Releases a damaging energy blast whenever you dash.' },
  xp_booster: { name: 'XP Accelerator', description: 'Increases all XP gained so you level up faster.' },
  extra_volley: { name: 'Multi-Barrel Core', description: 'Adds extra projectiles to every weapon salvo.' },
  orbital_guard: { name: 'Orbital Aegis', description: 'Start every run with extra orbiting plasma blades.' },
  homing_ai: { name: 'Homing Guidance AI', description: 'Projectiles curve smoothly toward nearby enemies.' },
  chain_overlord: { name: 'Chain Overlord', description: 'Boosts chain lightning jumps across enemy swarms.' },
  nova_emperor: { name: 'Supernova Core', description: 'Massively expands explosive radius and blast power.' },
  golden_surge: { name: 'Golden Surge', description: 'Multiplies Shard drops from every wave and boss.' },
  apex_protocol: { name: 'Apex Protocol', description: 'Master-tier core: huge HP, damage, and Shard multiplier.' },
  cosmic_ascension: { name: 'Cosmic Ascension', description: 'Legendary core: extreme combat power and 3x Shard boost.' },
  eternal_singularity: { name: 'Eternal Singularity', description: 'Mythic 1,000,000 ◆ core: +1500 HP, 5x Damage, 5x Shards!' },
};

const QUEST_EN: Record<string, { title: string; description: string; skinLabel?: string }> = {
  daily_kills_120: { title: 'Daily Hunter', description: 'Defeat 120 enemies today.' },
  daily_wave_5: { title: 'Wave Breaker', description: 'Reach Wave 5 in a single run today.' },
  daily_boss_1: { title: 'Boss Slayer', description: 'Defeat at least 1 Boss today.' },
  weekly_kills_1000: { title: 'Weekly Rampage', description: 'Defeat 1,000 enemies this week.' },
  weekly_hard_wave_6: { title: 'Hard Mode Champion', description: 'Reach Wave 6 on HARD difficulty this week.' },
  weekly_boss_5: { title: 'Weekly Boss Hunter', description: 'Defeat 5 Bosses this week.' },
  ach_first_run: { title: 'First Blood', description: 'Complete your first run in the arena.' },
  ach_kills_500: { title: 'Swarm Reaper', description: 'Defeat 500 enemies in total.' },
  ach_first_boss: {
    title: 'Warden Hunter',
    description: 'Defeat your first Boss to unlock an exclusive skin.',
    skinLabel: '🏆 Gold Hunter',
  },
  ach_hard_wave_5: {
    title: 'Hardcore Survivor',
    description: 'Reach Wave 5 on HARD mode to unlock an exclusive skin.',
    skinLabel: '💀 Iron Skull',
  },
  ach_wave_10: {
    title: 'Wave 10 Conqueror',
    description: 'Defeat the Wave 10 Mega Boss to unlock the Phoenix skin.',
    skinLabel: '🔥 Phoenix Champ',
  },
  ach_level_20: { title: 'Level Master', description: 'Reach Level 20 in a single run.' },
  ach_collector_10: { title: 'Skin Collector', description: 'Own at least 10 different skins.' },
  ach_boss_10: {
    title: 'Arena Legend',
    description: 'Defeat 10 Bosses in total to unlock the Legend skin.',
    skinLabel: '👑 Arena Legend',
  },
};

const CARD_EN: Record<string, SimpleText> = {
  split_barrel: { name: 'Split Barrel', description: '+1 projectile per shot (slight spread).' },
  overclock_trigger: { name: 'Overclock Trigger', description: '+22% weapon fire rate.' },
  rail_piercer: { name: 'Rail Piercer', description: '+1 pierce and +20% projectile speed.' },
  phase_thrusters: { name: 'Phase Thrusters', description: '+16% move speed and -15% dash cooldown.' },
  deadeye_optics: { name: 'Deadeye Optics', description: '+12% crit chance and +25% crit damage.' },
  seeker_microchips: { name: 'Seeker Microchips', description: 'Bolts gently home in on nearby enemies.' },
  arc_coil: { name: 'Arc Coil', description: 'Shots trigger chain lightning (+2 jumps).' },
  orbit_blades: { name: 'Orbiting Blades', description: '+1 spinning plasma blade around you.' },
  voltaic_dash: { name: 'Voltaic Dash', description: 'Dashing unleashes a shockwave ring.' },
  pulse_reactor: { name: 'Pulse Reactor', description: 'Periodically emits a damaging shock pulse.' },
  flux_magnet: { name: 'Flux Magnet', description: '+45% pickup radius and +15% XP gain.' },
  tungsten_rounds: { name: 'Tungsten Rounds', description: '+28% weapon damage and heavier knockback.' },
  shrapnel_core: { name: 'Shrapnel Core', description: 'Shots explode on hit for area damage.' },
  titan_plating: { name: 'Titan Plating', description: '+35 Max HP and restore 35 HP immediately.' },
  juggernaut_overdrive: { name: 'Juggernaut Core', description: '+20% damage, +25 Max HP, +2 HP/s regen.' },
  inf_power: { name: 'Infinite Power', description: '+18% damage to all weapons and skills.' },
  inf_tempo: { name: 'Infinite Tempo', description: '+14% fire rate and +8% move speed.' },
  inf_greed: { name: 'Infinite Harvest', description: '+25% Shards and +15% XP gained.' },
};

const EFFECT_WORD_MAP: Partial<Record<Language, Array<[string, string]>>> = {
  en: [
    ['Maks. Can', 'Max HP'],
    ['Hasar', 'Damage'],
    ['Hız', 'Speed'],
    ['Menzil', 'Range'],
    ['Yenileme', 'Reroll'],
    ['Kristal', 'Shards'],
    ['Atış Hızı', 'Fire Rate'],
    ['Kritik', 'Crit'],
    ['Delme', 'Pierce'],
    ['Can/sn', 'HP/s'],
    ['Patlama', 'Blast'],
    ['Mermi', 'Shot'],
    ['Bıçak', 'Blade'],
    ['Güdüm', 'Homing'],
    ['Yıldırım', 'Chain'],
    ['Süpernova', 'Supernova'],
    ['KÜRESEL GÜÇ', 'APEX POWER'],
    ['KOZMİK GÜÇ', 'COSMIC POWER'],
    ['EBEDİ GÜÇ', 'ETERNAL POWER'],
    ['Kilitli', 'Locked'],
  ],
  ru: [
    ['Maks. Can', 'Макс. ОЗ'],
    ['Hasar', 'Урон'],
    ['Hız', 'Скорость'],
    ['Menzil', 'Радиус'],
    ['Yenileme', 'Обновл.'],
    ['Kristal', 'Кристаллы'],
    ['Atış Hızı', 'Скоростр.'],
    ['Kritik', 'Крит'],
    ['Delme', 'Пробитие'],
    ['Can/sn', 'ОЗ/с'],
    ['Patlama', 'Взрыв'],
    ['Mermi', 'Снаряд'],
    ['Bıçak', 'Клинок'],
    ['Güdüm', 'Наведение'],
    ['Yıldırım', 'Молния'],
    ['Kilitli', 'Закрыто'],
  ],
  de: [
    ['Maks. Can', 'Max. LP'],
    ['Hasar', 'Schaden'],
    ['Hız', 'Tempo'],
    ['Menzil', 'Reichweite'],
    ['Yenileme', 'Reroll'],
    ['Kristal', 'Kristalle'],
    ['Atış Hızı', 'Feuerrate'],
    ['Kritik', 'Krit'],
    ['Delme', 'Durchschlag'],
    ['Can/sn', 'LP/s'],
    ['Patlama', 'Explosion'],
    ['Mermi', 'Schuss'],
    ['Bıçak', 'Klinge'],
    ['Kilitli', 'Gesperrt'],
  ],
  zh: [
    ['Maks. Can', '最大生命'],
    ['Hasar', '伤害'],
    ['Hız', '移速'],
    ['Menzil', '拾取范围'],
    ['Yenileme', '刷新'],
    ['Kristal', '水晶'],
    ['Atış Hızı', '射速'],
    ['Kritik', '暴击'],
    ['Delme', '穿透'],
    ['Can/sn', '生命/秒'],
    ['Patlama', '爆炸'],
    ['Mermi', '子弹'],
    ['Bıçak', '飞刃'],
    ['Kilitli', '未解锁'],
  ],
  ja: [
    ['Maks. Can', '最大HP'],
    ['Hasar', 'ダメージ'],
    ['Hız', '速度'],
    ['Menzil', '範囲'],
    ['Yenileme', 'リロール'],
    ['Kristal', 'クリスタル'],
    ['Atış Hızı', '連射速度'],
    ['Kritik', 'クリティカル'],
    ['Delme', '貫通'],
    ['Can/sn', 'HP/秒'],
    ['Patlama', '爆発'],
    ['Mermi', '弾数'],
    ['Bıçak', 'ブレード'],
    ['Kilitli', '未開放'],
  ],
  ko: [
    ['Maks. Can', '최대 체력'],
    ['Hasar', '공격력'],
    ['Hız', '이동속도'],
    ['Menzil', '범위'],
    ['Yenileme', '리롤'],
    ['Kristal', '크리스탈'],
    ['Atış Hızı', '공격속도'],
    ['Kritik', '치명타'],
    ['Delme', '관통'],
    ['Can/sn', '체력/초'],
    ['Patlama', '폭발'],
    ['Mermi', '발사체'],
    ['Bıçak', '블레이드'],
    ['Kilitli', '잠김'],
  ],
  ar: [
    ['Maks. Can', 'أقصى صحة'],
    ['Hasar', 'ضرر'],
    ['Hız', 'سرعة'],
    ['Menzil', 'مدى'],
    ['Yenileme', 'تحديث'],
    ['Kristal', 'كريستال'],
    ['Atış Hızı', 'معدل إطلاق'],
    ['Kritik', 'حرج'],
    ['Delme', 'اختراق'],
    ['Can/sn', 'صحة/ث'],
    ['Patlama', 'انفجار'],
    ['Mermi', 'طلقة'],
    ['Bıçak', 'نصل'],
    ['Kilitli', 'مغلق'],
  ],
};

export function localizeLoadout(loadout: LoadoutDef, lang: Language): LoadoutText {
  if (lang === 'tr') {
    return { name: loadout.name, subtitle: loadout.subtitle, description: loadout.description };
  }
  const base = LOADOUT_EN[loadout.id] ?? {
    name: loadout.name,
    subtitle: loadout.subtitle,
    description: loadout.description,
  };
  const localizedName = LOADOUT_NAMES[lang]?.[loadout.id];
  return {
    name: localizedName ?? base.name,
    subtitle: base.subtitle,
    description: base.description,
  };
}

export function localizeArmoryUpgrade(def: ArmoryUpgradeDef, lang: Language): SimpleText {
  if (lang === 'tr') return { name: def.name, description: def.description };
  return ARMORY_EN[def.id] ?? { name: def.name, description: def.description };
}

export function localizeEffectText(raw: string, lang: Language): string {
  if (lang === 'tr') return raw;
  const pairs = EFFECT_WORD_MAP[lang] ?? EFFECT_WORD_MAP.en!;
  let out = raw;
  for (const [trWord, targetWord] of pairs) {
    out = out.split(trWord).join(targetWord);
  }
  // Fallback remaining Turkish tokens to English if using another language
  if (lang !== 'en') {
    for (const [trWord, enWord] of EFFECT_WORD_MAP.en!) {
      out = out.split(trWord).join(enWord);
    }
  }
  return out;
}

export function localizeQuest(q: QuestDef, lang: Language): { title: string; description: string; skinLabel?: string } {
  if (lang === 'tr') {
    return { title: q.title, description: q.description, skinLabel: q.rewardSkinLabel };
  }
  const en = QUEST_EN[q.id];
  if (!en) return { title: q.title, description: q.description, skinLabel: q.rewardSkinLabel };
  return en;
}

export function localizeCard(card: UpgradeCardDef, lang: Language): SimpleText {
  if (lang === 'tr') return { name: card.name, description: card.description };
  return CARD_EN[card.id] ?? { name: card.name, description: card.description };
}
