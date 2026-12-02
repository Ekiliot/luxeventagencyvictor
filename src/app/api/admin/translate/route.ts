import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/db';

type LangCode = 'ru' | 'ro' | 'en';
type LocalizedInput = Partial<Record<LangCode, string>>;

const LANGS: LangCode[] = ['ru', 'ro', 'en'];

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

/**
 * Fallback translator using Google Translate GTX JSON endpoint (requires no API key).
 */
async function translateViaGoogleGtx(
  text: string,
  sourceLang: LangCode,
  targetLang: LangCode
): Promise<string> {
  if (!text.trim() || sourceLang === targetLang) return text;

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
    text
  )}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Google Translate HTTP ${res.status}`);
  }

  const data = await res.json();
  if (Array.isArray(data) && Array.isArray(data[0])) {
    return data[0].map((segment: any) => segment?.[0] || '').join('');
  }
  return text;
}

/**
 * Primary AI translator using Gemini 2.5 Flash (when GEMINI_API_KEY is configured).
 */
async function translateBatchViaGemini(
  tasks: Record<string, { sourceLang: LangCode; sourceText: string; targets: LangCode[] }>,
  apiKey: string
): Promise<Record<string, Partial<Record<LangCode, string>>>> {
  const prompt = `You are a professional translator for "Luxe Event Agency" (a luxury event decor, photozone, catering & event planning agency in Moldova).
Translate each field in the JSON object below from its sourceText (sourceLang) into the requested target languages ("ru" = Russian, "ro" = Romanian, "en" = English).
Rules:
- Keep luxury event terminology natural, idiomatic, and concise (e.g., "Фотозона" -> RO: "Fotozonă", EN: "Photozone"; "Кэнди-бар" -> RO: "Candy Bar", EN: "Candy Bar"; "Под ключ" -> RO: "La cheie", EN: "Turnkey").
- Preserve line breaks (\\n) if the sourceText has multiple lines.
- Return ONLY valid JSON matching the exact keys of the input, mapping each field key to an object of translated strings for its target languages.

Input:
${JSON.stringify(tasks, null, 2)}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty Gemini response');
  }

  return JSON.parse(rawText);
}

export async function POST(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const fields: Record<string, LocalizedInput> = body?.fields || {};
    const forceOverwrite = Boolean(body?.force);

    const result: Record<string, Record<LangCode, string>> = {};
    const tasks: Record<
      string,
      { sourceLang: LangCode; sourceText: string; targets: LangCode[] }
    > = {};

    for (const [key, val] of Object.entries(fields)) {
      const clean: Record<LangCode, string> = {
        ru: (val?.ru || '').trim(),
        ro: (val?.ro || '').trim(),
        en: (val?.en || '').trim(),
      };
      result[key] = { ...clean };

      // Pick first non-empty language as source (priority: ru -> ro -> en)
      const sourceLang = LANGS.find((l) => clean[l].length > 0);
      if (!sourceLang) continue;

      const sourceText = clean[sourceLang];

      // Missing targets: empty strings, OR identical copy of sourceText (from legacy auto-copy), OR force=true
      const targets = LANGS.filter((l) => {
        if (l === sourceLang) return false;
        if (forceOverwrite) return true;
        if (!clean[l]) return true;
        // If target has exact same Cyrillic/source text of length > 2, treat as untranslated placeholder
        if (clean[l] === sourceText && /[а-яё]/i.test(sourceText)) return true;
        return false;
      });

      if (targets.length > 0) {
        tasks[key] = { sourceLang, sourceText, targets };
      }
    }

    if (Object.keys(tasks).length === 0) {
      return NextResponse.json({ translated: result, provider: 'none' });
    }

    const geminiKey =
      process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '';
    const hasValidGeminiKey =
      Boolean(geminiKey) && !geminiKey.includes('your_gemini_api_key');

    let provider: 'gemini' | 'google' = 'google';

    if (hasValidGeminiKey) {
      try {
        const aiOut = await translateBatchViaGemini(tasks, geminiKey);
        for (const [key, task] of Object.entries(tasks)) {
          for (const tl of task.targets) {
            const tr = aiOut?.[key]?.[tl];
            if (typeof tr === 'string' && tr.trim()) {
              result[key][tl] = tr.trim();
            }
          }
        }
        provider = 'gemini';
        return NextResponse.json({ translated: result, provider });
      } catch (err) {
        console.warn('Gemini translation failed, falling back to Google Translate:', err);
      }
    }

    // Google Translate fallback (zero API key required)
    await Promise.all(
      Object.entries(tasks).map(async ([key, task]) => {
        await Promise.all(
          task.targets.map(async (tl) => {
            try {
              const translatedStr = await translateViaGoogleGtx(
                task.sourceText,
                task.sourceLang,
                tl
              );
              if (translatedStr.trim()) {
                result[key][tl] = translatedStr.trim();
              }
            } catch (e) {
              console.error(`Fallback translate error [${key} -> ${tl}]:`, e);
            }
          })
        );
      })
    );

    return NextResponse.json({ translated: result, provider });
  } catch (error) {
    console.error('Translate API error:', error);
    return NextResponse.json({ error: 'Ошибка автоматического перевода' }, { status: 500 });
  }
}
