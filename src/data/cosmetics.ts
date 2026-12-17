import { FlagPattern, SkinDef, SkinId, SkinPattern } from '../types/game';

export const REMOVE_ADS_PRODUCT = {
  productId: 'remove_ads_forever',
  name: 'REKLAMLARI KALDIR (VIP)',
  priceTry: '₺79,99',
  description:
    'Tüm banner reklamları kalıcı olarak kaldırır ve oyun sonu 2x Kristal bonusunu reklam izlemeden tek tıkla almanı sağlar.',
};

export const ALL_SKINS_VIP_PRODUCT = {
  productId: 'ultra_vip_all_skins',
  name: '👑 ULTRA VIP — TÜM KOSTÜMLER',
  priceTry: '₺1.000 / $20',
  description:
    'Oyundaki TÜM kostümleri (GTA 6, 30 Ülke Bayrağı, 200+ Efsanevi & Prizma) anında açar + tüm reklamları kalıcı kaldırır!',
};

function makeSwatch(body: string, accent: string, pattern?: SkinPattern, rainbow?: boolean): string {
  if (rainbow) {
    return 'background: conic-gradient(#ef4444, #fbbf24, #4ade80, #38bdf8, #c084fc, #ef4444);';
  }
  switch (pattern) {
    case 'ring':
      return `background: radial-gradient(circle, ${accent} 0 28%, ${body} 29% 56%, ${accent} 57% 72%, ${body} 73%);`;
    case 'split':
      return `background: linear-gradient(135deg, ${body} 0 50%, ${accent} 50% 100%);`;
    case 'stripes':
      return `background: repeating-linear-gradient(45deg, ${body} 0 5px, ${accent} 5px 9px);`;
    case 'checker':
      return `background: conic-gradient(${body} 90deg, ${accent} 90deg 180deg, ${body} 180deg 270deg, ${accent} 270deg);`;
    case 'spiral':
    case 'plasma':
      return `background: conic-gradient(${body}, ${accent}, ${body}, ${accent}, ${body});`;
    case 'target':
      return `background: radial-gradient(circle, ${accent} 0 20%, ${body} 21% 45%, ${accent} 46% 56%, ${body} 57%);`;
    case 'eye':
      return `background: radial-gradient(circle, #0f172a 0 22%, ${accent} 23% 48%, ${body} 49%);`;
    default:
      return `background: radial-gradient(circle at 35% 35%, ${accent}, ${body});`;
  }
}

