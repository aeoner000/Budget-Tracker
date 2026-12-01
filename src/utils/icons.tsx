import React from 'react';
import {
  Utensils,
  ShoppingCart,
  CreditCard,
  Smartphone,
  Gamepad2,
  GraduationCap,
  Scissors,
  Dumbbell,
  Users,
  Bus,
  Shirt,
  Car,
  Heart,
  Gift,
  Coffee,
  Home,
  Briefcase,
  TrendingUp,
  Coins,
  Wallet,
  PawPrint,
  Plane,
  MoreHorizontal,
  Sparkles,
  BookOpen,
  Music,
  Zap,
} from 'lucide-react';

export const ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  utensils: Utensils,
  shopping: ShoppingCart,
  card: CreditCard,
  phone: Smartphone,
  game: Gamepad2,
  education: GraduationCap,
  beauty: Scissors,
  sport: Dumbbell,
  social: Users,
  bus: Bus,
  clothes: Shirt,
  car: Car,
  health: Heart,
  gift: Gift,
  coffee: Coffee,
  home: Home,
  work: Briefcase,
  invest: TrendingUp,
  coins: Coins,
  wallet: Wallet,
  pet: PawPrint,
  travel: Plane,
  book: BookOpen,
  music: Music,
  utility: Zap,
  bonus: Sparkles,
  other: MoreHorizontal,
};

export const ICON_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'utensils', label: '餐飲' },
  { key: 'coffee', label: '飲品' },
  { key: 'shopping', label: '購物' },
  { key: 'bus', label: '交通' },
  { key: 'car', label: '汽車' },
  { key: 'game', label: '娛樂' },
  { key: 'clothes', label: '服飾' },
  { key: 'home', label: '居家' },
  { key: 'phone', label: '通訊' },
  { key: 'utility', label: '水電' },
  { key: 'beauty', label: '美容' },
  { key: 'sport', label: '運動' },
  { key: 'health', label: '醫療' },
  { key: 'education', label: '教育' },
  { key: 'social', label: '社交' },
  { key: 'gift', label: '禮金' },
  { key: 'pet', label: '寵物' },
  { key: 'travel', label: '旅遊' },
  { key: 'card', label: '刷卡' },
  { key: 'work', label: '薪資' },
  { key: 'invest', label: '投資' },
  { key: 'coins', label: '獎金' },
  { key: 'wallet', label: '兼職' },
  { key: 'other', label: '其他' },
];

export const COLOR_PALETTE: string[] = [
  '#10B981', // emerald
  '#F59E0B', // amber
  '#38BDF8', // sky
  '#FB7185', // rose
  '#F97316', // orange
  '#6366F1', // indigo
  '#14B8A6', // teal
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#64748B', // slate
];

export function CategoryIcon({
  iconKey,
  className = 'w-5 h-5',
  strokeWidth = 2,
}: {
  iconKey: string;
  className?: string;
  strokeWidth?: number;
}) {
  const IconComp = ICON_MAP[iconKey] || MoreHorizontal;
  return <IconComp className={className} strokeWidth={strokeWidth} />;
}
