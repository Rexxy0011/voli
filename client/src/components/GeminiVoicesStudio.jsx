import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronDown,
  Globe,
  History,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';
import { voiceAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import {
  getVoiceMeta,
  InteractiveVoiceOrb,
  VOICE_METADATA,
  VoiceSwatch,
} from './VoiceOrbVisual';

const FALLBACK_VOICES = Object.values(VOICE_METADATA).map((v) => ({
  name: v.name,
  tone: v.tone,
  gender: v.gender,
}));

const FALLBACK_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
];

const SAMPLE_SCRIPTS = [
  {
    id: 'concierge',
    label: 'Site welcome',
    text: 'Welcome in. Ask me about pricing, opening hours, or bookings and I will help you right away.',
  },
  {
    id: 'launch',
    label: 'Product pitch',
    text: 'Describe what you want to launch, watch Voli assemble the full interface, and publish with one click.',
  },
  {
    id: 'support',
    label: 'Order support',
    text: 'I can check your reservation, share menu recommendations, or send a quick confirmation to your email.',
  },
  {
    id: 'cobuilder',
    label: 'Studio command',
    text: 'Updating your hero typography now and switching the checkout section to a cleaner two-column layout.',
  },
];

const DELIVERY_TAGS = ['[warmly]', '[clearly]', '[calmly]', '[upbeat]'];

const WAVEFORM_BARS = [
  24, 48, 36, 68, 86, 52, 34, 74, 92, 60, 40, 82, 95, 58, 42, 76, 88, 50, 32, 64, 78, 46, 28,
  54, 70, 44, 62, 84, 52, 36, 48, 30,
];

const VOICE_TUNING_KEY = 'voli_voice_tuning_v1';

function loadSavedTuning() {
  try {
    const raw = localStorage.getItem(VOICE_TUNING_KEY);
    if (!raw) return { speed: 1.0, stability: 55, expressiveness: 45, clarityBoost: true };
    const parsed = JSON.parse(raw);
    return {
      speed: Number(parsed.speed) || 1.0,
      stability: Number(parsed.stability ?? 55),
      expressiveness: Number(parsed.expressiveness ?? 45),
      clarityBoost: parsed.clarityBoost !== false,
    };
  } catch {
    return { speed: 1.0, stability: 55, expressiveness: 45, clarityBoost: true };
  }
}

