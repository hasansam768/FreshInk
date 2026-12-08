import React, { useState, useEffect } from 'react';
import {
  User,
  Sparkles,
  ArrowRight,
  BookOpen,
  TrendingUp,
  Compass,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  LogIn,
  Search,
} from 'lucide-react';
import { api } from '../services/api';
import { FreshInkLogo, BotanicalLeavesCorner } from '../components/BotanicalDecor';

export default function LoginPage({ currentUser, onContinueSession, onLoginSuccess }) {
  const [authTab, setAuthTab] = useState('signin'); // 'signin' | 'register'
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Registration form fields (creates real User document in MongoDB)
  const [newUserId, setNewUserId] = useState('');
  const [newAge, setNewAge] = useState('25');
  const [newFrequency, setNewFrequency] = useState('daily');
  const [newGenre, setNewGenre] = useState('Fantasy');

  useEffect(() => {
    loadDatabaseUsers();
  }, []);

  const loadDatabaseUsers = async () => {
    setLoadingUsers(true);
    setError(null);
    try {
      const res = await api.getUsers(50);
      if (res?.success && Array.isArray(res.data)) {
        setUsers(res.data);
        if (res.data.length > 0) {
          setSelectedUserId(res.data[0].user_id);
          setManualUserId(res.data[0].user_id);
        }
      } else {
        setError('Could not load registered accounts from MongoDB.');
      }
    } catch (err) {
      setError('Unable to reach backend API. Ensure server is running on port 5000.');
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleSignIn = async (e) => {
    if (e) e.preventDefault();
    const targetId = (manualUserId || selectedUserId || '').trim();
    if (!targetId) {
      setError('Please choose or enter a User ID to continue.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.loginUser(targetId);
      if (res?.success && res.user) {
        onLoginSuccess(res.user);
      } else {
        setError(res?.message || `Account '${targetId}' was not found in the database.`);
      }
    } catch (err) {
      setError('Authentication failed. Check backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!newUserId.trim()) {
      setError('Please enter a User ID for your new account.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.registerUser({
        user_id: newUserId.trim(),
        age: Number(newAge) || 25,
        reading_frequency: newFrequency,
        preferred_genre: newGenre,
      });
      if (res?.success && res.user) {
        onLoginSuccess(res.user);
      } else {
        setError(res?.message || 'Registration failed.');
      }
    } catch (err) {
      setError('Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      u.user_id.toLowerCase().includes(q) ||
      (u.preferred_genre || '').toLowerCase().includes(q) ||
      (u.reading_frequency || '').toLowerCase().includes(q)
    );
  });

  const availableGenres = Array.from(
    new Set(['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction', ...users.map((u) => u.preferred_genre).filter(Boolean)])
  );

  return (
    <div className="min-h-screen w-full bg-[#eef7f4] flex items-center justify-center p-4 md:p-8 relative overflow-hidden">
      {/* Subtle Background Botanical Shapes */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#cbe9e0]/60 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#bce4d8]/50 blur-3xl pointer-events-none" />

      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-soft border border-[#d9ebe5] overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative z-10">
        {/* LEFT PANEL: Unified Sign-In / Registration Form */}
        <div className="lg:col-span-6 p-7 md:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <FreshInkLogo size="md" showTagline />
              <div className="flex bg-[#eef7f4] p-1 rounded-xl border border-[#d9ebe5]">
                <button
                  type="button"
                  onClick={() => { setAuthTab('signin'); setError(null); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    authTab === 'signin'
                      ? 'bg-white text-[#0f6b63] shadow-sm'
                      : 'text-[#5b7370] hover:text-[#0f2926]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthTab('register'); setError(null); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    authTab === 'register'
                      ? 'bg-white text-[#0f6b63] shadow-sm'
                      : 'text-[#5b7370] hover:text-[#0f2926]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <div>
              <h1 className="text-2xl font-bold text-[#0f2926] tracking-tight">
                {authTab === 'signin' ? 'Welcome to FreshInk' : 'Create Your FreshInk Account'}
              </h1>
              <p className="text-xs text-[#5b7370] mt-1 leading-relaxed">
                {authTab === 'signin'
                  ? 'One unified account for both Reading and Writing. Switch between Reader & Writer workspaces anytime inside the dashboard.'
                  : 'Register a profile in MongoDB to unlock personalized K-Means recommendations and writer analytics.'}
              </p>
            </div>

            {currentUser && onContinueSession && (
              <div className="p-3 rounded-xl bg-[#e6f4f0] border border-[#b9dfd4] flex items-center justify-between gap-3">
                <span className="text-xs text-[#0f2926]">
                  Signed in as <strong>{currentUser.user_id}</strong>
                </span>
                <button
                  type="button"
                  onClick={onContinueSession}
                  className="px-3 py-1.5 rounded-lg bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-1"
                >
                  <span>Go to Home</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {authTab === 'signin' ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                    Account User ID
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#5b7370] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={manualUserId}
                      onChange={(e) => {
                        setManualUserId(e.target.value);
                        setSelectedUserId(e.target.value);
                      }}
                      placeholder="Enter user_id (e.g. user_1)"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#d5e7e1] text-sm text-[#0f2926] placeholder-[#8ca39f] focus:outline-none focus:border-[#0f6b63] focus:ring-2 focus:ring-[#0f6b63]/15 transition-all"
                    />
                  </div>
                </div>

                {/* Live Database User Quick-Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0f2926]">
                      Registered Database Accounts ({users.length})
                    </span>
                    <div className="relative w-36">
                      <Search className="w-3 h-3 text-[#5b7370] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder="Filter..."
                        className="w-full pl-7 pr-2 py-1 text-[11px] rounded-lg bg-[#f7fbfa] border border-[#dcebe6] focus:outline-none focus:border-[#0f6b63]"
                      />
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto pr-1 space-y-1.5 border border-[#e3f0ec] rounded-2xl p-2 bg-[#f9fcfb]">
                    {loadingUsers ? (
                      <div className="py-6 text-center text-xs text-[#5b7370] flex items-center justify-center space-x-2">
                        <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
                        <span>Loading profiles from MongoDB...</span>
                      </div>
                    ) : filteredUsers.length === 0 ? (
                      <div className="py-5 text-center text-xs text-[#5b7370]">
                        No matching accounts found in MongoDB.
                      </div>
                    ) : (
                      filteredUsers.map((u) => {
                        const isSelected = manualUserId === u.user_id;
                        return (
                          <button
                            key={u.user_id}
                            type="button"
                            onClick={() => {
                              setSelectedUserId(u.user_id);
                              setManualUserId(u.user_id);
                            }}
                            onDoubleClick={() => {
                              setManualUserId(u.user_id);
                              api.loginUser(u.user_id).then((res) => {
                                if (res?.success && res.user) onLoginSuccess(res.user);
                              });
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between ${
                              isSelected
                                ? 'bg-[#e5f4ef] border-[#0f6b63] shadow-sm'
                                : 'bg-white border-transparent hover:border-[#d5e7e1]'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                                  isSelected
                                    ? 'bg-[#0f6b63] text-white'
                                    : 'bg-[#e6f4f0] text-[#0f6b63]'
                                }`}
                              >
                                {u.user_id.replace('user_', 'U')}
                              </div>
                              <div>
                                <div className="text-xs font-bold text-[#0f2926]">{u.user_id}</div>
                                <div className="text-[11px] text-[#5b7370]">
                                  Age {u.age} · {u.reading_frequency} reader
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#eef7f4] text-[#0f6b63] border border-[#cfe5de]">
                                {u.preferred_genre}
                              </span>
                              {isSelected && <CheckCircle2 className="w-4 h-4 text-[#0f6b63]" />}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !manualUserId.trim()}
                  className="w-full py-3 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white font-semibold text-sm shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{submitting ? 'Signing In...' : `Continue as ${manualUserId || 'User'}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                    Choose a User ID
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserId}
                    onChange={(e) => setNewUserId(e.target.value)}
                    placeholder="e.g. reader_maya"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#d5e7e1] text-sm text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">Age</label>
                    <input
                      type="number"
                      min="13"
                      max="100"
                      value={newAge}
                      onChange={(e) => setNewAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#d5e7e1] text-sm text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                      Reading Cadence
                    </label>
                    <select
                      value={newFrequency}
                      onChange={(e) => setNewFrequency(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#d5e7e1] text-sm text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                    Preferred Genre
                  </label>
                  <select
                    value={newGenre}
                    onChange={(e) => setNewGenre(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#d5e7e1] text-sm text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                  >
                    {availableGenres.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white font-semibold text-sm shadow-sm transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{submitting ? 'Creating Account...' : 'Create Account & Enter FreshInk'}</span>
                </button>
              </form>
            )}
          </div>

          <p className="text-[11px] text-[#5b7370] mt-6 pt-4 border-t border-[#e8f2ef]">
            Connected live to MongoDB (<code className="text-[#0f6b63] font-semibold">freshink.users</code>)
          </p>
        </div>

        {/* RIGHT PANEL: Botanical Story Discovery & Writer Showcase */}
        <div className="lg:col-span-6 botanical-gradient p-8 md:p-10 flex flex-col justify-between relative overflow-hidden border-t lg:border-t-0 lg:border-l border-[#d9ebe5]">
          <BotanicalLeavesCorner className="absolute bottom-0 right-0 w-56 h-40 opacity-85" />

          <div className="space-y-4 relative z-10">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/80 backdrop-blur-sm border border-[#cce3dc] text-[#0f6b63] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Data-Driven Reading & Publishing</span>
            </span>

            <h2 className="text-2xl md:text-3xl font-serif font-bold text-[#0f2926] leading-snug">
              Discover rising stories fairly, and understand what keeps readers engaged.
            </h2>

            <p className="text-sm text-[#395551] leading-relaxed">
              FreshInk pairs every reader and writer under one seamless account — powered by live MongoDB event logs, K-Means clustering, and Apriori association rule mining.
            </p>
          </div>

          {/* 3 Feature Highlight Cards */}
          <div className="space-y-3 my-8 relative z-10">
            <div className="bg-white/85 backdrop-blur-sm p-3.5 rounded-2xl border border-[#d4e8e1] flex items-start space-x-3 shadow-card">
              <div className="w-9 h-9 rounded-xl bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#0f2926]">K-Means Cluster Recommendations</h3>
                <p className="text-[11px] text-[#5b7370] mt-0.5">
                  Matches stories based on your actual interaction affinities rather than raw global hype.
                </p>
              </div>
            </div>

            <div className="bg-white/85 backdrop-blur-sm p-3.5 rounded-2xl border border-[#d4e8e1] flex items-start space-x-3 shadow-card">
              <div className="w-9 h-9 rounded-xl bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#0f2926]">Time-Normalized Fair Ranking</h3>
                <p className="text-[11px] text-[#5b7370] mt-0.5">
                  Adjusts reads, likes, and views by story age so newly published gems surface fairly.
                </p>
              </div>
            </div>

            <div className="bg-white/85 backdrop-blur-sm p-3.5 rounded-2xl border border-[#d4e8e1] flex items-start space-x-3 shadow-card">
              <div className="w-9 h-9 rounded-xl bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#0f2926]">Apriori Writer Insights</h3>
                <p className="text-[11px] text-[#5b7370] mt-0.5">
                  Switch into Writer Mode inside your workspace to inspect reader behavioral rules and retention.
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-[11px] text-[#395551] font-medium">
            One account · Instant Reader & Writer Mode switching
          </div>
        </div>
      </div>
    </div>
  );
}
