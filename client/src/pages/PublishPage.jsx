import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Globe, Loader2, X } from 'lucide-react';
import { projectAPI } from '../api/api';
import LivePreviewFrame from '../components/LivePreviewFrame';

function detectDeviceType() {
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function getOrCreateVisitorSessionId() {
  const key = 'builder_ai_pub_sid';
  let sid = sessionStorage.getItem(key);
  if (!sid) {
    sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, sid);
  }
  return sid;
}

export default function PublishPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showBadge, setShowBadge] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await projectAPI.getPublic(id);
        if (active) {
          setProject(data.project);
          const seo = data.project?.seo || {};
          document.title = seo.title || data.project?.title || 'Published Product | Voli';

          const setMeta = (selector, attr, name, content) => {
            if (!content) return;
            let el = document.querySelector(selector);
            if (!el) {
              el = document.createElement('meta');
              el.setAttribute(attr, name);
              document.head.appendChild(el);
            }
            el.setAttribute('content', content);
          };

          if (seo.description) {
            setMeta('meta[name="description"]', 'name', 'description', seo.description);
            setMeta('meta[property="og:description"]', 'property', 'og:description', seo.description);
          }
          setMeta('meta[property="og:title"]', 'property', 'og:title', seo.title || data.project?.title || '');
          if (seo.ogImage) {
            setMeta('meta[property="og:image"]', 'property', 'og:image', seo.ogImage);
          }
          setMeta(
            'meta[name="robots"]',
            'name',
            'robots',
            seo.robotsIndex === false ? 'noindex, nofollow' : 'index, follow'
          );
          if (seo.favicon) {
            let link = document.querySelector('link[rel="icon"]');
            if (!link) {
              link = document.createElement('link');
              link.setAttribute('rel', 'icon');
              document.head.appendChild(link);
            }
            link.setAttribute('href', seo.favicon);
          }

          // Record live visitor analytics beacon (fire-and-forget)
          let refHost = 'Direct';
          if (document.referrer) {
            try {
              refHost = new URL(document.referrer).hostname || 'Direct';
            } catch {
              refHost = 'Direct';
            }
          }
          projectAPI
            .trackPublicAnalytics(id, {
              device: detectDeviceType(),
              referrer: refHost,
              path: window.location.pathname,
              sessionId: getOrCreateVisitorSessionId(),
            })
            .catch(() => {});
        }
      } catch {
        if (active) setNotFound(true);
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
      <div className="h-screen flex items-center justify-center bg-white text-slate-600">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={24} className="animate-spin text-[#bb112a]" />
          <span className="text-xs text-slate-500">Loading published website...</span>
        </div>
      </div>
    );
  }

  if (notFound || !project) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-200/70 text-slate-500 flex items-center justify-center mb-4">
          <Globe size={22} />
        </div>
        <h1 className="voli-heading text-2xl text-slate-900">
          Site Not Published
        </h1>
        <p className="mt-2 text-sm text-slate-500 max-w-md">
          This website either does not exist or has been unpublished by its creator.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold transition"
        >
          Build Your Own with Voli
        </Link>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden relative bg-white">
      <LivePreviewFrame
        projectId={project._id}
        integrations={project.integrations}
        files={project.files}
        title={project.seo?.title || project.title || 'Published Product'}
      />

      {showBadge && (
        <div className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900/90 text-white px-3.5 py-1.5 text-xs shadow-lg backdrop-blur-md border border-white/10">
          <Link to="/" className="font-medium hover:text-rose-300 transition">
            Built with <span className="font-bold">Voli</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowBadge(false)}
            className="text-white/50 hover:text-white cursor-pointer"
            aria-label="Dismiss badge"
          >
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}
