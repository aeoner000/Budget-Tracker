import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '1mb' }));

interface TagSummaryInput {
  name: string;
  type: 'expense' | 'income';
  amount: number;
  percentage: number;
  budget?: number;
}

interface AnalyzeRequestBody {
  scopeLabel?: string;
  totalIncome?: number;
  totalExpense?: number;
  balance?: number;
  monthlyBudget?: number;
  tagBreakdown?: TagSummaryInput[];
  recentTransactions?: Array<{
    date: string;
    type: 'expense' | 'income';
    tagName: string;
    amount: number;
    note: string;
  }>;
  userQuestion?: string;
}

app.post('/api/analyze', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(400).json({
      error: '尚未設定 GEMINI_API_KEY，請至 AI Studio 右上角 Settings > Secrets 新增您的 Gemini API Key。',
    });
    return;
  }

  try {
    const body = (req.body || {}) as AnalyzeRequestBody;
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const summaryContext = {
      scopeLabel: body.scopeLabel || '本月',
      totalIncome: Number(body.totalIncome || 0),
      totalExpense: Number(body.totalExpense || 0),
      balance: Number(body.balance || 0),
      monthlyBudget: Number(body.monthlyBudget || 0),
      tagBreakdown: Array.isArray(body.tagBreakdown) ? body.tagBreakdown.slice(0, 20) : [],
      recentTransactions: Array.isArray(body.recentTransactions)
        ? body.recentTransactions.slice(0, 35)
        : [],
    };

    const userQuestion = (body.userQuestion || '').trim();
    const prompt = [
      '請根據以下使用者的個人記帳數據（幣別：新台幣 NT$），提供專業、親切、具體可執行的財務分析報告。',
      userQuestion ? `使用者額外提問：「${userQuestion}」` : '請著重消費結構、預算控制與儲蓄建議。',
      `記帳數據摘要：\n${JSON.stringify(summaryContext, null, 2)}`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          '你是一位貼心務實的個人財務顧問，使用繁體中文回答。請根據實際數字給出精準洞察，避免空泛陳詞，每點建議控制在簡潔的 1-2 句話內。',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: '整體收支與結餘狀況的簡潔總評（2-3句）。',
            },
            highlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 個從數據中觀察到的關鍵消費或收入特徵（包含具體類別名稱與金額或百分比）。',
            },
            overspendingAlerts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '超支或接近預算上限的類別提醒（若無超支，可說明目前預算控制良好）。',
            },
            actionableTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 個具體可執行的理財或節流行動建議。',
            },
          },
          required: ['summary', 'highlights', 'overspendingAlerts', 'actionableTips'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    res.json({ analysis: parsed });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI 分析服務暫時發生錯誤';
    const status =
      message.includes('API_KEY_INVALID') || message.includes('400')
        ? 400
        : message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : 500;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
