import React, { useState } from 'react';
import { X, Upload, CheckCircle2, AlertCircle, RefreshCw, Database, FileText, Layers } from 'lucide-react';
import { api } from '../services/api';

export default function DataImporterModal({ isOpen, onClose, dataCounts, onDataUpdated }) {
  const [activeTab, setActiveTab] = useState('books');
  const [jsonInput, setJsonInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  if (!isOpen) return null;

  const handleImport = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      let parsed;
      try {
        parsed = JSON.parse(jsonInput);
      } catch {
        throw new Error('Invalid JSON format. Please provide a valid JSON array or object.');
      }

      const dataArray = Array.isArray(parsed) ? parsed : [parsed];

      let res;
      if (activeTab === 'books') {
        res = await api.importBooks(dataArray);
      } else if (activeTab === 'users') {
        res = await api.importUsers(dataArray);
      } else if (activeTab === 'interactions') {
        res = await api.importInteractions(dataArray);
      }

      if (res && res.success) {
        setStatusMessage({ type: 'success', text: res.message || 'Data imported successfully!' });
        setJsonInput('');
        if (onDataUpdated) onDataUpdated();
      } else {
        setStatusMessage({ type: 'error', text: res?.message || 'Import failed.' });
      }
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleRunKMeans = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await api.recalculateClusters();
      if (res && res.success) {
        setStatusMessage({ type: 'success', text: res.message });
        if (onDataUpdated) onDataUpdated();
      } else {
        setStatusMessage({ type: 'error', text: res?.message || 'Clustering execution failed.' });
      }
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target.result;
      if (file.name.endsWith('.json')) {
        setJsonInput(content);
      } else if (file.name.endsWith('.csv')) {
        const lines = content.split('\n').filter((l) => l.trim() !== '');
        if (lines.length > 1) {
          const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
          const result = [];
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
            const obj = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] || '';
            });
            result.push(obj);
          }
          setJsonInput(JSON.stringify(result, null, 2));
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f2926]/40 backdrop-blur-sm">
      <div className="bg-white border border-[#dcebe6] w-full max-w-2xl rounded-3xl shadow-soft flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[#e8f2ef] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#e6f4f0] border border-[#cce3dc] flex items-center justify-center">
              <Database className="w-5 h-5 text-[#0f6b63]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2926]">MongoDB Dataset Manager</h2>
              <p className="text-xs text-[#5b7370]">Import books, users, interactions, or re-run clustering</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5b7370] hover:text-[#0f2926] hover:bg-[#f4faf8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live MongoDB Stats Pills */}
        <div className="grid grid-cols-4 gap-2.5 px-5 py-3 bg-[#f7fbfa] border-b border-[#e8f2ef] text-center">
          <div className="bg-white p-2.5 rounded-xl border border-[#dcebe6]">
            <span className="text-[11px] text-[#5b7370] block">Books</span>
            <span className="text-sm font-bold text-[#0f6b63]">{dataCounts?.books ?? 0}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#dcebe6]">
            <span className="text-[11px] text-[#5b7370] block">Users</span>
            <span className="text-sm font-bold text-[#0d9488]">{dataCounts?.users ?? 0}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#dcebe6]">
            <span className="text-[11px] text-[#5b7370] block">Interactions</span>
            <span className="text-sm font-bold text-amber-600">{dataCounts?.interactions ?? 0}</span>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-[#dcebe6]">
            <span className="text-[11px] text-[#5b7370] block">Clustered</span>
            <span className="text-sm font-bold text-emerald-600">{dataCounts?.analytics ?? 0}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#e8f2ef] px-5 pt-2 space-x-5 text-xs font-semibold">
          {[
            { id: 'books', label: 'Books', icon: FileText },
            { id: 'users', label: 'Users', icon: Database },
            { id: 'interactions', label: 'Interactions', icon: Layers },
            { id: 'cluster', label: 'Clustering Pipeline', icon: RefreshCw },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setStatusMessage(null); }}
                className={`pb-2.5 border-b-2 transition-all flex items-center space-x-1.5 ${
                  activeTab === tab.id
                    ? 'border-[#0f6b63] text-[#0f6b63]'
                    : 'border-transparent text-[#5b7370] hover:text-[#0f2926]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {activeTab !== 'cluster' ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#5b7370]">Upload CSV/JSON file or paste dataset JSON:</span>
                <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#eef7f4] hover:bg-[#dfeee9] text-[#0f6b63] text-xs font-semibold border border-[#cce3dc]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose File</span>
                  <input type="file" accept=".csv,.json" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              <textarea
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder={`Paste ${activeTab.toUpperCase()} JSON array here...`}
                rows={8}
                className="w-full bg-[#f7fbfa] text-xs font-mono text-[#0f2926] p-3.5 rounded-xl border border-[#dcebe6] focus:border-[#0f6b63] focus:outline-none resize-none"
              />

              {statusMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                    statusMessage.type === 'success'
                      ? 'bg-[#e6f4f0] text-[#0f6b63] border border-[#b9dfd4]'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {statusMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{statusMessage.text}</span>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-[#f4faf8] border border-[#dcebe6] space-y-2">
                <h3 className="text-xs font-bold text-[#0f2926] flex items-center space-x-1.5">
                  <Layers className="w-4 h-4 text-[#0f6b63]" />
                  <span>K-Means & Fair Ranking Engine</span>
                </h3>
                <p className="text-xs text-[#5b7370] leading-relaxed">
                  Recomputes K-Means clusters across book interaction profiles and calculates time-normalized fair scores:
                </p>
                <div className="font-mono text-[11px] bg-white p-2.5 rounded-xl border border-[#dcebe6] text-[#0f6b63]">
                  Score = (1.0 × Reads + 2.0 × Likes + 0.2 × Views) / (days since published)
                </div>
              </div>

              <button
                onClick={handleRunKMeans}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white font-semibold text-xs flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Recalculating...' : 'Run K-Means & Fair Ranking'}</span>
              </button>

              {statusMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                    statusMessage.type === 'success'
                      ? 'bg-[#e6f4f0] text-[#0f6b63] border border-[#b9dfd4]'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMessage.text}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {activeTab !== 'cluster' && (
          <div className="p-4 border-t border-[#e8f2ef] flex justify-end space-x-2.5 bg-[#f9fcfb]">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5b7370] hover:bg-[#eef7f4]"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={loading || !jsonInput.trim()}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#0f6b63] text-white hover:bg-[#0b524c] disabled:opacity-40"
            >
              {loading ? 'Importing...' : `Import ${activeTab.toUpperCase()}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
