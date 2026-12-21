export type CategoryId = 'subscription' | 'medicine' | 'fridge' | 'document';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly' | 'custom';

export type ItemStatus = 'active' | 'archived';

export type UrgencyLevel = 'overdue' | 'urgent' | 'soon' | 'healthy' | 'archived';

export interface ReminderItem {
  id: string;
  name: string;
  category: CategoryId;
  /** Local calendar date in YYYY-MM-DD format (no UTC timezone shift). */
  expiryDate: string;
  /** Days before expiryDate to trigger calendar reminders, e.g. [7, 3, 0]. */
  remindDaysBefore: number[];
  status: ItemStatus;
  notes?: string;
  /** Optional shelf life or billing span in days for progress bar ratio. */
  spanDays?: number;
  /** Subscription-specific fields */
  price?: number;
  cycle?: BillingCycle;
  customCycleDays?: number;
  autoRenew?: boolean;
  createdAt: string;
  updatedAt: string;
  /** Optional manual display order persisted for drag-and-drop sorting. */
  sortOrder?: number;
  isDemo?: boolean;
}

export interface QuickTemplate {
  id: string;
  name: string;
  category: CategoryId;
  defaultDaysFromNow: number;
  remindDaysBefore: number[];
  notes?: string;
  price?: number;
  cycle?: BillingCycle;
  customCycleDays?: number;
  autoRenew?: boolean;
}

export interface BackupPayload {
  app: 'keepfresh';
  version: 1;
  exportedAt: string;
  items: ReminderItem[];
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  defaultRemindDays: number[];
  doneActionLabel: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'subscription',
    label: '会员续费',
    shortLabel: '会员',
    description: 'AI、视频、音乐、云盘、宽带与自动扣费',
    defaultRemindDays: [7, 3, 1],
    doneActionLabel: '已停用',
  },
  {
    id: 'medicine',
    label: '药箱药品',
    shortLabel: '药箱',
    description: '感冒药、退烧药、滴眼液、外用药与常备药',
    defaultRemindDays: [30, 7, 0],
    doneActionLabel: '已用完',
  },
  {
    id: 'fridge',
    label: '冰箱食材',
    shortLabel: '冰箱',
    description: '牛奶、鸡蛋、酸奶、酱料、冻品与开封食品',
    defaultRemindDays: [3, 1, 0],
    doneActionLabel: '已吃完',
  },
  {
    id: 'document',
    label: '证件保修',
    shortLabel: '证件',
    description: '身份证、驾照、护照、体检、车险与家电保修',
    defaultRemindDays: [30, 7, 1],
    doneActionLabel: '已办理',
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORY_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>,
);
