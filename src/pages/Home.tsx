import React, { useEffect, useState } from 'react';
import { collection, query, limit, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import TournamentCard from '../components/TournamentCard';
import { Trophy, Users, Zap, ArrowRight, Gamepad2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

const Home: React.FC = () => {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'tournaments'),
      orderBy('startTime', 'asc'),
      limit(4)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTournaments(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleJoin = (id: string) => {
    // Logic to join tournament
    console.log('Joining tournament:', id);
  };

  const categories = [
    { name: 'BGMI', icon: Gamepad2, color: 'bg-orange-500', count: 12 },
    { name: 'Free Fire', icon: Zap, color: 'bg-blue-500', count: 8 },
    { name: 'Others', icon: Trophy, color: 'bg-indigo-500', count: 5 },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="relative h-48 md:h-64 rounded-3xl overflow-hidden shadow-xl">
        <img 
          src="https://picsum.photos/seed/gaming/1200/600" 
          alt="Clutch Arena"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-900/90 to-transparent flex flex-col justify-center px-8 text-white">
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-3xl md:text-5xl font-black tracking-tight mb-2 uppercase italic"
          >
            Clutch Arena
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="text-sm md:text-lg opacity-90 max-w-md font-medium"
          >
            Play your favorite games, compete in tournaments, and win real cash prizes daily.
          </motion.p>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-4 flex gap-3"
          >
            <Link to="/tournaments" className="bg-white text-indigo-600 px-6 py-2 rounded-xl font-bold text-sm hover:bg-indigo-50 transition-colors">
              Join Now
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold tracking-tight">Game Categories</h2>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {categories.map((cat) => (
            <Link 
              key={cat.name} 
              to={`/tournaments?game=${cat.name}`}
              className="bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm flex flex-col items-center text-center hover:shadow-md transition-shadow"
            >
              <div className={`w-12 h-12 ${cat.color} rounded-xl flex items-center justify-center text-white mb-2`}>
                <cat.icon size={24} />
              </div>
              <span className="text-sm font-bold">{cat.name}</span>
              <span className="text-[10px] text-neutral-400 font-medium">{cat.count} Active</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Tournaments */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold tracking-tight">Featured Tournaments</h2>
          <Link to="/tournaments" className="text-indigo-600 text-sm font-bold flex items-center gap-1 hover:underline">
            View All <ArrowRight size={16} />
          </Link>
        </div>
        
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-64 bg-neutral-100 animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : tournaments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tournaments.map((tournament) => (
              <TournamentCard 
                key={tournament.id} 
                tournament={tournament} 
                onJoin={handleJoin} 
              />
            ))}
          </div>
        ) : (
          <div className="bg-white p-12 rounded-2xl border border-dashed border-neutral-200 text-center">
            <Trophy size={48} className="mx-auto text-neutral-300 mb-4" />
            <p className="text-neutral-500 font-medium">No tournaments available right now.</p>
            <p className="text-sm text-neutral-400">Check back later for exciting matches!</p>
          </div>
        )}
      </section>

      {/* Stats */}
      <section className="bg-indigo-600 rounded-3xl p-6 text-white grid grid-cols-3 gap-4 text-center">
        <div>
          <p className="text-2xl font-black">10K+</p>
          <p className="text-[10px] uppercase font-bold opacity-80">Players</p>
        </div>
        <div>
          <p className="text-2xl font-black">₹5L+</p>
          <p className="text-[10px] uppercase font-bold opacity-80">Prizes Paid</p>
        </div>
        <div>
          <p className="text-2xl font-black">500+</p>
          <p className="text-[10px] uppercase font-bold opacity-80">Tournaments</p>
        </div>
      </section>
    </div>
  );
};

export default Home;
