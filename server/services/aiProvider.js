import { generateText } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';

export const MODEL_CATALOG = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', badge: 'Fast · Free', provider: 'gemini' },
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', badge: 'Free · Reasoning', provider: 'gemini' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon', badge: 'Paid · Pro code', provider: 'gemini' },
    { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', badge: 'Paid · Deep', provider: 'gemini' },
  ],
  openrouter: [
    { id: 'anthropic/claude-sonnet-4', label: 'Claude Sonnet 4', badge: 'Best code', provider: 'openrouter' },
    { id: 'google/gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Reasoning', provider: 'openrouter' },
    { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Fast', provider: 'openrouter' },
    { id: 'openai/gpt-4o', label: 'GPT-4o', badge: 'Balanced', provider: 'openrouter' },
    { id: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek V3', badge: 'Value', provider: 'openrouter' },
  ],
  openai: [
    { id: 'gpt-4o', label: 'GPT-4o', badge: 'Best code', provider: 'openai' },
    { id: 'gpt-4o-mini', label: 'GPT-4o mini', badge: 'Fast', provider: 'openai' },
  ],
};

function isConfiguredKey(value) {
  const trimmed = (value || '').trim();
  return Boolean(trimmed && !trimmed.startsWith('your_') && trimmed !== 'demo');
}

export function getActiveProviderInfo(overrideProvider, overrideModel) {
  const configured = (overrideProvider || process.env.AI_PROVIDER || 'auto').trim().toLowerCase();

  const availableProviders = {
    openrouter: isConfiguredKey(process.env.OPENROUTER_API_KEY),
    gemini: isConfiguredKey(process.env.GEMINI_API_KEY),
    openai: isConfiguredKey(process.env.OPENAI_API_KEY),
  };

  const cleanOverrideModel =
    typeof overrideModel === 'string' && overrideModel.trim() && overrideModel.trim() !== 'auto'
      ? overrideModel.trim()
      : '';

  // Infer exact provider from selected catalog model when provider is 'auto'
  let inferredProvider = configured;
  if (cleanOverrideModel && (inferredProvider === 'auto' || !inferredProvider)) {
    for (const [prov, models] of Object.entries(MODEL_CATALOG)) {
      if (availableProviders[prov] && models.some((m) => m.id === cleanOverrideModel)) {
        inferredProvider = prov;
        break;
      }
    }
  }

  let provider = inferredProvider;

  if (provider === 'auto') {
    if (availableProviders.openrouter) provider = 'openrouter';
    else if (availableProviders.gemini) provider = 'gemini';
    else if (availableProviders.openai) provider = 'openai';
    else provider = 'demo';
  } else if (provider !== 'demo' && !availableProviders[provider]) {
    provider = 'demo';
  }

  let model = 'built-in-demo-builder';
  if (provider === 'openrouter') {
    const envModel = (process.env.OPENROUTER_MODEL || '').trim();
    model =
      cleanOverrideModel ||
      (envModel && envModel !== 'openrouter/free' ? envModel : 'google/gemini-2.5-flash');
  } else if (provider === 'gemini') {
    const envModel = (process.env.GEMINI_MODEL || '').trim();
    const safeDefault =
      envModel && envModel !== 'gemini-2.5-flash' ? envModel : 'gemini-3.5-flash-lite';
    model = cleanOverrideModel || safeDefault;
  } else if (provider === 'openai') {
    model = cleanOverrideModel || (process.env.OPENAI_MODEL || 'gpt-4o').trim();
  }

  const orderedProviders = [
    provider,
    ...Object.keys(availableProviders).filter((p) => p !== provider),
  ];
  const availableModels = [];
  for (const prov of orderedProviders) {
    if (availableProviders[prov] && MODEL_CATALOG[prov]) {
      availableModels.push(...MODEL_CATALOG[prov]);
    }
  }

  return {
    provider,
    model,
    isDemo: provider === 'demo',
    geminiLiveReady: availableProviders.gemini,
    availableProviders,
    availableModels,
    catalog: MODEL_CATALOG,
  };
}

export function createModelForProvider(overrideProvider, overrideModel) {
  const info = getActiveProviderInfo(overrideProvider, overrideModel);

  if (info.isDemo) {
    return { model: null, info };
  }

  if (info.provider === 'openrouter') {
    const openrouter = createOpenAICompatible({
      name: 'openrouter',
      baseURL: 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      headers: {
        'HTTP-Referer': process.env.CLIENT_URL || 'http://localhost:5178',
        'X-Title': 'Voli',
      },
    });
    return { model: openrouter.chatModel(info.model), info };
  }

  if (info.provider === 'gemini') {
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GEMINI_API_KEY.trim(),
    });
    return { model: google(info.model), info };
  }

  if (info.provider === 'openai') {
    const openai = createOpenAI({
      apiKey: process.env.OPENAI_API_KEY.trim(),
    });
    return { model: openai(info.model), info };
  }

  return { model: null, info: { ...info, provider: 'demo', isDemo: true } };
}

export async function generateWithRetry({
  model,
  system,
  prompt,
  imageDataUrl,
  imageDataUrls,
  maxRetries = 2,
  temperature = 0.4,
  timeoutMs = 90000,
  abortSignal,
}) {
  const images = [];
  if (Array.isArray(imageDataUrls)) {
    for (const img of imageDataUrls) {
      if (typeof img === 'string' && img.trim()) images.push(img.trim());
    }
  }
  if (typeof imageDataUrl === 'string' && imageDataUrl.trim() && !images.includes(imageDataUrl.trim())) {
    images.unshift(imageDataUrl.trim());
  }

  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (abortSignal?.aborted) {
      const cancelErr = new Error('Build cancelled by user.');
      cancelErr.code = 'BUILD_CANCELLED';
      throw cancelErr;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('AI request timed out')), timeoutMs);
    const onParentAbort = () => controller.abort(abortSignal.reason || new Error('Cancelled'));
    if (abortSignal) {
      abortSignal.addEventListener('abort', onParentAbort, { once: true });
    }

    try {
      const callOptions =
        images.length > 0
          ? {
              model,
              system,
              temperature,
              abortSignal: controller.signal,
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: prompt },
                    ...images.slice(0, 6).map((img) => ({ type: 'image', image: img })),
                  ],
                },
              ],
            }
          : {
              model,
              system,
              prompt,
              temperature,
              abortSignal: controller.signal,
            };

      const result = await generateText(callOptions);
      return result.text;
    } catch (err) {
      lastError = err;
      if (abortSignal?.aborted) {
        const cancelErr = new Error('Build cancelled by user.');
        cancelErr.code = 'BUILD_CANCELLED';
        throw cancelErr;
      }
      if (attempt < maxRetries) {
        const delayMs = 900 * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    } finally {
      clearTimeout(timer);
      if (abortSignal) {
        abortSignal.removeEventListener('abort', onParentAbort);
      }
    }
  }
  throw lastError;
}

export function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty AI response');
  }

  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = candidate.slice(firstBrace, lastBrace + 1);
      return JSON.parse(sliced);
    }
    throw new Error('Could not parse JSON from AI response');
  }
}

export function stripCodeFences(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  let text = rawText.trim();
  const fenced = text.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)```$/);
  if (fenced) {
    text = fenced[1].trim();
  } else if (text.includes('```')) {
    const inner = text.match(/```[a-zA-Z0-9_-]*\n([\s\S]*?)```/);
    if (inner) text = inner[1].trim();
  }
  return text;
}
