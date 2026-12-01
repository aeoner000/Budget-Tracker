import { CategoryTag, TransactionType } from '../types';

export interface CsvColumnMapping {
  dateCol: number;
  typeCol: number; // -1 if none
  categoryCol: number; // -1 if none
  noteCol: number; // -1 if none (can be same as category_or_note)
  amountCol: number;
}

export interface ParsedImportRow {
  rowIndex: number;
  date: string;
  type: TransactionType;
  tagId: string;
  autoMatched: boolean;
  amount: number;
  note: string;
  rawCategoryOrNote: string;
  included: boolean;
  warning?: string;
}

export interface ImportUndoSnapshot {
  importedAt: number;
  mode: 'append' | 'replace';
  importedCount: number;
  previousTransactions: Array<{
    id: string;
    type: TransactionType;
    tagId: string;
    amount: number;
    date: string;
    note: string;
    createdAt: number;
  }>;
}

// Ordered by specificity so e.g. 鍵盤 -> 電子 before 購物, 早餐/晚餐 -> 食物, 零食/飲料 -> 零食
const EXPENSE_KEYWORD_RULES: Array<{ tagId: string; fallbackNames: string[]; keywords: string[] }> = [
  {
    tagId: 'alcohol',
    fallbackNames: ['酒'],
    keywords: ['啤酒', '紅酒', '白酒', '威士忌', '清酒', '梅酒', '調酒', '酒吧', '居酒屋', '高粱', '微醺', '喝酒', '酒錢', '酒'],
  },
  {
    tagId: 'cigarette',
    fallbackNames: ['香煙'],
    keywords: ['香煙', '香菸', '電子煙', '加熱菸', '捲菸', '買菸', '買煙', '菸', '煙'],
  },
  {
    tagId: 'coffee',
    fallbackNames: ['零食', '食物'],
    keywords: [],
  },
  {
    tagId: 'snack',
    fallbackNames: ['零食'],
    keywords: [
      '零食', '餅乾', '洋芋片', '巧克力', '糖果', '甜點', '蛋糕', '布丁', '麵包', '泡芙',
      '點心', '下午茶', '手搖', '珍奶', '奶茶', '飲料', '五十嵐', '清心', '麻古', '可不可',
      '冰淇淋', '豆花', '仙草', '雞蛋糕', '鹹酥雞', '鹽酥雞', '雞排', '爆米花',
    ],
  },
  {
    tagId: 'vegetable',
    fallbackNames: ['蔬菜'],
    keywords: ['蔬菜', '青菜', '高麗菜', '青江菜', '空心菜', '花椰菜', '菠菜', '蘿蔔', '洋蔥', '番茄', '小黃瓜', '菇', '買菜'],
  },
  {
    tagId: 'fruit',
    fallbackNames: ['水果'],
    keywords: ['水果', '蘋果', '香蕉', '橘子', '柳丁', '芒果', '草莓', '葡萄', '西瓜', '芭樂', '木瓜', '蓮霧', '奇異果', '櫻桃', '水梨'],
  },
  {
    tagId: 'food',
    fallbackNames: ['食物'],
    keywords: [
      '早餐', '午餐', '晚餐', '宵夜', '早午餐', '中餐', '便當', '自助餐', '飯糰', '三明治', '蛋餅', '吐司',
      '牛肉麵', '拉麵', '烏龍麵', '義大利麵', '水餃', '鍋貼', '炒飯', '滷味', '火鍋', '燒肉', '牛排', '壽司', '咖哩',
      '麥當勞', '肯德基', '摩斯', '漢堡王', '八方雲集', '吉野家', '必勝客', '達美樂', '星巴克', '路易莎', '咖啡',
      '餐廳', '聚餐', '外食', '吃飯', '食物', '餐費', '外送', 'ubereats', 'foodpanda', '7-11', '全家', '萊爾富', 'ok超商',
    ],
  },
  {
    tagId: 'electronics',
    fallbackNames: ['電子'],
    keywords: [
      '鍵盤', '滑鼠', '耳機', '螢幕', '顯示器', '電腦', '筆電', '平板', 'ipad', 'macbook', '記憶體', 'ssd',
      '硬碟', '顯示卡', '主機板', 'cpu', '充電器', '行動電源', '傳輸線', 'usb', 'type-c', '相機', '鏡頭',
      '喇叭', '麥克風', 'router', '路由器', '3c', '電子', '轉接頭',
    ],
  },
  {
    tagId: 'phone',
    fallbackNames: ['手機'],
    keywords: ['手機', 'iphone', '通話費', '電信', '月租費', '門號', '中華電信', '台灣大哥大', '遠傳', '網路費', '手機殼', '保護貼'],
  },
  {
    tagId: 'car',
    fallbackNames: ['汽車'],
    keywords: ['加油', '中油', '台塑', '汽油', '機油', '洗車', '汽車', '保養車', '車貸', '車險', 'etag', '過路費', '輪胎', '驗車', '停車費', '停車'],
  },
  {
    tagId: 'transport',
    fallbackNames: ['交通'],
    keywords: [
      '交通', '捷運', '公車', '高鐵', '台鐵', '火車', '客運', '計程車', 'uber', 'taxi', 'youbike', 'ubike',
      '悠遊卡', '一卡通', 'icash', 'tpass', '月票', '車票', '船票', '機車', 'gogoro', '換電', '通勤',
    ],
  },
  {
    tagId: 'insurance',
    fallbackNames: ['保險'],
    keywords: ['保險', '保費', '壽險', '醫療險', '意外險', '產險', '旅平險', '健保', '勞保', '國泰', '富邦', '南山', '新光'],
  },
  {
    tagId: 'tax',
    fallbackNames: ['稅金'],
    keywords: ['稅金', '所得稅', '牌照稅', '燃料稅', '房屋稅', '地價稅', '營業稅', '印花稅', '繳稅', '稅'],
  },
  {
    tagId: 'company_deduction',
    fallbackNames: ['公司扣款'],
    keywords: ['公司扣款', '代扣', '福委會', '團保', '預扣', '員工扣款', '公司扣'],
  },
  {
    tagId: 'utilities',
    fallbackNames: ['水電瓦斯'],
    keywords: ['水電瓦斯', '水電', '水費', '電費', '瓦斯', '天然氣', '台電', '自來水', '管理費', '寬頻', '光纖'],
  },
  {
    tagId: 'clothes',
    fallbackNames: ['衣服'],
    keywords: ['衣服', '上衣', 't恤', '襯衫', '褲子', '牛仔褲', '外套', '羽絨', '針織', '裙子', '洋裝', '內衣', '襪子', '鞋子', '球鞋', 'uniqlo', 'zara', 'net', '服飾'],
  },
  {
    tagId: 'shipping',
    fallbackNames: ['郵寄'],
    keywords: ['郵寄', '郵局', '運費', '宅配', '黑貓', '店到店', '交貨便', '快遞', '順豐', '寄件', '包裹'],
  },
  {
    tagId: 'travel',
    fallbackNames: ['旅行'],
    keywords: ['旅行', '旅遊', '出國', '機票', '飯店', '民宿', '住宿', '訂房', 'agoda', 'booking', 'airbnb', 'klook', 'kkday', '觀光', '景點'],
  },
  {
    tagId: 'housing',
    fallbackNames: ['住房'],
    keywords: ['住房', '房租', '租金', '房貸', '押金', '租屋', '套房', '雅房'],
  },
  {
    tagId: 'education',
    fallbackNames: ['教育'],
    keywords: ['教育', '學費', '補習', '課程', '線上課', '買書', '書籍', '博客來', '誠品', '考試', '報名費', '檢定', '教材', '筆記本'],
  },
  {
    tagId: 'beauty',
    fallbackNames: ['美容'],
    keywords: ['美容', '剪髮', '理髮', '美髮', '燙髮', '染髮', '洗頭', '護髮', '美甲', '保養品', '化妝品', '乳液', '面膜', '洗面乳', '防曬', 'spa', '香水'],
  },
  {
    tagId: 'sport',
    fallbackNames: ['運動'],
    keywords: ['運動', '健身', '健身房', 'worldgym', 'fitness', '瑜伽', '游泳', '羽球', '網球', '籃球', '跑步', '球館', '球拍', '蛋白粉'],
  },
  {
    tagId: 'social',
    fallbackNames: ['社交'],
    keywords: ['社交', '約會', '請客', '聚會', '聯誼', '伴手禮', '交際'],
  },
  {
    tagId: 'medical',
    fallbackNames: ['醫療'],
    keywords: ['醫療', '看醫生', '掛號', '診所', '醫院', '藥局', '買藥', '藥品', '牙醫', '中醫', '眼科', '復健', '健檢', '體檢', '維他命', '保健'],
  },
  {
    tagId: 'pet',
    fallbackNames: ['寵物'],
    keywords: ['寵物', '飼料', '貓砂', '罐頭', '獸醫', '動物醫院', '狗', '貓', '毛孩', '寵物美容'],
  },
  {
    tagId: 'repair',
    fallbackNames: ['維修'],
    keywords: ['維修', '修理', '修繕', '換電池', '修電腦', '修手機', '換螢幕', '清洗冷氣', '水電行', '保養'],
  },
  {
    tagId: 'home',
    fallbackNames: ['居家'],
    keywords: ['居家', '家具', 'ikea', '床單', '棉被', '枕頭', '窗簾', '衛生紙', '清潔劑', '洗衣精', '洗碗精', '收納', '濾網', '燈泡', '家電', '掃把'],
  },
  {
    tagId: 'gift',
    fallbackNames: ['禮金'],
    keywords: ['禮金', '紅包', '白包', '奠儀', '婚禮', '彌月', '生日禮物', '禮物', '送禮', '花束'],
  },
  {
    tagId: 'donation',
    fallbackNames: ['捐款'],
    keywords: ['捐款', '公益', '慈善', '募款', '愛心', '捐贈', '添香油', '香油錢'],
  },
  {
    tagId: 'lottery',
    fallbackNames: ['彩票'],
    keywords: ['彩票', '樂透', '大樂透', '威力彩', '今彩539', '刮刮樂', '運彩', '彩券'],
  },
  {
    tagId: 'kids',
    fallbackNames: ['孩子'],
    keywords: ['孩子', '小孩', '寶寶', '嬰兒', '奶粉', '尿布', '托嬰', '幼稚園', '幼兒園', '安親班', '童裝', '玩具', '零用錢'],
  },
  {
    tagId: 'entertainment',
    fallbackNames: ['娛樂'],
    keywords: [
      '娛樂', '電影', '威秀', '國賓', 'ktv', '唱歌', '錢櫃', '好樂迪', '遊戲', 'steam', 'switch', 'ps5', 'xbox',
      '儲值', '課金', 'netflix', 'spotify', 'disney', 'youtube', '訂閱', '演唱會', '門票', '展覽', '遊樂園', '漫畫', '小說',
    ],
  },
  {
    tagId: 'shopping',
    fallbackNames: ['購物'],
    keywords: ['購物', '蝦皮', 'momo', 'pchome', 'coupang', '酷澎', '淘寶', 'amazon', '全聯', '家樂福', '大潤發', '好市多', 'costco', '寶雅', '屈臣氏', '康是美', '百貨', '日用品', '超市', '採買', '生活用品', '文具'],
  },
];

