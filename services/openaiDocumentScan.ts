import Constants from 'expo-constants';

import { DOCUMENT_SCAN_SYSTEM } from '@/constants/documentScanPrompt';
import { normalizeScanResult, type DocumentScanResult } from '@/types/documentScan';

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

type Extra = { openAiApiKey?: string; openAiModel?: string };

function getExtra(): Extra {
  return (Constants.expoConfig?.extra ?? {}) as Extra;
}

function getApiKey(): string {
  const fromProcess = process.env.EXPO_PUBLIC_OPENAI_API_KEY;
  if (typeof fromProcess === 'string' && fromProcess.trim()) return fromProcess.trim();
  const fromExtra = getExtra().openAiApiKey;
  if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
  return '';
}

function getModel(): string {
  const fromProcess = process.env.EXPO_PUBLIC_OPENAI_MODEL;
  if (typeof fromProcess === 'string' && fromProcess.trim()) return fromProcess.trim();
  const fromExtra = getExtra().openAiModel;
  if (typeof fromExtra === 'string' && fromExtra.trim()) return fromExtra.trim();
  return 'gpt-4o';
}

function extractJsonObject(text: string): string {
  const t = text.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/m.exec(t);
  if (fence) return fence[1].trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) return t.slice(start, end + 1);
  return t;
}

export function isOpenAiConfigured(): boolean {
  return getApiKey().length > 0;
}

export async function scanDocumentWithOpenAI(
  base64: string,
  mimeType: string,
): Promise<DocumentScanResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing OpenAI API key. Add EXPO_PUBLIC_OPENAI_API_KEY to your .env file and restart Expo.',
    );
  }

  const dataUrl = `data:${mimeType};base64,${base64}`;

  const res = await fetch(OPENAI_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getModel(),
      temperature: 0.2,
      max_tokens: 4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: DOCUMENT_SCAN_SYSTEM },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyze this document image. Follow the JSON schema exactly.',
            },
            {
              type: 'image_url',
              image_url: { url: dataUrl, detail: 'high' },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    let message = `OpenAI error (${res.status})`;
    try {
      const j = JSON.parse(errText) as { error?: { message?: string } };
      if (j.error?.message) message = j.error.message;
    } catch {
      if (errText) message = errText.slice(0, 200);
    }
    throw new Error(message);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('Empty response from OpenAI.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(extractJsonObject(content)) as Record<string, unknown>;
  } catch {
    throw new Error('Could not parse model output as JSON.');
  }

  return normalizeScanResult(parsed);
}
