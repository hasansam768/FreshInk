import React, { useState, useEffect } from 'react';
import { Lightbulb, Sparkles, SlidersHorizontal, ArrowRight, BookOpen, Users, PlusCircle } from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner } from '../components/BotanicalDecor';

const ITEM_READABLE_LABELS = {
  AdultReader: 'Readers 26+',
  YoungAdultReader: 'Readers 25 & Under',
  HighRating: 'Rated 8+/10',
  like: 'Liked Story',
  read: 'Read Story',
  view: 'Viewed Story',
};

const formatTagLabel = (tag) => ITEM_READABLE_LABELS[tag] || tag;

export default function WriterInsights({ currentUser, onNavigate, onOpenPublishModal }) {
  const [rulesData, setRulesData] = useState(null);
  const [genre, setGenre] = useState('');
  const [ruleType, setRuleType] = useState('train');
  const [minConfidence, setMinConfidence] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadRules();
  }, [currentUser?.user_id, genre, ruleType, minConfidence]);

  const loadRules = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        limit: 20,
        rule_type: ruleType,
      };
      if (currentUser?.user_id) params.author_id = currentUser.user_id;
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
  const actionableInsights = rulesData?.actionable_insights || [];
  const dbSummary = rulesData?.database_summary || null;
  const hasPublishedBooks = rulesData?.has_published_books;
  const authorGenres = rulesData?.author_genres || [];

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
              Clear takeaways{currentUser?.name ? ` for ${currentUser.name}` : ''} from how readers discover, read, rate, and like your stories
            </p>
          </div>
          {authorGenres.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#5b7370]">Published Genres:</span>
              {authorGenres.map((g) => (
                <span
                  key={g}
                  className="px-2.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] text-[11px] font-bold"
                >
                  {g}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Filter Controls */}
        <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2 text-xs font-semibold text-[#0f2926]">
            <SlidersHorizontal className="w-4 h-4 text-[#0f6b63]" />
            <span>Filter Insights:</span>
          </div>

          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
          >
            <option value="">Your Published Genres</option>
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
            <option value="train">Main Reader Trends</option>
            <option value="test">Secondary Validation Trends</option>
          </select>

          <div className="flex items-center space-x-2 text-xs text-[#5b7370]">
            <span>Minimum Strength: <strong className="text-[#0f6b63]">{minConfidence}%</strong></span>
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
            <span>Reading your story engagement and generating reader insights...</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadRules} className="underline font-semibold">Retry</button>
          </div>
        )}

        {/* Empty State for Authors with 0 Published Books */}
        {!loading && !error && hasPublishedBooks === false && (
          <div className="bg-white rounded-3xl border border-[#dcebe6] p-8 shadow-card text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#eef7f4] text-[#0f6b63] flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#0f2926]">No Published Stories to Analyze Yet</h2>
            <p className="text-xs text-[#5b7370] max-w-md mx-auto leading-relaxed">
              You haven&apos;t published a story yet. Once you publish a story and readers begin exploring it, your live reader insights will appear here.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              {onOpenPublishModal ? (
                <button
                  onClick={onOpenPublishModal}
                  className="px-4 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Publish a Story</span>
                </button>
              ) : (
                <button
                  onClick={() => onNavigate('writer-books')}
                  className="px-4 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-1.5"
                >
                  <span>Go to My Stories</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Reader Activity Summary Strip */}
        {!loading && !error && hasPublishedBooks !== false && dbSummary && (
          <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card">
            <div className="flex items-center space-x-2 text-xs font-bold text-[#0f2926] mb-3">
              <Users className="w-4 h-4 text-[#0f6b63]" />
              <span>Your Reader Activity Summary</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">Published Stories</div>
                <div className="text-base font-bold text-[#0f2926]">{dbSummary.books_count}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">Reader Visits</div>
                <div className="text-base font-bold text-[#0f2926]">
                  {dbSummary.transactions_count}{' '}
                  <span className="text-[11px] font-medium text-[#5b7370]">({dbSummary.unique_readers} people)</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">Opened / Read</div>
                <div className="text-base font-bold text-[#0f2926]">
                  {dbSummary.views} / {dbSummary.reads}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">Likes</div>
                <div className="text-base font-bold text-[#0f6b63]">{dbSummary.likes}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">High Ratings (8+/10)</div>
                <div className="text-base font-bold text-[#0f6b63]">{dbSummary.high_ratings}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]">
                <div className="text-[11px] text-[#5b7370]">Age 25 & Under / 26+</div>
                <div className="text-base font-bold text-[#0f2926]">
                  {dbSummary.young_adult_readers} / {dbSummary.adult_readers}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Key Takeaways */}
        {!loading && !error && hasPublishedBooks !== false && (
          <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card space-y-3">
            <h2 className="text-sm font-bold text-[#0f2926] flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-[#0f6b63]" />
              <span>Key Takeaways for Your Stories</span>
            </h2>
            {actionableInsights.length === 0 ? (
              <div className="text-xs text-[#5b7370]">
                No takeaways match the selected filters right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {actionableInsights.map((ins, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#0f2926] leading-relaxed"
                  >
                    {String(ins).replace(/^"|"$/g, '')}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Highlight Patterns */}
        {!loading && !error && hasPublishedBooks !== false && patterns.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {patterns.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0f2926] pr-2">{p.description}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] font-bold shrink-0">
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
                  <div className="text-[11px] text-[#5b7370]">{p.lift}x stronger than typical reader behavior</div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Detailed Trend Cards */}
        {!loading && !error && hasPublishedBooks !== false && (
          <div className="space-y-3">
            {rules.length === 0 ? (
              <div className="p-8 bg-white rounded-2xl border border-[#dcebe6] text-center text-xs text-[#5b7370]">
                No reader trends match these filters. Try lowering the minimum strength slider or showing all of your published genres.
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
                          {formatTagLabel(a)}
                        </span>
                      ))}
                      <ArrowRight className="w-3.5 h-3.5 text-[#5b7370]" />
                      {rule.consequents.map((c) => (
                        <span
                          key={c}
                          className="px-2.5 py-0.5 rounded-full bg-[#0f6b63] text-white font-semibold"
                        >
                          {formatTagLabel(c)}
                        </span>
                      ))}
                      {rule.genre_matched && (
                        <span className="px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] text-[10px] font-bold">
                          Matches Your Genre
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-[#0f2926] leading-relaxed">{rule.insight}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5b7370]">
                      <span>
                        Your Readers:{' '}
                        <strong className="text-[#0f6b63]">
                          {rule.db_confidence !== null && rule.db_confidence !== undefined
                            ? `${rule.db_confidence}% (${rule.db_match_count} of ${rule.db_antecedent_count})`
                            : '0 matching readers yet'}
                        </strong>
                      </span>
                      {rule.db_support !== undefined && (
                        <span>
                          Share of Your Readers: <strong className="text-[#0f2926]">{rule.db_support}%</strong>
                        </span>
                      )}
                      <span>Platform Average: <strong className="text-[#0f2926]">{rule.confidence}%</strong></span>
                      <span>Trend Strength: <strong className="text-[#0f6b63]">{rule.lift}x average</strong></span>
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
