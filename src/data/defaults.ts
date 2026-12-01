import { BudgetConfig, CategoryTag, Transaction } from '../types';

export const DEFAULT_TAGS: CategoryTag[] = [
  // Expense tags (33)
  { id: 'shopping', name: '購物', type: 'expense', iconKey: 'shopping', color: '#38BDF8' },
  { id: 'food', name: '食物', type: 'expense', iconKey: 'utensils', color: '#10B981' },
  { id: 'transport', name: '交通', type: 'expense', iconKey: 'bus', color: '#6366F1' },
  { id: 'insurance', name: '保險', type: 'expense', iconKey: 'shield', color: '#0EA5E9' },
  { id: 'tax', name: '稅金', type: 'expense', iconKey: 'receipt', color: '#64748B' },
  { id: 'company_deduction', name: '公司扣款', type: 'expense', iconKey: 'building', color: '#475569' },
  { id: 'snack', name: '零食', type: 'expense', iconKey: 'cookie', color: '#F59E0B' },
  { id: 'entertainment', name: '娛樂', type: 'expense', iconKey: 'game', color: '#F97316' },
  { id: 'phone', name: '手機', type: 'expense', iconKey: 'phone', color: '#8B5CF6' },
  { id: 'utilities', name: '水電瓦斯', type: 'expense', iconKey: 'utility', color: '#EAB308' },
  { id: 'clothes', name: '衣服', type: 'expense', iconKey: 'clothes', color: '#FB7185' },
  { id: 'electronics', name: '電子', type: 'expense', iconKey: 'cpu', color: '#0284C7' },
  { id: 'shipping', name: '郵寄', type: 'expense', iconKey: 'package', color: '#D97706' },
  { id: 'travel', name: '旅行', type: 'expense', iconKey: 'travel', color: '#14B8A6' },
  { id: 'housing', name: '住房', type: 'expense', iconKey: 'home', color: '#0D9488' },
  { id: 'education', name: '教育', type: 'expense', iconKey: 'education', color: '#4F46E5' },
  { id: 'beauty', name: '美容', type: 'expense', iconKey: 'beauty', color: '#EC4899' },
  { id: 'sport', name: '運動', type: 'expense', iconKey: 'sport', color: '#10B981' },
  { id: 'social', name: '社交', type: 'expense', iconKey: 'social', color: '#14B8A6' },
  { id: 'car', name: '汽車', type: 'expense', iconKey: 'car', color: '#64748B' },
  { id: 'alcohol', name: '酒', type: 'expense', iconKey: 'wine', color: '#9333EA' },
  { id: 'cigarette', name: '香煙', type: 'expense', iconKey: 'cigarette', color: '#78716C' },
  { id: 'medical', name: '醫療', type: 'expense', iconKey: 'health', color: '#EF4444' },
  { id: 'pet', name: '寵物', type: 'expense', iconKey: 'pet', color: '#F59E0B' },
  { id: 'repair', name: '維修', type: 'expense', iconKey: 'wrench', color: '#57534E' },
  { id: 'home', name: '居家', type: 'expense', iconKey: 'sofa', color: '#22C55E' },
  { id: 'gift', name: '禮金', type: 'expense', iconKey: 'gift', color: '#F97316' },
  { id: 'donation', name: '捐款', type: 'expense', iconKey: 'donation', color: '#F43F5E' },
  { id: 'lottery', name: '彩票', type: 'expense', iconKey: 'ticket', color: '#EAB308' },
  { id: 'kids', name: '孩子', type: 'expense', iconKey: 'baby', color: '#FB7185' },
  { id: 'vegetable', name: '蔬菜', type: 'expense', iconKey: 'carrot', color: '#16A34A' },
  { id: 'fruit', name: '水果', type: 'expense', iconKey: 'apple', color: '#F97316' },
  { id: 'other_exp', name: '其他', type: 'expense', iconKey: 'other', color: '#64748B' },

  // Income tags (7)
  { id: 'rent_subsidy', name: '租屋補助', type: 'income', iconKey: 'home', color: '#0D9488' },
  { id: 'salary', name: '薪水', type: 'income', iconKey: 'work', color: '#10B981' },
  { id: 'invest', name: '理財', type: 'income', iconKey: 'invest', color: '#38BDF8' },
  { id: 'parttime', name: '兼職', type: 'income', iconKey: 'wallet', color: '#8B5CF6' },
  { id: 'gift_inc', name: '禮金', type: 'income', iconKey: 'gift', color: '#F97316' },
  { id: 'entertainment_inc', name: '娛樂', type: 'income', iconKey: 'game', color: '#F59E0B' },
  { id: 'other_inc', name: '其他', type: 'income', iconKey: 'other', color: '#64748B' },
];

export const DEFAULT_BUDGETS: BudgetConfig = {
  monthlyTotalBudget: 20000,
  tagBudgets: {
    food: 5000,
    entertainment: 3000,
    shopping: 2500,
    transport: 1500,
    clothes: 1500,
    social: 1500,
  },
};