// ==================== 1. ÜLKE BAYRAKLARI (30 ÜLKE — TAMAMI ÜCRETLİ) ====================
const COUNTRY_SKINS: SkinDef[] = [
  {
    id: 'flag_tr',
    category: 'country',
    name: '🇹🇷 Türkiye',
    subtitle: 'Ay-Yıldızlı Al Bayrak',
    bodyColor: '#e30a17',
    accentColor: '#ffffff',
    trailColor: '#ef4444',
    projectileColor: '#ff4d57',
    flagPattern: 'tr',
    swatchCss: 'background: radial-gradient(circle at 42% 50%, #ffffff 0 24%, #e30a17 25%);',
    priceTry: '₺24,99',
    productId: 'skin_flag_tr',
    bonusHp: 70,
    bonusDamagePct: 24,
  },
  {
    id: 'flag_az',
    category: 'country',
    name: '🇦🇿 Azerbaycan',
    subtitle: 'Üç Renkli Ay-Yıldız',
    bodyColor: '#ef3340',
    accentColor: '#ffffff',
    trailColor: '#00b5e2',
    projectileColor: '#00b5e2',
    flagPattern: 'az',
    swatchCss: 'background: linear-gradient(180deg, #00b5e2 0 33%, #ef3340 33% 66%, #509e2f 66% 100%);',
    priceTry: '₺24,99',
    productId: 'skin_flag_az',
    bonusHp: 70,
    bonusDamagePct: 24,
  },
  {
    id: 'flag_de',
    category: 'country',
    name: '🇩🇪 Almanya',
    subtitle: 'Siyah · Kırmızı · Altın',
    bodyColor: '#dd0000',
    accentColor: '#ffce00',
    trailColor: '#ffce00',
    projectileColor: '#ffce00',
    flagPattern: 'de',
    swatchCss: 'background: linear-gradient(180deg, #111827 0 33%, #dd0000 33% 66%, #ffce00 66% 100%);',
    priceTry: '₺24,99',
    productId: 'skin_flag_de',
    bonusHp: 70,
    bonusDamagePct: 24,
  },
  {
    id: 'flag_jp',
    category: 'country',
    name: '🇯🇵 Japonya',
    subtitle: 'Doğan Güneş',
    bodyColor: '#ffffff',
    accentColor: '#bc002d',
    trailColor: '#ef4444',
    projectileColor: '#fb7185',
    flagPattern: 'jp',
    swatchCss: 'background: radial-gradient(circle, #bc002d 0 38%, #ffffff 39%);',
    priceTry: '₺29,99',
    productId: 'skin_flag_jp',
    bonusHp: 75,
    bonusDamagePct: 25,
  },
  {
    id: 'flag_br',
    category: 'country',
    name: '🇧🇷 Brezilya',
    subtitle: 'Yeşil · Altın · Gökyüzü',
    bodyColor: '#009c3b',
    accentColor: '#ffdf00',
    trailColor: '#ffdf00',
    projectileColor: '#4ade80',
    flagPattern: 'br',
    swatchCss: 'background: radial-gradient(circle, #002776 0 24%, #ffdf00 25% 48%, #009c3b 49%);',
    priceTry: '₺24,99',
    productId: 'skin_flag_br',
    bonusHp: 65,
    bonusDamagePct: 22,
  },
  {
    id: 'flag_us',
    category: 'country',
    name: '🇺🇸 ABD',
    subtitle: 'Yıldızlar ve Şeritler',
    bodyColor: '#b22234',
    accentColor: '#ffffff',
    trailColor: '#3b82f6',
    projectileColor: '#60a5fa',
    flagPattern: 'us',
    swatchCss: 'background: linear-gradient(180deg, #3c3b6e 0 46%, #b22234 46% 64%, #ffffff 64% 82%, #b22234 82%);',
    priceTry: '₺29,99',
    productId: 'skin_flag_us',
    bonusHp: 75,
    bonusDamagePct: 25,
  },
  {
    id: 'flag_gb',
    category: 'country',
    name: '🇬🇧 Birleşik Krallık',
    subtitle: 'Union Jack',
    bodyColor: '#012169',
    accentColor: '#c8102e',
    trailColor: '#c8102e',
    projectileColor: '#f87171',
    flagPattern: 'gb',
    swatchCss:
      'background: linear-gradient(90deg, transparent 42%, #c8102e 42% 58%, transparent 58%), linear-gradient(180deg, transparent 42%, #c8102e 42% 58%, transparent 58%), #012169;',
    priceTry: '₺29,99',
    productId: 'skin_flag_gb',
    bonusHp: 75,
    bonusDamagePct: 25,
  },
  {
    id: 'flag_kr',
    category: 'country',
    name: '🇰🇷 Güney Kore',
    subtitle: 'Taegeukgi',
    bodyColor: '#ffffff',
    accentColor: '#cd2e3a',
    trailColor: '#0047a0',
    projectileColor: '#60a5fa',
    flagPattern: 'kr',
    swatchCss: 'background: linear-gradient(180deg, #cd2e3a 0 50%, #0047a0 50% 100%);',
    priceTry: '₺34,99',
    productId: 'skin_flag_kr',
    bonusHp: 85,
    bonusDamagePct: 28,
  },
];