const INCOME_KEYWORD_RULES: Array<{ tagId: string; fallbackNames: string[]; keywords: string[] }> = [
  {
    tagId: 'rent_subsidy',
    fallbackNames: ['租屋補助'],
    keywords: ['租屋補助', '租金補貼', '住宅補貼', '租補'],
  },
  {
    tagId: 'salary',
    fallbackNames: ['薪水'],
    keywords: ['薪水', '薪資', '月薪', '底薪', '加班費', '年終', '發薪', '工資', '薪餉', '薪'],
  },
  {
    tagId: 'invest',
    fallbackNames: ['理財'],
    keywords: ['理財', '投資', '股息', '配息', '股利', 'etf', '股票', '基金', '利息', '定存', '債券', '收益', '匯差'],
  },
  {
    tagId: 'parttime',
    fallbackNames: ['兼職'],
    keywords: ['兼職', '外快', '接案', '打工', '家教', '稿費', '演講', '時薪', '零工'],
  },
  {
    tagId: 'gift_inc',
    fallbackNames: ['禮金'],
    keywords: ['禮金', '紅包', '壓歲錢', '賀禮', '獎學金', '零用錢'],
  },
  {
    tagId: 'entertainment_inc',
    fallbackNames: ['娛樂'],
    keywords: ['娛樂', '中獎', '發票中獎', '彩券中獎', '樂透中獎', '刮刮樂', '獎金', '二手遊戲'],
  },
];

