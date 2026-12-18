import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import moment from 'moment';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Clock,
  CopyPlus,
  Cpu,
  CreditCard,
  FolderCode,
  Globe,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import CreditBadge from '../components/CreditBadge';
import GeminiVoicesStudio from '../components/GeminiVoicesStudio';
import ModelPicker from '../components/ModelPicker';
import { AttachmentChips } from '../components/AttachmentChips';
import { homeTags } from '../assets/assets';
import { TEMPLATES_CATALOG } from '../assets/templatesData';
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

const DESIGN_TEMPLATES = [
  {
    id: 'hot-lunch',
    name: 'Hot Lunch',
    category: 'Product Store',
    src: '/showcase/wide-hotlunch.jpg',
    prompt:
      'Build an industrial design product storefront featuring oversized off-white display typography over a metallic silver gradient backdrop with a bold crimson hero object and minimal corner navigation',
  },
  {
    id: 'interfere',
    name: 'Interfere',
    category: 'Developer SaaS',
    src: '/showcase/wide-interfere.webp',
    prompt:
      'Build a refined developer SaaS landing page with an airy white layout, crisp editorial serif-italic hero emphasis, interactive incident timeline preview, and live syntax-highlighted code diffs',
  },
  {
    id: 'stripe-press',
    name: 'Stripe Press',
    category: 'Publishing',
    src: '/showcase/wide-stripe.jpg',
    prompt:
      'Build an editorial publishing storefront with an interactive horizontal bookshelf of hardcover book titles, refined serif headlines, thin hairline dividers, and book detail drawers',
  },
  {
    id: 'offball-25',
    name: 'OffBall 25',
    category: 'Editorial Media',
    src: '/showcase/wide-offball.jpg',
    prompt:
      'Build a high-impact digital editorial magazine for sports and culture with oversized condensed display headlines, color-coded category tabs, and a modular asymmetric portrait grid',
  },
  {
    id: 'fellowship',
    name: 'Fellowship Studio',
    category: 'Creative Studio',
    src: '/showcase/wide-fellowship.jpg',
    prompt:
      'Build an independent film and color grading studio showcase with a split scrolling gallery, bold editorial logotype, broadcast color-bar accents, and cinematic frame previews',
  },
  {
    id: 'alma-suarez',
    name: 'Alma Suarez',
    category: 'Portfolio',
    src: '/showcase/wide-alma.jpg',
    prompt:
      'Build a Swiss editorial portfolio featuring bold vermilion red display typography on stark white space, horizontal category filters, and an airy archive grid',
  },
  {
    id: 'byob-magazine',
    name: 'B.Y.O.B.',
    category: 'Magazine',
    src: '/showcase/wide-byob.jpg',
    prompt:
      'Build an independent print magazine website with an full-width custom wordmark in warm olive-bronze on crisp cream paper, hairline rules, and magazine issue spreads',
  },
  {
    id: 'berry-reader',
    name: 'Berry Reader',
    category: 'Hardware',
    src: '/showcase/wide-berry.jpg',
    prompt:
      'Build a serene minimalist consumer hardware website featuring soft dappled sunlight shadows over warm sage-grey paper, delicate editorial serif headlines, and a floating pill navbar',
  },
  {
    id: 'harry-atkins',
    name: 'Harry Atkins',
    category: 'Portfolio Index',
    src: '/showcase/wide-harry.webp',
    prompt:
      'Build a Swiss-grid creative developer portfolio with oversized grotesque initials, clean four-column numbered project index cards, and light/dark/monochrome mode toggles',
  },
];

function fileToCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function WorkspacePage() {
  const navigate = useNavigate();
  const {
    user,
    billing,
    openBillingModal,
    logout,
    projects,
    loadingProjects,
    loadProjects,
    createProject,
    renameProject,
    duplicateProject,
    deleteProject,
    systemStatus,
    selectedProvider,
    setSelectedProvider,
    selectedModel,
    setSelectedModel,
    selectedVoice,
  } = useAppContext();

  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'projects' | 'templates'
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Composer state
  const [prompt, setPrompt] = useState('');
  const [creating, setCreating] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [listening, setListening] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [dragging, setDragging] = useState(false);

  // Projects filter/search
  const [projectFilter, setProjectFilter] = useState('all'); // 'all' | 'published' | 'drafts'
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const mainScrollRef = useRef(null);
  const mainContentRef = useRef(null);
  const workspaceLenisRef = useRef(null);
  const [mainScrolled, setMainScrolled] = useState(false);

  // Smooth inertial scrolling inside the Workspace scroll pane
  useEffect(() => {
    const wrapper = mainScrollRef.current;
    const content = mainContentRef.current;
    if (!wrapper || !content) return undefined;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const onScroll = () => setMainScrolled(wrapper.scrollTop > 12);
      wrapper.addEventListener('scroll', onScroll, { passive: true });
      return () => wrapper.removeEventListener('scroll', onScroll);
    }

    const lenis = new Lenis({
      wrapper,
      content,
      autoRaf: true,
      lerp: 0.095,
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    lenis.on('scroll', ({ scroll }) => {
      setMainScrolled(scroll > 12);
    });

    workspaceLenisRef.current = lenis;

    return () => {
      workspaceLenisRef.current = null;
      lenis.destroy();
    };
  }, []);

  // Resize Lenis and glide smoothly to top when switching sidebar tabs
  useEffect(() => {
    if (workspaceLenisRef.current) {
      workspaceLenisRef.current.resize();
      workspaceLenisRef.current.scrollTo(0, { duration: 0.55 });
    } else if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeTab]);

  // Hydrate pending prompt carried over from marketing page sign-up flow
  useEffect(() => {
    const pending = sessionStorage.getItem('builder_ai_pending_prompt');
    if (pending) {
      setPrompt(pending);
      sessionStorage.removeItem('builder_ai_pending_prompt');
      setTimeout(() => textareaRef.current?.focus(), 200);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (projects || []).filter((p) => {
      if (projectFilter === 'published' && !p.isPublished) return false;
      if (projectFilter === 'drafts' && p.isPublished) return false;
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.prompt || '').toLowerCase().includes(q)
      );
    });
  }, [projects, projectFilter, searchQuery]);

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

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 84), 320)}px`;
  }, [prompt]);

  const handleCreate = async (overridePrompt) => {
    const raw = (typeof overridePrompt === 'string' ? overridePrompt : prompt).trim();
    const finalPrompt =
      raw ||
      (attachments.length > 0
        ? `Build a modern responsive React product based on the attached ${attachments
            .map((a) => a.name)
            .join(', ')}`
        : '');
    if (!finalPrompt || creating) return;

    setCreating(true);
    try {
      const serialized = serializeAttachmentsForApi(attachments);
      const firstImg = serialized.find((a) => a.kind === 'image')?.dataUrl || null;
      const project = await createProject(finalPrompt, firstImg, serialized);
      setAttachments([]);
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

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (deletingId) return;
    setDeletingId(id);
    try {
      await deleteProject(id);
    } catch {
      toast.error('Could not delete project');
    } finally {
      setDeletingId(null);
    }
  };

  const handleRenameCard = async (e, project) => {
    e.stopPropagation();
    const nextTitle = window.prompt('Rename project:', project.title);
    if (!nextTitle || !nextTitle.trim() || nextTitle.trim() === project.title) return;
    try {
      await renameProject(project._id, nextTitle.trim());
    } catch {
      toast.error('Could not rename project');
    }
  };

  const handleDuplicateCard = async (e, project) => {
    e.stopPropagation();
    try {
      await duplicateProject(project._id);
    } catch (err) {
      if (err?.response?.status !== 402) {
        toast.error(err?.response?.data?.message || 'Could not duplicate project');
      }
    }
  };

  const handleRemixTemplate = (tpl) => {
    setPrompt(tpl.prompt);
    setActiveTab('home');
    setSidebarOpen(false);
    toast.success(`Loaded "${tpl.name}". Click Build with VOLI to start.`);
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      textareaRef.current?.focus();
    }, 100);
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const firstName = (user?.name || 'Builder').split(' ')[0];
  const userInitial = firstName.charAt(0).toUpperCase();
  const currentCredits = billing?.credits ?? 25;
  const allowance = billing?.monthlyAllowance || 25;
  const creditPct = Math.min(100, Math.round((currentCredits / Math.max(1, allowance)) * 100));
  const planName = billing?.planName || 'Free';
  const maxProjects = billing?.maxProjects;

  const availableLiveProviders = systemStatus?.ai?.availableProviders || {};
  const enabledProviders = Object.entries(availableLiveProviders)
    .filter(([, enabled]) => enabled)
    .map(([name]) => name);

  const navItems = [
    { id: 'home', label: 'New Build', icon: Plus },
    { id: 'projects', label: 'All Projects', icon: FolderCode, count: projects.length },
    { id: 'templates', label: 'Design Templates', icon: LayoutGrid },
    { id: 'voices', label: 'Gemini Voices', icon: AudioLines },
  ];

  const renderProjectCard = (project) => {
    const fileCount = Object.keys(project.files || {}).length;
    return (
      <div
        key={project._id}
        onClick={() => navigate(`/builder/${project._id}`)}
        className="group rounded-xl bg-white border border-black/[0.08] hover:border-[#bb112a]/45 hover:shadow-[0_14px_34px_-18px_rgba(20,20,22,0.22)] p-5 transition-all cursor-pointer flex flex-col justify-between min-h-[168px]"
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="voli-heading text-[16px] text-[#141416] truncate group-hover:text-[#bb112a] transition-colors">
              {project.title}
            </h3>

            <div className="flex items-center gap-1 shrink-0">
              {project.isPublished && (
                <a
                  href={`/publish/${project._id}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="Open published product"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-[#141416] hover:bg-black/[0.05] transition"
                >
                  <ArrowUpRight size={14} />
                </a>
              )}
              <button
                type="button"
                onClick={(e) => handleRenameCard(e, project)}
                title="Rename project"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#141416] hover:bg-black/[0.05] transition opacity-0 group-hover:opacity-100 cursor-pointer"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                onClick={(e) => handleDuplicateCard(e, project)}
                title="Duplicate project"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#141416] hover:bg-black/[0.05] transition opacity-0 group-hover:opacity-100 cursor-pointer"
              >
                <CopyPlus size={13} />
              </button>
              <button
                type="button"
                onClick={(e) => handleDelete(e, project._id)}
                disabled={deletingId === project._id}
                title="Delete project"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-[#bb112a] hover:bg-rose-50 transition opacity-0 group-hover:opacity-100 cursor-pointer"
              >
                {deletingId === project._id ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Trash2 size={13} />
                )}
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs text-zinc-500 line-clamp-2 leading-relaxed">
            {project.prompt}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-black/[0.06] flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            {project.isPublished ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <Globe size={10} /> Live
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                {project.status === 'completed' ? `${fileCount} files` : project.status}
              </span>
            )}

            {project.currentVersion > 0 && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 tabular-nums">
                v{project.currentVersion}
              </span>
            )}

            {(() => {
              const openPins = (project.reviewPins || []).filter(
                (p) => p.status !== 'resolved'
              ).length;
              if (openPins > 0) {
                return (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/builder/${project._id}?panel=review`);
                    }}
                    title="Open Client Review Queue"
                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-[#940D21] hover:bg-rose-100 transition cursor-pointer tabular-nums"
                  >
                    <MapPin size={9} />
                    {openPins} {openPins === 1 ? 'pin' : 'pins'}
                  </button>
                );
              }
              if (project.reviewSettings?.approvedAt) {
                return (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Approved
                  </span>
                );
              }
              return null;
            })()}
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 shrink-0">
            <Clock size={11} />
            {moment(project.updatedAt).fromNow()}
          </span>
        </div>
      </div>
    );
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#0c0b0f] text-white">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top Brand Row */}
        <div className="h-14 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
          <BrandLogo light to="/workspace" />
          <span className="rounded-full bg-white/[0.07] border border-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
            {planName}
          </span>
        </div>

        {/* Primary Workspace Navigation with Smooth Sliding Active Pill */}
        <nav className="px-3 pt-4 shrink-0" aria-label="Workspace navigation">
          <div className="relative space-y-1">
            {/* Animated sliding glass highlight + crimson accent bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-0 h-9 rounded-lg bg-white/[0.09] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translate3d(0, ${
                  Math.max(0, navItems.findIndex((n) => n.id === activeTab)) * 40
                }px, 0)`,
              }}
            >
              <span className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r bg-[#d91636]" />
            </div>

            {navItems.map(({ id, label, icon: Icon, count }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setSidebarOpen(false);
                  }}
                  className={`relative z-10 w-full h-9 rounded-lg px-3 text-[13px] font-medium flex items-center justify-between gap-2 transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/30 ${
                    active
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      size={15}
                      className={`transition-colors duration-200 ${
                        active ? 'text-[#ef4460]' : 'text-zinc-500'
                      }`}
                    />
                    <span>{label}</span>
                  </span>
                  {typeof count === 'number' && (
                    <span className="text-[11px] text-zinc-500 tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <Link
            to="/plans"
            className="mt-1 w-full h-9 rounded-lg px-3 text-[13px] font-medium flex items-center gap-2.5 text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors duration-200"
          >
            <CreditCard size={15} className="text-zinc-500" />
            <span>Plans &amp; Pricing</span>
          </Link>
        </nav>

        {/* Recent Projects Quick Jump List */}
        {projects.length > 0 && (
          <div className="mt-6 px-3 flex-1 min-h-0 overflow-y-auto thin-scrollbar">
            <div className="px-3 pb-2 text-[11px] font-medium text-zinc-500">
              Recent projects
            </div>
            <div className="space-y-0.5">
              {projects.slice(0, 6).map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => navigate(`/builder/${p._id}`)}
                  className="w-full rounded-lg px-3 py-1.5 text-left text-xs text-zinc-400 hover:text-white hover:bg-white/[0.05] flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span className="truncate">{p.title}</span>
                  {p.isPublished && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                      title="Published"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Left Credits Meter & Account Controls (Base44 / Lovable Ergonomics) */}
      <div className="p-3 border-t border-white/[0.08] space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => openBillingModal({ initialTab: 'plans' })}
          className="w-full text-left rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.09] p-3.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
              <Zap size={13} className="text-[#ef4460]" />
              <span>Credits</span>
            </span>
            <span className="font-semibold text-white tabular-nums">
              {currentCredits} / {allowance}
            </span>
          </div>

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                currentCredits === 0
                  ? 'bg-[#bb112a]'
                  : currentCredits <= 5
                  ? 'bg-amber-400'
                  : 'bg-[#d91636]'
              }`}
              style={{ width: `${Math.max(creditPct, currentCredits > 0 ? 6 : 0)}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="text-zinc-400">{planName} Plan</span>
            <span className="font-semibold text-rose-300">
              {billing?.plan === 'free' ? 'Upgrade →' : 'Top up →'}
            </span>
          </div>
        </button>

        <div className="px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[#bb112a] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitial}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {user?.name || 'Builder'}
              </div>
              <div className="text-[11px] text-zinc-500 truncate">{user?.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer shrink-0"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#f6f5f3] text-[#141416]">
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 h-full border-r border-black/10">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Obsidian Sidebar (Always Mounted for Smooth Open & Close) */}
      <div
        aria-hidden={!sidebarOpen}
        className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ease-out ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={`relative z-10 w-[270px] max-w-[85vw] h-full shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </div>

      {/* Main Warm-Paper Workspace Surface */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Top Utility Header with Smooth Scroll Elevation */}
        <header
          className={`h-14 shrink-0 px-5 sm:px-8 border-b flex items-center justify-between gap-3 transition-all duration-300 ease-out ${
            mainScrolled
              ? 'border-black/[0.09] bg-[#f6f5f3]/90 backdrop-blur-xl shadow-[0_8px_24px_-16px_rgba(20,20,22,0.22)]'
              : 'border-black/[0.06] bg-[#f6f5f3]/95 backdrop-blur-md'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-zinc-700 hover:bg-black/[0.06] cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <span className="voli-heading text-[15px] text-[#141416] truncate">
              {activeTab === 'home'
                ? 'Workspace'
                : activeTab === 'projects'
                ? 'All Projects'
                : activeTab === 'voices'
                ? 'Gemini Voices'
                : 'Design Templates'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {systemStatus?.ai && (
              <div className="hidden md:inline-flex">
                <ModelPicker direction="down" align="right" variant="workspace" />
              </div>
            )}

            <CreditBadge variant="light" />
          </div>
        </header>

        {/* Scrollable Workspace Content (Lenis Smooth Scroll Container) */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto scroll-smooth">
          <div ref={mainContentRef}>
          {activeTab === 'home' && (
            <div key="tab-home" className="voli-page-enter w-full max-w-[1040px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-16">
              {/* Centered Prompt Composer Block */}
              <div className="max-w-[720px] mx-auto">
                <p className="text-sm font-medium text-zinc-500">
                  Welcome back, {firstName}
                </p>
                <h1 className="mt-1.5 voli-heading text-3xl sm:text-[42px] text-[#141416]">
                  What are we building today?
                </h1>

                {/* Light-Surface Pepper-Red Animated Composer */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (e.dataTransfer.files?.length) handleAttachFiles(e.dataTransfer.files);
                  }}
                  className={`voli-pepper-box-light w-full mt-6 transition ${
                    dragging ? 'ring-2 ring-[#d91636]' : ''
                  }`}
                >
                  <div className="relative z-10 rounded-[14.5px] bg-white overflow-hidden">
                    <div className="px-5 pt-4 pb-3">
                      {attachments.length > 0 && (
                        <div className="mb-3">
                          <AttachmentChips
                            attachments={attachments}
                            onRemove={(remId) =>
                              setAttachments((prev) => prev.filter((a) => a.id !== remId))
                            }
                            variant="light"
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
                        placeholder="Describe the product you want to build... (Paste images or drop files)"
                        className="w-full resize-none bg-transparent text-[15px] text-[#141416] placeholder:text-zinc-400 focus:outline-none leading-relaxed min-h-[84px] max-h-[320px] overflow-y-auto thin-scrollbar"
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
                    <div className="px-3.5 py-2.5 bg-[#faf9f8] border-t border-black/[0.07] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          title="Attach screenshots, images, specs, CSV, JSON, or code files"
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-[#141416] hover:bg-black/[0.05] transition cursor-pointer"
                        >
                          <Paperclip size={14} />
                          <span>Attach</span>
                          {attachments.length > 0 && (
                            <span className="rounded-full bg-[#111113] text-white px-1.5 text-[10px] font-semibold">
                              {attachments.length}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={enhancing}
                          onClick={handleEnhancePrompt}
                          title="Expand your short idea into a full build specification (1 credit)"
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-[#bb112a] hover:bg-rose-50/70 transition cursor-pointer disabled:opacity-50"
                        >
                          {enhancing ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Wand2 size={14} />
                          )}
                          <span>{enhancing ? 'Refining...' : 'Refine'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab('voices')}
                          title="Choose or preview Gemini Voices"
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-[#bb112a] hover:bg-rose-50/70 transition cursor-pointer"
                        >
                          <AudioLines size={14} className="text-[#bb112a]" />
                          <span>Voice: {selectedVoice || 'Kore'}</span>
                        </button>

                        <div className="hidden sm:inline-flex">
                          <ModelPicker direction="down" align="left" variant="workspace" />
                        </div>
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
                              : 'bg-white border-black/10 text-zinc-500 hover:text-[#141416] hover:border-black/25'
                          }`}
                        >
                          {listening ? <MicOff size={15} /> : <Mic size={15} />}
                        </button>

                        <button
                          type="button"
                          disabled={(!prompt.trim() && attachments.length === 0) || creating}
                          onClick={() => handleCreate()}
                          aria-label="Build with VOLI"
                          title="Start full AI product build (5 credits)"
                          className="inline-flex items-center gap-1.5 rounded-lg voli-btn-primary px-4 py-1.5 text-xs font-semibold text-white shadow-sm active:scale-[0.98] transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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

                {/* 5 Clean Quick-Start Suggestions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {homeTags.map((tag) => (
                    <button
                      key={tag.label}
                      type="button"
                      disabled={creating}
                      onClick={() => {
                        setPrompt(tag.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="rounded-full bg-white hover:bg-[#141416] hover:text-white border border-black/[0.09] px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition cursor-pointer"
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Projects Grid Section */}
              <section className="mt-14 pt-10 border-t border-black/[0.08]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3">
                    <h2 className="voli-heading text-xl text-[#141416]">Your Projects</h2>
                    <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 tabular-nums">
                      {projects.length}
                      {typeof maxProjects === 'number' ? ` / ${maxProjects}` : ''}
                    </span>
                  </div>

                  {projects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('projects')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#bb112a] transition cursor-pointer self-start sm:self-auto"
                    >
                      <span>View all projects</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>

                {loadingProjects ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[0, 1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-40 rounded-xl bg-white border border-black/[0.06] animate-pulse"
                      />
                    ))}
                  </div>
                ) : projects.length === 0 ? (
                  <div className="rounded-xl bg-white border border-dashed border-black/15 px-6 py-12 text-center">
                    <FolderCode size={26} className="mx-auto text-zinc-400 mb-3" />
                    <p className="voli-heading text-base text-[#141416]">No projects yet</p>
                    <p className="text-xs text-zinc-500 mt-1.5 max-w-sm mx-auto">
                      Type an idea in the composer above or remix one of the real design starters
                      below to spin up your first build.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.slice(0, 6).map(renderProjectCard)}
                  </div>
                )}
              </section>

              {/* Curated Real Human Design Starters */}
              <section className="mt-14 pt-10 border-t border-black/[0.08]">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="voli-heading text-xl text-[#141416]">
                      Remix a design direction
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      Click any real design to load its architecture into your composer.
                    </p>
                  </div>

                  <Link
                    to="/templates"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#bb112a] transition shrink-0"
                  >
                    <span>Browse all {TEMPLATES_CATALOG.length}</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {DESIGN_TEMPLATES.slice(0, 4).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleRemixTemplate(tpl)}
                      className="group rounded-xl overflow-hidden bg-white border border-black/[0.08] hover:border-[#bb112a]/50 hover:shadow-md transition text-left cursor-pointer flex flex-col"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100">
                        <img
                          src={tpl.src}
                          alt={tpl.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#141416] truncate">
                            {tpl.name}
                          </div>
                          <div className="text-[11px] text-zinc-500">{tpl.category}</div>
                        </div>
                        <ArrowUpRight
                          size={14}
                          className="text-zinc-400 group-hover:text-[#bb112a] shrink-0 transition-colors"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'projects' && (
            <div key="tab-projects" className="voli-page-enter w-full max-w-[1040px] mx-auto px-5 sm:px-8 py-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <h1 className="voli-heading text-3xl text-[#141416]">All Projects</h1>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    {projects.length}{' '}
                    {typeof maxProjects === 'number'
                      ? `of ${maxProjects} projects used on ${planName}`
                      : `projects on ${planName} (Unlimited)`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('home');
                    setTimeout(() => textareaRef.current?.focus(), 100);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg voli-btn-primary px-4 py-2 text-xs font-semibold text-white self-start sm:self-auto cursor-pointer"
                >
                  <Plus size={14} />
                  <span>New Build</span>
                </button>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div className="inline-flex rounded-lg bg-white border border-black/[0.08] p-1 text-xs self-start">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'published', label: 'Published' },
                    { id: 'drafts', label: 'Drafts' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setProjectFilter(f.id)}
                      className={`rounded-md px-3 py-1 font-medium transition cursor-pointer ${
                        projectFilter === f.id
                          ? 'bg-[#141416] text-white'
                          : 'text-zinc-600 hover:text-[#141416]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search projects..."
                    className="w-full rounded-lg bg-white border border-black/[0.08] pl-9 pr-3 py-2 text-xs text-[#141416] placeholder:text-zinc-400 focus:border-[#bb112a] focus:outline-none"
                  />
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="rounded-xl bg-white border border-black/[0.08] px-6 py-14 text-center text-xs text-zinc-500">
                  No matching projects found.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProjects.map(renderProjectCard)}
                </div>
              )}
            </div>
          )}

          {activeTab === 'templates' && (
            <div key="tab-templates" className="voli-page-enter w-full max-w-[1040px] mx-auto px-5 sm:px-8 py-10">
              <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="voli-heading text-3xl text-[#141416]">Design Templates</h1>
                  <p className="mt-1.5 text-sm text-zinc-500">
                    {TEMPLATES_CATALOG.length} real human-crafted design references you can remix
                    into a live Voli build in one click.
                  </p>
                </div>
                <Link
                  to="/templates"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#141416] hover:bg-[#bb112a] text-white px-4 py-2 text-xs font-semibold transition self-start sm:self-auto"
                >
                  <span>Open full directory</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {TEMPLATES_CATALOG.slice(0, 18).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleRemixTemplate(tpl)}
                    className="group rounded-xl overflow-hidden bg-white border border-black/[0.08] hover:border-[#bb112a]/50 hover:shadow-md transition text-left cursor-pointer flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100">
                      <img
                        src={tpl.src}
                        alt={tpl.name}
                        loading="lazy"
                        className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="voli-heading text-[15px] text-[#141416] truncate">
                          {tpl.name}
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">{tpl.subcategory}</div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#f6f5f3] group-hover:bg-[#141416] group-hover:text-white px-2.5 py-1.5 text-[11px] font-semibold text-[#141416] transition shrink-0">
                        <span>Remix</span>
                        <ArrowRight size={12} />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
          {activeTab === 'voices' && (
            <div key="tab-voices" className="voli-page-enter">
              <GeminiVoicesStudio
                projects={projects}
                onStartVoiceBuild={(voiceName) => {
                  setPrompt(
                    `Build a modern customer hub with an interactive FAQ and live ${voiceName} voice assistant`
                  );
                  setActiveTab('home');
                  setTimeout(() => textareaRef.current?.focus(), 120);
                }}
              />
            </div>
          )}
          </div>
        </main>
      </div>
    </div>
  );
}
