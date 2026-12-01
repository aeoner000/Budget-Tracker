import React from 'react';
import {
  Apple,
  Armchair,
  Baby,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Car,
  Carrot,
  Cigarette,
  Coffee,
  Coins,
  Cookie,
  Cpu,
  CreditCard,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  HeartHandshake,
  Home,
  MoreHorizontal,
  Music,
  Package,
  PawPrint,
  Plane,
  Receipt,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Wine,
  Wrench,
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
  shield: ShieldCheck,
  receipt: Receipt,
  building: Building2,
  cookie: Cookie,
  cpu: Cpu,
  package: Package,
  wine: Wine,
  cigarette: Cigarette,
  wrench: Wrench,
  sofa: Armchair,
  donation: HeartHandshake,
  ticket: Ticket,
  baby: Baby,
  carrot: Carrot,
  apple: Apple,
  other: MoreHorizontal,
};

export const ICON_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'utensils', label: '食物' },
  { key: 'cookie', label: '零食' },
  { key: 'carrot', label: '蔬菜' },
  { key: 'apple', label: '水果' },
  { key: 'coffee', label: '飲品' },
  { key: 'wine', label: '酒類' },
  { key: 'cigarette', label: '香煙' },
  { key: 'shopping', label: '購物' },
  { key: 'bus', label: '交通' },
  { key: 'car', label: '汽車' },
  { key: 'travel', label: '旅行' },
  { key: 'game', label: '娛樂' },
  { key: 'clothes', label: '衣服' },
  { key: 'home', label: '住房' },
  { key: 'sofa', label: '居家' },
  { key: 'phone', label: '手機' },
  { key: 'cpu', label: '電子' },
  { key: 'utility', label: '水電瓦斯' },
  { key: 'shield', label: '保險' },
  { key: 'receipt', label: '稅金' },
  { key: 'building', label: '公司' },
  { key: 'package', label: '郵寄' },
  { key: 'wrench', label: '維修' },
  { key: 'beauty', label: '美容' },
  { key: 'sport', label: '運動' },
  { key: 'health', label: '醫療' },
  { key: 'education', label: '教育' },
  { key: 'social', label: '社交' },
  { key: 'gift', label: '禮金' },
  { key: 'donation', label: '捐款' },
  { key: 'ticket', label: '彩票' },
  { key: 'baby', label: '孩子' },
  { key: 'pet', label: '寵物' },
  { key: 'work', label: '薪水' },
  { key: 'invest', label: '理財' },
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
