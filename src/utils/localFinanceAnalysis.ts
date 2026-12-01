import { AIAnalysisResult, BudgetConfig, CategoryTag, Transaction } from '../types';
import {
  buildTagBreakdown,
  formatMoney,
  formatMonthLabel,
  getDaysInMonth,
  getMonthKey,
  shiftMonth,
} from './finance';

export interface ThemeOption {
  id: string;
  name: string;
  accent: string;
  accentHover: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'sunny', name: '暖陽黃', accent: '#F6D24A', accentHover: '#efc632' },
  { id: 'peach', name: '蜜桃粉', accent: '#FDA4AF', accentHover: '#FB7185' },
  { id: 'mint', name: '薄荷綠', accent: '#6EE7B7', accentHover: '#34D399' },
  { id: 'sky', name: '晴空藍', accent: '#7DD3FC', accentHover: '#38BDF8' },
  { id: 'lavender', name: '薰衣草', accent: '#C4B5FD', accentHover: '#A78BFA' },
  { id: 'latte', name: '奶茶杏', accent: '#F5CFA0', accentHover: '#EABB80' },
];

export function runLocalFinancialAnalysis(params: {
  scope: 'month' | 'all';
  selectedMonthKey: string;
  transactions: Transaction[];
  tags: CategoryTag[];
  budgets: BudgetConfig;
  userQuestion?: string;
}): AIAnalysisResult {
  const { scope, selectedMonthKey, transactions, tags, budgets, userQuestion = '' } = params;
  const scopeLabel =
    scope === 'month' ? `${formatMonthLabel(selectedMonthKey)}收支` : '全部歷年紀錄';

  const targetTx =
    scope === 'month'
      ? transactions.filter((t) => getMonthKey(t.date) === selectedMonthKey)
      : transactions;

  if (targetTx.length === 0) {
    return {
      source: 'local',
      summary: `${scopeLabel}目前尚無記帳資料，無法進行收支結構診斷。`,
      highlights: ['請先新增幾筆支出或收入明細，或從「我的 → 匯入文件」匯入既有帳目。'],
      overspendingAlerts: ['目前無超支項目。'],
      actionableTips: ['建議先設定「每月總預算」與主要開銷（如食物、購物）的類別預算。'],
    };
  }

  const expenses = targetTx.filter((t) => t.type === 'expense');
  const incomes = targetTx.filter((t) => t.type === 'income');
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
  const totalIncome = incomes.reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (balance / totalIncome) * 100 : null;

  const expBreakdown = buildTagBreakdown(targetTx, tags, 'expense');
  const incBreakdown = buildTagBreakdown(targetTx, tags, 'income');
  const tagMap = new Map(tags.map((t) => [t.id, t]));

  // Month-over-month comparison when analyzing a single month
  let momDiffText = '';
  let biggestGrowth: { name: string; diff: number; pct: number } | null = null;
  if (scope === 'month') {
    const prevKey = shiftMonth(selectedMonthKey, -1);
    const prevExpTx = transactions.filter(
      (t) => t.type === 'expense' && getMonthKey(t.date) === prevKey
    );
    const prevTotal = prevExpTx.reduce((s, t) => s + t.amount, 0);
    if (prevTotal > 0) {
      const diff = totalExpense - prevTotal;
      const pct = Math.round((diff / prevTotal) * 1000) / 10;
      momDiffText =
        diff > 0
          ? `較上月支出增加 NT$ ${formatMoney(diff)}（+${pct}%）。`
          : diff < 0
            ? `較上月支出節省 NT$ ${formatMoney(Math.abs(diff))}（${pct}%）。`
            : '總支出與上月持平。';

      const prevByTag = new Map<string, number>();
      for (const tx of prevExpTx) {
        prevByTag.set(tx.tagId, (prevByTag.get(tx.tagId) || 0) + tx.amount);
      }
      for (const item of expBreakdown.items) {
        const prevAmt = prevByTag.get(item.tag.id) || 0;
        if (prevAmt > 0 && item.amount > prevAmt) {
          const growth = item.amount - prevAmt;
          if (!biggestGrowth || growth > biggestGrowth.diff) {
            biggestGrowth = {
              name: item.tag.name,
              diff: growth,
              pct: Math.round((growth / prevAmt) * 100),
            };
          }
        }
      }
    }
  }

  // Summary
  let healthJudge = '';
  if (totalIncome === 0 && totalExpense > 0) {
    healthJudge = '本期尚未記錄收入，請留意現金流與支出節奏。';
  } else if (balance < 0) {
    healthJudge = `本期呈現入不敷出（赤字 NT$ ${formatMoney(Math.abs(balance))}），建議優先檢視非必要消費。`;
  } else if (savingsRate !== null && savingsRate >= 35) {
    healthJudge = `儲蓄率達 ${savingsRate.toFixed(1)}%，整體財務體質相當健康穩健！`;
  } else if (savingsRate !== null && savingsRate >= 15) {
    healthJudge = `儲蓄率為 ${savingsRate.toFixed(1)}%，收支尚屬平衡，仍有提升結餘空間。`;
  } else {
    healthJudge = `儲蓄率偏低（${savingsRate?.toFixed(1) ?? '0.0'}%），收入大多流向日常開銷，建議設定預算控管。`;
  }

  const trimmedQuestion = userQuestion.trim();
  let questionAnswer = '';
  if (trimmedQuestion) {
    const matchedTag = expBreakdown.items.find((i) =>
      trimmedQuestion.includes(i.tag.name)
    );
    if (matchedTag) {
      questionAnswer = `針對您詢問的「${matchedTag.tag.name}」：本期共支出 NT$ ${formatMoney(matchedTag.amount)}（佔總支出 ${matchedTag.percentage.toFixed(1)}%）。`;
    } else if (trimmedQuestion.includes('最高') || trimmedQuestion.includes('最多')) {
      const top = expBreakdown.items[0];
      if (top) {
        questionAnswer = `目前花費最高的類別是「${top.tag.name}」，累計 NT$ ${formatMoney(top.amount)}（佔 ${top.percentage.toFixed(1)}%）。`;
      }
    } else if (trimmedQuestion.includes('存') || trimmedQuestion.includes('省')) {
      const top = expBreakdown.items[0];
      if (top) {
        questionAnswer = `若想多存錢，優先從最大宗的「${top.tag.name}」減少 15%（約 NT$ ${formatMoney(Math.round(top.amount * 0.15))}）效果最顯著。`;
      }
    }
  }

  const summary = [
    `${scopeLabel}總收入 NT$ ${formatMoney(totalIncome)}、總支出 NT$ ${formatMoney(totalExpense)}，結餘 ${balance < 0 ? '-' : ''}NT$ ${formatMoney(Math.abs(balance))}。`,
    healthJudge,
    momDiffText,
    questionAnswer,
  ]
    .filter(Boolean)
    .join(' ');

  // Highlights
  const highlights: string[] = [];
  if (expBreakdown.items.length > 0) {
    const top3Text = expBreakdown.items
      .slice(0, 3)
      .map((i) => `${i.tag.name}（NT$ ${formatMoney(i.amount)} · ${i.percentage.toFixed(1)}%）`)
      .join('、');
    highlights.push(`前三大支出類別：${top3Text}。`);
  }

  if (expenses.length > 0) {
    const maxTx = expenses.reduce((best, cur) => (cur.amount > best.amount ? cur : best), expenses[0]);
    const maxTagName = tagMap.get(maxTx.tagId)?.name || '其他';
    highlights.push(
      `單筆最高支出：${maxTx.date}「${maxTx.note || maxTagName}」（${maxTagName}），金額 NT$ ${formatMoney(maxTx.amount)}。`
    );

    const activeDays = new Set(expenses.map((e) => e.date)).size;
    const avgPerActiveDay = Math.round(totalExpense / Math.max(activeDays, 1));
    highlights.push(
      `共有 ${expenses.length} 筆支出紀錄（分佈於 ${activeDays} 天），平均有消費日花費約 NT$ ${formatMoney(avgPerActiveDay)}。`
    );
  }

  if (incBreakdown.items.length > 0) {
    const mainInc = incBreakdown.items[0];
    highlights.push(
      `主要收入來源為「${mainInc.tag.name}」（NT$ ${formatMoney(mainInc.amount)} · 佔總收入 ${mainInc.percentage.toFixed(1)}%）。`
    );
  }

  if (biggestGrowth) {
    highlights.push(
      `較上月明顯成長項目：「${biggestGrowth.name}」增加 NT$ ${formatMoney(biggestGrowth.diff)}（+${biggestGrowth.pct}%）。`
    );
  }

  // Overspending Alerts
  const overspendingAlerts: string[] = [];
  if (scope === 'month') {
    if (budgets.monthlyTotalBudget > 0) {
      const ratio = (totalExpense / budgets.monthlyTotalBudget) * 100;
      if (totalExpense > budgets.monthlyTotalBudget) {
        overspendingAlerts.push(
          `本月總支出已超出總預算（NT$ ${formatMoney(budgets.monthlyTotalBudget)}）達 NT$ ${formatMoney(totalExpense - budgets.monthlyTotalBudget)}。`
        );
      } else if (ratio >= 80) {
        overspendingAlerts.push(
          `本月總預算已使用 ${ratio.toFixed(0)}%，僅剩 NT$ ${formatMoney(budgets.monthlyTotalBudget - totalExpense)} 可用。`
        );
      }

      const [y, m] = selectedMonthKey.split('-').map(Number);
      const daysInMonth = getDaysInMonth(y, m);
      const maxDay = expenses.reduce((mx, t) => Math.max(mx, Number(t.date.slice(8, 10)) || 1), 1);
      if (maxDay >= 5 && maxDay < daysInMonth) {
        const projected = Math.round((totalExpense / maxDay) * daysInMonth);
        if (projected > budgets.monthlyTotalBudget && totalExpense <= budgets.monthlyTotalBudget) {
          overspendingAlerts.push(
            `依截至 ${maxDay} 日的消費速度推估，月底總支出可能達 NT$ ${formatMoney(projected)}，有超支風險。`
          );
        }
      }
    } else {
      overspendingAlerts.push('尚未設定「每月總預算」，建議至「報告 → 預算設定」建立上限以便預警。');
    }

    for (const item of expBreakdown.items) {
      const limit = budgets.tagBudgets[item.tag.id] || 0;
      if (limit <= 0) continue;
      if (item.amount > limit) {
        overspendingAlerts.push(
          `「${item.tag.name}」已超支 NT$ ${formatMoney(item.amount - limit)}（支出 ${formatMoney(item.amount)} / 預算 ${formatMoney(limit)}）。`
        );
      } else if (item.amount / limit >= 0.85) {
        overspendingAlerts.push(
          `「${item.tag.name}」已達預算 ${Math.round((item.amount / limit) * 100)}%，剩餘 NT$ ${formatMoney(limit - item.amount)}。`
        );
      }
    }
  } else {
    overspendingAlerts.push('「全部歷年紀錄」為跨月加總，建議切換至「本月」檢視單月預算執行與超支預警。');
  }

  if (overspendingAlerts.length === 0) {
    overspendingAlerts.push('目前各項預算皆控制良好，沒有超支或即將爆表的類別！');
  }

  // Actionable Tips
  const actionableTips: string[] = [];
  const topExpense = expBreakdown.items[0];
  if (topExpense && topExpense.percentage >= 30) {
    const cut15 = Math.round(topExpense.amount * 0.15);
    actionableTips.push(
      `「${topExpense.tag.name}」佔總支出 ${topExpense.percentage.toFixed(1)}%，下個月若設定減少 15%（約 NT$ ${formatMoney(cut15)}），結餘會明顯提升。`
    );
  }

  const snackOrDrink = expBreakdown.items.find((i) => i.tag.id === 'snack' || i.tag.name === '零食');
  if (snackOrDrink && snackOrDrink.amount >= 500) {
    actionableTips.push(
      `「${snackOrDrink.tag.name}」屬於彈性小額消費（本期 NT$ ${formatMoney(snackOrDrink.amount)}），建議設為每週固定零用額度，最容易無痛省下。`
    );
  }

  if (savingsRate !== null && savingsRate < 20 && totalIncome > 0) {
    const targetSave = Math.round(totalIncome * 0.2);
    actionableTips.push(
      `建議嘗試「先存後花」原則：發薪日先撥出收入 20%（約 NT$ ${formatMoney(targetSave)}）作為儲蓄或理財資金。`
    );
  } else if (savingsRate !== null && savingsRate >= 25) {
    actionableTips.push(
      `目前儲蓄率表現優異，可將每月結餘（NT$ ${formatMoney(Math.max(balance, 0))}）固定投入「理財」類別累積複利。`
    );
  }

  if (actionableTips.length === 0) {
    actionableTips.push('持續維持每日記帳與月底檢視圖表，並善用 Google 試算表同步備份避免資料遺失。');
  }

  return {
    source: 'local',
    summary,
    highlights,
    overspendingAlerts,
    actionableTips: actionableTips.slice(0, 3),
  };
}
