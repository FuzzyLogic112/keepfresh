export type CategoryId = string;

export type CategoryColorId =
  | 'blue'
  | 'teal'
  | 'green'
  | 'orange'
  | 'red'
  | 'purple'
  | 'pink'
  | 'slate';

export type CategoryIconId =
  | 'credit-card'
  | 'pill'
  | 'refrigerator'
  | 'file-badge'
  | 'sparkles'
  | 'car'
  | 'paw'
  | 'home'
  | 'droplets'
  | 'ticket'
  | 'shield'
  | 'package';

export type CurrencyCode = 'CNY' | 'USD' | 'HKD' | 'EUR' | 'JPY';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly' | 'custom';

export type ShelfLifeUnit = 'days' | 'months' | 'years';

export type ItemStatus = 'active' | 'archived';

export type UrgencyLevel = 'overdue' | 'urgent' | 'soon' | 'healthy' | 'archived';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  icon: CategoryIconId;
  color: CategoryColorId;
  description?: string;
  defaultRemindDays: number[];
  doneActionLabel: string;
  isBuiltin?: boolean;
}

export interface ReminderItem {
  id: string;
  name: string;
  category: CategoryId;
  /** Local calendar date in YYYY-MM-DD format (pure Gregorian, immune to TZ spoof). */
  expiryDate: string;
  /** Optional production / opened date in YYYY-MM-DD for reference. */
  productionDate?: string;
  /** Days before expiryDate to trigger calendar reminders, e.g. [7, 3, 0]. */
  remindDaysBefore: number[];
  /** Preferred local calendar alarm time in HH:mm (default '09:00'). */
  remindTime?: string;
  status: ItemStatus;
  notes?: string;
  /** Custom user tags, e.g. ['客厅', '家人共用', '微信扣费']. */
  tags?: string[];
  /** Optional shelf life or cycle span in days for radial progress ring. */
  spanDays?: number;
  /** Universal optional cost & recurring cycle (works for ANY category). */
  price?: number;
  currency?: CurrencyCode;
  cycle?: BillingCycle;
  customCycleDays?: number;
  autoRenew?: boolean;
  createdAt: string;
  updatedAt: string;
  sortOrder?: number;
  isDemo?: boolean;
}

export interface QuickTemplate {
  id: string;
  name: string;
  category: CategoryId;
  defaultDaysFromNow: number;
  remindDaysBefore: number[];
  remindTime?: string;
  notes?: string;
  tags?: string[];
  price?: number;
  currency?: CurrencyCode;
  cycle?: BillingCycle;
  customCycleDays?: number;
  autoRenew?: boolean;
  isCustom?: boolean;
}

export interface BackupPayloadV2 {
  app: 'keepfresh';
  version: 2;
  exportedAt: string;
  items: ReminderItem[];
  customCategories: CategoryMeta[];
  customTemplates: QuickTemplate[];
}

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  /** Reference exchange rate to CNY for unified monthly spend overview. */
  rateToCny: number;
}

export const CURRENCY_LIST: CurrencyMeta[] = [
  { code: 'CNY', symbol: '¥', label: '人民币 CNY', rateToCny: 1 },
  { code: 'USD', symbol: '$', label: '美元 USD', rateToCny: 7.25 },
  { code: 'HKD', symbol: 'HK$', label: '港币 HKD', rateToCny: 0.93 },
  { code: 'EUR', symbol: '€', label: '欧元 EUR', rateToCny: 7.85 },
  { code: 'JPY', symbol: 'JP¥', label: '日元 JPY', rateToCny: 0.048 },
];

export const CURRENCY_MAP: Record<CurrencyCode, CurrencyMeta> = CURRENCY_LIST.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CurrencyCode, CurrencyMeta>,
);

export const APPLE_COLOR_PALETTE: Record<
  CategoryColorId,
  { label: string; solid: string; softLight: string; softDark: string }