export function normalizeDateString(raw: string): string {
  const cleaned = raw.trim().split(/[\sT]/)[0] || '';
  if (!cleaned) return '';

  const sepMatch = cleaned.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (sepMatch) {
    const [, y, m, d] = sepMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const compactMatch = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const [, y, m, d] = compactMatch;
    const month = Number(m);
    const day = Number(d);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  return '';
}

export function normalizeAmountValue(raw: string): { amount: number; isNegative: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { amount: 0, isNegative: false };
  const isNegative = trimmed.startsWith('-') || (trimmed.startsWith('(') && trimmed.endsWith(')'));
  const numericStr = trimmed.replace(/[^\d.]/g, '');
  const parsed = Number(numericStr);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { amount: 0, isNegative };
  }
  return { amount: Math.round(parsed * 100) / 100, isNegative };
}

export function normalizeTypeValue(raw: string, amountNegative = false): TransactionType {
  const val = raw.trim().toLowerCase();
  if (
    val === '收入' ||
    val === 'income' ||
    val === 'in' ||
    val === '+' ||
    val.includes('收入') ||
    val.includes('入帳') ||
    val.includes('進帳')
  ) {
    return 'income';
  }
  if (
    val === '支出' ||
    val === 'expense' ||
    val === 'out' ||
    val === '-' ||
    val.includes('支出') ||
    val.includes('消費') ||
    val.includes('花費')
  ) {
    return 'expense';
  }
  return amountNegative ? 'expense' : 'expense';
}