export default function GeminiVoicesStudio({ projects = [], onStartVoiceBuild }) {
  const navigate = useNavigate();
  const {
    selectedVoice,
    setSelectedVoice,
    selectedLanguage,
    setSelectedLanguage,
  } = useAppContext();

  const [voices, setVoices] = useState(FALLBACK_VOICES);
  const [languages, setLanguages] = useState(FALLBACK_LANGUAGES);
  const [geminiReady, setGeminiReady] = useState(false);

  // ElevenLabs-inspired Studio view tabs & right inspector tabs
  const [studioTab, setStudioTab] = useState('speech'); // 'speech' | 'library' | 'agent'
  const [inspectorTab, setInspectorTab] = useState('settings'); // 'settings' | 'history'
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);

  // Script canvas & audio playback state
  const [scriptText, setScriptText] = useState(SAMPLE_SCRIPTS[0].text);
  const [playingVoice, setPlayingVoice] = useState(null);
  const [playProgress, setPlayProgress] = useState(0);
  const [lastPlayedMeta, setLastPlayedMeta] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);

  // Library filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState('All');

  // Granular tuning sliders
  const [tuning, setTuning] = useState(loadSavedTuning);
  const [targetProjectId, setTargetProjectId] = useState(projects[0]?._id || '');

  const progressTimerRef = useRef(null);

  useEffect(() => {
    if (!targetProjectId && projects[0]?._id) {
      setTargetProjectId(projects[0]._id);
    }
  }, [projects, targetProjectId]);

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_TUNING_KEY, JSON.stringify(tuning));
    } catch {
      // ignore storage edge
    }
  }, [tuning]);

  useEffect(() => {
    let active = true;
    voiceAPI
      .listVoices()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.voices) && data.voices.length > 0) {
          setVoices(data.voices);
        }
        if (Array.isArray(data?.languages) && data.languages.length > 0) {
          setLanguages(data.languages);
        }
        setGeminiReady(Boolean(data?.geminiLiveReady));
      })
      .catch(() => {});

    return () => {
      active = false;
      clearInterval(progressTimerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const activeVoiceObj = useMemo(
    () => voices.find((v) => v.name === selectedVoice) || voices[0] || FALLBACK_VOICES[0],
    [voices, selectedVoice]
  );

  const activeMeta = getVoiceMeta(activeVoiceObj.name);

  const filteredVoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return voices.filter((v) => {
      const meta = getVoiceMeta(v.name);
      const gender = v.gender || meta.gender || 'Preset';
      if (genderFilter !== 'All' && gender.toLowerCase() !== genderFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.tone || '').toLowerCase().includes(q) ||
        (meta.useCase || '').toLowerCase().includes(q)
      );
    });
  }, [voices, searchQuery, genderFilter]);

  const stopPlayback = () => {
    clearInterval(progressTimerRef.current);
    window.speechSynthesis?.cancel();
    setPlayingVoice(null);
    setPlayProgress(0);
  };

  const speakSample = (voiceName, rawText) => {
    const cleanText = String(rawText || scriptText)
      .replace(/\[(warmly|clearly|calmly|upbeat)\]/gi, '')
      .trim();
    if (!cleanText) {
      toast.error('Enter a line of text to audition.');
      return;
    }

    if (!window.speechSynthesis) {
      toast.error('Audio preview is unavailable in this browser.');
      return;
    }

    clearInterval(progressTimerRef.current);
    window.speechSynthesis.cancel();

    const meta = getVoiceMeta(voiceName);
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = selectedLanguage || 'en-US';

    // Map ElevenLabs-style tuning sliders onto live playback acoustics
    const expressShift = ((tuning.expressiveness - 50) / 50) * 0.14;
    utter.pitch = Math.max(0.65, Math.min(1.4, meta.pitch + expressShift));
    utter.rate = Math.max(0.7, Math.min(1.35, meta.rate * tuning.speed));

    const browserVoices = window.speechSynthesis.getVoices() || [];
    const langPrefix = (selectedLanguage || 'en-US').slice(0, 2).toLowerCase();
    const langMatches = browserVoices.filter((v) =>
      (v.lang || '').toLowerCase().startsWith(langPrefix)
    );
    if (langMatches.length > 0) {
      const idx = Math.max(0, voices.findIndex((v) => v.name === voiceName)) % langMatches.length;
      utter.voice = langMatches[idx];
    }

    const estMs = Math.max(1800, Math.min(14000, cleanText.length * 62 / tuning.speed));
    const startedAt = Date.now();

    utter.onend = () => {
      clearInterval(progressTimerRef.current);
      setPlayingVoice(null);
      setPlayProgress(100);
      setTimeout(() => setPlayProgress(0), 600);
    };
    utter.onerror = () => {
      clearInterval(progressTimerRef.current);
      setPlayingVoice(null);
      setPlayProgress(0);
    };

    setPlayingVoice(voiceName);
    setPlayProgress(6);
    setLastPlayedMeta({
      voiceName,
      text: cleanText,
      durationSec: Math.max(2, Math.round(estMs / 1000)),
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    setHistoryItems((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        voiceName,
        text: cleanText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev.slice(0, 11),
    ]);

    progressTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setPlayProgress(Math.min(96, Math.round((elapsed / estMs) * 100)));
    }, 90);

    window.speechSynthesis.speak(utter);
  };

  const handleTogglePlayScript = () => {
    if (playingVoice === activeVoiceObj.name) {
      stopPlayback();
      return;
    }
    speakSample(activeVoiceObj.name, scriptText);
  };

  const handleToggleLibraryPlay = (e, voice) => {
    e.stopPropagation();
    if (playingVoice === voice.name) {
      stopPlayback();
      return;
    }
    speakSample(
      voice.name,
      `Hi, I am ${voice.name}. Ready to guide visitors and build live with you on Voli.`
    );
  };

  const handleSelectVoice = (voiceName) => {
    setSelectedVoice(voiceName);
    setVoicePickerOpen(false);
    toast.success(`Active voice set to ${voiceName}`);
  };

  const handleLaunchStudioVoice = (mode) => {
    if (targetProjectId) {
      navigate(`/builder/${targetProjectId}?voice=${mode}`);
    } else if (onStartVoiceBuild) {
      onStartVoiceBuild(activeVoiceObj.name);
    }
  };

  const insertDeliveryTag = (tag) => {
    setScriptText((prev) => {
      const trimmed = prev.trim();
      if (trimmed.startsWith('[')) {
        return trimmed.replace(/^\[[^\]]+\]\s*/, `${tag} `);
      }
      return `${tag} ${trimmed}`;
    });
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 py-7">
      {/* Studio Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-black/[0.08]">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="voli-heading text-[24px] text-[#111113]">Voice Studio</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-black/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  geminiReady ? 'bg-emerald-500' : 'bg-[#C8142E]'
                }`}
              />
              {geminiReady ? 'Gemini 4 Live' : 'Local Preview · Gemini 4 Ready'}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Audition voices, tune pacing and tone, and connect them to your Studio Co-Builder or live site concierge.
          </p>
        </div>

        {/* Clean Underline Mode Switcher */}
        <div className="flex items-center gap-6 self-start sm:self-end -mb-[21px]">
          {[
            { id: 'speech', label: 'Speech Studio' },
            { id: 'library', label: `Voice Library (${voices.length})` },
            { id: 'agent', label: 'Live Orb' },
          ].map((tab) => {
            const active = studioTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStudioTab(tab.id)}
                className={`relative pb-3 text-xs font-medium transition cursor-pointer ${
                  active ? 'text-[#111113] font-semibold' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column ElevenLabs-Inspired Studio Frame */}
      <div className="mt-6 rounded-2xl bg-white border border-black/[0.08] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* LEFT MAIN STAGE (7 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col justify-between bg-white border-b lg:border-b-0 lg:border-r border-black/[0.08]">
          {studioTab === 'speech' && (
            <>
              {/* Distraction-free Script Canvas */}
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/[0.06]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SAMPLE_SCRIPTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setScriptText(sample.text)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                          scriptText === sample.text
                            ? 'bg-[#111113] text-white'
                            : 'bg-[#FAF9F6] text-zinc-600 hover:bg-zinc-200/70'
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {scriptText.length} / 1,000 chars
                  </span>
                </div>

                <textarea
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value.slice(0, 1000))}
                  placeholder="Start typing or paste a greeting to audition how this voice sounds..."
                  className="flex-1 min-h-[240px] w-full py-5 bg-transparent text-[16px] text-[#141416] placeholder:text-zinc-400 leading-[1.65] focus:outline-none resize-none"
                />

                {/* Inline Delivery Cues (ElevenLabs v3 style) */}
                <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-zinc-400 mr-1">Delivery cue:</span>
                    {DELIVERY_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => insertDeliveryTag(tag)}
                        className="rounded-md bg-[#FAF9F6] hover:bg-zinc-200/70 border border-black/[0.06] px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleTogglePlayScript}
                    className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition cursor-pointer ${
                      playingVoice === activeVoiceObj.name
                        ? 'bg-[#C8142E] hover:bg-[#A81026] text-white'
                        : 'bg-[#111113] hover:bg-zinc-800 text-white'
                    }`}
                  >
                    {playingVoice === activeVoiceObj.name ? (
                      <>
                        <Square size={11} fill="currentColor" />
                        <span>Stop audio</span>
                      </>
                    ) : (
                      <>
                        <Play size={12} fill="currentColor" />
                        <span>Generate speech</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Persistent Bottom Audio Player Dock */}
              <div className="px-6 py-4 bg-[#FAF9F6] border-t border-black/[0.08] flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleTogglePlayScript}
                  aria-label={playingVoice ? 'Pause playback' : 'Play sample'}
                  className="w-9 h-9 rounded-full bg-[#111113] hover:bg-[#C8142E] text-white flex items-center justify-center shrink-0 transition cursor-pointer"
                >
                  {playingVoice === activeVoiceObj.name ? (
                    <Pause size={13} fill="currentColor" />
                  ) : (
                    <Play size={13} fill="currentColor" className="ml-0.5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <VoiceSwatch voiceName={activeVoiceObj.name} size={16} />
                      <span className="text-xs font-semibold text-[#111113] truncate">
                        {activeVoiceObj.name}
                      </span>
                      <span className="text-[11px] text-zinc-400 truncate">
                        {lastPlayedMeta?.text
                          ? `"${lastPlayedMeta.text.slice(0, 44)}..."`
                          : activeMeta.tone}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                      {playingVoice ? `${playProgress}%` : `${tuning.speed.toFixed(1)}x`}
                    </span>
                  </div>

                  {/* Minimalist Acoustic Waveform Rail */}
                  <div className="flex items-end gap-[3px] h-5">
                    {WAVEFORM_BARS.map((h, i) => {
                      const barPct = ((i + 1) / WAVEFORM_BARS.length) * 100;
                      const filled = playingVoice && barPct <= playProgress;
                      return (
                        <span
                          key={i}
                          className={`flex-1 rounded-full transition-all duration-150 ${
                            filled ? 'bg-[#C8142E]' : 'bg-zinc-300/80'
                          }`}
                          style={{ height: `${Math.max(18, h)}%` }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {studioTab === 'library' && (
            <div className="p-6 flex-1 flex flex-col">
              {/* Library Search & Gender Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
                <div className="relative flex-1 max-w-xs">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search voices or tone..."
                    className="w-full rounded-full bg-[#FAF9F6] border border-black/[0.08] pl-8 pr-3 py-1.5 text-xs text-[#141416] placeholder:text-zinc-400 focus:border-[#111113] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1">
                  {['All', 'Female', 'Male', 'Neutral'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGenderFilter(g)}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium transition cursor-pointer ${
                        genderFilter === g
                          ? 'bg-[#111113] text-white'
                          : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* ElevenLabs-style Crisp Voice Library Rows */}
              <div className="divide-y divide-black/[0.06] mt-1 overflow-y-auto">
                {filteredVoices.map((voice) => {
                  const meta = getVoiceMeta(voice.name);
                  const isSelected = selectedVoice === voice.name;
                  const isPlaying = playingVoice === voice.name;

                  return (
                    <div
                      key={voice.name}
                      onClick={() => handleSelectVoice(voice.name)}
                      className={`py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-4 transition cursor-pointer ${
                        isSelected ? 'bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]/70'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleLibraryPlay(e, voice)}
                          aria-label={isPlaying ? `Stop ${voice.name}` : `Play ${voice.name}`}
                          className="relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer group"
                        >
                          <VoiceSwatch voiceName={voice.name} size={40} active={isPlaying} />
                          <span className="absolute inset-0 rounded-full bg-black/25 group-hover:bg-black/45 flex items-center justify-center text-white transition">
                            {isPlaying ? (
                              <Square size={12} fill="currentColor" />
                            ) : (
                              <Play size={13} fill="currentColor" className="ml-0.5" />
                            )}
                          </span>
                        </button>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="voli-heading text-[14px] text-[#111113]">
                              {voice.name}
                            </span>
                            <span className="text-[11px] text-zinc-400">
                              {voice.gender || meta.gender} · {meta.accent}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                            <span>{voice.tone || meta.tone}</span>
                            <span className="text-zinc-300">·</span>
                            <span className="text-[11px] text-zinc-400">{meta.useCase}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isPlaying && (
                          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#C8142E]">
                            <Volume2 size={12} className="animate-pulse" /> Playing
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectVoice(voice.name);
                          }}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            isSelected
                              ? 'bg-[#111113] text-white'
                              : 'border border-black/[0.12] bg-white hover:border-[#111113] text-[#111113]'
                          }`}
                        >
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1">
                              <Check size={12} strokeWidth={2.5} /> Selected
                            </span>
                          ) : (
                            'Use voice'
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {studioTab === 'agent' && (
            <div className="p-8 flex-1 flex flex-col items-center justify-center text-center bg-[#0c0b0f] text-white relative overflow-hidden">
              <div className="relative z-10 flex flex-col items-center max-w-md">
                <InteractiveVoiceOrb
                  voiceName={activeVoiceObj.name}
                  state={playingVoice === activeVoiceObj.name ? 'speaking' : 'idle'}
                  size={132}
                  onClick={handleTogglePlayScript}
                  ariaLabel={`Audition ${activeVoiceObj.name} live orb`}
                />

                <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-white/[0.07] border border-white/10 px-3 py-1 text-[11px] text-zinc-300">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      playingVoice ? 'bg-[#ef4460] animate-pulse' : 'bg-emerald-400'
                    }`}
                  />
                  <span>
                    {playingVoice
                      ? `${activeVoiceObj.name} is speaking...`
                      : `${activeVoiceObj.name} · ${activeMeta.tone}`}
                  </span>
                </div>

                <h2 className="voli-heading mt-4 text-2xl text-white">
                  Click the orb to audition {activeVoiceObj.name}
                </h2>
                <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
                  Use this exact reactive orb inside Voli Studio to edit apps hands-free, or embed it
                  on your published product as a live FAQ and booking concierge.
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchStudioVoice('cobuilder')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-zinc-200 text-[#0c0b0f] px-5 py-2.5 text-xs font-semibold transition cursor-pointer"
                  >
                    <Mic size={13} />
                    <span>Open Voice Co-Builder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudioVoice('widget')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white px-5 py-2.5 text-xs font-semibold transition cursor-pointer"
                  >
                    <AudioLines size={13} />
                    <span>Embed on Site</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT INSPECTOR PANEL (Settings | History) */}
        <aside className="lg:col-span-5 xl:col-span-4 bg-[#FAF9F6] flex flex-col">
          {/* Inspector Underline Tabs */}
          <div className="px-5 pt-4 border-b border-black/[0.08] flex items-center gap-6">
            {[
              { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
              { id: 'history', label: `History (${historyItems.length})`, icon: History },
            ].map(({ id, label, icon: Icon }) => {
              const active = inspectorTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInspectorTab(id)}
                  className={`relative pb-3 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                    active ? 'text-[#111113] font-semibold' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  <Icon size={12} />
                  <span>{label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
                  )}
                </button>
              );
            })}
          </div>

          {inspectorTab === 'settings' ? (
            <div className="p-5 flex-1 flex flex-col justify-between gap-6 overflow-y-auto">
              <div className="space-y-5">
                {/* Active Voice Selector Card */}
                <div className="relative">
                  <div className="text-xs font-medium text-zinc-600 mb-2">Voice</div>
                  <button
                    type="button"
                    onClick={() => setVoicePickerOpen((v) => !v)}
                    className="w-full rounded-xl bg-white border border-black/[0.09] hover:border-black/25 px-3.5 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <VoiceSwatch voiceName={activeVoiceObj.name} size={24} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#111113] truncate">
                          {activeVoiceObj.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {activeVoiceObj.tone || activeMeta.tone}
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      size={14}
                      className={`text-zinc-400 transition-transform ${
                        voicePickerOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {voicePickerOpen && (
                    <div className="voli-menu-enter absolute left-0 right-0 mt-1.5 rounded-xl bg-white border border-black/10 shadow-xl p-1.5 z-30 max-h-60 overflow-y-auto">
                      {voices.map((v) => {
                        const isSel = v.name === activeVoiceObj.name;
                        return (
                          <button
                            key={v.name}
                            type="button"
                            onClick={() => handleSelectVoice(v.name)}
                            className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                              isSel ? 'bg-[#FAF9F6]' : 'hover:bg-zinc-50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <VoiceSwatch voiceName={v.name} size={20} />
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold text-[#111113]">
                                  {v.name}
                                </span>
                                <span className="block text-[10px] text-zinc-500">{v.tone}</span>
                              </span>
                            </span>
                            {isSel && <Check size={13} className="text-[#C8142E] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Model & Language */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs font-medium text-zinc-600 mb-1.5">Model</div>
                    <div className="h-[38px] rounded-xl bg-white border border-black/[0.09] px-3 text-xs font-semibold text-[#111113] flex items-center justify-between">
                      <span className="truncate">Gemini 4 Live</span>
                      <span className="rounded bg-[#FAF9F6] border border-black/[0.06] px-1.5 py-0.2 text-[9px] font-semibold text-zinc-500">
                        v4
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="voli-voice-lang"
                      className="block text-xs font-medium text-zinc-600 mb-1.5"
                    >
                      Language
                    </label>
                    <div className="h-[38px] relative flex items-center rounded-xl bg-white border border-black/[0.09] px-2.5">
                      <Globe size={12} className="text-zinc-400 mr-1.5 shrink-0" />
                      <select
                        id="voli-voice-lang"
                        value={selectedLanguage}
                        onChange={(e) => {
                          setSelectedLanguage(e.target.value);
                          toast.success('Voice language updated');
                        }}
                        className="w-full bg-transparent text-xs font-semibold text-[#111113] focus:outline-none cursor-pointer"
                      >
                        {languages.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Granular Voice Sliders */}
                <div className="pt-2 border-t border-black/[0.07] space-y-4">
                  {/* Speed */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-zinc-700">Speed</span>
                      <span className="text-[11px] font-semibold text-[#111113] tabular-nums">
                        {tuning.speed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.75"
                      max="1.25"
                      step="0.05"
                      value={tuning.speed}
                      onChange={(e) =>
                        setTuning((prev) => ({ ...prev, speed: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-[#111113] h-1.5 bg-zinc-200 rounded-full cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                      <span>Slower</span>
                      <span>Faster</span>
                    </div>
                  </div>

                  {/* Stability */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-zinc-700">Stability</span>
                      <span className="text-[11px] font-semibold text-[#111113] tabular-nums">
                        {tuning.stability}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      step="5"
                      value={tuning.stability}
                      onChange={(e) =>
                        setTuning((prev) => ({ ...prev, stability: parseInt(e.target.value, 10) }))
                      }
                      className="w-full accent-[#111113] h-1.5 bg-zinc-200 rounded-full cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                      <span>More variable</span>
                      <span>More steady</span>
                    </div>
                  </div>

                  {/* Expressiveness */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-zinc-700">Expressiveness</span>
                      <span className="text-[11px] font-semibold text-[#111113] tabular-nums">
                        {tuning.expressiveness}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={tuning.expressiveness}
                      onChange={(e) =>
                        setTuning((prev) => ({
                          ...prev,
                          expressiveness: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-[#111113] h-1.5 bg-zinc-200 rounded-full cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                      <span>Subtle</span>
                      <span>Expressive</span>
                    </div>
                  </div>

                  {/* Clarity Boost + Reset */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setTuning((prev) => ({ ...prev, clarityBoost: !prev.clarityBoost }))
                      }
                      className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer"
                    >
                      <span
                        className={`w-8 h-4.5 rounded-full p-0.5 transition flex items-center ${
                          tuning.clarityBoost ? 'bg-[#111113]' : 'bg-zinc-300'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                            tuning.clarityBoost ? 'translate-x-3.5' : 'translate-x-0'
                          }`}
                        />
                      </span>
                      <span>Clarity boost</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setTuning({
                          speed: 1.0,
                          stability: 55,
                          expressiveness: 45,
                          clarityBoost: true,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-900 transition cursor-pointer"
                    >
                      <RotateCcw size={11} /> Reset values
                    </button>
                  </div>
                </div>
              </div>

              {/* Project Launch Footer */}
              <div className="pt-4 border-t border-black/[0.08] space-y-2.5">
                {projects.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="voli-voice-project"
                      className="text-[11px] font-medium text-zinc-500"
                    >
                      Target project
                    </label>
                    <select
                      id="voli-voice-project"
                      value={targetProjectId}
                      onChange={(e) => setTargetProjectId(e.target.value)}
                      className="rounded-lg bg-white border border-black/[0.1] px-2.5 py-1 text-xs font-semibold text-[#111113] focus:outline-none cursor-pointer max-w-[190px]"
                    >
                      {projects.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLaunchStudioVoice('cobuilder')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111113] hover:bg-[#C8142E] text-white px-3 py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    <Mic size={12} />
                    <span>Co-Builder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchStudioVoice('widget')}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-white border border-black/[0.12] hover:border-[#111113] text-[#111113] px-3 py-2 text-xs font-semibold transition cursor-pointer"
                  >
                    <span>Site Agent</span>
                    <ArrowUpRight size={12} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 flex-1 overflow-y-auto space-y-2.5">
              {historyItems.length === 0 ? (
                <div className="py-14 text-center">
                  <History size={18} className="mx-auto text-zinc-300 mb-2" />
                  <div className="text-xs font-semibold text-[#111113]">No clips yet</div>
                  <p className="mt-1 text-[11px] text-zinc-500 max-w-[200px] mx-auto leading-relaxed">
                    Click Generate speech or audition a voice to replay recent samples here.
                  </p>
                </div>
              ) : (
                historyItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white border border-black/[0.07] p-3 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <VoiceSwatch voiceName={item.voiceName} size={14} />
                        <span className="text-xs font-semibold text-[#111113]">
                          {item.voiceName}
                        </span>
                        <span className="text-[10px] text-zinc-400">{item.time}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-500 line-clamp-2 leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakSample(item.voiceName, item.text)}
                      className="w-7 h-7 rounded-full bg-[#FAF9F6] hover:bg-[#111113] hover:text-white text-zinc-700 flex items-center justify-center shrink-0 transition cursor-pointer"
                      aria-label={`Replay ${item.voiceName}`}
                    >
                      <Play size={11} fill="currentColor" className="ml-0.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