export const DEFAULT_TRANSACTIONS: Transaction[] = [
  // 2026-11 (Current Month: matches 2026-11-30)
  { id: 'tx-101', type: 'expense', tagId: 'food', amount: 115, date: '2026-11-30', note: '早餐', createdAt: 1796070000000 },
  { id: 'tx-102', type: 'expense', tagId: 'food', amount: 185, date: '2026-11-30', note: '健康餐盒', createdAt: 1796070500000 },
  { id: 'tx-103', type: 'expense', tagId: 'transport', amount: 120, date: '2026-11-29', note: '悠遊卡儲值', createdAt: 1795980000000 },
  { id: 'tx-104', type: 'expense', tagId: 'shopping', amount: 1480, date: '2026-11-28', note: '生活日用品', createdAt: 1795890000000 },
  { id: 'tx-105', type: 'expense', tagId: 'food', amount: 640, date: '2026-11-27', note: '週五聚餐', createdAt: 1795800000000 },
  { id: 'tx-106', type: 'income', tagId: 'salary', amount: 46000, date: '2026-11-25', note: '11月薪水', createdAt: 1795630000000 },
  { id: 'tx-107', type: 'expense', tagId: 'entertainment', amount: 1890, date: '2026-11-24', note: 'Switch 遊戲片', createdAt: 1795540000000 },
  { id: 'tx-108', type: 'expense', tagId: 'snack', amount: 240, date: '2026-11-24', note: '手搖飲與點心', createdAt: 1795541000000 },
  { id: 'tx-109', type: 'expense', tagId: 'clothes', amount: 1680, date: '2026-11-21', note: '冬季針織外套', createdAt: 1795280000000 },
  { id: 'tx-110', type: 'expense', tagId: 'food', amount: 1280, date: '2026-11-18', note: '超市採買食材', createdAt: 1795020000000 },
  { id: 'tx-111', type: 'expense', tagId: 'phone', amount: 599, date: '2026-11-15', note: '電信月租費', createdAt: 1794760000000 },
  { id: 'tx-112', type: 'expense', tagId: 'social', amount: 950, date: '2026-11-14', note: '朋友生日禮物', createdAt: 1794670000000 },
  { id: 'tx-113', type: 'expense', tagId: 'food', amount: 1350, date: '2026-11-12', note: '日式燒肉', createdAt: 1794500000000 },
  { id: 'tx-114', type: 'income', tagId: 'invest', amount: 2400, date: '2026-11-10', note: 'ETF 季度配息', createdAt: 1794330000000 },
  { id: 'tx-115', type: 'expense', tagId: 'food', amount: 1580, date: '2026-11-08', note: '早午餐與咖啡豆', createdAt: 1794160000000 },
  { id: 'tx-116', type: 'expense', tagId: 'electronics', amount: 1390, date: '2026-11-06', note: '藍牙滑鼠', createdAt: 1793980000000 },
  { id: 'tx-117', type: 'expense', tagId: 'transport', amount: 880, date: '2026-11-03', note: '高鐵車票', createdAt: 1793720000000 },
  { id: 'tx-118', type: 'expense', tagId: 'entertainment', amount: 620, date: '2026-11-01', note: '電影票雙人', createdAt: 1793550000000 },

  // 2026-10
  { id: 'tx-201', type: 'income', tagId: 'salary', amount: 46000, date: '2026-10-25', note: '10月薪水', createdAt: 1792950000000 },
  { id: 'tx-202', type: 'expense', tagId: 'food', amount: 5170, date: '2026-10-20', note: '10月餐費與聚餐', createdAt: 1792520000000 },
  { id: 'tx-203', type: 'expense', tagId: 'entertainment', amount: 2510, date: '2026-10-18', note: '演唱會與影音訂閱', createdAt: 1792340000000 },
  { id: 'tx-204', type: 'expense', tagId: 'gift', amount: 2200, date: '2026-10-11', note: '婚禮紅包', createdAt: 1791740000000 },
  { id: 'tx-205', type: 'expense', tagId: 'clothes', amount: 1080, date: '2026-10-08', note: '秋裝長褲', createdAt: 1791480000000 },
  { id: 'tx-206', type: 'expense', tagId: 'social', amount: 600, date: '2026-10-04', note: '咖啡廳聚會', createdAt: 1791130000000 },
  { id: 'tx-207', type: 'expense', tagId: 'transport', amount: 570, date: '2026-10-02', note: '捷運通勤', createdAt: 1790960000000 },

  // 2026-09
  { id: 'tx-301', type: 'income', tagId: 'salary', amount: 46000, date: '2026-09-25', note: '9月薪水', createdAt: 1790350000000 },
  { id: 'tx-302', type: 'income', tagId: 'other_inc', amount: 6000, date: '2026-09-15', note: '中秋獎金', createdAt: 1789490000000 },
  { id: 'tx-303', type: 'expense', tagId: 'food', amount: 4820, date: '2026-09-18', note: '日常餐飲', createdAt: 1789750000000 },
  { id: 'tx-304', type: 'expense', tagId: 'home', amount: 3450, date: '2026-09-12', note: '空氣清淨機濾網', createdAt: 1789230000000 },
  { id: 'tx-305', type: 'expense', tagId: 'transport', amount: 1240, date: '2026-09-05', note: '通勤與計程車', createdAt: 1788620000000 },

  // 2025-12
  { id: 'tx-401', type: 'income', tagId: 'salary', amount: 44000, date: '2025-12-25', note: '12月薪水', createdAt: 1766670000000 },
  { id: 'tx-402', type: 'expense', tagId: 'food', amount: 5600, date: '2025-12-22', note: '聖誕聚餐與外食', createdAt: 1766410000000 },
  { id: 'tx-403', type: 'expense', tagId: 'gift', amount: 3200, date: '2025-12-20', note: '交換禮物', createdAt: 1766240000000 },
  { id: 'tx-404', type: 'expense', tagId: 'clothes', amount: 2800, date: '2025-12-10', note: '保暖羽絨衣', createdAt: 1765370000000 },
];
