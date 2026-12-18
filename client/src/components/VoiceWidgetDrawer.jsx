import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BookOpen,
  Check,
  FileUp,
  Globe,
  Loader2,
  Play,
  Square,
  X,
} from 'lucide-react';
import { voiceAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import { getVoiceMeta, VOICE_METADATA, VoiceSwatch } from './VoiceOrbVisual';

const ACCENT_SWATCHES = [
  { id: 'rose', label: 'Crimson', hex: '#C8142E' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#D97706' },
  { id: 'sky', label: 'Sky', hex: '#0284C7' },
  { id: 'violet', label: 'Violet', hex: '#7C3AED' },
  { id: 'orange', label: 'Orange', hex: '#EA580C' },
];

const SAMPLE_FAQ = `Q: What are your opening hours?
A: We are open daily from 7:00 AM to 9:00 PM, including weekends and holidays.

Q: Do you offer online ordering or free consultations?
A: Yes. Click the primary button at the top of the page to place an order or book an intro session in under 30 seconds.

Q: What is your refund or satisfaction policy?
A: Every order and subscription comes with a 100% satisfaction guarantee and responsive support.`;

export default function VoiceWidgetDrawer({ open, onClose, project, onSaveWidget, saving }) {
  const { selectedVoice, setSelectedVoice, selectedLanguage, setSelectedLanguage } =
    useAppContext();

  const [tab, setTab] = useState('voice'); // 'voice' | 'agent' | 'knowledge'
  const [enabled, setEnabled] = useState(false);
  const [assistantName, setAssistantName] = useState('Site Concierge');
  const [greeting, setGreeting] = useState(
    'Hi! Ask me anything about this product by voice or chat.'
  );
  const [voiceName, setVoiceName] = useState(selectedVoice || 'Kore');
  const [language, setLanguage] = useState(selectedLanguage || 'en-US');
  const [accentColor, setAccentColor] = useState('rose');
  const [knowledgeBase, setKnowledgeBase] = useState('');
  const [kbFileName, setKbFileName] = useState('');
  const [systemInstructions, setSystemInstructions] = useState('');
  const [playingVoice, setPlayingVoice] = useState(null);

  const [voices, setVoices] = useState(
    Object.values(VOICE_METADATA).map((v) => ({
      name: v.name,
      tone: v.tone,
      gender: v.gender,
    }))
  );
  const [languages, setLanguages] = useState([
    { code: 'en-US', label: 'English (US)' },
    { code: 'en-GB', label: 'English (UK)' },
    { code: 'es-ES', label: 'Spanish' },
    { code: 'fr-FR', label: 'French' },
    { code: 'de-DE', label: 'German' },
    { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  ]);

  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) {
      window.speechSynthesis?.cancel();
      setPlayingVoice(null);
      return;
    }
    const cfg = project?.voiceWidget || {};
    setEnabled(Boolean(cfg.enabled));
    setAssistantName(cfg.assistantName || `${project?.title || 'Site'} Concierge`);
    setGreeting(
      cfg.greeting ||
        `Hi! Welcome to ${project?.title || 'our site'}. Ask me anything by voice or chat.`
    );
    setVoiceName(cfg.voiceName || selectedVoice || 'Kore');
    setLanguage(cfg.language || selectedLanguage || 'en-US');
    setAccentColor(cfg.accentColor || project?.theme?.primaryColor || 'rose');
    setKnowledgeBase(cfg.knowledgeBase || '');
    setKbFileName(cfg.kbFileName || '');
    setSystemInstructions(cfg.systemInstructions || '');

    voiceAPI
      .listVoices()
      .then((data) => {
        if (data?.voices?.length) setVoices(data.voices);
        if (data?.languages?.length) setLanguages(data.languages);
      })
      .catch(() => {});
  }, [open, project, selectedVoice, selectedLanguage]);

  if (!open) return null;

  const handlePreviewVoice = (e, targetVoice) => {
    e.stopPropagation();
    if (playingVoice === targetVoice.name) {
      window.speechSynthesis?.cancel();
      setPlayingVoice(null);
      return;
    }
    if (!window.speechSynthesis) {
      toast.error('Audio preview is unavailable in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const meta = getVoiceMeta(targetVoice.name);
    const sample = greeting.trim() || `Hi, I am ${targetVoice.name}, your ${assistantName}.`;
    const utter = new SpeechSynthesisUtterance(sample);
    utter.lang = language || 'en-US';
    utter.pitch = meta.pitch;
    utter.rate = meta.rate;
    utter.onend = () => setPlayingVoice(null);
    utter.onerror = () => setPlayingVoice(null);
    setPlayingVoice(targetVoice.name);
    window.speechSynthesis.speak(utter);
  };

  const handleUploadKbFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').slice(0, 25000);
      setKnowledgeBase(content);
      setKbFileName(file.name);
      toast.success(`Loaded knowledge file: ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSelectedVoice(voiceName);
    setSelectedLanguage(language);
    await onSaveWidget({
      enabled,
      assistantName: assistantName.trim() || 'Site Concierge',
      greeting: greeting.trim(),
      voiceName,
      language,
      accentColor,
      knowledgeBase,
      kbFileName,
      systemInstructions: systemInstructions.trim(),
    });
  };

  const activeAccentHex =
    ACCENT_SWATCHES.find((a) => a.id === accentColor)?.hex || '#C8142E';

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[70] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <form
        data-lenis-prevent
        onSubmit={handleSave}
        className="voli-drawer-enter w-full max-w-[448px] bg-[#FAF9F6] h-full shadow-2xl border-l border-black/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Architectural Drawer Header */}
        <div className="px-5 py-4 bg-[#0c0b0f] text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="voli-heading text-[15px] text-white">Site Voice Agent</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Embed a conversational Gemini voice and chat orb into your live product
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Close voice agent drawer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Compact Live Agent Preview + Enable Toggle */}
          <div className="mt-4 rounded-xl bg-white/[0.05] border border-white/[0.09] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <VoiceSwatch voiceName={voiceName} size={30} active={enabled} />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                  <span>{assistantName || 'Site Concierge'}</span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: activeAccentHex }}
                  />
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  Voice: {voiceName} · {enabled ? 'Visible on site' : 'Disabled'}
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((v) => !v)}
              className={`w-10 h-5.5 rounded-full p-0.5 transition cursor-pointer shrink-0 flex items-center ${
                enabled ? 'bg-[#C8142E]' : 'bg-white/20'
              }`}
            >
              <span
                className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                  enabled ? 'translate-x-4.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Underline Tabs */}
        <div className="px-5 pt-3 bg-[#FAF9F6] border-b border-black/[0.08] flex items-center gap-6 shrink-0">
          {[
            { id: 'voice', label: 'Voice' },
            { id: 'agent', label: 'Agent' },
            { id: 'knowledge', label: 'Knowledge' },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative pb-2.5 text-xs font-medium transition cursor-pointer ${
                  active ? 'text-[#111113] font-semibold' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scrollbar text-xs">
          {tab === 'voice' && (
            <>
              {/* Language Selector */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-black/[0.07] px-3.5 py-2.5">
                <span className="inline-flex items-center gap-2 font-medium text-zinc-700">
                  <Globe size={13} className="text-zinc-400" />
                  Spoken language
                </span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#111113] focus:outline-none cursor-pointer"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Interactive Gemini Voice Picker with Play Audition */}
              <div>
                <div className="text-xs font-medium text-zinc-600 mb-2">
                  Choose Gemini voice
                </div>
                <div className="rounded-xl bg-white border border-black/[0.07] divide-y divide-black/[0.06] overflow-hidden">
                  {voices.map((v) => {
                    const meta = getVoiceMeta(v.name);
                    const isSelected = voiceName === v.name;
                    const isPlaying = playingVoice === v.name;

                    return (
                      <div
                        key={v.name}
                        onClick={() => setVoiceName(v.name)}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer ${
                          isSelected ? 'bg-[#FAF9F6]' : 'hover:bg-zinc-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => handlePreviewVoice(e, v)}
                            aria-label={isPlaying ? `Stop ${v.name}` : `Preview ${v.name}`}
                            className="relative w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer group"
                          >
                            <VoiceSwatch voiceName={v.name} size={32} active={isPlaying} />
                            <span className="absolute inset-0 rounded-full bg-black/25 group-hover:bg-black/45 flex items-center justify-center text-white transition">
                              {isPlaying ? (
                                <Square size={10} fill="currentColor" />
                              ) : (
                                <Play size={11} fill="currentColor" className="ml-0.5" />
                              )}
                            </span>
                          </button>

                          <div className="min-w-0">
                            <div className="font-semibold text-[#111113] flex items-center gap-1.5">
                              <span>{v.name}</span>
                              <span className="text-[10px] font-normal text-zinc-400">
                                {v.gender || meta.gender}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {v.tone || meta.tone} · {meta.useCase}
                            </div>
                          </div>
                        </div>

                        {isSelected ? (
                          <span className="w-5 h-5 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0">
                            <Check size={11} strokeWidth={2.5} />
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 shrink-0">Select</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'agent' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Assistant display name
                </label>
                <input
                  type="text"
                  value={assistantName}
                  onChange={(e) => setAssistantName(e.target.value)}
                  className="w-full rounded-xl bg-white border border-black/[0.09] px-3.5 py-2.5 text-xs text-[#111113] focus:border-[#111113] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  First greeting message
                </label>
                <textarea
                  rows={3}
                  value={greeting}
                  onChange={(e) => setGreeting(e.target.value)}
                  className="w-full rounded-xl bg-white border border-black/[0.09] px-3.5 py-2.5 text-xs text-[#111113] focus:border-[#111113] focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  System instructions (optional)
                </label>
                <textarea
                  rows={3}
                  value={systemInstructions}
                  onChange={(e) => setSystemInstructions(e.target.value)}
                  placeholder="e.g. Keep answers under two sentences and invite visitors to book a tasting."
                  className="w-full rounded-xl bg-white border border-black/[0.09] px-3.5 py-2.5 text-xs text-[#111113] placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-700 mb-2">Orb accent color</div>
                <div className="flex items-center gap-2.5">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const active = accentColor === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => setAccentColor(swatch.id)}
                        title={swatch.label}
                        aria-label={swatch.label}
                        className={`w-7 h-7 rounded-full transition cursor-pointer flex items-center justify-center ${
                          active ? 'ring-2 ring-[#111113] ring-offset-2 ring-offset-[#FAF9F6]' : ''
                        }`}
                        style={{ background: swatch.hex }}
                      >
                        {active && <Check size={12} className="text-white" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'knowledge' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                  <BookOpen size={13} className="text-zinc-400" />
                  <span>Knowledge Base &amp; FAQs</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKnowledgeBase(SAMPLE_FAQ);
                      setKbFileName('sample-faq.txt');
                    }}
                    className="text-[11px] font-semibold text-[#C8142E] hover:underline cursor-pointer"
                  >
                    Load sample
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] bg-white hover:bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 cursor-pointer"
                  >
                    <FileUp size={11} /> Upload file
                  </button>
                </div>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.csv,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadKbFile(f);
                  e.target.value = '';
                }}
              />

              {kbFileName && (
                <div className="rounded-xl bg-white border border-black/[0.08] px-3 py-2 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-700 font-medium truncate">
                    Attached: {kbFileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setKnowledgeBase('');
                      setKbFileName('');
                    }}
                    className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              <textarea
                rows={10}
                value={knowledgeBase}
                onChange={(e) => setKnowledgeBase(e.target.value)}
                placeholder="Paste product FAQs, pricing, hours, or policies. The voice agent answers visitors directly from this context."
                className="w-full rounded-xl bg-white border border-black/[0.09] p-3.5 text-xs text-[#111113] placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none leading-relaxed"
              />
            </div>
          )}
        </div>

        {/* Clean Footer Action */}
        <div className="p-4 border-t border-black/[0.08] bg-white">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-[#111113] hover:bg-[#C8142E] text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            <span>
              {saving
                ? 'Updating site...'
                : enabled
                ? `Save & embed ${voiceName} agent`
                : 'Save voice agent settings'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