export function autoClassifyTag(
  type: TransactionType,
  categoryText: string,
  noteText: string,
  tags: CategoryTag[]
): { tagId: string; autoMatched: boolean } {
  const sameTypeTags = tags.filter((t) => t.type === type);
  const fallbackTag =
    sameTypeTags.find((t) => t.id === (type === 'expense' ? 'other_exp' : 'other_inc')) ||
    sameTypeTags.find((t) => t.name === '其他') ||
    sameTypeTags[0];

  const catClean = categoryText.trim().toLowerCase();
  const noteClean = noteText.trim().toLowerCase();
  const combined = `${catClean} ${noteClean}`.trim();

  if (!combined) {
    return { tagId: fallbackTag?.id || '', autoMatched: false };
  }

  // 1. Exact match by tag ID or exact name
  if (catClean) {
    const exactCat = sameTypeTags.find(
      (t) => t.id.toLowerCase() === catClean || t.name.toLowerCase() === catClean
    );
    if (exactCat) return { tagId: exactCat.id, autoMatched: true };
  }
  if (noteClean) {
    const exactNote = sameTypeTags.find(
      (t) => t.id.toLowerCase() === noteClean || t.name.toLowerCase() === noteClean
    );
    if (exactNote) return { tagId: exactNote.id, autoMatched: true };
  }

  // 2. Existing tag name appears inside category/note text (excluding generic "其他")
  const nonOtherTags = sameTypeTags
    .filter((t) => t.name !== '其他')
    .slice()
    .sort((a, b) => b.name.length - a.name.length);
  for (const tag of nonOtherTags) {
    if (combined.includes(tag.name.toLowerCase())) {
      return { tagId: tag.id, autoMatched: true };
    }
  }

  // 3. Keyword rules mapped to user's default categories
  const rules = type === 'income' ? INCOME_KEYWORD_RULES : EXPENSE_KEYWORD_RULES;
  for (const rule of rules) {
    if (rule.keywords.length === 0) continue;
    const hit = rule.keywords.some((kw) => combined.includes(kw));
    if (hit) {
      const targetTag =
        sameTypeTags.find((t) => t.id === rule.tagId) ||
        sameTypeTags.find((t) => rule.fallbackNames.includes(t.name));
      if (targetTag) {
        return { tagId: targetTag.id, autoMatched: true };
      }
    }
  }

  return { tagId: fallbackTag?.id || '', autoMatched: false };
}

export function detectDelimiter(text: string): string {
  const firstLines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (firstLines.length === 0) return ',';

  let tabCount = 0;
  let commaCount = 0;
  let semiCount = 0;
  for (const line of firstLines) {
    tabCount += (line.match(/\t/g) || []).length;
    commaCount += (line.match(/,/g) || []).length;
    semiCount += (line.match(/;/g) || []).length;
  }

  if (tabCount >= firstLines.length && tabCount >= commaCount) return '\t';
  if (semiCount > commaCount && semiCount >= firstLines.length) return ';';
  return ',';
}

export function parseDelimitedRows(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const delimiter = detectDelimiter(cleaned);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== '')) {
    rows.push(currentRow);
  }

  return rows;
}

