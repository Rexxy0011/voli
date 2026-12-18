import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import CreditBadge from '../components/CreditBadge';
import VoliFooter from '../components/VoliFooter';
import { TEMPLATES_CATALOG } from '../assets/templatesData';
import { useAppContext } from '../context/AppContext';

const SUBCATEGORIES = [
  'SaaS',
  'Dashboards',
  'AI & Agents',
  'Ecommerce',
  'Fintech',
  'Developer Tools',
  'Productivity',
  'Portfolio',
  'Editorial',
  'Hardware',
  'Media & Travel',
];

export default function TemplatesPage() {
  const navigate = useNavigate();
  const { user, createProject } = useAppContext();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All'); // 'All' | 'Websites' | 'Apps'
  const [selectedSubs, setSelectedSubs] = useState([]);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [buildingId, setBuildingId] = useState(null);

  const toggleSubcategory = (sub) => {
    setSelectedSubs((prev) =>
      prev.includes(sub) ? prev.filter((item) => item !== sub) : [...prev, sub]
    );
  };

  // Compute live sidebar counts
  const categoryCounts = useMemo(() => {
    const counts = { All: TEMPLATES_CATALOG.length, Websites: 0, Apps: 0 };
    TEMPLATES_CATALOG.forEach((t) => {
      if (t.category === 'Websites') counts.Websites += 1;
      if (t.category === 'Apps') counts.Apps += 1;
    });
    return counts;
  }, []);

  const subCounts = useMemo(() => {
    const map = {};
    SUBCATEGORIES.forEach((s) => {
      map[s] = TEMPLATES_CATALOG.filter(
        (t) =>
          (category === 'All' || t.category === category) && t.subcategory === s
      ).length;
    });
    return map;
  }, [category]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TEMPLATES_CATALOG.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (selectedSubs.length > 0 && !selectedSubs.includes(t.subcategory)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.subcategory.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [search, category, selectedSubs]);

  const openModalForTemplate = (tpl) => {
    setPreviewTemplate(tpl);
    setCustomPrompt(tpl.prompt);
  };

  const handleOpenInComposer = (tpl, promptText) => {
    const finalPrompt = (promptText || tpl.prompt).trim();
    sessionStorage.setItem('builder_ai_pending_prompt', finalPrompt);
    setPreviewTemplate(null);
    if (user) {
      toast.success(`Loaded "${tpl.name}" into your workspace composer.`);
      navigate('/workspace');
    } else {
      toast('Create a free account to remix this template.');
      navigate('/register');
    }
  };

  const handleInstantBuild = async (tpl, promptText) => {
    const finalPrompt = (promptText || tpl.prompt).trim();
    if (!user) {
      sessionStorage.setItem('builder_ai_pending_prompt', finalPrompt);
      toast('Sign in or create a free account to build this template.');
      navigate('/register');
      return;
    }

    setBuildingId(tpl.id);
    try {
      const project = await createProject(finalPrompt);
      setPreviewTemplate(null);
      toast.success(`Building "${tpl.name}" in Voli Studio...`);
      navigate(`/builder/${project._id}`);
    } catch (err) {
      if (err?.response?.status !== 402) {
        toast.error(err?.response?.data?.message || 'Could not start template build');
      }
    } finally {
      setBuildingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#111113] text-white flex flex-col">
      {/* Static 3-Zone Top Navbar (scrolls away naturally) */}
      <header className="relative z-20 w-full py-5 border-b border-white/[0.06] bg-[#111113]">
        <div className="w-full max-w-[1320px] mx-auto px-6 sm:px-10 flex items-center justify-between gap-6">
          <BrandLogo light to={user ? '/workspace' : '/'} />

          <nav
            aria-label="Templates navigation"
            className="hidden md:flex items-center gap-8 text-[13px] font-medium text-zinc-400"
          >
            <Link to={user ? '/workspace' : '/'} className="voli-nav-link hover:text-white">
              {user ? 'Workspace' : 'Home'}
            </Link>
            <span className="voli-nav-link text-white" data-active="true">
              Templates
            </span>
            <Link to="/plans" className="voli-nav-link hover:text-white">
              Pricing
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <CreditBadge variant="dark" />
                <Link
                  to="/workspace"
                  className="h-8 inline-flex items-center gap-1.5 rounded-lg bg-white text-[#111113] hover:bg-zinc-200 px-3.5 text-xs font-semibold transition-all duration-200"
                >
                  <span>Workspace</span>
                  <ArrowRight size={13} />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="h-9 inline-flex items-center rounded-lg px-3.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.07] transition-all duration-200"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="h-9 inline-flex items-center rounded-lg voli-btn-primary px-4 text-xs font-semibold text-white transition-all duration-200"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Centered Title & Pill Search Input */}
      <section className="w-full max-w-[1280px] mx-auto px-6 sm:px-10 pt-12 pb-10 text-center">
        <h1 className="voli-heading text-4xl sm:text-5xl text-white">Templates</h1>
        <p className="mt-3 text-sm sm:text-[15px] text-zinc-400 max-w-lg mx-auto">
          Real websites and app layouts you can pick up, customize, and build in Voli
        </p>

        <div className="mt-7 max-w-[520px] mx-auto relative">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates"
            aria-label="Search templates"
            className="w-full rounded-full bg-[#1e1e22] border border-white/[0.08] focus:border-[#d91636]/75 pl-11 pr-10 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      {/* 2-Column Lovable Directory: Left Filters + Right 3-Column Card Grid */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 sm:px-10 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[215px_minmax(0,1fr)] gap-10 items-start">
          {/* Left Category & Subcategory Sidebar */}
          <aside className="space-y-7 lg:sticky lg:top-8">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white tabular-nums">
                {filteredTemplates.length}{' '}
                {filteredTemplates.length === 1 ? 'result' : 'results'}
              </span>
              {(category !== 'All' || selectedSubs.length > 0 || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('All');
                    setSelectedSubs([]);
                    setSearch('');
                  }}
                  className="text-xs font-medium text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Category */}
            <div>
              <div className="text-xs font-medium text-zinc-500 mb-2.5">Category</div>
              <div className="space-y-1">
                {['All', 'Websites', 'Apps'].map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`w-full rounded-full px-3 py-1.5 text-[13px] flex items-center justify-between transition cursor-pointer ${
                        active
                          ? 'bg-white/[0.11] text-white font-semibold'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>{cat}</span>
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {categoryCounts[cat]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subcategory Checkboxes */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 mb-3">
                <SlidersHorizontal size={12} />
                <span>Subcategory</span>
              </div>
              <div className="space-y-2">
                {SUBCATEGORIES.map((sub) => {
                  const checked = selectedSubs.includes(sub);
                  const count = subCounts[sub] || 0;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => toggleSubcategory(sub)}
                      className="w-full flex items-center justify-between gap-2 text-[13px] text-zinc-300 hover:text-white transition cursor-pointer py-0.5"
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition ${
                            checked
                              ? 'bg-[#c8142e] border-[#c8142e] text-white'
                              : 'border-white/20 bg-transparent'
                          }`}
                        >
                          {checked && <Check size={11} strokeWidth={2.8} />}
                        </span>
                        <span className="truncate">{sub}</span>
                      </span>
                      <span className="text-xs text-zinc-500 tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right 3-Column Reusable Real Design Cards */}
          <div>
            {filteredTemplates.length === 0 ? (
              <div className="rounded-2xl bg-[#1a1a1e] border border-white/[0.07] px-6 py-16 text-center">
                <p className="voli-heading text-lg text-white">No templates match that filter</p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Try clearing your search or selecting another category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('All');
                    setSelectedSubs([]);
                    setSearch('');
                  }}
                  className="mt-5 rounded-lg bg-white text-[#111113] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Show all templates
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredTemplates.map((tpl) => {
                  const isTall = tpl.orientation === 'tall';
                  return (
                    <article
                      key={tpl.id}
                      onClick={() => openModalForTemplate(tpl)}
                      className="group rounded-2xl bg-[#1a1a1e] hover:bg-[#202025] border border-white/[0.07] hover:border-white/[0.18] p-3 transition-all cursor-pointer flex flex-col"
                    >
                      {/* Real Design Preview Frame */}
                      <div
                        className={`relative aspect-[16/10] w-full rounded-xl overflow-hidden ${
                          isTall
                            ? 'bg-gradient-to-b from-[#25252b] to-[#141418] flex items-center justify-center px-6 pt-3'
                            : 'bg-[#121215]'
                        }`}
                      >
                        <img
                          src={tpl.src}
                          alt={tpl.name}
                          loading="lazy"
                          decoding="async"
                          className={
                            isTall
                              ? 'h-full w-auto max-w-[66%] rounded-t-xl object-cover object-top shadow-2xl ring-1 ring-white/15 group-hover:scale-[1.03] transition-transform duration-300'
                              : 'w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300'
                          }
                        />

                        {/* Hover Use Template Pill */}
                        <span className="absolute bottom-2.5 right-2.5 opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-200 inline-flex items-center gap-1 rounded-lg bg-[#c8142e] text-white px-2.5 py-1 text-[11px] font-semibold shadow-lg">
                          <span>Use template</span>
                          <ArrowUpRight size={12} />
                        </span>
                      </div>

                      {/* Card Metadata */}
                      <div className="pt-3.5 px-1.5 pb-1 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-400">
                            <span>{tpl.subcategory}</span>
                            <span className="text-zinc-500">{tpl.category}</span>
                          </div>
                          <h2 className="mt-1 voli-heading text-[15px] text-white truncate">
                            {tpl.name}
                          </h2>
                          <p className="mt-1 text-xs text-zinc-400 line-clamp-1 leading-relaxed">
                            {tpl.description}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Template Preview & Instant Remix Modal */}
      {previewTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="voli-template-modal-title"
          onClick={() => setPreviewTemplate(null)}
          className="voli-backdrop-enter fixed inset-0 z-[85] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="voli-modal-enter w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#16161a] border border-white/12 text-white shadow-2xl"
          >
            {/* Preview Banner */}
            <div
              className={`relative aspect-[16/9] w-full overflow-hidden border-b border-white/[0.08] ${
                previewTemplate.orientation === 'tall'
                  ? 'bg-gradient-to-b from-[#25252b] to-[#111114] flex items-center justify-center pt-5'
                  : 'bg-[#0e0e11]'
              }`}
            >
              <img
                src={previewTemplate.src}
                alt={previewTemplate.name}
                className={
                  previewTemplate.orientation === 'tall'
                    ? 'h-full w-auto rounded-t-2xl object-cover object-top shadow-2xl ring-1 ring-white/15'
                    : 'w-full h-full object-cover object-top'
                }
              />
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                aria-label="Close template preview"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span>{previewTemplate.category}</span>
                  <span className="text-zinc-600">·</span>
                  <span>{previewTemplate.subcategory}</span>
                </div>
                <h2
                  id="voli-template-modal-title"
                  className="mt-1 voli-heading text-2xl text-white"
                >
                  {previewTemplate.name}
                </h2>
                <p className="mt-1.5 text-sm text-zinc-400">{previewTemplate.description}</p>
              </div>

              {/* Included highlights */}
              <div className="flex flex-wrap gap-2">
                {previewTemplate.highlights.map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-white/[0.06] border border-white/10 px-3 py-1 text-xs text-zinc-200"
                  >
                    {item}
                  </span>
                ))}
              </div>

              {/* Editable starter prompt */}
              <div>
                <label
                  htmlFor="template-prompt-input"
                  className="block text-xs font-medium text-zinc-400 mb-2"
                >
                  Customize prompt before building
                </label>
                <textarea
                  id="template-prompt-input"
                  rows={3}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="w-full rounded-xl bg-[#0e0e11] border border-white/12 focus:border-[#d91636] p-3 text-xs text-white leading-relaxed focus:outline-none resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenInComposer(previewTemplate, customPrompt)}
                  className="rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 px-4 py-2.5 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Open in Composer
                </button>
                <button
                  type="button"
                  disabled={buildingId === previewTemplate.id}
                  onClick={() => handleInstantBuild(previewTemplate, customPrompt)}
                  className="inline-flex items-center gap-1.5 rounded-lg voli-btn-primary px-5 py-2.5 text-xs font-semibold text-white shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {buildingId === previewTemplate.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : null}
                  <span>
                    {user ? 'Build this template (5 cr)' : 'Sign up & use template'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <VoliFooter
        onSelectStarter={(tag) => {
          sessionStorage.setItem('builder_ai_pending_prompt', tag.prompt);
          navigate(user ? '/workspace' : '/');
        }}
      />
    </div>
  );
}
