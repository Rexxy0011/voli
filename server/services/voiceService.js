import { GoogleGenAI } from '@google/genai';
import { createModelForProvider, generateWithRetry } from './aiProvider.js';

export const PRESET_VOICES = [
  { name: 'Kore', tone: 'Firm & Clear', gender: 'Female' },
  { name: 'Puck', tone: 'Upbeat & Friendly', gender: 'Male' },
  { name: 'Aoede', tone: 'Warm & Expressive', gender: 'Female' },
  { name: 'Charon', tone: 'Calm & Authoritative', gender: 'Male' },
  { name: 'Fenrir', tone: 'Energetic & Bold', gender: 'Male' },
  { name: 'Leda', tone: 'Youthful & Bright', gender: 'Female' },
  { name: 'Zephyr', tone: 'Breezy & Natural', gender: 'Neutral' },
  { name: 'Orus', tone: 'Deep & Steady', gender: 'Male' },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ar-XA', label: 'Arabic' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese (Mandarin)' },
];

function getGeminiKey() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return key && !key.startsWith('your_') ? key : null;
}

export async function listAvailableVoices() {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    return {
      source: 'curated',
      geminiLiveReady: false,
      voices: PRESET_VOICES,
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });
    if (ai.voices?.list) {
      const response = await ai.voices.list({ type: ['prebuilt'] });
      const fetched = [];
      for await (const voice of response) {
        const name = voice?.name || voice?.id;
        if (name) {
          fetched.push({
            name,
            tone: voice?.description || 'Gemini Live Preset',
            gender: voice?.gender || 'Preset',
          });
        }
        if (fetched.length >= 24) break;
      }
      if (fetched.length > 0) {
        return { source: 'gemini-live-api', geminiLiveReady: true, voices: fetched };
      }
    }
  } catch (err) {
    console.warn('[VoiceService] Could not fetch live voices, using curated list:', err.message);
  }

  return {
    source: 'curated',
    geminiLiveReady: true,
    voices: PRESET_VOICES,
  };
}

// Mints a short-lived v1beta Ephemeral Token locked to gemini-4-live for direct browser WebSockets
export async function mintLiveEphemeralToken({
  systemInstruction,
  voiceName = 'Kore',
  tools = [],
  languageCode,
}) {
  const apiKey = getGeminiKey();
  if (!apiKey) {
    return {
      mode: 'browser-voice',
      geminiLiveReady: false,
      model: 'web-speech-fallback',
      reason:
        'GEMINI_API_KEY is not set in server/.env, so browser voice mode is active. Add GEMINI_API_KEY to switch to Gemini 4 Live audio.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta' },
  });

  const now = Date.now();
  const expireTime = new Date(now + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(now + 2 * 60 * 1000).toISOString();

  const liveConfig = {
    sessionResumption: {},
    responseModalities: ['AUDIO'],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName },
      },
      ...(languageCode ? { languageCode } : {}),
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    ...(systemInstruction
      ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
      : {}),
    ...(tools.length > 0 ? { tools } : {}),
  };

  const token = await ai.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      liveConnectConstraints: {
        model: 'gemini-4-live',
        config: liveConfig,
      },
    },
  });

  return {
    mode: 'gemini-live',
    geminiLiveReady: true,
    model: 'gemini-4-live',
    token: token.name,
    wsUrl: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(
      token.name
    )}`,
    expiresAt: expireTime,
    voiceName,
  };
}

// Generates the self-contained Voice & Chat Concierge component embedded into generated sites
export function generateVoiceWidgetComponentCode(config, projectId) {
  const name = JSON.stringify(config.assistantName || 'Site Concierge');
  const greeting = JSON.stringify(
    config.greeting || 'Hi! Ask me anything about this product by voice or chat.'
  );
  const voiceName = JSON.stringify(config.voiceName || 'Kore');
  const language = JSON.stringify(config.language || 'en-US');
  const accent = config.accentColor || 'indigo';
  const pid = JSON.stringify(String(projectId));

  return `import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, MessageCircle, Send, Volume2, VolumeX, X, AudioLines } from 'lucide-react';

