import React, { useEffect, useState } from 'react';
import { collection, query, onSnapshot, orderBy, where } from 'firebase/firestore';
import { db } from '../firebase';
import TournamentCard from '../components/TournamentCard';
import { useAuth } from '../context/AuthContext';
import { Search, Filter, Trophy, Gamepad2, Flame, LayoutGrid, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const Tournaments: React.FC = () => {
  const { user } = useAuth();
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let q = query(collection(db, 'tournaments'), orderBy('startTime', 'asc'));

    if (filter !== 'All') {
      q = query(collection(db, 'tournaments'), where('game', '==', filter), orderBy('startTime', 'asc'));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTournaments(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [filter]);

  const handleJoin = (id: string) => {
    // onSnapshot will handle the UI update automatically
    console.log('User joined tournament:', id);
  };

  const filteredTournaments = tournaments.filter(t => 
    t.title.toLowerCase().includes(search.toLowerCase()) &&
    (typeFilter === 'All' || t.type === typeFilter)
  );

  const categories = [
    { name: 'All', icon: LayoutGrid },
    { name: 'BGMI', icon: Gamepad2 },
    { name: 'Free Fire', icon: Flame },
    { name: 'Other Games', icon: LayoutGrid }
  ];

  const types = ['All', 'Solo', 'Duo', 'Squad'];

  return (
    <div className="space-y-8 pb-12">
      {/* Header Section */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight uppercase italic text-neutral-900">Arena Tournaments</h1>
            <p className="text-sm text-neutral-400 font-bold uppercase tracking-widest mt-1">Compete • Win • Conquer</p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative flex-1 md:w-72">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
              <input 
                type="text" 
                placeholder="Find your match..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all shadow-sm"
              />
            </div>
          </div>
        </div>

        {/* Game Categories Navigation */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em]">Game Categories</p>
            <button className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center gap-1 hover:underline">
              View All <ChevronRight size={10} />
            </button>
          </div>
          <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-1 px-1">
            {categories.map(cat => (
              <button 
                key={cat.name}
                onClick={() => setFilter(cat.name)}
                className={`flex items-center gap-3 px-6 py-3 rounded-2xl text-sm font-black whitespace-nowrap transition-all border-2 ${
                  filter === cat.name 
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xl shadow-indigo-100 scale-105' 
                    : 'bg-white text-neutral-500 border-neutral-100 hover:border-indigo-200'
                }`}
              >
                <cat.icon size={18} className={filter === cat.name ? 'text-white' : 'text-indigo-500'} />
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Match Type Filters */}
        <div className="space-y-3">
          <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em] px-1">Match Type</p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {types.map(type => (
              <button 
                key={type}
                onClick={() => setTypeFilter(type)}
                className={`px-6 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all border ${
                  typeFilter === type 
                    ? 'bg-neutral-900 text-white border-neutral-900 shadow-lg' 
                    : 'bg-white text-neutral-400 border-neutral-100 hover:text-neutral-600'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tournament Grid */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div 
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-72 bg-neutral-100 animate-pulse rounded-3xl border border-neutral-200"></div>
            ))}
          </motion.div>
        ) : filteredTournaments.length > 0 ? (
          <motion.div 
            key="grid"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            {filteredTournaments.map((tournament) => (
              <TournamentCard 
                key={tournament.id} 
                tournament={tournament} 
                onJoin={handleJoin}
                isJoined={tournament.joinedPlayers?.includes(user?.uid)}
              />
            ))}
          </motion.div>
        ) : (
          <motion.div 
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white p-16 rounded-[2.5rem] border-2 border-dashed border-neutral-100 text-center"
          >
            <div className="w-20 h-20 bg-neutral-50 rounded-3xl flex items-center justify-center mx-auto mb-6 text-neutral-300">
              <Trophy size={40} />
            </div>
            <h3 className="text-xl font-black uppercase italic text-neutral-900 mb-2">No Matches Found</h3>
            <p className="text-neutral-400 text-sm max-w-xs mx-auto font-medium">We couldn't find any tournaments matching your criteria. Try adjusting your filters.</p>
            <button 
              onClick={() => { setFilter('All'); setTypeFilter('All'); setSearch(''); }}
              className="mt-8 px-8 py-3 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
            >
              Reset Filters
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Tournaments;
