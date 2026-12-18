import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Lenis from 'lenis';

// Routes with their own fixed full-viewport canvas or iframe handle scroll internally
const INTERNAL_SCROLL_PREFIXES = ['/workspace', '/builder/', '/preview/', '/publish/', '/review/'];

export default function Layout() {
  const location = useLocation();
  const isInternalCanvas = INTERNAL_SCROLL_PREFIXES.some((p) =>
    location.pathname.startsWith(p)
  );

  // Global buttery-smooth inertial scrolling on all scrolling document pages
  useEffect(() => {
    if (isInternalCanvas) {
      window.__voliLenis = null;
      return undefined;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return undefined;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.09,
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    window.__voliLenis = lenis;

    return () => {
      if (window.__voliLenis === lenis) {
        window.__voliLenis = null;
      }
      lenis.destroy();
    };
  }, [isInternalCanvas]);

  // Smoothly reset scroll position when changing routes
  useEffect(() => {
    if (window.__voliLenis) {
      window.__voliLenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <div key={location.pathname} className="flex-1 flex flex-col voli-page-enter">
        <Outlet />
      </div>
    </div>
  );
}