// Ek 22 Ülke Bayrağı (yatay/dikey şeritli — bir kısmı Mavi Taş, bir kısmı ₺)
const EXTRA_COUNTRIES: Array<{
  id: string;
  name: string;
  colors: string[];
  pattern: FlagPattern;
  blueCost?: number;
  priceTry?: string;
}> = [
  { id: 'flag_fr', name: '🇫🇷 Fransa', colors: ['#0055a4', '#ffffff', '#ef4135'], pattern: 'tricolor_v', blueCost: 30 },
  { id: 'flag_it', name: '🇮🇹 İtalya', colors: ['#009246', '#ffffff', '#ce2b37'], pattern: 'tricolor_v', blueCost: 30 },
  { id: 'flag_es', name: '🇪🇸 İspanya', colors: ['#aa151b', '#f1bf00', '#aa151b'], pattern: 'tricolor_h', blueCost: 35 },
  { id: 'flag_nl', name: '🇳🇱 Hollanda', colors: ['#ae1c28', '#ffffff', '#21468b'], pattern: 'tricolor_h', blueCost: 35 },
  { id: 'flag_ua', name: '🇺🇦 Ukrayna', colors: ['#0057b7', '#ffd700'], pattern: 'bicolor_h', blueCost: 30 },
  { id: 'flag_pl', name: '🇵🇱 Polonya', colors: ['#ffffff', '#dc143c'], pattern: 'bicolor_h', blueCost: 30 },
  { id: 'flag_ar', name: '🇦🇷 Arjantin', colors: ['#74acdf', '#ffffff', '#74acdf'], pattern: 'tricolor_h', priceTry: '₺24,99' },
  { id: 'flag_mx', name: '🇲🇽 Meksika', colors: ['#006847', '#ffffff', '#ce1126'], pattern: 'tricolor_v', priceTry: '₺24,99' },
  { id: 'flag_ca', name: '🇨🇦 Kanada', colors: ['#ff0000', '#ffffff', '#ff0000'], pattern: 'tricolor_v', priceTry: '₺24,99' },
  { id: 'flag_pt', name: '🇵🇹 Portekiz', colors: ['#006600', '#ff0000', '#ff0000'], pattern: 'tricolor_v', blueCost: 40 },
  { id: 'flag_be', name: '🇧🇪 Belçika', colors: ['#111827', '#fdda24', '#ef3340'], pattern: 'tricolor_v', blueCost: 35 },
  { id: 'flag_at', name: '🇦🇹 Avusturya', colors: ['#ed2939', '#ffffff', '#ed2939'], pattern: 'tricolor_h', blueCost: 35 },
  { id: 'flag_ie', name: '🇮🇪 İrlanda', colors: ['#169b62', '#ffffff', '#ff883e'], pattern: 'tricolor_v', blueCost: 35 },
  { id: 'flag_co', name: '🇨🇴 Kolombiya', colors: ['#fcd116', '#003893', '#ce1126'], pattern: 'tricolor_h', priceTry: '₺19,99' },
  { id: 'flag_ro', name: '🇷🇴 Romanya', colors: ['#002b7f', '#fcd116', '#ce1126'], pattern: 'tricolor_v', blueCost: 35 },
  { id: 'flag_hu', name: '🇭🇺 Macaristan', colors: ['#ce2939', '#ffffff', '#477050'], pattern: 'tricolor_h', blueCost: 35 },
  { id: 'flag_bg', name: '🇧🇬 Bulgaristan', colors: ['#ffffff', '#00966e', '#d62612'], pattern: 'tricolor_h', blueCost: 35 },
  { id: 'flag_se', name: '🇸🇪 İsveç', colors: ['#006aa7', '#fecc00', '#006aa7'], pattern: 'tricolor_h', priceTry: '₺24,99' },
  { id: 'flag_no', name: '🇳🇴 Norveç', colors: ['#ba0c2f', '#00205b', '#ba0c2f'], pattern: 'tricolor_h', priceTry: '₺24,99' },
  { id: 'flag_fi', name: '🇫🇮 Finlandiya', colors: ['#ffffff', '#003580', '#ffffff'], pattern: 'tricolor_h', blueCost: 40 },
  { id: 'flag_ch', name: '🇨🇭 İsviçre', colors: ['#ff0000', '#ffffff', '#ff0000'], pattern: 'tricolor_v', priceTry: '₺29,99' },
  { id: 'flag_ng', name: '🇳🇬 Nijerya', colors: ['#008751', '#ffffff', '#008751'], pattern: 'tricolor_v', blueCost: 35 },
];

