import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  Check,
  ChevronDown,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  X,
} from 'lucide-react';
import { voiceAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import { getVoiceMeta, InteractiveVoiceOrb, VoiceSwatch } from './VoiceOrbVisual';

function floatTo16BitPCM(float32Array) {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

function uint8ToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat32PCM(base64) {
  const binary = atob(base64);
  const len = binary.length / 2;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const lo = binary.charCodeAt(i * 2);
    const hi = binary.charCodeAt(i * 2 + 1);
    let val = (hi << 8) | lo;
    if (val >= 0x8000) val -= 0x10000;
    out[i] = val / 32768;
  }
  return out;
}

const QUICK_VOICE_COMMANDS = [
  'Change the navbar primary color to emerald',
  'Switch to mobile viewport',
  'Switch to dark mode',
  'Switch back to desktop viewport',
];

export default function VoiceCoBuilderPanel({
  open,
  onClose,
  project,
  onRunVoiceEdit,
  onSwitchViewport,
}) {
  const { selectedVoice, setSelectedVoice } = useAppContext();
  const [status, setStatus] = useState('idle'); // idle | connecting | live-gemini | live-browser
  const [voiceName, setVoiceNameState] = useState(selectedVoice || 'Kore');
  const [voices, setVoices] = useState([{ name: 'Kore', tone: 'Firm & Clear' }]);

  const setVoiceName = (next) => {
    setVoiceNameState(next);
    setSelectedVoice(next);
  };

  useEffect(() => {
    if (selectedVoice) setVoiceNameState(selectedVoice);
  }, [selectedVoice]);
  const [geminiReady, setGeminiReady] = useState(false);
  const [modeNote, setModeNote] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [listening, setListening] = useState(false);
  const [processingCmd, setProcessingCmd] = useState(false);
  const [manualCommand, setManualCommand] = useState('');
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  const wsRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const playCtxRef = useRef(null);
  const nextPlayTimeRef = useRef(0);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    voiceAPI
      .listVoices()
      .then((data) => {
        if (data?.voices?.length) setVoices(data.voices);
        setGeminiReady(Boolean(data?.geminiLiveReady));
      })
      .catch(() => {});
  }, [open]);

  const cleanupSession = () => {
    try {
      wsRef.current?.close();
    } catch {}
    wsRef.current = null;

    try {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    mediaStreamRef.current = null;

    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;

    try {
      playCtxRef.current?.close();
    } catch {}
    playCtxRef.current = null;

    try {
      recognitionRef.current?.stop();
    } catch {}
    recognitionRef.current = null;

    setListening(false);
    setStatus('idle');
  };

  useEffect(() => {
    if (!open) cleanupSession();
    return () => cleanupSession();
  }, [open]);

  const speakBrowser = (text) => {
    try {
      window.speechSynthesis?.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.03;
      window.speechSynthesis?.speak(u);
    } catch {}
  };

  const executeSpokenCommand = async (spokenText) => {
    const clean = spokenText.trim();
    if (!clean || processingCmd) return;

    setTranscript((prev) => [...prev, { role: 'user', text: clean }]);
    setProcessingCmd(true);

    try {
      const lower = clean.toLowerCase();
      if (/\bmobile\b/.test(lower) && /view|screen|switch|show|preview/.test(lower)) {
        onSwitchViewport('mobile');
        const reply = 'Switched live preview to Mobile (390px) viewport.';
        setTranscript((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakBrowser(reply);
      } else if (/\btablet\b/.test(lower) && /view|screen|switch|show|preview/.test(lower)) {
        onSwitchViewport('tablet');
        const reply = 'Switched live preview to Tablet (768px) viewport.';
        setTranscript((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakBrowser(reply);
      } else if (/\bdesktop\b/.test(lower) && /view|screen|switch|show|preview/.test(lower)) {
        onSwitchViewport('desktop');
        const reply = 'Switched live preview back to Desktop viewport.';
        setTranscript((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakBrowser(reply);
      } else {
        await onRunVoiceEdit(clean);
        const reply = `Applied your voice edit: "${clean}".`;
        setTranscript((prev) => [...prev, { role: 'assistant', text: reply }]);
        speakBrowser(reply);
      }
    } catch (err) {
      const errMsg = err?.message || 'Could not apply voice command.';
      setTranscript((prev) => [...prev, { role: 'assistant', text: errMsg }]);
    } finally {
      setProcessingCmd(false);
    }
  };

  const playPcmChunk = (base64Pcm) => {
    try {
      if (!playCtxRef.current) {
        playCtxRef.current = new (window.AudioContext || window.webkitAudioContext)({
          sampleRate: 24000,
        });
        nextPlayTimeRef.current = playCtxRef.current.currentTime;
      }
      const ctx = playCtxRef.current;
      const samples = base64ToFloat32PCM(base64Pcm);
      const buf = ctx.createBuffer(1, samples.length, 24000);
      buf.copyToChannel(samples, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const startAt = Math.max(ctx.currentTime, nextPlayTimeRef.current);
      src.start(startAt);
      nextPlayTimeRef.current = startAt + buf.duration;
    } catch {}
  };

  const startGeminiLiveSession = async (tokenData) => {
    const ws = new WebSocket(tokenData.wsUrl);
    wsRef.current = ws;

    ws.onopen = async () => {
      setStatus('live-gemini');
      setTranscript((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Connected to Gemini 4 Live (voice: ${voiceName}). Speak naturally to edit your website!`,
        },
      ]);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const ctx = new (window.AudioContext || window.webkitAudioContext)({
          sampleRate: 16000,
        });
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        source.connect(processor);
        processor.connect(ctx.destination);
        setListening(true);

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const pcm = floatTo16BitPCM(e.inputBuffer.getChannelData(0));
          ws.send(
            JSON.stringify({
              realtimeInput: {
                audio: {
                  mimeType: 'audio/pcm;rate=16000',
                  data: uint8ToBase64(pcm),
                },
              },
            })
          );
        };
      } catch {
        toast.error('Microphone access was blocked. You can still type commands below.');
      }
    };

    ws.onmessage = async (event) => {
      try {
        const textData =
          typeof event.data === 'string' ? event.data : await event.data.text();
        const msg = JSON.parse(textData);

        if (msg.serverContent?.interrupted) {
          nextPlayTimeRef.current = playCtxRef.current?.currentTime || 0;
        }
        if (msg.serverContent?.inputTranscription?.text) {
          setTranscript((prev) => [
            ...prev,
            { role: 'user', text: msg.serverContent.inputTranscription.text },
          ]);
        }
        if (msg.serverContent?.outputTranscription?.text) {
          setTranscript((prev) => [
            ...prev,
            { role: 'assistant', text: msg.serverContent.outputTranscription.text },
          ]);
        }
        const parts = msg.serverContent?.modelTurn?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            playPcmChunk(part.inlineData.data);
          }
        }

        // Execute non-blocking Gemini 4 Live tool calls directly inside Voli
        const calls = msg.toolCall?.functionCalls || [];
        if (calls.length > 0) {
          const functionResponses = [];
          for (const call of calls) {
            if (call.name === 'modify_website' && call.args?.instruction) {
              await onRunVoiceEdit(call.args.instruction);
              functionResponses.push({
                id: call.id,
                name: call.name,
                response: { ok: true, applied: call.args.instruction },
              });
            } else if (call.name === 'switch_viewport' && call.args?.viewport) {
              onSwitchViewport(call.args.viewport);
              functionResponses.push({
                id: call.id,
                name: call.name,
                response: { ok: true, viewport: call.args.viewport },
              });
            }
          }
          if (ws.readyState === WebSocket.OPEN && functionResponses.length > 0) {
            ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
          }
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      toast.error('Gemini Live connection interrupted.');
    };

    ws.onclose = () => {
      setListening(false);
      setStatus('idle');
    };
  };

  const handleConnect = async () => {
    setStatus('connecting');
    setModeNote('');
    try {
      const tokenData = await voiceAPI.mintCoBuilderToken({
        projectId: project?._id,
        voiceName,
      });

      if (tokenData.mode === 'gemini-live' && tokenData.wsUrl) {
        await startGeminiLiveSession(tokenData);
      } else {
        setStatus('live-browser');
        setModeNote(
          tokenData.reason ||
            'Browser Voice Co-Builder active. Add GEMINI_API_KEY in server/.env for native Gemini 4 Live audio.'
        );
        setTranscript([
          {
            role: 'assistant',
            text: `Voice Co-Builder ready for "${project?.title}". Click the mic to speak, or tap a quick command below!`,
          },
        ]);
      }
    } catch (err) {
      setStatus('live-browser');
      setModeNote(err?.response?.data?.reason || 'Running in Browser Voice mode.');
    }
  };

  const toggleBrowserMic = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('Voice input is not supported in this browser. Type a command below instead.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) executeSpokenCommand(spoken);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  if (!open) return null;

  const isConnected = status === 'live-gemini' || status === 'live-browser';
  const orbState = processingCmd
    ? 'thinking'
    : listening
    ? 'listening'
    : isConnected
    ? 'speaking'
    : 'idle';
  const activeMeta = getVoiceMeta(voiceName);

  const handleOrbClick = () => {
    if (!isConnected && status !== 'connecting') {
      handleConnect();
    } else if (status === 'live-browser') {
      toggleBrowserMic();
    }
  };

  return (
    <div className="voli-modal-enter fixed bottom-5 left-5 z-[68] w-[368px] max-w-[calc(100vw-2.5rem)] rounded-3xl bg-[#0c0b0f] text-white border border-white/[0.11] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.72)] overflow-hidden flex flex-col max-h-[548px]">
      {/* Minimalist Obsidian Header */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isConnected
                ? 'bg-emerald-400'
                : status === 'connecting'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-[#C8142E]'
            }`}
          />
          <div className="min-w-0">
            <div className="voli-heading text-[13px] text-white truncate">Voice Co-Builder</div>
            <div className="text-[11px] text-zinc-400 truncate">
              {status === 'live-gemini'
                ? 'Gemini 4 Live connected'
                : status === 'live-browser'
                ? 'Interactive voice active'
                : geminiReady
                ? 'Gemini 4 Live ready'
                : 'Browser voice · Gemini 4 ready'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
          aria-label="Close voice panel"
        >
          <X size={15} />
        </button>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4 overflow-y-auto flex-1 thin-scrollbar">
        {/* Centered Reactive Voice Orb Stage */}
        <div className="flex flex-col items-center text-center pt-1 pb-2">
          <InteractiveVoiceOrb
            voiceName={voiceName}
            state={orbState}
            size={isConnected ? 84 : 104}
            onClick={handleOrbClick}
            ariaLabel={isConnected ? 'Toggle microphone' : 'Start voice session'}
          />

          {/* Compact Voice Selector Pill directly under Orb */}
          <div className="relative mt-5">
            <button
              type="button"
              onClick={() => setVoiceMenuOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] pl-1.5 pr-3 py-1 text-xs text-zinc-200 transition cursor-pointer"
            >
              <VoiceSwatch voiceName={voiceName} size={18} />
              <span className="font-semibold text-white">{voiceName}</span>
              <span className="text-zinc-400">{activeMeta.tone}</span>
              <ChevronDown size={12} className="text-zinc-400" />
            </button>

            {voiceMenuOpen && (
              <div className="voli-menu-enter absolute left-1/2 -translate-x-1/2 mt-2 w-60 rounded-2xl bg-[#16161b] border border-white/[0.12] shadow-2xl p-1.5 z-40 text-left max-h-52 overflow-y-auto">
                {voices.map((v) => {
                  const selected = v.name === voiceName;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => {
                        setVoiceName(v.name);
                        setVoiceMenuOpen(false);
                      }}
                      className={`w-full rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected ? 'bg-white/[0.1]' : 'hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <VoiceSwatch voiceName={v.name} size={18} />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-white">{v.name}</span>
                          <span className="block text-[10px] text-zinc-400">{v.tone}</span>
                        </span>
                      </span>
                      {selected && <Check size={13} className="text-[#ef4460] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {!isConnected ? (
          <div className="space-y-4">
            <p className="text-xs text-zinc-400 text-center leading-relaxed px-2">
              Tap the orb or button below to talk through color tweaks, layout changes, or viewport
              switches hands-free.
            </p>

            <button
              type="button"
              disabled={status === 'connecting'}
              onClick={handleConnect}
              className="w-full rounded-full bg-white hover:bg-zinc-200 text-[#0c0b0f] py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {status === 'connecting' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Mic size={14} />
              )}
              <span>{status === 'connecting' ? 'Connecting...' : 'Start voice session'}</span>
            </button>
          </div>
        ) : (
          <>
            {modeNote && (
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-3 py-2 text-[11px] text-zinc-400 leading-relaxed">
                {modeNote}
              </div>
            )}

            {/* Minimal Live Transcript */}
            <div className="space-y-2 max-h-40 overflow-y-auto thin-scrollbar pr-1">
              {transcript.map((item, idx) => (
                <div
                  key={idx}
                  className={item.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                >
                  <div
                    className={
                      item.role === 'user'
                        ? 'rounded-2xl bg-[#C8142E] text-white px-3 py-1.5 text-xs max-w-[85%]'
                        : 'rounded-2xl bg-white/[0.08] text-zinc-100 px-3 py-1.5 text-xs max-w-[90%]'
                    }
                  >
                    {item.text}
                  </div>
                </div>
              ))}
              {processingCmd && (
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Loader2 size={12} className="animate-spin text-[#ef4460]" /> Applying live edit...
                </div>
              )}
            </div>

            {/* Quiet Quick Commands */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_VOICE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={processingCmd}
                  onClick={() => executeSpokenCommand(cmd)}
                  className="rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] px-2.5 py-1 text-[10px] text-zinc-300 transition cursor-pointer disabled:opacity-40"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Bottom Control Pill Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cmd = manualCommand.trim();
                if (!cmd) return;
                setManualCommand('');
                executeSpokenCommand(cmd);
              }}
              className="flex items-center gap-1.5 pt-1"
            >
              {status === 'live-browser' && (
                <button
                  type="button"
                  onClick={toggleBrowserMic}
                  title={listening ? 'Stop mic' : 'Speak command'}
                  className={`p-2 rounded-full shrink-0 cursor-pointer transition ${
                    listening
                      ? 'bg-[#C8142E] text-white animate-pulse'
                      : 'bg-white/[0.08] hover:bg-white/[0.16] text-white'
                  }`}
                >
                  {listening ? <MicOff size={14} /> : <Mic size={14} />}
                </button>
              )}

              <input
                type="text"
                value={manualCommand}
                onChange={(e) => setManualCommand(e.target.value)}
                placeholder="Or type a command..."
                className="flex-1 rounded-full bg-white/[0.06] border border-white/[0.1] px-3.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />

              <button
                type="submit"
                disabled={!manualCommand.trim() || processingCmd}
                className="p-2 rounded-full bg-white hover:bg-zinc-200 text-[#0c0b0f] disabled:opacity-35 cursor-pointer shrink-0 transition"
                aria-label="Send voice command"
              >
                <ArrowUp size={13} strokeWidth={2.5} />
              </button>

              <button
                type="button"
                onClick={cleanupSession}
                title="End voice session"
                className="p-2 rounded-full bg-white/[0.06] hover:bg-[#C8142E] text-zinc-400 hover:text-white cursor-pointer shrink-0 transition"
                aria-label="End voice session"
              >
                <PhoneOff size={13} />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
