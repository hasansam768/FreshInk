import React, { useState, useEffect } from 'react';
import { Lightbulb, Sparkles, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner } from '../components/BotanicalDecor';

export default function WriterInsights({ onNavigate }) {
  const [rulesData, setRulesData] = useState(null);
  const [genre, setGenre] = useState('');
  const [ruleType, setRuleType] = useState('train');
  const [minConfidence, setMinConfidence] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadRules();
  }, [genre, ruleType, minConfidence]);

  const loadRules = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        limit: 20,
        rule_type: ruleType,
      };
      if (genre) params.genre = genre;
      if (minConfidence > 0) params.min_confidence = (minConfidence / 100).toFixed(2);

      const res = await api.getMinedAssociationRules(params);
      if (res?.success && res.data) {
        setRulesData(res.data);
      } else {
        setError(res?.message || 'Could not fetch Apriori rules from ML service.');
      }
    } catch (e) {
      setError('ML Apriori Service unreachable. Ensure port 5001 is running.');
    } finally {
      setLoading(false);
    }
  };

  const rules = rulesData?.rules || [];
  const patterns = rulesData?.behavior_patterns || [];

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 relative">
      <BotanicalLeavesCorner className="fixed bottom-0 right-0 w-52 h-36 opacity-50 pointer-events-none" />

      <div className="max-w-6xl mx-auto space-y-6 relative z-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926] flex items-center space-x-2">
              <Lightbulb className="w-6 h-6 text-[#0f6b63]" />
              <span>Actionable Reader Insights</span>
            </h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              Powered live by FreshInk&apos;s trained Apriori Association Rules model (<code className="text-[#0f6b63]">apriori_association_rules.pkl</code>)
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2 text-xs font-semibold text-[#0f2926]">
            <SlidersHorizontal className="w-4 h-4 text-[#0f6b63]" />
            <span>Filter Rules:</span>
          </div>

          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
          >
            <option value="">All Genres</option>
            <option value="Fantasy">Fantasy</option>
            <option value="Romance">Romance</option>
            <option value="Sci-Fi">Sci-Fi</option>
            <option value="Mystery">Mystery</option>
            <option value="Non-Fiction">Non-Fiction</option>
          </select>

          <select
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
          >
            <option value="train">Training Rule Set</option>
            <option value="test">Validation Rule Set</option>
          </select>

          <div className="flex items-center space-x-2 text-xs text-[#5b7370]">
            <span>Min Confidence: <strong className="text-[#0f6b63]">{minConfidence}%</strong></span>
            <input
              type="range"
              min="0"
              max="80"
              step="5"
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
              className="accent-[#0f6b63]"
            />
          </div>
        </div>

        {loading && (
          <div className="p-5 bg-white rounded-2xl border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Querying Apriori association rules...</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadRules} className="underline font-semibold">Retry</button>
          </div>
        )}

        {/* Highlight Patterns */}
        {!loading && patterns.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {patterns.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0f2926]">{p.description}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] font-bold">
                    {p.percentage}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#eef7f4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0f6b63] to-[#14b8a6]"
                    style={{ width: `${Math.min(100, p.percentage)}%` }}
                  />
                </div>
                {p.lift && (
                  <div className="text-[11px] text-[#5b7370]">Lift affinity: {p.lift}x</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Mined Rules Cards */}
        {!loading && !error && (
          <div className="space-y-3">
            {rules.length === 0 ? (
              <div className="p-8 bg-white rounded-2xl border border-[#dcebe6] text-center text-xs text-[#5b7370]">
                No association rules match these thresholds. Try lowering minimum confidence or selecting All Genres.
              </div>
            ) : (
              rules.map((rule) => (
                <div
                  key={rule.id}
                  className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {rule.antecedents.map((a) => (
                        <span
                          key={a}
                          className="px-2.5 py-0.5 rounded-full bg-[#eef7f4] text-[#0f6b63] font-semibold"
                        >
                          {a}
                        </span>
                      ))}
                      <ArrowRight className="w-3.5 h-3.5 text-[#5b7370]" />
                      {rule.consequents.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-0.5 rounded-full bg-[#0f6b63] text-white font-semibold"
                        >
                          {c}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm font-semibold text-[#0f2926]">{rule.insight}</p>

                    <div className="flex items-center space-x-4 text-[11px] text-[#5b7370]">
                      <span>Confidence: <strong className="text-[#0f2926]">{rule.confidence}%</strong></span>
                      <span>Support: <strong className="text-[#0f2926]">{rule.support}%</strong></span>
                      <span>Lift: <strong className="text-[#0f6b63]">{rule.lift}x</strong></span>
                    </div>
                  </div>

                  <button
                    onClick={() => onNavigate('writer-books')}
                    className="px-4 py-2 rounded-xl bg-[#f4faf8] hover:bg-[#e6f4f0] text-[#0f6b63] border border-[#dcebe6] text-xs font-semibold shrink-0 inline-flex items-center space-x-1.5"
                  >
                    <span>View Stories</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