for (const c of EXTRA_COUNTRIES) {
  const dir = c.pattern === 'tricolor_v' ? '90deg' : '180deg';
  const swatch =
    c.colors.length === 2
      ? `background: linear-gradient(${dir}, ${c.colors[0]} 0 50%, ${c.colors[1]} 50% 100%);`
      : `background: linear-gradient(${dir}, ${c.colors[0]} 0 33%, ${c.colors[1]} 33% 66%, ${c.colors[2]} 66% 100%);`;
  const priceTry = c.priceTry ?? '₺19,99';
  COUNTRY_SKINS.push({
    id: c.id,
    category: 'country',
    name: c.name,
    subtitle: 'Ülke Bayrağı Skini',
    bodyColor: c.colors[0],
    accentColor: c.colors[1],
    trailColor: c.colors[0],
    projectileColor: c.colors[c.colors.length - 1],
    flagPattern: c.pattern,
    flagColors: c.colors,
    swatchCss: swatch,
    priceTry,
    productId: `skin_${c.id}`,
    bonusHp: 65,
    bonusDamagePct: 22,
  });
}

// ==================== 2. 100+ ÜCRETSİZ (BELEŞ) & MAVİ TAŞ SKİNLERİ ====================
const FREE_AND_BASIC_SKINS: SkinDef[] = [
  {
    id: 'classic',
    category: 'free',
    name: 'Klasik Çekirdek',
    subtitle: 'Varsayılan Donanım Rengi',
    bodyColor: '',
    accentColor: '',
    trailColor: '',
    projectileColor: '',
    isFree: true,
    blueStoneCost: 0,
    bonusHp: 0,
    bonusDamagePct: 0,
  },
];

const FREE_PALETTES: Array<[string, string, string]> = [
  ['Yakut', '#ef4444', '#fecaca'],
  ['Safir', '#3b82f6', '#bfdbfe'],
  ['Zümrüt', '#22c55e', '#bbf7d0'],
  ['Güneş', '#eab308', '#fef08a'],
  ['Ametist', '#a855f7', '#e9d5ff'],
  ['Turkuaz', '#06b6d4', '#cffafe'],
  ['Mercan', '#f97316', '#fed7aa'],
  ['Pembe', '#ec4899', '#fbcfe8'],
  ['Kireç', '#84cc16', '#ecfccb'],
  ['Buz', '#38bdf8', '#e0f2fe'],
  ['Kar', '#f8fafc', '#94a3b8'],
  ['Obsidyen', '#334155', '#38bdf8'],
  ['Vişne', '#be123c', '#fda4af'],
  ['İndigo', '#6366f1', '#c7d2fe'],
  ['Kehribar', '#d97706', '#fde68a'],
  ['Nane', '#10b981', '#a7f3d0'],
  ['Lavanta', '#c084fc', '#f3e8ff'],
  ['Deniz', '#0284c7', '#7dd3fc'],
  ['Alev', '#dc2626', '#fbbf24'],
  ['Zehir', '#65a30d', '#bef264'],
];

const FREE_PATTERNS: Array<{ pat: SkinPattern; label: string; cost: number }> = [
  { pat: 'solid', label: 'Çekirdek', cost: 10 }, // İlk 9 renk ücretsiz (Klasik ile toplam 10 ücretsiz), kalanlar Mavi Taş
  { pat: 'ring', label: 'Halka', cost: 12 }, // Mavi Taş halka
  { pat: 'split', label: 'İkili', cost: 14 }, // Mavi Taş ikili bölünmüş
  { pat: 'stripes', label: 'Şeritli', cost: 18 }, // Mavi Taş şeritli
  { pat: 'star', label: 'Yıldız', cost: 22 }, // Mavi Taş yıldızlı
];

for (const fp of FREE_PATTERNS) {
  for (let i = 0; i < FREE_PALETTES.length; i++) {
    const [colorName, body, accent] = FREE_PALETTES[i];
    const isFree = fp.pat === 'solid' && i < 9;
    FREE_AND_BASIC_SKINS.push({
      id: `free_${fp.pat}_${i}`,
      category: isFree ? 'free' : 'basic',
      name: `${colorName} ${fp.label}`,
      subtitle: isFree ? 'Ücretsiz Koleksiyon Skini' : 'Mavi Taş Özel Desen',
      bodyColor: body,
      accentColor: accent,
      trailColor: body,
      projectileColor: accent,
      pattern: fp.pat,
      swatchCss: makeSwatch(body, accent, fp.pat),
      isFree,
      blueStoneCost: isFree ? 0 : fp.cost,
      bonusHp: isFree ? 15 : 30,
      bonusDamagePct: isFree ? 6 : 12,
    });
  }
}

