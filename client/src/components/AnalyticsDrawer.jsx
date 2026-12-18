import moment from 'moment';
import {
  Activity,
  Globe,
  MessageSquare,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Users,
  X,
} from 'lucide-react';

function getLast7Days(dailyViews = {}) {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = moment().subtract(i, 'days');
    const key = d.format('YYYY-MM-DD');
    days.push({
      key,
      label: d.format('ddd'),
      count: Number(dailyViews[key] || 0),
    });
  }
  return days;
}

export default function AnalyticsDrawer({ open, onClose, project, onRefresh, refreshing }) {
  if (!open) return null;

  const analytics = project?.analytics || {};
  const totalViews = analytics.totalViews || 0;
  const uniqueVisitors = Array.isArray(analytics.uniqueSessions)
    ? analytics.uniqueSessions.length
    : 0;
  const voiceInteractions = analytics.voiceInteractions || 0;
  const devices = analytics.deviceCounts || { desktop: 0, tablet: 0, mobile: 0 };
  const totalDevices = Math.max(1, devices.desktop + devices.tablet + devices.mobile);
  const last7 = getLast7Days(analytics.dailyViews || {});
  const maxDay = Math.max(1, ...last7.map((d) => d.count));
  const referrers = Object.entries(analytics.referrers || {}).sort((a, b) => b[1] - a[1]);
  const recentEvents = analytics.recentEvents || [];

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[70] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="voli-drawer-enter w-full max-w-[448px] bg-[#FAF9F6] h-full shadow-2xl border-l border-black/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Header */}
        <div className="px-5 py-4 bg-[#0c0b0f] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="voli-heading text-[15px] text-white">Product Analytics</h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Live traffic for /publish/{project?._id?.slice(0, 8)}...
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              title="Refresh analytics"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Close analytics drawer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scrollbar text-xs">
          {!project?.isPublished && (
            <div className="border-l-2 border-amber-500 bg-white rounded-r-xl px-3.5 py-2.5 text-zinc-700 text-xs shadow-2xs">
              Publish your site to start recording live visitor views and referrers automatically.
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-black/[0.07] p-3.5 bg-white">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <Activity size={12} /> Views
              </div>
              <div className="mt-1.5 voli-heading text-2xl text-[#111113] tabular-nums">
                {totalViews}
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.07] p-3.5 bg-white">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <Users size={12} /> Visitors
              </div>
              <div className="mt-1.5 voli-heading text-2xl text-[#111113] tabular-nums">
                {uniqueVisitors}
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.07] p-3.5 bg-white">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                <MessageSquare size={12} /> Voice chats
              </div>
              <div className="mt-1.5 voli-heading text-2xl text-[#111113] tabular-nums">
                {voiceInteractions}
              </div>
            </div>
          </div>

          {/* 7-Day Views Bar Chart */}
          <div className="rounded-xl border border-black/[0.07] bg-white p-4">
            <div className="text-xs font-semibold text-[#111113] mb-4">Last 7 days</div>
            <div className="grid grid-cols-7 gap-2 items-end h-28">
              {last7.map((d) => {
                const pct = d.count > 0 ? Math.max(14, Math.round((d.count / maxDay) * 100)) : 6;
                return (
                  <div
                    key={d.key}
                    className="flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-[10px] text-zinc-400 tabular-nums">{d.count}</span>
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        d.count > 0 ? 'bg-[#C8142E]' : 'bg-zinc-100'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[10px] text-zinc-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Device Breakdown */}
          <div className="rounded-xl border border-black/[0.07] bg-white p-4 space-y-3">
            <div className="text-xs font-semibold text-[#111113]">Devices</div>
            {[
              { key: 'desktop', label: 'Desktop', icon: Monitor, count: devices.desktop || 0 },
              { key: 'tablet', label: 'Tablet', icon: Tablet, count: devices.tablet || 0 },
              { key: 'mobile', label: 'Mobile', icon: Smartphone, count: devices.mobile || 0 },
            ].map(({ key, label, icon: Icon, count }) => {
              const pct = totalViews > 0 ? Math.round((count / totalDevices) * 100) : 0;
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-zinc-700 font-medium">
                      <Icon size={13} className="text-zinc-400" /> {label}
                    </span>
                    <span className="text-zinc-500 tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#111113]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Traffic Sources */}
          <div className="rounded-xl border border-black/[0.07] bg-white p-4">
            <div className="text-xs font-semibold text-[#111113] mb-3">Traffic sources</div>
            {referrers.length === 0 ? (
              <p className="text-xs text-zinc-400">No visits recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {referrers.slice(0, 6).map(([ref, count]) => (
                  <div key={ref} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-zinc-700 truncate">
                      <Globe size={12} className="text-zinc-400 shrink-0" />
                      <span className="truncate">{ref}</span>
                    </span>
                    <span className="font-semibold text-[#111113] tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Visits */}
          {recentEvents.length > 0 && (
            <div className="rounded-xl border border-black/[0.07] bg-white p-4">
              <div className="text-xs font-semibold text-[#111113] mb-3">Recent visits</div>
              <div className="divide-y divide-black/[0.06]">
                {recentEvents.slice(0, 8).map((ev, i) => (
                  <div
                    key={`${ev.timestamp}-${i}`}
                    className="flex items-center justify-between text-[11px] text-zinc-600 py-2 first:pt-0 last:pb-0"
                  >
                    <span className="capitalize font-medium text-zinc-800">
                      {ev.device} · {ev.referrer}
                    </span>
                    <span className="text-zinc-400">{moment(ev.timestamp).fromNow()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
