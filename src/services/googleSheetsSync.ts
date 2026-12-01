import { BudgetConfig, CategoryTag, Transaction } from '../types';
import { DEFAULT_TAGS } from '../data/defaults';
import {
  autoClassifyTag,
  normalizeAmountValue,
  normalizeDateString,
  normalizeTypeValue,
} from '../utils/csvImport';

export const SPREADSHEET_TITLE = '暖日記帳_雲端備份';
const SHEET_TABS = {
  transactions: '記帳明細',
  tags: '類別設定',
  budgets: '預算設定',
};

export interface LinkedSheetMeta {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  lastSyncedAt?: number;
}

async function googleFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    let errDetail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      errDetail = body?.error?.message || errDetail;
    } catch {
      // ignore json parse error
    }
    throw new Error(errDetail);
  }
  return res.json();
}

export async function findOrCreateBookkeepingSheet(
  accessToken: string,
  knownId?: string
): Promise<LinkedSheetMeta> {
  // 1. Verify existing spreadsheet ID if known
  if (knownId) {
    try {
      const meta = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(knownId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
        accessToken
      );
      await ensureTabsExist(accessToken, meta.spreadsheetId, meta.sheets || []);
      return {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: meta.spreadsheetUrl,
        title: meta.properties?.title || SPREADSHEET_TITLE,
      };
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') throw err;
      // Otherwise fall through to search/create
    }
  }

  // 2. Search Drive for app-created spreadsheet
  const q = encodeURIComponent(
    `name = '${SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const listRes = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (Array.isArray(listRes.files) && listRes.files.length > 0) {
    const file = listRes.files[0];
    const meta = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(file.id)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
      accessToken
    );
    await ensureTabsExist(accessToken, meta.spreadsheetId, meta.sheets || []);
    return {
      spreadsheetId: meta.spreadsheetId,
      spreadsheetUrl: meta.spreadsheetUrl || file.webViewLink,
      title: meta.properties?.title || file.name,
    };
  }

  // 3. Create new spreadsheet with required tabs
  const created = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SPREADSHEET_TITLE },
      sheets: [
        { properties: { title: SHEET_TABS.transactions } },
        { properties: { title: SHEET_TABS.tags } },
        { properties: { title: SHEET_TABS.budgets } },
      ],
    }),
  });

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: created.properties?.title || SPREADSHEET_TITLE,
  };
}

async function ensureTabsExist(
  accessToken: string,
  spreadsheetId: string,
  existingSheets: Array<{ properties?: { title?: string } }>
) {
  const existingTitles = new Set(
    existingSheets.map((s) => s.properties?.title).filter((t): t is string => Boolean(t))
  );
  const requests = Object.values(SHEET_TABS)
    .filter((title) => !existingTitles.has(title))
    .map((title) => ({ addSheet: { properties: { title } } }));

  if (requests.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }
}

export async function syncLocalToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  transactions: Transaction[],
  tags: CategoryTag[],
  budgets: BudgetConfig
): Promise<void> {
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));

  const txRows: Array<Array<string | number>> = [
    ['ID', '日期', '類型', '類別名稱', '類別ID', '金額', '備註', '建立時間'],
    ...transactions
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .map((tx) => [
        tx.id,
        tx.date,
        tx.type === 'expense' ? '支出' : '收入',
        tagMap.get(tx.tagId) || '其他',
        tx.tagId,
        tx.amount,
        tx.note,
        tx.createdAt,
      ]),
  ];

  const tagRows: Array<Array<string | number>> = [
    ['ID', '名稱', '類型', '圖示', '顏色'],
    ...tags.map((t) => [t.id, t.name, t.type, t.iconKey, t.color]),
  ];

  const budgetRows: Array<Array<string | number>> = [
    ['項目類型', '類別ID', '預算金額'],
    ['MONTHLY_TOTAL', '__total__', budgets.monthlyTotalBudget],
    ...Object.entries(budgets.tagBudgets).map(([tagId, limit]) => ['TAG_LIMIT', tagId, limit]),
  ];

  // Clear existing ranges first so deleted local items don't linger in the sheet
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `${SHEET_TABS.transactions}!A:H`,
          `${SHEET_TABS.tags}!A:E`,
          `${SHEET_TABS.budgets}!A:C`,
        ],
      }),
    }
  );

  // Batch write updated rows
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `${SHEET_TABS.transactions}!A1`, values: txRows },
          { range: `${SHEET_TABS.tags}!A1`, values: tagRows },
          { range: `${SHEET_TABS.budgets}!A1`, values: budgetRows },
        ],
      }),
    }
  );
}

export async function loadFromGoogleSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  transactions: Transaction[];
  tags: CategoryTag[];
  budgets: BudgetConfig;
}> {
  const meta = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    accessToken
  );
  const sheetTitles = new Set<string>(
    (meta.sheets || []).map((s: { properties?: { title?: string } }) => s.properties?.title || '')
  );

  const ranges: string[] = [];
  if (sheetTitles.has(SHEET_TABS.transactions)) ranges.push(`${SHEET_TABS.transactions}!A2:H`);
  if (sheetTitles.has(SHEET_TABS.tags)) ranges.push(`${SHEET_TABS.tags}!A2:E`);
  if (sheetTitles.has(SHEET_TABS.budgets)) ranges.push(`${SHEET_TABS.budgets}!A2:C`);

  if (ranges.length === 0) {
    throw new Error('試算表內尚無記帳工作表資料');
  }

  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`,
    accessToken
  );

  const valueRanges: Array<{ range?: string; values?: string[][] }> = res.valueRanges || [];
  const findValues = (tabName: string) =>
    valueRanges.find((vr) => vr.range?.startsWith(tabName) || vr.range?.startsWith(`'${tabName}'`))
      ?.values || [];

  const rawTx = findValues(SHEET_TABS.transactions);
  const rawTags = findValues(SHEET_TABS.tags);
  const rawBudgets = findValues(SHEET_TABS.budgets);

  const tags: CategoryTag[] = rawTags
    .filter((row) => row[0] && row[1])
    .map((row) => ({
      id: String(row[0]),
      name: String(row[1]),
      type: row[2] === 'income' ? 'income' : 'expense',
      iconKey: String(row[3] || 'other'),
      color: String(row[4] || '#64748B'),
    }));

  const resolverTags = tags.length > 0 ? tags : DEFAULT_TAGS;
  const tagIdSet = new Set(resolverTags.map((t) => t.id));

  const transactions: Transaction[] = rawTx
    .filter((row) => row[1] && row[5] !== undefined)
    .map((row, idx) => {
      const type = normalizeTypeValue(String(row[2] || ''));
      const rawDate = String(row[1] || '');
      const normalizedDate = normalizeDateString(rawDate) || rawDate;
      const { amount } = normalizeAmountValue(String(row[5] ?? '0'));
      const rawCategoryName = String(row[3] || '').trim();
      const rawTagId = String(row[4] || '').trim();
      const note = String(row[6] || '').trim();

      let resolvedTagId = rawTagId;
      if (!resolvedTagId || !tagIdSet.has(resolvedTagId)) {
        resolvedTagId = autoClassifyTag(type, rawCategoryName, note, resolverTags).tagId;
      }

      return {
        id: String(row[0] || `sheet-${Date.now()}-${idx}`),
        date: normalizedDate,
        type,
        tagId: resolvedTagId || (type === 'income' ? 'other_inc' : 'other_exp'),
        amount,
        note,
        createdAt: Number(row[7]) || Date.now(),
      };
    });

  const budgets: BudgetConfig = {
    monthlyTotalBudget: 0,
    tagBudgets: {},
  };

  for (const row of rawBudgets) {
    if (row[0] === 'MONTHLY_TOTAL') {
      budgets.monthlyTotalBudget = Number(row[2]) || 0;
    } else if (row[0] === 'TAG_LIMIT' && row[1]) {
      const val = Number(row[2]) || 0;
      if (val > 0) budgets.tagBudgets[String(row[1])] = val;
    }
  }

  return { transactions, tags, budgets };
}
