import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Download,
  Loader2,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { projectAPI } from '../api/api';
import { exportProjectAsZip } from '../utils/exportProject';
import LivePreviewFrame from '../components/LivePreviewFrame';

export default function PreviewPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewport, setViewport] = useState('desktop');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await projectAPI.getById(id);
        if (active) {
          setProject(data.project);
          document.title = `${data.project?.title || 'Preview'} | Voli`;
        }
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Could not load preview');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 size={24} className="animate-spin text-[#bb112a]" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <h1 className="voli-heading text-2xl text-slate-900">Preview Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">
          This project could not be loaded or you do not have permission to view it.
        </p>
        <Link
          to="/workspace"
          className="mt-5 rounded-lg bg-slate-900 text-white px-4 py-2 text-xs font-semibold"
        >
          Back to Workspace
        </Link>
      </div>
    );
  }

  const frameClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full h-full mx-auto shadow-2xl border-x border-slate-200 bg-white transition-all duration-300'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full h-full mx-auto shadow-2xl border-x border-slate-200 bg-white transition-all duration-300'
      : 'w-full h-full transition-all duration-300';

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 overflow-hidden">
      <header className="h-12 shrink-0 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/builder/${project._id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={14} />
            <span>Back to Builder</span>
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-xs font-bold text-slate-900 truncate">
            {project.title}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
            Preview
          </span>
        </div>

        <div className="hidden sm:flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200/70">
          {[
            { id: 'desktop', icon: Monitor, label: 'Desktop' },
            { id: 'tablet', icon: Tablet, label: 'Tablet' },
            { id: 'mobile', icon: Smartphone, label: 'Mobile' },
          ].map(({ id: mode, icon: Icon, label }) => (
            <button
              key={mode}
              type="button"
              title={label}
              onClick={() => setViewport(mode)}
              className={`p-1.5 rounded-md transition cursor-pointer ${
                viewport === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => exportProjectAsZip(project)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <Download size={13} />
          <span>Export ZIP</span>
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-x-auto">
        <div className={frameClass}>
          <LivePreviewFrame
            files={project.files}
            title={`${project.title} Preview`}
            showRefreshButton
          />
        </div>
      </div>
    </div>
  );
}
