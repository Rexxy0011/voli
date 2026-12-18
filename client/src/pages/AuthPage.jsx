import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandLogo from '../components/BrandLogo';
import { useAppContext } from '../context/AppContext';

export default function AuthPage({ mode = 'login' }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const { user, loadingAuth, login, register } = useAppContext();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!loadingAuth && user) {
    return <Navigate to="/workspace" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isLogin) {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
      navigate('/workspace', { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Obsidian & Crimson Glow Brand Panel */}
      <aside className="hidden lg:flex lg:col-span-5 voli-auth-bg text-white flex-col justify-between p-10 xl:p-14 relative overflow-hidden">
        <div className="relative z-10">
          <BrandLogo light />
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="voli-heading text-4xl xl:text-[44px]">
            Your ideas, turned into products.
          </h1>
          <p className="text-sm xl:text-[15px] text-zinc-300/90 leading-relaxed">
            Everything you need to turn an idea into a working digital product, all in one place.
          </p>
        </div>

        <div className="relative z-10 text-xs text-white/55">
          Copyright {new Date().getFullYear()} Voli
        </div>
      </aside>

      {/* Right Crisp White Auth Form Panel */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center px-6 py-12 sm:px-12 bg-white relative">
        <Link
          to="/"
          className="absolute top-6 right-6 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 transition"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>

        <div className="w-full max-w-[400px]">
          <div className="lg:hidden mb-8">
            <BrandLogo light={false} />
          </div>

          <div className="mb-8">
            <h2 className="voli-heading text-3xl text-[#09090b]">
              {isLogin ? 'Sign in' : 'Create account'}
            </h2>
            <p className="mt-2.5 text-sm text-zinc-500">
              {isLogin
                ? 'Enter your credentials to access your Voli workspace.'
                : 'Start building and launching digital products with Voli.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-zinc-600 mb-2"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full border-b border-zinc-200 pb-2.5 pt-1 text-sm text-[#09090b] placeholder:text-zinc-300 focus:border-[#bb112a] focus:outline-none transition-colors bg-transparent"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-zinc-600 mb-2"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border-b border-zinc-200 pb-2.5 pt-1 text-sm text-[#09090b] placeholder:text-zinc-300 focus:border-[#bb112a] focus:outline-none transition-colors bg-transparent"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-zinc-600 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border-b border-zinc-200 pb-2.5 pt-1 pr-9 text-sm text-[#09090b] placeholder:text-zinc-300 focus:border-[#bb112a] focus:outline-none transition-colors bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-800 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-3 rounded-lg voli-btn-primary py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.99] transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              <span>{isLogin ? 'Sign in' : 'Create account'}</span>
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-zinc-500">
            {isLogin ? (
              <>
                New to Voli?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[#09090b] underline underline-offset-4 hover:text-[#bb112a]"
                >
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#09090b] underline underline-offset-4 hover:text-[#bb112a]"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
