import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Database,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';

const PRESET_COLLECTIONS = [
  { name: 'leads', sample: { name: 'Amina Cole', email: 'amina@studio.co', interest: 'Pro Plan' } },
  { name: 'bookings', sample: { customer: 'Jordan Lee', service: 'Strategy Call', date: '2026-12-22', status: 'Confirmed' } },
  { name: 'tasks', sample: { title: 'Launch v1 landing page', priority: 'High', status: 'In Progress' } },
  { name: 'orders', sample: { customer: 'Samira Patel', item: 'Starter Bundle', total: 49, status: 'Paid' } },
];

export default function DatabaseDrawer({
  open,
  onClose,
  project,
  onProjectUpdate,
  onPromptVoli,
}) {
  const [appData, setAppData] = useState(project?.appData || {});
  const [selectedCol, setSelectedCol] = useState('');
  const [loading, setLoading] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [addingCol, setAddingCol] = useState(false);

  const [showAddRow, setShowAddRow] = useState(false);
  const [rowKey1, setRowKey1] = useState('name');
  const [rowVal1, setRowVal1] = useState('');
  const [rowKey2, setRowKey2] = useState('email');
  const [rowVal2, setRowVal2] = useState('');
  const [rowKey3, setRowKey3] = useState('notes');
  const [rowVal3, setRowVal3] = useState('');
  const [savingRow, setSavingRow] = useState(false);

  const collectionNames = useMemo(() => Object.keys(appData || {}), [appData]);

  useEffect(() => {
    if (!open || !project?._id) return;
    let active = true;
    setLoading(true);
    projectAPI
      .getAppData(project._id)
      .then((res) => {
        if (!active) return;
        const next = res.appData || {};
        setAppData(next);
        const cols = Object.keys(next);
        setSelectedCol((cur) => (cur && cols.includes(cur) ? cur : cols[0] || ''));
      })
      .catch(() => {
        if (active) setAppData(project?.appData || {});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, project?._id]);

  const records = useMemo(
    () => (selectedCol && Array.isArray(appData[selectedCol]) ? appData[selectedCol] : []),
    [selectedCol, appData]
  );

  const columns = useMemo(() => {
    const keys = new Set();
    for (const r of records) {
      for (const k of Object.keys(r || {})) {
        if (k !== 'id' && k !== 'updatedAt') keys.add(k);
      }
    }
    return Array.from(keys).slice(0, 6);
  }, [records]);

  if (!open) return null;

  const handleRefresh = async () => {
    if (!project?._id) return;
    setLoading(true);
    try {
      const res = await projectAPI.getAppData(project._id);
      setAppData(res.appData || {});
    } catch {
      toast.error('Could not refresh collections');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCollection = async (name, sampleRecord = null) => {
    const clean = String(name || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    if (!clean) return;
    setAddingCol(true);
    try {
      const payload = sampleRecord ? sampleRecord : { __initCollectionOnly: true };
      const res = await projectAPI.createAppDataRecord(project._id, clean, payload);
      setAppData(res.appData || {});
      if (res.project) onProjectUpdate?.(res.project);
      setSelectedCol(res.collection || clean);
      setNewColName('');
      toast.success(`Collection "${clean}" ready`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create collection');
    } finally {
      setAddingCol(false);
    }
  };

  const handleAddRecord = async (e) => {
    e.preventDefault();
    if (!selectedCol) return;
    const payload = {};
    if (rowKey1.trim() && rowVal1.trim()) payload[rowKey1.trim()] = rowVal1.trim();
    if (rowKey2.trim() && rowVal2.trim()) payload[rowKey2.trim()] = rowVal2.trim();
    if (rowKey3.trim() && rowVal3.trim()) payload[rowKey3.trim()] = rowVal3.trim();
    if (Object.keys(payload).length === 0) {
      toast.error('Enter at least one field value.');
      return;
    }

    setSavingRow(true);
    try {
      const res = await projectAPI.createAppDataRecord(project._id, selectedCol, payload);
      setAppData(res.appData || {});
      if (res.project) onProjectUpdate?.(res.project);
      setRowVal1('');
      setRowVal2('');
      setRowVal3('');
      setShowAddRow(false);
      toast.success('Record saved');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save record');
    } finally {
      setSavingRow(false);
    }
  };

  const handleDeleteRecord = async (recordId) => {
    try {
      const res = await projectAPI.deleteAppDataRecord(project._id, selectedCol, recordId);
      setAppData(res.appData || {});
      if (res.project) onProjectUpdate?.(res.project);
      toast.success('Record removed');
    } catch {
      toast.error('Could not delete record');
    }
  };

  const handleDeleteCollection = async (colName) => {
    if (!window.confirm(`Delete collection "${colName}" and all of its records?`)) return;
    try {
      const res = await projectAPI.deleteAppDataCollection(project._id, colName);
      const next = res.appData || {};
      setAppData(next);
      if (res.project) onProjectUpdate?.(res.project);
      const remaining = Object.keys(next);
      setSelectedCol(remaining[0] || '');
      toast.success(`Deleted "${colName}"`);
    } catch {
      toast.error('Could not delete collection');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(project?.title || 'voli-app').toLowerCase().replace(/\s+/g, '-')}-data.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="voli-backdrop-enter fixed inset-0 z-[90] flex justify-end bg-black/45 backdrop-blur-xs">
      <div
        data-lenis-prevent
        className="voli-drawer-enter w-full max-w-2xl bg-[#F6F5F3] h-full shadow-2xl border-l border-zinc-200 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-zinc-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0E0E11] text-white flex items-center justify-center">
              <Database size={17} />
            </div>
            <div>
              <h2 className="voli-heading text-base text-zinc-950">App Data Collections</h2>
              <p className="text-xs text-zinc-500">
                Built-in persistent backend storage wired directly to your live preview and published app
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh data"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Export JSON"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
            >
              <Download size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 thin-scrollbar">
          {/* Quick Presets / New Collection Bar */}
          <div className="rounded-2xl bg-white border border-zinc-200/90 p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCreateCollection(newColName);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New collection name (e.g. leads, waitlist, orders)"
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#C8142E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newColName.trim() || addingCol}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111114] hover:bg-zinc-800 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
              >
                {addingCol ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                <span>Create</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 mr-1">Quick starters:</span>
              {PRESET_COLLECTIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  disabled={addingCol}
                  onClick={() => handleCreateCollection(preset.name, preset.sample)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 hover:border-[#C8142E]/40 hover:bg-rose-50/40 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition cursor-pointer"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Collections Tabs + Data Table */}
          {collectionNames.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
              <div className="w-11 h-11 rounded-2xl bg-zinc-100 text-zinc-600 flex items-center justify-center mx-auto mb-3">
                <Table2 size={20} />
              </div>
              <h3 className="voli-heading text-sm text-zinc-900">No collections yet</h3>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto leading-relaxed">
                Create a starter collection above or ask Voli to wire any signup form, lead capture, or dashboard table to <code className="bg-zinc-100 px-1 rounded">window.__VOLI_DB__</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Collection Selector Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {collectionNames.map((col) => {
                  const count = Array.isArray(appData[col]) ? appData[col].length : 0;
                  const active = selectedCol === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedCol(col)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-[#111114] border-[#111114] text-white'
                          : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
                      }`}
                    >
                      <span>{col}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                          active ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-500'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Collection Toolbar & Table */}
              {selectedCol && (
                <div className="rounded-2xl bg-white border border-zinc-200/90 overflow-hidden shadow-2xs">
                  <div className="px-4 py-3 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-zinc-950">{selectedCol}</div>
                      <div className="text-[11px] text-zinc-500">
                        {records.length} {records.length === 1 ? 'record' : 'records'} · API:{' '}
                        <code className="text-zinc-700">window.__VOLI_DB__.list(&apos;{selectedCol}&apos;)</code>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowAddRow((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition cursor-pointer"
                      >
                        <Plus size={12} />
                        <span>Add row</span>
                      </button>

                      {onPromptVoli && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onPromptVoli(
                              `Connect an interactive form and live list view in my app to the "${selectedCol}" collection using window.__VOLI_DB__.list('${selectedCol}') and window.__VOLI_DB__.create('${selectedCol}', data).`
                            );
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C8142E] hover:bg-[#a90f25] text-white px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
                        >
                          <span>Wire with Voli</span>
                          <ArrowRight size={12} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteCollection(selectedCol)}
                        title="Delete collection"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Add Row Form */}
                  {showAddRow && (
                    <form
                      onSubmit={handleAddRecord}
                      className="p-4 bg-[#FAF9F7] border-b border-zinc-200 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {[
                          [rowKey1, setRowKey1, rowVal1, setRowVal1, 'Field 1 (e.g. name)'],
                          [rowKey2, setRowKey2, rowVal2, setRowVal2, 'Field 2 (e.g. email)'],
                          [rowKey3, setRowKey3, rowVal3, setRowVal3, 'Field 3 (e.g. status)'],
                        ].map(([k, setK, v, setV, ph], idx) => (
                          <div key={idx} className="space-y-1">
                            <input
                              type="text"
                              value={k}
                              onChange={(e) => setK(e.target.value)}
                              placeholder="Column"
                              className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 focus:outline-none focus:border-zinc-400"
                            />
                            <input
                              type="text"
                              value={v}
                              onChange={(e) => setV(e.target.value)}
                              placeholder={ph}
                              className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none focus:border-[#C8142E]"
                            />
                          </div>
                        ))}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddRow(false)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingRow}
                          className="rounded-lg bg-[#111114] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {savingRow ? 'Saving...' : 'Save record'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Table */}
                  {records.length === 0 ? (
                    <div className="p-8 text-center text-xs text-zinc-500">
                      This collection is empty. Click <strong>Add row</strong> or submit a form in your live preview to see rows appear instantly.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-100 bg-zinc-50/70 text-zinc-500">
                            {columns.map((colKey) => (
                              <th key={colKey} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                                {colKey}
                              </th>
                            ))}
                            <th className="px-3 py-2.5 w-10" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {records.map((rec) => (
                            <tr key={rec.id} className="hover:bg-zinc-50/70 transition">
                              {columns.map((colKey) => (
                                <td key={colKey} className="px-4 py-2.5 text-zinc-800 max-w-[180px] truncate">
                                  {colKey === 'createdAt' && rec[colKey]
                                    ? new Date(rec[colKey]).toLocaleDateString()
                                    : String(rec[colKey] ?? '-')}
                                </td>
                              ))}
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRecord(rec.id)}
                                  className="p-1 rounded text-zinc-400 hover:text-red-600 cursor-pointer"
                                  title="Delete row"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
