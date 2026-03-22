import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Medal, Crown, TrendingUp, User } from 'lucide-react';

interface LeaderboardEntry {
  userId: string;
  displayName: string;
  totalWinnings: number;
  period: string;
  rank: number;
}

const Leaderboard: React.FC = () => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, 'leaderboards'),
      where('period', '==', period),
      orderBy('rank', 'asc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as LeaderboardEntry);
      setEntries(data);
      setLoading(false);
    }, (error) => {
      console.error("Leaderboard fetch error:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [period]);

  const topThree = entries.slice(0, 3);
  const others = entries.slice(3);

  return (
    <div className="min-h-screen bg-neutral-50 pb-24">
      {/* Header */}
      <div className="bg-indigo-600 pt-12 pb-24 px-6 rounded-b-[40px] shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-400/20 rounded-full -ml-24 -mb-24 blur-2xl"></div>
        
        <div className="relative z-10 max-w-xl mx-auto text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-white text-xs font-bold uppercase tracking-wider mb-4"
          >
            <Trophy size={14} className="text-yellow-400" />
            Hall of Fame
          </motion.div>
          <h1 className="text-4xl font-black text-white mb-2 tracking-tight">Leaderboard</h1>
          <p className="text-indigo-100 text-sm font-medium">Top earners of the arena</p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-6 -mt-12 relative z-20">
        {/* Period Selector */}
        <div className="bg-white p-1.5 rounded-2xl shadow-xl flex gap-1 mb-8">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 ${
                period === p 
                  ? 'bg-indigo-600 text-white shadow-md' 
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {/* Top 3 Highlights */}
        <div className="flex items-end justify-center gap-4 mb-12 px-2">
          {/* Rank 2 */}
          {topThree[1] && (
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="flex-1 flex flex-col items-center"
            >
              <div className="relative mb-3">
                <div className="w-16 h-16 rounded-full bg-neutral-200 border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                  <User size={32} className="text-neutral-400" />
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 bg-neutral-400 rounded-full flex items-center justify-center text-white text-[10px] font-black border-2 border-white">
                  2
                </div>
              </div>
              <p className="text-xs font-bold text-neutral-800 text-center line-clamp-1 w-full">{topThree[1].displayName}</p>
              <p className="text-[10px] font-black text-indigo-600">₹{topThree[1].totalWinnings}</p>
            </motion.div>
          )}

          {/* Rank 1 */}
          {topThree[0] && (
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="flex-1 flex flex-col items-center -mt-8"
            >
              <div className="relative mb-3">
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-yellow-500">
                  <Crown size={32} fill="currentColor" />
                </div>
                <div className="w-24 h-24 rounded-full bg-yellow-50 border-4 border-yellow-400 shadow-xl flex items-center justify-center overflow-hidden">
                  <User size={48} className="text-yellow-500" />
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-8 bg-yellow-400 rounded-full flex items-center justify-center text-white text-xs font-black border-2 border-white">
                  1
                </div>
              </div>
              <p className="text-sm font-black text-neutral-900 text-center line-clamp-1 w-full">{topThree[0].displayName}</p>
              <p className="text-xs font-black text-indigo-600">₹{topThree[0].totalWinnings}</p>
            </motion.div>
          )}

          {/* Rank 3 */}
          {topThree[2] && (
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="flex-1 flex flex-col items-center"
            >
              <div className="relative mb-3">
                <div className="w-16 h-16 rounded-full bg-orange-50 border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                  <User size={32} className="text-orange-400" />
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 bg-orange-400 rounded-full flex items-center justify-center text-white text-[10px] font-black border-2 border-white">
                  3
                </div>
              </div>
              <p className="text-xs font-bold text-neutral-800 text-center line-clamp-1 w-full">{topThree[2].displayName}</p>
              <p className="text-[10px] font-black text-indigo-600">₹{topThree[2].totalWinnings}</p>
            </motion.div>
          )}
        </div>

        {/* Rank List */}
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
          {loading ? (
            <div className="p-12 text-center">
              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Loading Ranks...</p>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 bg-neutral-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <TrendingUp size={32} className="text-neutral-300" />
              </div>
              <p className="text-sm font-bold text-neutral-400">No data for this period yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-50">
              {entries.map((entry, index) => (
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                  key={`${entry.period}_${entry.userId}`}
                  className="flex items-center gap-4 p-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="w-8 text-center">
                    {entry.rank <= 3 ? (
                      <div className={`w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[10px] font-black text-white ${
                        entry.rank === 1 ? 'bg-yellow-400' : entry.rank === 2 ? 'bg-neutral-400' : 'bg-orange-400'
                      }`}>
                        {entry.rank}
                      </div>
                    ) : (
                      <span className="text-xs font-black text-neutral-400">{entry.rank}</span>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center overflow-hidden">
                    <User size={20} className="text-neutral-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-neutral-800">{entry.displayName}</p>
                    <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-tight">Total Winnings</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-indigo-600">₹{entry.totalWinnings}</p>
                    <div className="flex items-center justify-end gap-1 text-[10px] text-green-500 font-black">
                      <TrendingUp size={10} />
                      ACTIVE
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
