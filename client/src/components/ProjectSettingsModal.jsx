import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  CopyPlus,
  KeyRound,
  Loader2,
  Plug,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';

export default function ProjectSettingsModal({
  open,
  initialTab = 'general',
  onClose,
  project,
  onProjectUpdate,
  onDuplicate,
  onDelete,
  onPromptVoli,
}) {
  const [tab, setTab] = useState(initialTab);
  const [title, setTitle] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [stripePaymentLink, setStripePaymentLink] = useState('');
  const [resendWebhookUrl, setResendWebhookUrl] = useState('');
  const [customWebhookUrl, setCustomWebhookUrl] = useState('');
  const [envVars, setEnvVars] = useState([]);
  const [savingInt, setSavingInt] = useState(false);
  const [sandboxTested, setSandboxTested] = useState(false);

  const handleFillSandboxPresets = () => {
    setSupabaseUrl('https://sandbox-demo.supabase.co');
    setSupabaseAnonKey('sb_publishable_test_demo_anon_key_voli');
    setStripePaymentLink('https://buy.stripe.com/test_voli_sandbox_checkout');
    setResendWebhookUrl('https://hooks.voli.test/resend/email');
    setCustomWebhookUrl('https://hooks.voli.test/n8n/lead-intake');
    setEnvVars((prev) =>
      prev.length > 0
        ? prev
        : [
            { key: 'PUBLIC_APP_ENV', value: 'vercel-preview' },
            { key: 'STRIPE_MODE', value: 'test-sandbox' },
          ]
    );
    setSandboxTested(true);
    toast.success('Filled Test Mode credentials (no paid accounts needed)');
  };

  useEffect(() => {
    if (!open || !project) return;
    setTab(initialTab);
    setTitle(project.title || '');
    setSupabaseUrl(project.integrations?.supabaseUrl || '');
    setSupabaseAnonKey(project.integrations?.supabaseAnonKey || '');
    setStripePaymentLink(project.integrations?.stripePaymentLink || '');
    setResendWebhookUrl(project.integrations?.resendWebhookUrl || '');
    setCustomWebhookUrl(project.integrations?.customWebhookUrl || '');
    setEnvVars(
      Array.isArray(project.integrations?.envVars) ? project.integrations.envVars : []
    );
  }, [open, initialTab, project]);

  if (!open || !project) return null;

  const handleRename = async (e) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setRenaming(true);
    try {
      const res = await projectAPI.rename(project._id, clean);
      if (res.project) onProjectUpdate?.(res.project);
      toast.success('Project renamed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Rename failed');
    } finally {
      setRenaming(false);
    }
  };

  const handleDuplicateClick = async () => {
    setDuplicating(true);
    try {
      await onDuplicate?.(project._id);
      onClose();
    } finally {
      setDuplicating(false);
    }
  };

  const handleSaveIntegrations = async (e) => {
    e.preventDefault();
    setSavingInt(true);
    try {
      const res = await projectAPI.updateIntegrations(project._id, {
        supabaseUrl,
        supabaseAnonKey,
        stripePaymentLink,
        resendWebhookUrl,
        customWebhookUrl,
        envVars,
      });
      if (res.project) onProjectUpdate?.(res.project);
      toast.success('Integrations saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save integrations');
    } finally {
      setSavingInt(false);
    }
  };

  return (
    <div className="voli-backdrop-enter fixed inset-0 z-[95] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div
        data-lenis-prevent
        className="voli-modal-enter w-full max-w-2xl rounded-2xl bg-[#F6F5F3] border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0E0E11] text-white flex items-center justify-center">
              <Settings size={17} />
            </div>
            <div>
              <h2 className="voli-heading text-base text-zinc-950">Project Settings &amp; Integrations</h2>
              <p className="text-xs text-zinc-500 truncate max-w-[360px]">{project.title}</p>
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

        {/* Segmented Tabs */}
        <div className="px-6 pt-3 pb-2 bg-white border-b border-zinc-200/80">
          <div className="inline-flex rounded-xl bg-zinc-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTab('general')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                tab === 'general'
                  ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Settings size={13} />
              <span>General</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('integrations')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition cursor-pointer ${
                tab === 'integrations'
                  ? 'bg-white text-zinc-950 font-semibold shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Plug size={13} />
              <span>Integrations &amp; Keys</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 thin-scrollbar">
          {tab === 'general' ? (
            <>
              <form
                onSubmit={handleRename}
                className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3"
              >
                <div className="text-sm font-semibold text-zinc-900">Rename Project</div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3.5 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!title.trim() || renaming}
                    className="rounded-xl bg-[#111114] hover:bg-[#C8142E] text-white px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
                  >
                    {renaming ? 'Saving...' : 'Save name'}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-zinc-900">Duplicate &amp; Remix</div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Create an independent copy of this project with all code, theme, and data collections.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={duplicating}
                  onClick={handleDuplicateClick}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition cursor-pointer"
                >
                  {duplicating ? <Loader2 size={13} className="animate-spin" /> : <CopyPlus size={14} />}
                  <span>Duplicate</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-red-200/80 p-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-red-700">Delete Project</div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Permanently remove this project, its published link, and its saved records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Permanently delete "${project.title}"?`)) {
                      onDelete?.(project._id);
                      onClose();
                    }
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveIntegrations} className="space-y-4">
              {/* Zero-Key Sandbox Helper Banner */}
              <div className="rounded-2xl bg-white border border-amber-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                    <span>Testing locally or on Vercel preview?</span>
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold">
                      Test Mode
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Fill realistic sandbox values for Supabase, Stripe, and webhooks without creating paid accounts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFillSandboxPresets}
                  className="shrink-0 rounded-xl bg-[#111114] hover:bg-[#C8142E] text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
                >
                  Fill Test Credentials
                </button>
              </div>

              {sandboxTested && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
                  Test credentials loaded. Click <strong>Save integrations</strong> below to expose them via <code className="bg-white/70 px-1 rounded">window.__VOLI_INTEGRATIONS__</code>.
                </div>
              )}

              <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-zinc-900">Supabase Connector</div>
                    <p className="text-[11px] text-zinc-500">
                      Store your public Supabase URL and anon key for Voli to wire into auth or Postgres tables
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="url"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    placeholder="https://xxxx.supabase.co"
                    className="rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={supabaseAnonKey}
                    onChange={(e) => setSupabaseAnonKey(e.target.value)}
                    placeholder="Public anon key (eyJ...)"
                    className="rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3.5">
                <div className="text-sm font-semibold text-zinc-900">Payments &amp; Webhooks</div>
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Stripe Checkout / Payment Link
                    </label>
                    <input
                      type="url"
                      value={stripePaymentLink}
                      onChange={(e) => setStripePaymentLink(e.target.value)}
                      placeholder="https://buy.stripe.com/..."
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Email / Resend Webhook URL
                      </label>
                      <input
                        type="url"
                        value={resendWebhookUrl}
                        onChange={(e) => setResendWebhookUrl(e.target.value)}
                        placeholder="https://hooks.yourdomain.com/email"
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Custom Form / Zapier / n8n Webhook
                      </label>
                      <input
                        type="url"
                        value={customWebhookUrl}
                        onChange={(e) => setCustomWebhookUrl(e.target.value)}
                        placeholder="https://n8n.yourdomain.com/webhook/..."
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Custom Public Config Variables */}
              <div className="rounded-2xl bg-white border border-zinc-200/90 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                    <KeyRound size={15} className="text-[#C8142E]" />
                    <span>Public App Variables</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEnvVars((prev) => [...prev, { key: '', value: '' }])}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add variable</span>
                  </button>
                </div>

                {envVars.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    No custom variables configured. Use only publishable/client-safe keys here.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {envVars.map((row, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.key}
                          onChange={(e) =>
                            setEnvVars((prev) =>
                              prev.map((r, idx) => (idx === i ? { ...r, key: e.target.value } : r))
                            )
                          }
                          placeholder="PUBLIC_KEY_NAME"
                          className="w-44 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-[#C8142E]"
                        />
                        <input
                          type="text"
                          value={row.value}
                          onChange={(e) =>
                            setEnvVars((prev) =>
                              prev.map((r, idx) => (idx === i ? { ...r, value: e.target.value } : r))
                            )
                          }
                          placeholder="Value"
                          className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 focus:outline-none focus:border-[#C8142E]"
                        />
                        <button
                          type="button"
                          onClick={() => setEnvVars((prev) => prev.filter((_, idx) => idx !== i))}
                          className="p-1.5 text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {onPromptVoli ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPromptVoli(
                        'Wire my configured project integrations (window.__VOLI_INTEGRATIONS__) cleanly into the relevant checkout buttons or contact forms.'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition cursor-pointer"
                  >
                    <span>Wire into app with Voli</span>
                    <ArrowRight size={13} />
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  disabled={savingInt}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111114] hover:bg-[#C8142E] text-white px-5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {savingInt && <Loader2 size={13} className="animate-spin" />}
                  <span>{savingInt ? 'Saving...' : 'Save integrations'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
