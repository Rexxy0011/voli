import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowUpRight } from 'lucide-react';
import { homeTags } from '../assets/assets';
import { useAppContext } from '../context/AppContext';

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (window.__voliLenis) {
    if (el) {
      window.__voliLenis.scrollTo(el, { offset: 0, duration: 1.15 });
    } else {
      window.__voliLenis.scrollTo(0, { duration: 1.0 });
    }
    return;
  }
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export default function VoliFooter({ onSelectStarter }) {
  const { user, openBillingModal } = useAppContext();

  const notify = (id, msg) => toast(msg, { id: `voli-footer-${id}` });

  return (
    <footer
      aria-label="Voli footer"
      className="w-full bg-[#09090b] text-white border-t border-white/[0.1]"
    >
      {/* Top 2-Part Editorial Grid */}
      <div className="w-full max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-white/[0.09] border-b border-white/[0.09]">
        {/* Left Brand Cell */}
        <div className="lg:col-span-5 px-6 sm:px-10 lg:px-12 py-12 sm:py-16 flex flex-col justify-between gap-10">
          <div>
            <Link to="/" aria-label="Voli Home" className="inline-block">
              <img
                src="/voli-logo-light.png"
                alt="Voli"
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </Link>

            <p className="mt-5 text-[15px] leading-[1.6] text-zinc-400 max-w-[310px]">
              Everything you need to turn an idea into a working digital product, all in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[13px] font-medium text-zinc-400">
            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault();
                notify('x', 'Follow @buildwithvoli for product drops.');
              }}
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              <span>X / Twitter</span>
              <ArrowUpRight size={13} />
            </a>
            <a
              href="#capabilities"
              onClick={(e) => {
                e.preventDefault();
                notify('github', '1-Click GitHub Push is built directly into the Voli Studio.');
              }}
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              <span>GitHub</span>
              <ArrowUpRight size={13} />
            </a>
            <a
              href="#growth"
              onClick={(e) => {
                e.preventDefault();
                notify('discord', 'Join Voli builders shipping live products.');
              }}
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              <span>Discord</span>
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>

        {/* Right 3-Column Navigation */}
        <div className="lg:col-span-7 px-6 sm:px-10 lg:px-12 py-12 sm:py-16 grid grid-cols-2 sm:grid-cols-3 gap-10 border-t lg:border-t-0 border-white/[0.09]">
          {/* Product */}
          <div>
            <h3 className="voli-heading text-[14px] text-white mb-5">Product</h3>
            <ul className="space-y-3 text-[13.5px] text-zinc-400">
              <li>
                <Link to="/templates" className="hover:text-white transition">
                  Templates
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('capabilities')}
                  className="hover:text-white transition cursor-pointer"
                >
                  Built-In Stack
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('growth')}
                  className="hover:text-white transition cursor-pointer"
                >
                  Growth &amp; Voice AI
                </button>
              </li>
              <li>
                <Link to="/plans" className="hover:text-white transition">
                  Pricing &amp; Plans
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    user ? openBillingModal({ initialTab: 'plans' }) : scrollToSection('pricing')
                  }
                  className="hover:text-white transition cursor-pointer"
                >
                  Credits &amp; Top-Ups
                </button>
              </li>
            </ul>
          </div>

          {/* Build */}
          <div>
            <h3 className="voli-heading text-[14px] text-white mb-5">Build</h3>
            <ul className="space-y-3 text-[13.5px] text-zinc-400">
              {homeTags.map((tag) => (
                <li key={tag.label}>
                  <button
                    type="button"
                    onClick={() => onSelectStarter?.(tag)}
                    className="hover:text-white transition cursor-pointer text-left"
                  >
                    {tag.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="col-span-2 sm:col-span-1">
            <h3 className="voli-heading text-[14px] text-white mb-5">Company</h3>
            <ul className="space-y-3 text-[13.5px] text-zinc-400">
              {!user && (
                <>
                  <li>
                    <Link to="/login" className="hover:text-white transition">
                      Sign In
                    </Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-white transition">
                      Create Account
                    </Link>
                  </li>
                </>
              )}
              <li>
                <button
                  type="button"
                  onClick={() =>
                    notify('changelog', 'Voli 2.0: Visual Inspector, Credit Ledger, App Data & Gemini Voice.')
                  }
                  className="hover:text-white transition cursor-pointer"
                >
                  Changelog
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    notify('security', 'Static security scanning runs automatically before publish.')
                  }
                  className="hover:text-white transition cursor-pointer"
                >
                  Security
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => notify('contact', 'Reach the Voli team at hello@voli.build.')}
                  className="hover:text-white transition cursor-pointer"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Brand Row */}
      <div className="w-full max-w-[1280px] mx-auto px-6 sm:px-10 lg:px-12 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 bg-[#c8142e] inline-block shrink-0" aria-hidden="true" />
          <span>© {new Date().getFullYear()} Voli</span>
          <span className="text-zinc-700">·</span>
          <span className="text-zinc-400">Your ideas, turned into products.</span>
        </div>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => notify('privacy', 'Your Voli projects remain private to your workspace.')}
            className="hover:text-white transition cursor-pointer"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => notify('terms', 'Standard Voli workspace terms apply to published apps.')}
            className="hover:text-white transition cursor-pointer"
          >
            Terms
          </button>
          <a href="mailto:hello@voli.build" className="hover:text-white transition">
            hello@voli.build
          </a>
        </div>
      </div>
    </footer>
  );
}