export default function VoiceAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: ${greeting} }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState(true);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  const speak = (text) => {
    if (!voiceReply || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = ${language};
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  const askAssistant = async (questionText) => {
    const clean = questionText.trim();
    if (!clean || loading) return;

    const nextHistory = [...messages, { role: 'user', text: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const apiBase = window.location.origin.startsWith('http') ? window.location.origin : '';
      const res = await fetch(apiBase + '/api/project/public/' + ${pid} + '/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean, history: nextHistory.slice(-6) }),
      });
      const data = await res.json();
      const reply = data?.reply || 'Thanks for reaching out! How else can I help?';
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
      speak(reply);
    } catch {
      const fallback = 'I am ready to help! Please try again in a moment.';
      setMessages((prev) => [...prev, { role: 'assistant', text: fallback }]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Voice input requires Chrome or Edge. You can still type your question below.' }
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = ${language};
    rec.interimResults = false;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) askAssistant(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 font-sans">
      {open && (
        <div className="mb-3 w-80 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[470px]">
          <div className="bg-${accent}-600 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <AudioLines size={15} />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">${name.replace(/^"|"$/g, '')}</div>
                <div className="text-[11px] text-white/80">AI Voice & Chat · Voice: ${voiceName.replace(/^"|"$/g, '')}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVoiceReply((v) => !v)}
                title={voiceReply ? 'Mute voice replies' : 'Enable voice replies'}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                {voiceReply ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50 min-h-[220px]">
            {messages.map((m, idx) => (
              <div key={idx} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={
                    m.role === 'user'
                      ? 'max-w-[82%] rounded-2xl rounded-br-sm bg-${accent}-600 text-white px-3.5 py-2 text-xs leading-relaxed'
                      : 'max-w-[85%] rounded-2xl rounded-bl-sm bg-white border border-slate-200 text-slate-800 px-3.5 py-2 text-xs leading-relaxed shadow-2xs'
                  }
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-400 italic px-1">Thinking...</div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askAssistant(input);
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoice}
              title={listening ? 'Stop listening' : 'Speak a question'}
              className={
                listening
                  ? 'p-2 rounded-full bg-red-500 text-white animate-pulse cursor-pointer shrink-0'
                  : 'p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0'
              }
            >
              {listening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-full px-3.5 py-2 text-slate-800 focus:outline-none focus:border-${accent}-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded-full bg-${accent}-600 hover:bg-${accent}-700 text-white disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full bg-${accent}-600 hover:bg-${accent}-700 text-white px-4 py-3 text-xs font-semibold shadow-xl transition-transform hover:scale-105 cursor-pointer"
      >
        <MessageCircle size={17} />
        <span>{open ? 'Hide Assistant' : ${name}}</span>
      </button>
    </div>
  );
}
`;
}

// Answers visitor questions grounded in the project's Knowledge Base + site content
export async function answerPublicAssistantQuestion({ project, message, history = [] }) {
  const widget = project?.voiceWidget || {};
  const kb = (widget.knowledgeBase || '').trim();
  const siteSummary = `Website: "${project?.title}". Original description: "${project?.prompt}".`;

  const { model, info } = createModelForProvider();

  if (!info.isDemo && model) {
    const system = `You are "${widget.assistantName || 'Site Concierge'}", the embedded AI voice & chat assistant for ${project?.title || 'this website'}.
Keep answers concise (2-3 spoken-friendly sentences), helpful, and grounded ONLY in the website info and Knowledge Base below.
${widget.systemInstructions || ''}

Website Info:
${siteSummary}

Knowledge Base / FAQs:
${kb || '(No custom FAQ uploaded. Answer based on the product info above.)'}`;

    const historyText = history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'Visitor' : 'Assistant'}: ${h.text}`)
      .join('\n');

    const reply = await generateWithRetry({
      model,
      system,
      prompt: `${historyText ? `${historyText}\n` : ''}Visitor: ${message}`,
      maxRetries: 1,
      temperature: 0.4,
    });
    return reply.trim();
  }

  // Smart Demo Mode Knowledge Base retrieval (ranks paragraphs/lines by token overlap)
  const qTokens = message
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);

  if (kb) {
    // Keep Q&A pairs together by splitting on blank lines or before a new Q:/heading (never splitting A: away from Q:)
    const chunks = kb
      .split(/\n\s*\n+|\n(?=Q:|##|###)/i)
      .map((c) => c.trim())
      .filter(Boolean);

    let bestChunk = '';
    let bestScore = 0;

    for (const chunk of chunks) {
      const lower = chunk.toLowerCase();
      let score = 0;
      for (const tok of qTokens) {
        if (lower.includes(tok)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestChunk = chunk;
      }
    }

    if (bestScore > 0 && bestChunk) {
      // If chunk is a "Q: ...\nA: ..." pair, return the clean Answer text directly
      const answerMatch = bestChunk.match(/\bA:\s*([\s\S]+)/i);
      const replyText = answerMatch ? answerMatch[1].trim() : bestChunk;
      return replyText.length > 320 ? `${replyText.slice(0, 320)}...` : replyText;
    }
  }

  // Fallback context-aware reply from site copy
  const lowerMsg = message.toLowerCase();
  if (/hour|open|time|location|address/.test(lowerMsg)) {
    return `${project?.title} is ready to serve you! Check our Contact & Footer section for hours, or upload your exact store hours to my Knowledge Base in Voli.`;
  }
  if (/price|cost|menu|plan|tier/.test(lowerMsg)) {
    return `You can check all plans and pricing in the Pricing or Menu section on this page. Click any card to get started.`;
  }
  return `Thanks for asking about ${project?.title}! ${
    kb
      ? 'I checked our FAQ docs. Feel free to ask a more specific question about our plans, pricing, or policies.'
      : 'You can check our features, pricing, and reviews on this page, or add custom FAQs in the Voice Widget panel.'
  }`;
}