> = {
  blue: {
    label: '海蓝',
    solid: '#0071E3',
    softLight: 'rgba(0, 113, 227, 0.11)',
    softDark: 'rgba(10, 132, 255, 0.18)',
  },
  teal: {
    label: '青松',
    solid: '#0D9488',
    softLight: 'rgba(13, 148, 136, 0.11)',
    softDark: 'rgba(45, 212, 191, 0.16)',
  },
  green: {
    label: '翡翠',
    solid: '#28A745',
    softLight: 'rgba(52, 199, 89, 0.12)',
    softDark: 'rgba(48, 209, 88, 0.16)',
  },
  orange: {
    label: '琥珀',
    solid: '#F59E0B',
    softLight: 'rgba(255, 149, 0, 0.12)',
    softDark: 'rgba(255, 159, 10, 0.17)',
  },
  red: {
    label: '朱砂',
    solid: '#FF3B30',
    softLight: 'rgba(255, 59, 48, 0.11)',
    softDark: 'rgba(255, 69, 58, 0.17)',
  },
  purple: {
    label: '丁香',
    solid: '#8B5CF6',
    softLight: 'rgba(139, 92, 246, 0.11)',
    softDark: 'rgba(167, 139, 250, 0.17)',
  },
  pink: {
    label: '珊瑚',
    solid: '#FF2D55',
    softLight: 'rgba(255, 45, 85, 0.10)',
    softDark: 'rgba(255, 55, 95, 0.16)',
  },
  slate: {
    label: '石墨',
    solid: '#636366',
    softLight: 'rgba(99, 99, 102, 0.12)',
    softDark: 'rgba(142, 142, 147, 0.18)',
  },
};

export const BUILTIN_CATEGORIES: CategoryMeta[] = [
  {
    id: 'subscription',
    label: '会员续费',
    shortLabel: '会员',
    icon: 'credit-card',
    color: 'blue',
    description: 'AI、视频、音乐、云盘、宽带与自动扣费',
    defaultRemindDays: [7, 3, 1],
    doneActionLabel: '已停用',
    isBuiltin: true,
  },
  {
    id: 'medicine',
    label: '药箱药品',
    shortLabel: '药箱',
    icon: 'pill',
    color: 'red',
    description: '感冒药、退烧药、滴眼液、外用药与常备药',
    defaultRemindDays: [30, 7, 0],
    doneActionLabel: '已用完',
    isBuiltin: true,
  },
  {
    id: 'fridge',
    label: '冰箱食材',
    shortLabel: '冰箱',
    icon: 'refrigerator',
    color: 'green',
    description: '牛奶、鸡蛋、酸奶、酱料、冻品与开封食品',
    defaultRemindDays: [3, 1, 0],
    doneActionLabel: '已吃完',
    isBuiltin: true,
  },
  {
    id: 'document',
    label: '证件保修',
    shortLabel: '证件',
    icon: 'file-badge',
    color: 'purple',
    description: '身份证、驾照、护照、体检、车险与家电保修',
    defaultRemindDays: [30, 7, 1],
    doneActionLabel: '已办理',
    isBuiltin: true,
  },
];

export const CATEGORY_LIST = BUILTIN_CATEGORIES;

export const CATEGORY_MAP: Record<string, CategoryMeta> = BUILTIN_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, CategoryMeta>,
);

export function buildCategoryMap(categories: CategoryMeta[]): Record<string, CategoryMeta> {
  const map: Record<string, CategoryMeta> = {};
  for (const cat of categories) {
    map[cat.id] = cat;
  }
  return map;
}

export function getCategoryMeta(
  categoryId: string,
  categoryMap: Record<string, CategoryMeta> = CATEGORY_MAP,
): CategoryMeta {
  return (
    categoryMap[categoryId] ?? {
      id: categoryId,
      label: categoryId,
      shortLabel: categoryId.slice(0, 4),
      icon: 'package',
      color: 'slate',
      defaultRemindDays: [7, 3, 0],
      doneActionLabel: '已完成',
    }
  );
}
