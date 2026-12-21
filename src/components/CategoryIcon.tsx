import { CreditCard, FileBadge2, Pill, Refrigerator } from 'lucide-react';
import type { CategoryId } from '../types/item';

interface Props {
  category: CategoryId;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: Props) {
  switch (category) {
    case 'subscription':
      return <CreditCard className={className} />;
    case 'medicine':
      return <Pill className={className} />;
    case 'fridge':
      return <Refrigerator className={className} />;
    case 'document':
      return <FileBadge2 className={className} />;
  }
}
