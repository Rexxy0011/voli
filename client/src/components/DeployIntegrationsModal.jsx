import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  Loader2,
  Lock,
  Rocket,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';
import { exportProjectAsZip } from '../utils/exportProject';

function toSlug(title = 'voli-site') {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'voli-site'
  );
}

export default function DeployIntegrationsModal({
  open,
  initialTab = 'github',
  onClose,
  project,
  onProjectUpdated,
}) {
  const [tab, setTab] = useState(initialTab);

  // GitHub state
  const [repoName, setRepoName] = useState('');
  const [ghToken, setGhToken] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [commitMessage, setCommitMessage] = useState('Deploy React project from Voli');
  const [pushingGh, setPushingGh] = useState(false);
  const [ghResult, setGhResult] = useState(null);

  // Vercel state
  const [vercelName, setVercelName] = useState('');
  const [vercelToken, setVercelToken] = useState('');
  const [deployingVercel, setDeployingVercel] = useState(false);
  const [vercelResult, setVercelResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const slug = toSlug(project?.title);
    setRepoName(slug);
    setVercelName(slug);
    setGhResult(null);
    setVercelResult(null);
  }, [open, initialTab, project?.title]);

  if (!open) return null;

  const isGhSandbox = !ghToken.trim();
  const isVercelSandbox = !vercelToken.trim();

  const handleGitHubPush = async (e) => {
    e.preventDefault();
    setPushingGh(true);
    try {
      const data = await projectAPI.githubPush(project._id, {
        token: ghToken.trim() || undefined,
        sandbox: isGhSandbox,
        repoName: repoName.trim(),
        isPrivate,
        commitMessage: commitMessage.trim(),
      });
      setGhResult(data.result);
      if (data.project) onProjectUpdated(data.project);
      toast.success(
        data.result.mode === 'sandbox'
          ? `Packaged ${data.result.filesCount} files in GitHub Test Mode`
          : `Pushed ${data.result.filesCount} files to GitHub`
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || 'GitHub push failed');
    } finally {
      setPushingGh(false);
    }
  };

  const handleVercelDeploy = async (e) => {
    e.preventDefault();
    setDeployingVercel(true);
    try {
      const data = await projectAPI.vercelDeploy(project._id, {
        token: vercelToken.trim() || undefined,
        sandbox: isVercelSandbox,
        origin: window.location.origin,
        projectName: vercelName.trim(),
      });
      setVercelResult(data.result);
      if (data.project) onProjectUpdated(data.project);
      toast.success(
        data.result.mode === 'sandbox'
          ? 'Preview deployment live (Test Mode)'
          : 'Deployment started on Vercel'
      );
    } catch (err) {
      if (err?.response?.status !== 402) {
        toast.error(err?.response?.data?.message || 'Vercel deployment failed');
      }
    } finally {
      setDeployingVercel(false);
    }
  };

  const handleDownloadZip = async () => {
    try {
      await exportProjectAsZip(project);
      toast.success('Downloaded runnable Vite + React ZIP');
    } catch {
      toast.error('Could not export ZIP');
    }
  };

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="voli-modal-enter w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="voli-heading text-sm text-slate-900">
                GitHub Sync &amp; Cloud Deploy
              </h3>
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold">
                Test Mode Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Leave tokens blank to test locally with zero setup, or paste a token to push live.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('github')}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              tab === 'github'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <GitBranch size={14} />
            <span>Push to GitHub</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('vercel')}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition cursor-pointer ${
              tab === 'vercel'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <Rocket size={14} />
            <span>Deploy to Vercel</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-5 text-xs">
          {tab === 'github' ? (
            <form onSubmit={handleGitHubPush} className="space-y-4">
              {project?.deployments?.githubUrl && !ghResult && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 truncate">
                    Last repo: <span className="font-mono">{project.deployments.githubUrl}</span>
                  </span>
                  {project.deployments.githubUrl.startsWith('http') && (
                    <a
                      href={project.deployments.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#bb112a] font-semibold inline-flex items-center gap-1 shrink-0 ml-2"
                    >
                      Open <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Repository name
                </label>
                <input
                  type="text"
                  required
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  placeholder="my-voli-product"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    GitHub Personal Access Token (optional)
                  </label>
                  <span className="text-[10px] font-medium text-zinc-500">
                    {isGhSandbox ? 'Blank = Sandbox Test Mode' : 'Live GitHub API'}
                  </span>
                </div>
                <input
                  type="password"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  placeholder="Leave blank for Test Mode, or paste ghp_..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Leave empty to test packaging and commit verification locally without a token.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Commit message
                </label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <Lock size={12} className="text-slate-400" />
                <span>Create as private repository</span>
              </label>

              {ghResult && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <CheckCircle2 size={14} />
                      <span>
                        {ghResult.mode === 'sandbox'
                          ? `Sandbox commit ${ghResult.commitSha} (${ghResult.filesCount} files)`
                          : `Pushed ${ghResult.filesCount} files to ${ghResult.branch}`}
                      </span>
                    </div>
                    {ghResult.mode === 'sandbox' && (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-semibold">
                        Test Mode
                      </span>
                    )}
                  </div>

                  {ghResult.repoUrl ? (
                    <a
                      href={ghResult.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 underline font-mono text-[11px]"
                    >
                      {ghResult.repoUrl} <ExternalLink size={11} />
                    </a>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] text-emerald-800">
                        Repo bundle <code className="font-mono">{ghResult.repoLabel}</code> passed
                        packaging with Vite, React, and all source files ready.
                      </p>
                      <button
                        type="button"
                        onClick={handleDownloadZip}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100/60 transition cursor-pointer"
                      >
                        <Download size={12} />
                        <span>Download packaged ZIP</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={pushingGh}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                {pushingGh ? <Loader2 size={14} className="animate-spin" /> : <GitBranch size={14} />}
                <span>
                  {pushingGh
                    ? 'Packaging & pushing...'
                    : isGhSandbox
                    ? 'Push to GitHub (Test Mode)'
                    : '1-Click Push to GitHub'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVercelDeploy} className="space-y-4">
              {project?.deployments?.vercelUrl && !vercelResult && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 truncate">
                    Last deploy:{' '}
                    <span className="font-mono">{project.deployments.vercelUrl}</span>
                  </span>
                  <a
                    href={project.deployments.vercelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#bb112a] font-semibold inline-flex items-center gap-1 shrink-0 ml-2"
                  >
                    Visit <ExternalLink size={11} />
                  </a>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Vercel project name
                </label>
                <input
                  type="text"
                  required
                  value={vercelName}
                  onChange={(e) => setVercelName(e.target.value)}
                  placeholder="my-live-product"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">
                    Vercel Access Token (optional)
                  </label>
                  <span className="text-[10px] font-medium text-zinc-500">
                    {isVercelSandbox ? 'Blank = Local Preview Deploy' : 'Live Vercel API'}
                  </span>
                </div>
                <input
                  type="password"
                  value={vercelToken}
                  onChange={(e) => setVercelToken(e.target.value)}
                  placeholder="Leave blank for Test Mode, or paste Vercel token"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  In Test Mode, Voli packages the Vite bundle and opens a real working live preview URL right away.
                </p>
              </div>

              {vercelResult && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <CheckCircle2 size={14} /> Deployment {vercelResult.readyState}
                    </div>
                    {vercelResult.mode === 'sandbox' && (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-semibold">
                        Test Mode
                      </span>
                    )}
                  </div>
                  {vercelResult.url && (
                    <a
                      href={vercelResult.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 underline font-mono text-[11px] break-all"
                    >
                      {vercelResult.url} <ExternalLink size={11} />
                    </a>
                  )}
                  {vercelResult.note && (
                    <p className="text-[11px] text-emerald-800/90">{vercelResult.note}</p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={deployingVercel}
                className="w-full rounded-xl voli-btn-primary text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                {deployingVercel ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Rocket size={14} />
                )}
                <span>
                  {deployingVercel
                    ? 'Deploying bundle...'
                    : isVercelSandbox
                    ? 'Deploy Preview (Test Mode)'
                    : '1-Click Deploy to Vercel'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
