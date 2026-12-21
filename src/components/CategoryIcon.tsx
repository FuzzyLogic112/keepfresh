import {
  Car,
  CreditCard,
  Droplets,
  FileBadge2,
  Home,
  Package,
  PawPrint,
  Pill,
  Refrigerator,
  Shield,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  APPLE_COLOR_PALETTE,
  type CategoryColorId,
  type CategoryIconId,
  type CategoryMeta,
} from '../types/item';

export const CATEGORY_ICON_OPTIONS: { id: CategoryIconId; label: string }[] = [
  { id: 'credit-card', label: '会员卡' },
  { id: 'pill', label: '药箱' },
  { id: 'refrigerator', label: '食材' },
  { id: 'file-badge', label: '证件' },
  { id: 'sparkles', label: '护肤' },
  { id: 'paw', label: '宠物' },
  { id: 'car', label: '车辆' },
  { id: 'droplets', label: '滤芯' },
  { id: 'home', label: '居家' },
  { id: 'ticket', label: '券码' },
  { id: 'shield', label: '保险' },
  { id: 'package', label: '其他' },
];

export function IconById({
  icon,
  className = 'w-4 h-4',
  strokeWidth = 1.75,
}: {
  icon: CategoryIconId;
  className?: string;
  strokeWidth?: number;
}) {
  switch (icon) {
    case 'credit-card':
      return <CreditCard className={className} strokeWidth={strokeWidth} />;
    case 'pill':
      return <Pill className={className} strokeWidth={strokeWidth} />;
    case 'refrigerator':
      return <Refrigerator className={className} strokeWidth={strokeWidth} />;
    case 'file-badge':
      return <FileBadge2 className={className} strokeWidth={strokeWidth} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={strokeWidth} />;
    case 'car':
      return <Car className={className} strokeWidth={strokeWidth} />;
    case 'paw':
      return <PawPrint className={className} strokeWidth={strokeWidth} />;
    case 'home':
      return <Home className={className} strokeWidth={strokeWidth} />;
    case 'droplets':
      return <Droplets className={className} strokeWidth={strokeWidth} />;
    case 'ticket':
      return <Ticket className={className} strokeWidth={strokeWidth} />;
    case 'shield':
      return <Shield className={className} strokeWidth={strokeWidth} />;
    default:
      return <Package className={className} strokeWidth={strokeWidth} />;
  }
}

export function CategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: CategoryMeta | CategoryIconId;
  className?: string;
}) {
  const iconId: CategoryIconId = typeof category === 'string' ? category : category.icon;
  return <IconById icon={iconId} className={className} />;
}

/**
 * Iconic Apple Reminders style circular colored icon badge.
 */
export function AppleCategoryBadge({
  icon,
  color,
  size = 'sm',
}: {
  icon: CategoryIconId;
  color: CategoryColorId;
  size?: 'xs' | 'sm' | 'md';
}) {
  const palette = APPLE_COLOR_PALETTE[color] ?? APPLE_COLOR_PALETTE.slate;
  const dims =
    size === 'xs'
      ? 'w-6 h-6'
      : size === 'md'
        ? 'w-8 h-8'
        : 'w-7 h-7';
  const iconDims =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'md'
        ? 'w-4 h-4'
        : 'w-3.5 h-3.5';

  return (
    <span
      className={`${dims} rounded-full inline-flex items-center justify-center shrink-0 text-white`}
      style={{
        backgroundColor: palette.solid,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
      }}
    >
      <IconById icon={icon} className={iconDims} strokeWidth={2} />
    </span>
  );
}