// ==================== 3. 200+ ÜCRETLİ MAĞAZA SKİNİ (ÖZEL SERİ + 10 TEMA x 20 DESEN) ====================
const PAID_SKINS: SkinDef[] = [
  {
    id: 'paid_gta6_vice',
    category: 'paid',
    name: '🌴 GTA 6 · Vice Neon',
    subtitle: 'Leonida Gün Batımı Özel Seri',
    bodyColor: '#ff2e97',
    accentColor: '#00f0ff',
    trailColor: '#ff8c42',
    projectileColor: '#ff4fd8',
    pattern: 'plasma',
    swatchCss:
      'background: linear-gradient(135deg, #ff2e97 0%, #ff8c42 42%, #fde047 62%, #00f0ff 100%);',
    priceTry: '₺99,99',
    productId: 'iap_paid_gta6_vice',
    bonusHp: 195,
    bonusDamagePct: 55,
  },
];

const PAID_THEMES: Array<{
  key: string;
  prefix: string;
  subtitle: string;
  pattern: SkinPattern;
  priceTry: string;
  rainbow?: boolean;
  hp: number;
  dmg: number;
}> = [
  { key: 'cyber', prefix: 'Siber Göz', subtitle: 'Siberpunk Serisi', pattern: 'eye', priceTry: '₺14,99', hp: 50, dmg: 18 },
  { key: 'emoji', prefix: 'Neon Gülüş', subtitle: 'Eğlence Serisi', pattern: 'smile', priceTry: '₺19,99', hp: 60, dmg: 20 },
  { key: 'sniper', prefix: 'Nişancı', subtitle: 'Taktik Dürbün Serisi', pattern: 'target', priceTry: '₺24,99', hp: 70, dmg: 24 },
  { key: 'hex', prefix: 'Petek Zırh', subtitle: 'Mecha Zırh Serisi', pattern: 'hex', priceTry: '₺29,99', hp: 85, dmg: 26 },
  { key: 'check', prefix: 'Karbon', subtitle: 'Yarış Dama Serisi', pattern: 'checker', priceTry: '₺29,99', hp: 85, dmg: 28 },
  { key: 'galaxy', prefix: 'Galaksi', subtitle: 'Kozmik Girdap Serisi', pattern: 'spiral', priceTry: '₺39,99', hp: 105, dmg: 32 },
  { key: 'core', prefix: 'Reaktör', subtitle: 'Nükleer Çekirdek Serisi', pattern: 'core', priceTry: '₺44,99', hp: 120, dmg: 36 },
  { key: 'plasma', prefix: 'Plazma Lordu', subtitle: 'Animasyonlu Enerji Serisi', pattern: 'plasma', priceTry: '₺59,99', hp: 145, dmg: 42 },
  { key: 'royal', prefix: 'Kraliyet', subtitle: 'İmparatorluk Yıldız Serisi', pattern: 'star', priceTry: '₺79,99', hp: 170, dmg: 50 },
  { key: 'prism', prefix: 'Prizma Tanrısı', subtitle: 'Efsanevi Gökkuşağı Serisi', pattern: 'plasma', priceTry: '₺129,99', rainbow: true, hp: 220, dmg: 65 },
];

const PAID_VARIANTS: Array<[string, string, string]> = [
  ['Alfa', '#ef4444', '#fde047'],
  ['Omega', '#38bdf8', '#f472b6'],
  ['Valkür', '#ec4899', '#fef08a'],
  ['Titan', '#f97316', '#e0f2fe'],
  ['Hiçlik', '#7c3aed', '#38bdf8'],
  ['Kıyamet', '#dc2626', '#fb923c'],
  ['Buzul', '#0ea5e9', '#ffffff'],
  ['Asit', '#84cc16', '#22d3ee'],
  ['Altın', '#fbbf24', '#ffffff'],
  ['Gölge', '#1e293b', '#c084fc'],
  ['Kızıl Ay', '#be123c', '#fda4af'],
  ['Zümrüt', '#10b981', '#fef08a'],
  ['Kuasar', '#6366f1', '#2dd4bf'],
  ['Süpernova', '#f59e0b', '#f43f5e'],
  ['Fırtına', '#2563eb', '#a5f3fc'],
  ['Samuray', '#e11d48', '#f8fafc'],
  ['Ejderha', '#16a34a', '#fbbf24'],
  ['Kobra', '#65a30d', '#facc15'],
  ['Anka', '#ea580c', '#fef9c3'],
  ['Kozmik', '#9333ea', '#f472b6'],
];

