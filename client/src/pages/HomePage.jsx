import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Wand2,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import RotatingHeroHeadline from '../components/RotatingHeroHeadline';
import DesignTemplatesShowcase from '../components/DesignTemplatesShowcase';
import CapabilitiesSection from '../components/CapabilitiesSection';
import GrowthToolsSection from '../components/GrowthToolsSection';
import PricingSection from '../components/PricingSection';
import ClosingCtaSection from '../components/ClosingCtaSection';
import VoliFooter from '../components/VoliFooter';
import { AttachmentChips } from '../components/AttachmentChips';
import { homeTags } from '../assets/assets';
import { useAppContext } from '../context/AppContext';
import { projectAPI } from '../api/api';
import {
  ACCEPTED_ATTACHMENTS,
  createPastedTextAttachment,
  LONG_PASTE_THRESHOLD,
  MAX_ATTACHMENTS,
  processFilesToAttachments,
  serializeAttachmentsForApi,
} from '../utils/attachments';

export default function HomePage() {
  const navigate = useNavigate();
  const {
    user,
    loadingAuth,
    createProject,
    selectedProvider,
  } = useAppContext();

  const [prompt, setPrompt] = useState('');
  const [creating, setCreating] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [listening, setListening] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [dragging, setDragging] = useState(false);

  const handleSmoothAnchor = (e, id) => {
    e.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    if (window.__voliLenis) {
      window.__voliLenis.scrollTo(target, { offset: 0, duration: 1.15 });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const pending = sessionStorage.getItem('builder_ai_pending_prompt');
    if (pending) {
      setPrompt(pending);
    }
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 84), 300)}px`;
  }, [prompt]);

  // Auto-redirect signed-in users straight into their dedicated /workspace dashboard (Lovable-style)
  if (!loadingAuth && user) {
    return <Navigate to="/workspace" replace />;
  }

  const handleAttachFiles = async (fileList) => {
    const { added, errors } = await processFilesToAttachments(fileList, attachments.length);
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
      if (!prompt.trim()) {
        const hasImg = added.some((a) => a.kind === 'image');
        setPrompt(
          hasImg
            ? 'Build a modern responsive React product matching the attached visual references and files'
            : `Build a modern responsive React product based on the attached ${added[0].name}`
        );
      }
      toast.success(
        added.length === 1 ? `Attached ${added[0].name}` : `Attached ${added.length} files`
      );
    }
    if (errors.length > 0) toast.error(errors[0]);
  };

  const handleEnhancePrompt = async () => {
    const raw = prompt.trim();
    if (!raw || enhancing) {
      toast.error('Describe a short product idea first, then click Refine.');
      textareaRef.current?.focus();
      return;
    }
    setEnhancing(true);
    try {
      const data = await projectAPI.enhancePrompt({
        prompt: raw,
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
      });
      if (data?.enhanced) {
        setPrompt(data.enhanced);
        toast.success('Prompt refined with full build specification.');
      }
    } catch (err) {
      if (err?.response?.status !== 402) {
        toast.error(err?.response?.data?.message || 'Could not refine prompt');
      }
    } finally {
      setEnhancing(false);
    }
  };

  const handleCreate = async (overridePrompt) => {
    const raw = (typeof overridePrompt === 'string' ? overridePrompt : prompt).trim();
    const finalPrompt =
      raw ||
      (attachments.length > 0
        ? `Build the complete React application following the attached ${attachments
            .map((a) => a.name)
            .join(', ')} specification.`
        : '');
    if (!finalPrompt || creating) return;

    if (!user) {
      sessionStorage.setItem('builder_ai_pending_prompt', finalPrompt);
      toast('Sign in to start building with Voli');
      navigate('/login');
      return;
    }

    setCreating(true);
    try {
      const serialized = serializeAttachmentsForApi(attachments);
      const firstImg = serialized.find((a) => a.kind === 'image')?.dataUrl || null;
      const project = await createProject(finalPrompt, firstImg, serialized);
      toast.success('Voli is planning your build...');
      navigate(`/builder/${project._id}`);
    } catch (err) {
      if (err?.response?.status !== 402) {
        toast.error(err?.response?.data?.message || 'Failed to start generation');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleCreate();
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast.error('Voice dictation is not supported in this browser.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setListening(false);
      toast.error('Voice capture failed. Please try typing your prompt.');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <div className="min-h-screen voli-hero-bg text-white flex flex-col">
      {/* Static 3-Zone Public Navbar (sits at the top of the page and scrolls away naturally) */}
      <header className="relative z-20 w-full py-5">
        <div className="w-full max-w-7xl mx-auto px-6 sm:px-10 flex items-center justify-between gap-6">
          <BrandLogo light />

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-[13px] font-medium text-zinc-300"
          >
            <a
              href="#showcase"
              onClick={(e) => handleSmoothAnchor(e, 'showcase')}
              className="voli-nav-link hover:text-white"
            >
              Showcase
            </a>
            <Link to="/templates" className="voli-nav-link hover:text-white">
              Templates
            </Link>
            <a
              href="#capabilities"
              onClick={(e) => handleSmoothAnchor(e, 'capabilities')}
              className="voli-nav-link hover:text-white"
            >
              Capabilities
            </a>
            <Link to="/plans" className="voli-nav-link hover:text-white">
              Pricing
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="h-9 inline-flex items-center rounded-lg px-3.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-all duration-200"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="h-9 inline-flex items-center rounded-lg voli-btn-primary px-4 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-[1px]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Center Hero & Prompt Composer */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-6 pt-12 pb-14 flex flex-col items-center">
        {/* Compact Release Pill */}
        <div className="inline-flex items-center gap-2.5 rounded-full bg-white/[0.06] border border-white/12 px-2.5 py-1.5 backdrop-blur-md mb-7">
          <span className="rounded-full bg-[#C8142E] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            VOLI 2.0
          </span>
          <span className="text-xs text-zinc-200 pr-1.5">
            Voice &amp; Visual Builder
          </span>
        </div>

        {/* Rotating / Retracting Hero Heading */}
        <RotatingHeroHeadline />

        <p className="mt-3 text-center text-[15px] sm:text-base text-zinc-400 max-w-[540px] leading-relaxed">
          Everything you need to turn an idea into a working digital product, all in one place.
        </p>

        {/* Clean Dark Obsidian Composer with Pepper-Red Animated Perimeter */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (e.dataTransfer.files?.length) handleAttachFiles(e.dataTransfer.files);
          }}
          className={`voli-pepper-box w-full max-w-[680px] mt-8 transition ${
            dragging ? 'ring-2 ring-[#ff3347]/70' : ''
          }`}
        >
          <div className="relative z-10 rounded-[14.5px] bg-[#0c0b0f]/95 backdrop-blur-xl overflow-hidden">
            <div className="px-5 pt-4 pb-3">
              {attachments.length > 0 && (
                <div className="mb-3">
                  <AttachmentChips
                    attachments={attachments}
                    onRemove={(remId) =>
                      setAttachments((prev) => prev.filter((a) => a.id !== remId))
                    }
                    variant="dark"
                  />
                </div>
              )}

              <textarea
                ref={textareaRef}
                data-lenis-prevent
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={(e) => {
                  const plainText = e.clipboardData?.getData('text/plain') || '';
                  if (plainText.length >= LONG_PASTE_THRESHOLD && attachments.length < MAX_ATTACHMENTS) {
                    e.preventDefault();
                    const specChip = createPastedTextAttachment(plainText, attachments);
                    if (specChip) {
                      setAttachments((prev) => [...prev, specChip]);
                      toast.success(
                        `Long prompt (${specChip.lineCount} lines) attached as ${specChip.name}`
                      );
                    }
                    return;
                  }
                  if (plainText.trim()) return;
                  const items = e.clipboardData?.items;
                  if (!items) return;
                  const pasted = [];
                  for (const item of items) {
                    if (item.kind === 'file') {
                      const f = item.getAsFile();
                      if (f) pasted.push(f);
                    }
                  }
                  if (pasted.length > 0) {
                    e.preventDefault();
                    handleAttachFiles(pasted);
                  }
                }}
                placeholder="Describe the product you want to build..."
                className="w-full resize-none bg-transparent text-[15px] text-white placeholder:text-zinc-500 focus:outline-none leading-relaxed min-h-[84px] max-h-[300px] overflow-y-auto thin-scrollbar"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_ATTACHMENTS}
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) handleAttachFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {/* Hairline Composer Footer */}
            <div className="px-3.5 py-2.5 bg-white/[0.02] border-t border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach screenshots, images, specs, CSV, JSON, or code files"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.07] transition cursor-pointer"
                >
                  <Paperclip size={14} />
                  <span>Attach</span>
                  {attachments.length > 0 && (
                    <span className="rounded-full bg-white/15 text-white px-1.5 text-[10px] font-semibold">
                      {attachments.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={enhancing}
                  onClick={handleEnhancePrompt}
                  title={
                    user
                      ? 'Expand your short idea into a full build specification (1 credit)'
                      : 'Expand your short idea into a full build specification'
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.07] transition cursor-pointer disabled:opacity-50"
                >
                  {enhancing ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Wand2 size={14} />
                  )}
                  <span>{enhancing ? 'Refining...' : 'Refine'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title={listening ? 'Stop voice input' : 'Speak your prompt'}
                  aria-label={listening ? 'Stop voice input' : 'Speak your prompt'}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                    listening
                      ? 'bg-[#d91636] border-[#d91636] text-white animate-pulse'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white hover:bg-white/[0.09]'
                  }`}
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>

                <button
                  type="button"
                  disabled={(!prompt.trim() && attachments.length === 0) || creating}
                  onClick={() => handleCreate()}
                  aria-label="Build with VOLI"
                  title={
                    user
                      ? 'Start full AI product build (5 credits)'
                      : 'Start full AI product build'
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg voli-btn-primary px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-[#bb112a]/30 active:scale-[0.98] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>{creating ? 'Building...' : 'Build with VOLI'}</span>
                  {creating ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ArrowRight size={14} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 5 Single-Row Quick-Start Suggestions with Staggered Pepper-Red Animated Borders */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 max-w-[680px]">
          {homeTags.map((tag, idx) => (
            <span
              key={tag.label}
              className="voli-pepper-chip"
              style={{ '--chip-delay': `${-(idx * 0.76).toFixed(2)}s` }}
            >
              <button
                type="button"
                disabled={creating}
                onClick={() => {
                  setPrompt(tag.prompt);
                  textareaRef.current?.focus();
                }}
                className="relative z-10 rounded-full bg-[#100c0f]/95 hover:bg-[#191014] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white transition cursor-pointer disabled:opacity-50"
              >
                {tag.label}
              </button>
            </span>
          ))}
        </div>
      </main>

      {/* Base44-Style Pure Human Design Flipping Showcase Strip */}
      <DesignTemplatesShowcase
        onSelectTemplate={(tpl) => {
          setPrompt(tpl.prompt);
          toast.success(`Loaded "${tpl.name}". Click Build with VOLI when ready.`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />

      {/* Editorial Full-Stack Capabilities Section */}
      <CapabilitiesSection
        onTryPrompt={(cap) => {
          setPrompt(cap.prompt);
          toast.success(`Loaded starter for "${cap.title}"`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />

      {/* Post-Launch Growth Tools Band */}
      <GrowthToolsSection
        onSelectGrowthPrompt={(card) => {
          setPrompt(card.prompt);
          toast.success(`Loaded "${card.titleLine1} ${card.titleLine2}" starter`);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />

      {/* 2-Plan Homepage Preview (redirects to /plans for full comparison) */}
      <PricingSection
        onSelectFree={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />

      {/* Base44-Style Woven Voli Crimson Closing Sendoff CTA */}
      <ClosingCtaSection
        onStartBuilding={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />

      {/* Full-Bleed Architectural Obsidian Footer */}
      <VoliFooter
        onSelectStarter={(tag) => {
          setPrompt(tag.prompt);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => textareaRef.current?.focus(), 350);
        }}
      />
    </div>
  );
}