export function inferColumnMapping(firstRow: string[], secondRow?: string[]): {
  hasHeader: boolean;
  mapping: CsvColumnMapping;
} {
  const lower = firstRow.map((h) => h.trim().toLowerCase());

  const findHeaderIndex = (patterns: string[]) =>
    lower.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

  const dateHeaderIdx = findHeaderIndex(['date', '日期', '交易日', '消費日', '時間']);
  const typeHeaderIdx = findHeaderIndex(['type', '類型', '收支', '類別類型']);
  const amountHeaderIdx = findHeaderIndex(['amount', '金額', '價格', '費用', '花費', 'money', 'price']);
  const combinedCatNoteIdx = findHeaderIndex(['category_or_note', '品項', '項目', '明細', '摘要', '說明']);
  const catHeaderIdx = findHeaderIndex(['category', 'tag', '類別', '分類', '類別名稱']);
  const noteHeaderIdx = findHeaderIndex(['note', 'memo', 'remark', '備註', '描述']);

  const looksLikeHeader =
    dateHeaderIdx !== -1 ||
    amountHeaderIdx !== -1 ||
    typeHeaderIdx !== -1 ||
    combinedCatNoteIdx !== -1 ||
    catHeaderIdx !== -1;

  if (looksLikeHeader) {
    const resolvedNoteCol =
      noteHeaderIdx !== -1
        ? noteHeaderIdx
        : combinedCatNoteIdx !== -1
          ? combinedCatNoteIdx
          : catHeaderIdx !== -1
            ? catHeaderIdx
            : -1;

    const resolvedCatCol =
      catHeaderIdx !== -1 ? catHeaderIdx : combinedCatNoteIdx !== -1 ? combinedCatNoteIdx : -1;

    return {
      hasHeader: true,
      mapping: {
        dateCol: dateHeaderIdx !== -1 ? dateHeaderIdx : 0,
        typeCol: typeHeaderIdx,
        categoryCol: resolvedCatCol,
        noteCol: resolvedNoteCol,
        amountCol: amountHeaderIdx !== -1 ? amountHeaderIdx : Math.max(0, firstRow.length - 1),
      },
    };
  }

  // Fallback inference when no header row exists
  const sample = secondRow && secondRow.length >= firstRow.length ? secondRow : firstRow;
  let dateCol = sample.findIndex((c) => normalizeDateString(c) !== '');
  if (dateCol === -1) dateCol = 0;

  let typeCol = sample.findIndex((c) => ['支出', '收入', 'expense', 'income'].includes(c.trim().toLowerCase()));
  let amountCol = -1;
  for (let i = sample.length - 1; i >= 0; i--) {
    if (i === dateCol || i === typeCol) continue;
    if (/^-?[\d,.$NT元\s]+$/.test(sample[i]) && normalizeAmountValue(sample[i]).amount > 0) {
      amountCol = i;
      break;
    }
  }
  if (amountCol === -1) amountCol = Math.max(0, sample.length - 1);

  const textCol = sample.findIndex(
    (_, idx) => idx !== dateCol && idx !== typeCol && idx !== amountCol
  );

  return {
    hasHeader: false,
    mapping: {
      dateCol,
      typeCol,
      categoryCol: textCol,
      noteCol: textCol,
      amountCol,
    },
  };
}

export function buildParsedImportRows(
  rawRows: string[][],
  hasHeader: boolean,
  mapping: CsvColumnMapping,
  tags: CategoryTag[]
): ParsedImportRow[] {
  const dataRows = hasHeader ? rawRows.slice(1) : rawRows;
  const results: ParsedImportRow[] = [];

  dataRows.forEach((cells, idx) => {
    const rawDate = cells[mapping.dateCol] || '';
    const rawType = mapping.typeCol >= 0 ? cells[mapping.typeCol] || '' : '';
    const rawCat = mapping.categoryCol >= 0 ? cells[mapping.categoryCol] || '' : '';
    const rawNote = mapping.noteCol >= 0 ? cells[mapping.noteCol] || '' : '';
    const rawAmount = cells[mapping.amountCol] || '';

    const normalizedDate = normalizeDateString(rawDate);
    const { amount, isNegative } = normalizeAmountValue(rawAmount);
    const type = normalizeTypeValue(rawType, isNegative);

    const { tagId, autoMatched } = autoClassifyTag(type, rawCat, rawNote, tags);
    const finalNote = rawNote.trim() || rawCat.trim();

    let warning: string | undefined;
    if (!normalizedDate) {
      warning = `日期格式無法辨識（${rawDate || '空白'}）`;
    } else if (amount <= 0) {
      warning = `金額無效（${rawAmount || '空白'}）`;
    }

    results.push({
      rowIndex: hasHeader ? idx + 2 : idx + 1,
      date: normalizedDate,
      type,
      tagId,
      autoMatched,
      amount,
      note: finalNote,
      rawCategoryOrNote: rawCat || rawNote,
      included: !warning,
      warning,
    });
  });

  return results;
}
