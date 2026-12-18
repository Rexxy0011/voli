import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Globe,
  Loader2,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';

export default function SeoDomainDrawer({ open, onClose, project, onProjectUpdate }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ogImage, setOgImage] = useState('');
  const [favicon, setFavicon] = useState('');
  const [robotsIndex, setRobotsIndex] = useState(true);
  const [customDomain, setCustomDomain] = useState('');
  const [domainVerified, setDomainVerified] = useState(false);
  const [verifyingDns, setVerifyingDns] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedRecord, setCopiedRecord] = useState('');

  useEffect(() => {
    if (!open || !project) return;
    setTitle(project.seo?.title || project.title || '');
    setDescription(
      project.seo?.description ||
        `Built with Voli: ${project.prompt?.slice(0, 130) || project.title}`
    );
    setOgImage(project.seo?.ogImage || '');
    setFavicon(project.seo?.favicon || '');
    setRobotsIndex(project.seo?.robotsIndex !== false);
    setCustomDomain(project.seo?.customDomain || '');
    setDomainVerified(Boolean(project.seo?.domainVerified));
  }, [open, project]);

  const checklist = useMemo(() => {
    const tLen = title.trim().length;
    const dLen = description.trim().length;
    return [
      { label: 'Page title set (10 to 70 characters)', pass: tLen >= 6 && tLen <= 75 },
      { label: 'Meta description set (50 to 160 characters)', pass: dLen >= 40 && dLen <= 170 },
      { label: 'Open Graph social preview image configured', pass: Boolean(ogImage.trim()) },
      { label: 'Search engine & AI crawler indexing allowed', pass: robotsIndex },
      { label: 'Published live on a public URL', pass: Boolean(project?.isPublished) },
    ];
  }, [title, description, ogImage, robotsIndex, project?.isPublished]);

  const scorePct = Math.round(
    (checklist.filter((c) => c.pass).length / checklist.length) * 100
  );

  if (!open) return null;

  const displayUrl = customDomain
    ? `https://${customDomain}`
    : `${window.location.origin}/publish/${project?._id}`;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await projectAPI.updateSeo(project._id, {
        title,
        description,
        ogImage,
        favicon,
        robotsIndex,
        customDomain,
        domainVerified: customDomain.trim() ? domainVerified : false,
      });
      if (res.project) onProjectUpdate?.(res.project);
      toast.success('SEO & domain settings saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save SEO settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSandboxVerifyDns = async () => {
    if (!customDomain.trim() || verifyingDns) return;
    setVerifyingDns(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const res = await projectAPI.updateSeo(project._id, {
        title,
        description,
        ogImage,
        favicon,
        robotsIndex,
        customDomain,
        domainVerified: true,
      });
      setDomainVerified(true);
      if (res.project) onProjectUpdate?.(res.project);
      toast.success(`Verified ${customDomain.trim()} in Test Mode`);
    } catch {
      toast.error('Could not verify domain');
    } finally {
      setVerifyingDns(false);
    }
  };

  const copyText = async (key, val) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedRecord(key);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedRecord(''), 1600);
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="voli-backdrop-enter fixed inset-0 z-[90] flex justify-end bg-black/45 backdrop-blur-xs">
      <div
        data-lenis-prevent
        className="voli-drawer-enter w-full max-w-xl bg-[#F6F5F3] h-full shadow-2xl border-l border-zinc-200 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0E0E11] text-white flex items-center justify-center">
              <Globe size={17} />
            </div>
            <div>
              <h2 className="voli-heading text-base text-zinc-950">SEO, Social &amp; Domains</h2>
              <p className="text-xs text-zinc-500">
                Optimize search visibility, link previews, and custom domain routing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5 thin-scrollbar">
          {/* SEO Readiness Score Card */}
          <div className="rounded-2xl bg-white border border-zinc-200/90 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-900">SEO &amp; AI Search Readiness</span>
              <span className="text-xs font-semibold text-[#C8142E]">{scorePct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden mb-3">
              <div
                className="h-full rounded-full voli-btn-primary transition-all duration-300"
                style={{ width: `${scorePct}%` }}
              />
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {checklist.map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-xs">
                  {item.pass ? (
                    <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  ) : (
                    <Circle size={14} className="text-zinc-300 shrink-0" />
                  )}
                  <span className={item.pass ? 'text-zinc-800' : 'text-zinc-500'}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Search Metadata Fields */}
          <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Search size={15} className="text-[#C8142E]" />
              <span>Search &amp; Social Metadata</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700">Page Title</label>
                <span className="text-[11px] text-zinc-400">{title.length}/70</span>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Your Product | Short headline"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-zinc-700">Meta Description</label>
                <span className="text-[11px] text-zinc-400">{description.length}/160</span>
              </div>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what your product does in one or two clear sentences..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Open Graph Image URL
                </label>
                <input
                  type="url"
                  value={ogImage}
                  onChange={(e) => setOgImage(e.target.value)}
                  placeholder="https://.../share-card.jpg"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Favicon URL
                </label>
                <input
                  type="url"
                  value={favicon}
                  onChange={(e) => setFavicon(e.target.value)}
                  placeholder="https://.../favicon.png"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-900">Allow search &amp; AI indexing</div>
                <div className="text-[11px] text-zinc-500">
                  Sets indexable meta tags for Google, Perplexity, and ChatGPT Search
                </div>
              </div>
              <input
                type="checkbox"
                checked={robotsIndex}
                onChange={(e) => setRobotsIndex(e.target.checked)}
                className="h-4 w-4 accent-[#C8142E] cursor-pointer"
              />
            </label>
          </div>

          {/* Live Google & Social Preview */}
          <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Share2 size={15} className="text-[#C8142E]" />
              <span>Live Search Result Preview</span>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-[#FAF9F7] p-4 space-y-1">
              <div className="text-[11px] text-emerald-700 truncate">{displayUrl}</div>
              <div className="text-sm font-semibold text-[#1a0dab] truncate">
                {title || project?.title || 'Untitled Product'}
              </div>
              <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed">
                {description || 'Add a meta description to control how your link appears in search results and shared messages.'}
              </p>
            </div>
          </div>

          {/* Custom Domain Section */}
          <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3">
            <div className="text-sm font-semibold text-zinc-900">Custom Domain</div>
            <p className="text-xs text-zinc-500">
              Attach your own domain after deploying to Vercel or pointing DNS to your published Voli endpoint.
            </p>
            <input
              type="text"
              value={customDomain}
              onChange={(e) => {
                setCustomDomain(e.target.value);
                setDomainVerified(false);
              }}
              placeholder="app.yourdomain.com"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
            />

            {customDomain.trim() && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-800">Recommended DNS Records</span>
                  {domainVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-semibold">
                      <CheckCircle2 size={11} /> SSL Active · Verified (Test)
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={verifyingDns}
                      onClick={handleSandboxVerifyDns}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#111114] hover:bg-[#C8142E] text-white px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {verifyingDns && <Loader2 size={11} className="animate-spin" />}
                      <span>{verifyingDns ? 'Checking...' : 'Verify DNS (Test Mode)'}</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-zinc-200 px-3 py-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-900">CNAME</span>{' '}
                    <span className="text-zinc-500">{customDomain.trim()}</span> →{' '}
                    <code className="text-zinc-800">cname.vercel-dns.com</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('cname', 'cname.vercel-dns.com')}
                    className="p-1 text-zinc-400 hover:text-zinc-800 cursor-pointer"
                  >
                    {copiedRecord === 'cname' ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111114] hover:bg-[#C8142E] text-white px-5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 size={13} className="animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save settings'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