for (const theme of PAID_THEMES) {
  for (let i = 0; i < PAID_VARIANTS.length; i++) {
    const [vName, body, accent] = PAID_VARIANTS[i];
    const id = `paid_${theme.key}_${i}`;
    PAID_SKINS.push({
      id,
      category: 'paid',
      name: `${theme.prefix} · ${vName}`,
      subtitle: theme.subtitle,
      bodyColor: body,
      accentColor: accent,
      trailColor: accent,
      projectileColor: body,
      pattern: theme.pattern,
      isRainbow: theme.rainbow,
      swatchCss: makeSwatch(body, accent, theme.pattern, theme.rainbow),
      priceTry: theme.priceTry,
      productId: `iap_${id}`,
      bonusHp: theme.hp,
      bonusDamagePct: theme.dmg,
    });
  }
}

// ==================== 4. BAŞARIMLA AÇILAN ÖZEL KOSTÜMLER (4 ADET) ====================
const UNLOCKABLE_SKINS: SkinDef[] = [
  {
    id: 'unlock_gold_hunter',
    category: 'unlockable',
    name: '🏆 Altın Avcı',
    subtitle: 'Başarım Ödülü · İlk Boss Zaferi',
    bodyColor: '#f59e0b',
    accentColor: '#fef08a',
    trailColor: '#fbbf24',
    projectileColor: '#fde047',
    pattern: 'star',
    swatchCss: makeSwatch('#f59e0b', '#fef08a', 'star'),
    unlockRequirement: 'Başarım: Muhafız Avcısı (1 Boss yen)',
    bonusHp: 60,
    bonusDamagePct: 20,
  },
  {
    id: 'unlock_iron_skull',
    category: 'unlockable',
    name: '💀 Demir Kafatası',
    subtitle: 'Başarım Ödülü · Zor Mod Hayatta Kalan',
    bodyColor: '#475569',
    accentColor: '#f87171',
    trailColor: '#ef4444',
    projectileColor: '#fca5a5',
    pattern: 'hex',
    swatchCss: makeSwatch('#475569', '#f87171', 'hex'),
    unlockRequirement: 'Başarım: Zorlu Hayatta Kalan (Zor mod Dalga 5)',
    bonusHp: 90,
    bonusDamagePct: 28,
  },
  {
    id: 'unlock_phoenix_champ',
    category: 'unlockable',
    name: '🔥 Anka Şampiyonu',
    subtitle: 'Başarım Ödülü · Dalga 10 Fatihi',
    bodyColor: '#ea580c',
    accentColor: '#fde047',
    trailColor: '#fb923c',
    projectileColor: '#facc15',
    pattern: 'plasma',
    swatchCss: 'background: linear-gradient(135deg, #dc2626 0%, #f97316 50%, #fde047 100%);',
    unlockRequirement: 'Başarım: Dalga 10 Fatihi (Mega Boss yen)',
    bonusHp: 120,
    bonusDamagePct: 35,
  },
  {
    id: 'unlock_arena_legend',
    category: 'unlockable',
    name: '👑 Arena Efsanesi',
    subtitle: 'Başarım Ödülü · 10 Boss Katili',
    bodyColor: '#a855f7',
    accentColor: '#38bdf8',
    trailColor: '#c084fc',
    projectileColor: '#38bdf8',
    pattern: 'plasma',
    isRainbow: true,
    swatchCss: 'background: conic-gradient(#fbbf24, #f43f5e, #a855f7, #38bdf8, #4ade80, #fbbf24);',
    unlockRequirement: 'Başarım: Arena Efsanesi (Toplam 10 Boss yen)',
    bonusHp: 180,
    bonusDamagePct: 50,
  },
];

export const SKINS: SkinDef[] = [...FREE_AND_BASIC_SKINS, ...UNLOCKABLE_SKINS, ...COUNTRY_SKINS, ...PAID_SKINS];

const SKIN_MAP = new Map<string, SkinDef>(SKINS.map((s) => [s.id, s]));

export function getSkinById(id: SkinId): SkinDef {
  return SKIN_MAP.get(id) ?? SKINS[0];
}
