// Built-in interactive Demo Generator used when no LLM API key is configured in server/.env.
// Generates tailored multi-file React websites step-by-step and supports live follow-up chat edits!

function pickThemeFromPrompt(prompt = '') {
  const p = prompt.toLowerCase();

  if (/coffee|cafe|bakery|espresso|brew|roast/.test(p)) {
    return {
      brandLead: 'Brew &',
      brandAccent: 'Bean',
      title: 'Brew & Bean',
      badge: 'Freshly Brewed Daily',
      headline: 'Taste the Moment',
      subheadline:
        'Start your day with our handcrafted coffee, roasted to perfection and served in a cozy atmosphere that feels like home.',
      primaryCta: 'Order Now',
      secondaryCta: 'View Menu',
      navLinks: ['Home', 'Menu', 'About', 'Contact'],
      navCta: 'Order Online',
      primaryColor: 'indigo',
      accentColor: 'emerald',
      heroImage:
        'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1600&q=80',
      featuresTitle: 'Crafted with Passion',
      featuresSubtitle: 'Every cup is brewed from ethically sourced single-origin beans roasted weekly.',
      features: [
        { title: 'Single-Origin Beans', desc: 'Ethically sourced Arabica lots from Ethiopia, Colombia, and Guatemala.', badge: '100% Organic' },
        { title: 'Master Baristas', desc: 'Precision espresso extraction and silky micro-foam latte art every pour.', badge: 'Artisanal' },
        { title: 'Cozy Workspace', desc: 'Fast fiber Wi-Fi, sunlit tables, and warm acoustic playlists all day.', badge: 'Open 7am to 9pm' },
        { title: 'Fresh Pastries', desc: 'Flaky sourdough croissants and seasonal tarts baked in-house each morning.', badge: 'Baked Daily' },
      ],
      pricingTitle: 'Signature Menu',
      pricingSubtitle: 'Handcrafted espresso drinks, cold brews, and artisan pastries.',
      plans: [
        { name: 'Artisan Espresso', price: '$4.50', tag: 'Classic', items: ['Double-shot house roast', 'Velvety crema finish', 'Oat or almond milk available', 'Served hot or over ice'] },
        { name: 'Signature Velvet Latte', price: '$5.75', tag: 'Most Popular', featured: true, items: ['Single-origin Ethiopian shot', 'House-made Madagascar vanilla', 'Silky steamed micro-foam', 'Free extra shot on Fridays'] },
        { name: 'Roaster Tasting Flight', price: '$14.00', tag: 'Experience', items: ['Three pour-over origins', 'Tasting notes & aroma guide', 'Paired with almond croissant', 'Take-home 100g bean sample'] },
      ],
      testimonials: [
        { name: 'Maya Lin', role: 'Product Designer', quote: 'The Velvet Latte and warm sunlit interior make Brew & Bean my favorite morning ritual in the city.' },
        { name: 'Daniel Okafor', role: 'Founder & Author', quote: 'Unmatched espresso consistency and genuinely friendly baristas. Best spot for deep creative work.' },
        { name: 'Sofia Alvarez', role: 'Coffee Enthusiast', quote: 'Their pour-over tasting flight completely changed how I appreciate single-origin light roasts.' },
      ],
      ctaTitle: 'Skip the Morning Line',
      ctaSub: 'Order ahead online and pick up your handcrafted coffee piping hot at the bar.',
      ctaBtn: 'Start Your Order',
      footerTagline: 'Small-batch specialty coffee roasted with care in the heart of town.',
    };
  }

  if (/portfolio|resume|personal|developer|designer|freelance/.test(p)) {
    return {
      brandLead: 'Alex',
      brandAccent: 'Rivera',
      title: 'Alex Rivera Portfolio',
      badge: 'Available for Q1 Projects',
      headline: 'Designing Digital Products That Feel Effortless',
      subheadline:
        'Full-stack product engineer & interface designer crafting high-craft web applications, design systems, and AI experiences.',
      primaryCta: 'View Selected Work',
      secondaryCta: 'Download Resume',
      navLinks: ['Work', 'Capabilities', 'Packages', 'Contact'],
      navCta: 'Book a Call',
      primaryColor: 'indigo',
      accentColor: 'amber',
      heroImage:
        'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1600&q=80',
      featuresTitle: 'Core Capabilities',
      featuresSubtitle: 'End-to-end execution from rapid prototypes to production-ready systems.',
      features: [
        { title: 'UI & Design Systems', desc: 'Accessible component libraries built for speed, consistency, and delight.', badge: 'Figma + CSS' },
        { title: 'Full-Stack React Apps', desc: 'Type-safe frontends and resilient Node/Cloud APIs engineered to scale.', badge: 'React + Node' },
        { title: 'AI Product Interfaces', desc: 'Streaming copilots, real-time editors, and thoughtful agent workflows.', badge: 'AI UX' },
        { title: 'Performance Audits', desc: 'Sub-second load times, Core Web Vitals tuning, and smooth 60fps motion.', badge: '99 Lighthouse' },
      ],
      pricingTitle: 'Engagement Options',
      pricingSubtitle: 'Flexible retainers and sprint packages tailored for ambitious startups.',
      plans: [
        { name: 'Design Audit', price: '$1,800', tag: '1 Week', items: ['Full UX & visual teardown', 'Interactive Figma fixes', 'Prioritized conversion roadmap', 'Loom walkthrough + Q&A'] },
        { name: 'Product Sprint', price: '$4,900', tag: 'Most Popular', featured: true, items: ['Complete MVP design & build', 'Production React + Tailwind code', 'Responsive mobile & tablet polish', 'Direct Slack collaboration'] },
        { name: 'Fractional Lead', price: '$7,500/mo', tag: 'Retainer', items: ['Ongoing design & engineering', 'Design system stewardship', 'Weekly shipped milestones', 'Cancel or pause anytime'] },
      ],
      testimonials: [
        { name: 'Elena Rostova', role: 'VP of Product, PulseAI', quote: 'Alex redesigned our entire onboarding and shipped production React code in two weeks. Activation jumped 38%.' },
        { name: 'Marcus Chen', role: 'CTO, Finch Labs', quote: 'Rare combination of taste and engineering rigor. Every pull request looked clean and thoughtful.' },
        { name: 'Priya Nair', role: 'Founder, Looma', quote: 'Working together felt like adding a founding team member who immediately raised our bar.' },
      ],
      ctaTitle: 'Have an ambitious product in mind?',
      ctaSub: 'Let’s talk through your roadmap and turn your concept into a standout launch.',
      ctaBtn: 'Schedule Intro Call',
      footerTagline: 'Independent product designer & full-stack engineer based in San Francisco.',
    };
  }

  if (/blog|magazine|journal|editorial|news|writer/.test(p)) {
    return {
      brandLead: 'Signal &',
      brandAccent: 'Craft',
      title: 'Signal & Craft Blog',
      badge: 'Weekly Deep Dives',
      headline: 'Ideas Shaping Modern Software & Design',
      subheadline:
        'Long-form essays, engineering teardowns, and practical playbooks written for builders who care about the details.',
      primaryCta: 'Read Latest Issue',
      secondaryCta: 'Browse Archive',
      navLinks: ['Essays', 'Topics', 'Membership', 'About'],
      navCta: 'Subscribe',
      primaryColor: 'rose',
      accentColor: 'amber',
      heroImage:
        'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1600&q=80',
      featuresTitle: 'Featured Topics',
      featuresSubtitle: 'Curated tracks covering architecture, interface craft, and indie SaaS.',
      features: [
        { title: 'Frontend Architecture', desc: 'Deep dives into rendering pipelines, state machines, and browser APIs.', badge: '42 Essays' },
        { title: 'AI Engineering', desc: 'Real-world lessons building structured LLM pipelines and eval harnesses.', badge: '28 Essays' },
        { title: 'Visual Craft', desc: 'Typography, color systems, and micro-interactions that elevate products.', badge: '31 Essays' },
        { title: 'Founder Notes', desc: 'Transparent revenue metrics, launch retrospectives, and growth experiments.', badge: '19 Essays' },
      ],
      pricingTitle: 'Reader Membership',
      pricingSubtitle: 'Support independent technical writing and unlock the full code archive.',
      plans: [
        { name: 'Free Reader', price: '$0', tag: 'Forever', items: ['Weekly Sunday newsletter', 'Public engineering essays', 'RSS feed access', 'Curated link digest'] },
        { name: 'Pro Member', price: '$9/mo', tag: 'Most Popular', featured: true, items: ['All deep-dive teardowns', 'Downloadable GitHub starter kits', 'Private Discord community', 'Monthly live Q&A workshops'] },
        { name: 'Team License', price: '$49/mo', tag: 'Up to 15 seats', items: ['Everything in Pro for your team', 'Quarterly architecture briefings', 'Invoice billing', 'Priority topic requests'] },
      ],
      testimonials: [
        { name: 'Jonas Berg', role: 'Staff Engineer', quote: 'Signal & Craft is the only tech newsletter I open the minute it hits my inbox every Sunday.' },
        { name: 'Hannah Kim', role: 'Design Lead', quote: 'The typography and UI breakdown articles directly inspired our latest product redesign.' },
        { name: 'Devon Brooks', role: 'Indie Hacker', quote: 'Worth ten times the membership price just for the runnable code templates alone.' },
      ],
      ctaTitle: 'Join 48,000+ thoughtful builders',
      ctaSub: 'One high-signal essay every Sunday morning. Zero spam, unsubscribe in one click.',
      ctaBtn: 'Subscribe Free',
      footerTagline: 'Independent essays on software engineering, design craft, and product thinking.',
    };
  }

  // Generic tailored SaaS / Business / Marketing / Landing Page
  const cleanName = prompt
    .replace(/create|build|make|design|generate|a|an|the|modern|stylish|website|web app|landing page|site|for|with/gi, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const brand = cleanName && cleanName.length >= 3 ? cleanName : 'Nova Studio';
  const words = brand.split(' ');
  const brandLead = words.length > 1 ? words.slice(0, -1).join(' ') : brand;
  const brandAccent = words.length > 1 ? words[words.length - 1] : 'AI';

  return {
    brandLead,
    brandAccent,
    title: brand,
    badge: 'Next-Generation Platform',
    headline: `Launch Faster with ${brand}`,
    subheadline:
      prompt.trim().length > 12
        ? `Built to bring your vision to life: ${prompt.trim()}. Clean design, blazing speed, and effortless scale.`
        : 'Transform bold ideas into customer-ready digital experiences in minutes with automated workflows and crisp analytics.',
    primaryCta: 'Get Started Free',
    secondaryCta: 'Watch Demo',
    navLinks: ['Features', 'Solutions', 'Pricing', 'Reviews'],
    navCta: 'Start Free Trial',
    primaryColor: 'indigo',
    accentColor: 'emerald',
    heroImage:
      'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=1600&q=80',
    featuresTitle: 'Everything You Need to Scale',
    featuresSubtitle: 'Purpose-built capabilities engineered to accelerate your team from day one.',
    features: [
      { title: 'Instant Automation', desc: 'Eliminate repetitive manual steps with intelligent event-driven workflows.', badge: '10x Faster' },
      { title: 'Real-Time Analytics', desc: 'Track conversions, engagement, and team velocity with live visual dashboards.', badge: 'Live Metrics' },
      { title: 'Enterprise Security', desc: 'End-to-end encryption, granular role permissions, and SOC-2 ready controls.', badge: '99.99% SLA' },
      { title: 'Seamless Integrations', desc: 'Connect Slack, GitHub, Stripe, and 80+ modern tools in a single click.', badge: 'Open API' },
    ],
    pricingTitle: 'Simple, Transparent Pricing',
    pricingSubtitle: 'Start free and upgrade only when your team grows.',
    plans: [
      { name: 'Starter', price: '$0/mo', tag: 'Free Forever', items: ['Up to 3 active projects', 'Community support', 'Core analytics dashboard', 'Instant cloud deploy'] },
      { name: 'Growth', price: '$29/mo', tag: 'Most Popular', featured: true, items: ['Unlimited projects & seats', 'Priority AI acceleration', 'Custom domains & SSL', 'Advanced team analytics'] },
      { name: 'Enterprise', price: '$99/mo', tag: 'Custom Scale', items: ['Dedicated account engineer', 'SAML SSO & audit logs', '99.99% uptime SLA', 'Custom integrations'] },
    ],
    testimonials: [
      { name: 'Claire Bennett', role: 'Head of Growth, Velo', quote: `${brand} cut our launch cycle from six weeks down to two afternoons. Our entire team loves it.` },
      { name: 'Liam Patel', role: 'Engineering Manager', quote: 'Cleanest UI in our stack and zero friction getting stakeholders aligned on every release.' },
      { name: 'Nadia Osei', role: 'Operations Director', quote: 'We replaced four disconnected tools and saw immediate ROI within our first month.' },
    ],
    ctaTitle: `Ready to build with ${brand}?`,
    ctaSub: 'Join thousands of modern teams shipping higher-converting experiences every day.',
    ctaBtn: 'Create Free Account',
    footerTagline: `Empowering modern teams to design, launch, and grow with ${brand}.`,
  };
}

export function createDemoPlan(prompt) {
  const theme = pickThemeFromPrompt(prompt);
  return {
    title: theme.title,
    theme,
    plannedFiles: [
      { path: '/App.js', description: 'Main entry point assembling Header, Hero, Features, Pricing, Testimonials, CallToAction, and Footer.' },
      { path: '/styles.css', description: 'Global CSS with custom animations, smooth scrolling, and refined typography.' },
      { path: '/components/Header.js', description: 'Sticky navigation bar with brand logo, responsive mobile menu, and primary CTA button.' },
      { path: '/components/Hero.js', description: 'Full-bleed hero showcase with atmospheric backdrop, badge, headline, and dual CTAs.' },
      { path: '/components/Features.js', description: 'Bento-style feature grid highlighting key offerings with subtle hover elevation.' },
      { path: '/components/Pricing.js', description: 'Interactive pricing/menu cards with featured highlight and order/selection feedback.' },
      { path: '/components/Testimonials.js', description: 'Customer social proof cards with 5-star ratings and authentic quotes.' },
      { path: '/components/CallToAction.js', description: 'High-contrast conversion section with interactive quick action modal.' },
      { path: '/components/Footer.js', description: 'Clean multi-column footer with branding, quick links, and copyright notice.' },
    ],
  };
}

export function generateDemoFileCode(filePath, theme) {
  const pc = theme.primaryColor || 'indigo';
  const ac = theme.accentColor || 'emerald';

  const files = {
    '/App.js': `import React, { useState } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import Features from './components/Features';
import Pricing from './components/Pricing';
import Testimonials from './components/Testimonials';
import CallToAction from './components/CallToAction';
import Footer from './components/Footer';
import './styles.css';

export default function App() {
  const [selectedPlan, setSelectedPlan] = useState(null);

  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased selection:bg-${pc}-100 selection:text-${pc}-900">
      <Header onAction={() => setSelectedPlan('${theme.navCta}')} />
      <main>
        <Hero onPrimaryClick={() => setSelectedPlan('${theme.primaryCta}')} />
        <Features />
        <Pricing onSelect={(name) => setSelectedPlan(name)} />
        <Testimonials />
        <CallToAction onAction={() => setSelectedPlan('${theme.ctaBtn}')} />
      </main>
      <Footer />

      {selectedPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setSelectedPlan(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center rounded-full bg-${pc}-50 px-3 py-1 text-xs font-semibold text-${pc}-700">
                ${theme.title}
              </span>
              <button
                onClick={() => setSelectedPlan(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-medium"
              >
                Close
              </button>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-1">Selected: {selectedPlan}</h3>
            <p className="text-sm text-slate-600 mb-5">
              Leave your email and we will confirm your request immediately.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSelectedPlan(null);
              }}
              className="space-y-3"
            >
              <input
                type="email"
                required
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-${pc}-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-${pc}-600 py-2.5 text-sm font-semibold text-white hover:bg-${pc}-700 transition"
              >
                Confirm Request
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
`,

    '/styles.css': `@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

html {
  scroll-behavior: smooth;
  font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
}

@keyframes floatSlow {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-6px); }
}

.animate-float {
  animation: floatSlow 5s ease-in-out infinite;
}
`,

    '/components/Header.js': `import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';

export default function Header({ onAction }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const links = ${JSON.stringify(theme.navLinks)};

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="#top" className="text-xl font-extrabold tracking-tight text-slate-900">
          ${theme.brandLead} <span className="text-${pc}-600">${theme.brandAccent}</span>
        </a>

        <nav className="hidden md:flex items-center gap-8">
          {links.map((label) => (
            <a
              key={label}
              href={'#' + label.toLowerCase()}
              className="text-sm font-medium text-slate-600 hover:text-${pc}-600 transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button
            onClick={onAction}
            className="rounded-full bg-${pc}-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-${pc}-700 transition cursor-pointer"
          >
            ${theme.navCta}
          </button>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-6 py-4 space-y-3">
          {links.map((label) => (
            <a
              key={label}
              href={'#' + label.toLowerCase()}
              onClick={() => setMobileOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-${pc}-600"
            >
              {label}
            </a>
          ))}
          <button
            onClick={() => {
              setMobileOpen(false);
              onAction();
            }}
            className="w-full rounded-full bg-${pc}-600 py-2.5 text-sm font-semibold text-white"
          >
            ${theme.navCta}
          </button>
        </div>
      )}
    </header>
  );
}
`,

    '/components/Hero.js': `import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function Hero({ onPrimaryClick }) {
  return (
    <section
      id="top"
      className="relative min-h-[82vh] flex items-center justify-center overflow-hidden bg-slate-950 text-white"
    >
      <img
        src="${theme.heroImage}"
        alt="${theme.title}"
        className="absolute inset-0 w-full h-full object-cover opacity-50 scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/50 to-slate-950/85" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-24 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 shadow-lg mb-7">
          <span className="w-2 h-2 rounded-full bg-${ac}-600" />
          <span>${theme.badge}</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] mb-6">
          ${theme.headline}
        </h1>

        <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto mb-10 leading-relaxed">
          ${theme.subheadline}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            onClick={onPrimaryClick}
            className="inline-flex items-center gap-2 rounded-full bg-${ac}-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg hover:bg-${ac}-500 transition cursor-pointer"
          >
            <span>${theme.primaryCta}</span>
            <ArrowRight size={16} />
          </button>
          <a
            href="#pricing"
            className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-slate-900 shadow-lg hover:bg-slate-100 transition"
          >
            ${theme.secondaryCta}
          </a>
        </div>
      </div>
    </section>
  );
}
`,

    '/components/Features.js': `import React from 'react';
import { CheckCircle2 } from 'lucide-react';

const FEATURES = ${JSON.stringify(theme.features, null, 2)};

export default function Features() {
  return (
    <section id="features" className="py-24 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-widest text-${pc}-600">
            Highlights
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            ${theme.featuresTitle}
          </h2>
          <p className="mt-4 text-slate-600">
            ${theme.featuresSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURES.map((item) => (
            <div
              key={item.title}
              className="group rounded-2xl bg-white p-6 border border-slate-200/80 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-10 h-10 rounded-xl bg-${pc}-50 text-${pc}-600 flex items-center justify-center">
                  <CheckCircle2 size={20} />
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  {item.badge}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
`,

    '/components/Pricing.js': `import React from 'react';
import { Check } from 'lucide-react';

const PLANS = ${JSON.stringify(theme.plans, null, 2)};

export default function Pricing({ onSelect }) {
  return (
    <section id="pricing" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-widest text-${pc}-600">
            Offerings
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            ${theme.pricingTitle}
          </h2>
          <p className="mt-4 text-slate-600">
            ${theme.pricingSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={
                plan.featured
                  ? 'rounded-3xl bg-slate-900 text-white p-8 shadow-xl ring-2 ring-${pc}-500 flex flex-col justify-between'
                  : 'rounded-3xl bg-slate-50 text-slate-900 p-8 border border-slate-200 flex flex-col justify-between'
              }
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">{plan.name}</h3>
                  <span
                    className={
                      plan.featured
                        ? 'rounded-full bg-${pc}-500/20 text-${pc}-300 px-3 py-1 text-xs font-semibold'
                        : 'rounded-full bg-white text-slate-600 border border-slate-200 px-3 py-1 text-xs font-semibold'
                    }
                  >
                    {plan.tag}
                  </span>
                </div>
                <div className="text-4xl font-extrabold tracking-tight mb-6">{plan.price}</div>
                <ul className="space-y-3 mb-8">
                  {plan.items.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm">
                      <Check
                        size={16}
                        className={plan.featured ? 'text-${ac}-400 mt-0.5 shrink-0' : 'text-${pc}-600 mt-0.5 shrink-0'}
                      />
                      <span className={plan.featured ? 'text-slate-200' : 'text-slate-600'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => onSelect(plan.name)}
                className={
                  plan.featured
                    ? 'w-full rounded-xl bg-${pc}-600 py-3 text-sm font-semibold text-white hover:bg-${pc}-500 transition cursor-pointer'
                    : 'w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition cursor-pointer'
                }
              >
                Choose {plan.name}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
`,

    '/components/Testimonials.js': `import React from 'react';
import { Star } from 'lucide-react';

const REVIEWS = ${JSON.stringify(theme.testimonials, null, 2)};

export default function Testimonials() {
  return (
    <section id="reviews" className="py-24 bg-slate-50">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-widest text-${pc}-600">
            Loved by Customers
          </span>
          <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            What People Are Saying
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {REVIEWS.map((review) => (
            <div
              key={review.name}
              className="rounded-2xl bg-white p-7 border border-slate-200/80 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-1 text-amber-400 mb-4">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} size={15} fill="currentColor" />
                  ))}
                </div>
                <p className="text-sm text-slate-700 leading-relaxed mb-6">
                  "{review.quote}"
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                <div className="w-9 h-9 rounded-full bg-${pc}-100 text-${pc}-700 font-bold text-xs flex items-center justify-center">
                  {review.name.split(' ').map((n) => n[0]).join('')}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{review.name}</div>
                  <div className="text-xs text-slate-500">{review.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
`,

    '/components/CallToAction.js': `import React from 'react';
import { ArrowRight } from 'lucide-react';

export default function CallToAction({ onAction }) {
  return (
    <section id="contact" className="py-20 px-6 bg-white">
      <div className="max-w-5xl mx-auto rounded-3xl bg-slate-900 px-8 py-16 text-center text-white shadow-xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-${pc}-600/30 blur-3xl" />
        <div className="relative z-10 max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">
            ${theme.ctaTitle}
          </h2>
          <p className="text-slate-300 mb-8 leading-relaxed">
            ${theme.ctaSub}
          </p>
          <button
            onClick={onAction}
            className="inline-flex items-center gap-2 rounded-full bg-${pc}-600 px-8 py-3.5 text-sm font-semibold text-white hover:bg-${pc}-500 transition cursor-pointer shadow-lg"
          >
            <span>${theme.ctaBtn}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
`,

    '/components/Footer.js': `import React from 'react';

export default function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-400 py-14 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <div className="text-lg font-extrabold text-white mb-2">
            ${theme.brandLead} <span className="text-${pc}-400">${theme.brandAccent}</span>
          </div>
          <p className="text-sm max-w-sm">${theme.footerTagline}</p>
        </div>
        <div className="flex flex-wrap gap-6 text-sm">
          <a href="#features" className="hover:text-white transition">Features</a>
          <a href="#pricing" className="hover:text-white transition">Pricing</a>
          <a href="#reviews" className="hover:text-white transition">Reviews</a>
          <a href="#contact" className="hover:text-white transition">Contact</a>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 mt-10 pt-6 border-t border-slate-800/80 text-xs text-slate-500 flex justify-between">
        <span>© {new Date().getFullYear()} ${theme.title}. All rights reserved.</span>
        <span>Built with Voli</span>
      </div>
    </footer>
  );
}
`,
  };

  return files[filePath] || `export default function Component() { return null; }\n`;
}

// Handles smart Demo Mode follow-up edits like "change navbar color from indigo to brown"
export function applyDemoChatRevision(files, prompt) {
  const updatedFiles = {};
  const p = prompt.toLowerCase();

  const colorMap = {
    brown: 'amber',
    amber: 'amber',
    orange: 'orange',
    red: 'red',
    rose: 'rose',
    pink: 'pink',
    purple: 'purple',
    violet: 'violet',
    blue: 'blue',
    sky: 'sky',
    cyan: 'cyan',
    teal: 'teal',
    emerald: 'emerald',
    green: 'green',
    indigo: 'indigo',
    slate: 'slate',
    black: 'neutral',
    dark: 'neutral',
  };

  const targetColorMatch = p.match(/(?:to|into|with)\s+(brown|amber|orange|red|rose|pink|purple|violet|blue|sky|cyan|teal|emerald|green|indigo|slate|black|dark)\b/);
  const scopeNavbarOnly = /nav|header/.test(p);

  if (targetColorMatch) {
    const requestedName = targetColorMatch[1];
    const twColor = colorMap[requestedName] || 'amber';
    const shadeShift = requestedName === 'brown' ? { '600': '800', '700': '900', '500': '700', '400': '600' } : null;

    const pathsToEdit = scopeNavbarOnly
      ? Object.keys(files).filter((k) => /header/i.test(k))
      : Object.keys(files).filter((k) => k.endsWith('.js') || k.endsWith('.jsx'));

    for (const filePath of pathsToEdit) {
      let code = files[filePath];
      const replaced = code.replace(
        /\b(bg|text|border|ring|from|to)-(indigo|emerald|rose|blue|purple|amber|orange|teal|slate|red|green|violet|pink|cyan|sky|neutral)-(\d{2,3})\b/g,
        (full, prefix, _oldColor, shade) => {
          const nextShade = shadeShift?.[shade] || shade;
          return `${prefix}-${twColor}-${nextShade}`;
        }
      );
      if (replaced !== code) {
        updatedFiles[filePath] = replaced;
      }
    }

    if (Object.keys(updatedFiles).length > 0) {
      const list = Object.keys(updatedFiles).join(', ');
      return {
        summary: `Updated ${scopeNavbarOnly ? 'navbar' : 'theme'} primary color to ${requestedName} across ${list}.`,
        updatedFiles,
      };
    }
  }

  // Handle dark mode request
  if (/dark\s*mode|dark\s*theme/.test(p)) {
    for (const [filePath, code] of Object.entries(files)) {
      if (!filePath.endsWith('.js')) continue;
      const next = code
        .replace(/bg-white\/95/g, 'bg-slate-950/95')
        .replace(/bg-white\b/g, 'bg-slate-950')
        .replace(/bg-slate-50\b/g, 'bg-slate-900')
        .replace(/text-slate-900\b/g, 'text-white')
        .replace(/text-slate-600\b/g, 'text-slate-300')
        .replace(/border-slate-100\b/g, 'border-slate-800')
        .replace(/border-slate-200/g, 'border-slate-800');
      if (next !== code) updatedFiles[filePath] = next;
    }
    if (Object.keys(updatedFiles).length > 0) {
      return {
        summary: `Switched website theme to dark mode across ${Object.keys(updatedFiles).length} files.`,
        updatedFiles,
      };
    }
  }

  // Handle title / headline change: "change headline to ..."
  const quoteMatch = prompt.match(/["']([^"']{3,80})["']/) || prompt.match(/to\s+([A-Z][^.!?]{3,60})/);
  if (quoteMatch && files['/components/Hero.js']) {
    const newText = quoteMatch[1].trim();
    const hero = files['/components/Hero.js'];
    const updatedHero = hero.replace(
      /(<h1[^>]*>\s*)([\s\S]*?)(\s*<\/h1>)/,
      `$1${newText}$3`
    );
    if (updatedHero !== hero) {
      updatedFiles['/components/Hero.js'] = updatedHero;
      return {
        summary: `Updated the Hero headline to "${newText}" in /components/Hero.js.`,
        updatedFiles,
      };
    }
  }

  // Fallback: add an interactive announcement banner safely inside <header> so JSX stays valid
  if (files['/components/Header.js']) {
    const cleanBannerText = prompt.trim().slice(0, 90).replace(/[<>]/g, '');
    const header = files['/components/Header.js'];
    if (!header.includes('data-ai-banner')) {
      const updatedHeader = header.replace(
        /(<header[^>]*>)/,
        `$1\n      <div data-ai-banner="true" className="bg-slate-900 text-white text-xs text-center py-1.5 px-4 font-medium">${cleanBannerText}</div>`
      );
      if (updatedHeader !== header) {
        updatedFiles['/components/Header.js'] = updatedHeader;
        return {
          summary: `Updated /components/Header.js in Demo Mode. Add OPENROUTER_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in server/.env for live AI code generation.`,
          updatedFiles,
        };
      }
    }
  }

  return {
    summary: `Processed "${prompt.trim()}" in Demo Mode. Add OPENROUTER_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in server/.env for live AI edits.`,
    updatedFiles,
  };
}
