import React, { useState, useEffect } from 'react';
import { Trophy, Users, Clock, MapPin, Wallet, Gamepad2, Flame, LayoutGrid, Key, DoorOpen } from 'lucide-react';
import { format, differenceInSeconds } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';

interface Tournament {
  id: string;
  game: string;
  title: string;
  startTime: any;
  entryFee: number;
  prizePool: number;
  winPrize?: number;
  perKillPrize?: number;
  maxPlayers: number;
  joinedPlayers: string[];
  status: string;
  map?: string;
  type?: string;
  rules?: string[];
  roomId?: string;
  roomPassword?: string;
}

interface Props {
  tournament: Tournament;
  onJoin: (id: string) => void;
  isJoined?: boolean;
}

const TournamentCard: React.FC<Props> = ({ tournament, onJoin, isJoined }) => {
  const { user } = useAuth();
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  
  const progress = (tournament.joinedPlayers.length / tournament.maxPlayers) * 100;
  const isFull = tournament.joinedPlayers.length >= tournament.maxPlayers;

  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = differenceInSeconds(tournament.startTime.toDate(), new Date());
      setTimeLeft(seconds > 0 ? seconds : 0);
    }, 1000);

    return () => clearInterval(timer);
  }, [tournament.startTime]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + 'h ' : ''}${m}m ${s}s`;
  };

  const showRoomDetails = isJoined && timeLeft <= 600; // 10 minutes

  const handleJoinClick = async () => {
    if (!user) {
      setJoinError('Please login to join');
      return;
    }
    
    if (isJoining) return;
    
    setIsJoining(true);
    setJoinError(null);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/tournaments/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          userId: user.uid,
          tournamentId: tournament.id
        })
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Failed to join');
      }
      
      onJoin(tournament.id);
    } catch (error: any) {
      setJoinError(error.message);
      setTimeout(() => setJoinError(null), 5000);
    } finally {
      setIsJoining(false);
    }
  };

  const getGameIcon = () => {
    switch (tournament.game) {
      case 'BGMI': return <Gamepad2 size={12} />;
      case 'Free Fire': return <Flame size={12} />;
      default: return <LayoutGrid size={12} />;
    }
  };

  return (
    <div className="bg-white rounded-[2rem] border border-neutral-100 shadow-sm overflow-hidden hover:shadow-xl hover:shadow-indigo-500/5 transition-all group">
      <div className="relative h-40 bg-neutral-900 overflow-hidden">
        <img 
          src={`https://picsum.photos/seed/${tournament.game.toLowerCase()}-${tournament.id}/800/400`} 
          alt={tournament.game}
          className="w-full h-full object-cover opacity-60 group-hover:scale-110 transition-transform duration-700"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
        
        <div className="absolute top-4 left-4 flex items-center gap-2 bg-indigo-600 text-white text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest shadow-lg">
          {getGameIcon()}
          {tournament.game}
        </div>

        {timeLeft > 0 && (
          <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-md text-white text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest border border-white/10">
            Starts in: {formatTime(timeLeft)}
          </div>
        )}

        <div className="absolute bottom-4 left-4 right-4 text-white">
          <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">
            <Clock size={10} />
            {format(tournament.startTime.toDate(), 'MMM d • h:mm a')}
          </div>
          <h3 className="font-black text-xl leading-tight uppercase italic">{tournament.title}</h3>
        </div>
      </div>

      <div className="p-6">
        {showRoomDetails ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 bg-indigo-600 rounded-2xl text-white space-y-3"
          >
            <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Room Details Available</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-[9px] font-bold uppercase opacity-60">Room ID</p>
                <div className="flex items-center gap-2 font-black text-sm">
                  <DoorOpen size={14} />
                  {tournament.roomId || 'Generating...'}
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[9px] font-bold uppercase opacity-60">Password</p>
                <div className="flex items-center gap-2 font-black text-sm">
                  <Key size={14} />
                  {tournament.roomPassword || '****'}
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 gap-6 mb-6">
            <div className="space-y-1">
              <p className="text-[10px] text-neutral-400 font-black uppercase tracking-widest">Prize Pool</p>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                  <Trophy size={16} />
                </div>
                <div>
                  <p className="text-lg font-black italic leading-none">₹{tournament.prizePool}</p>
                  {(tournament.winPrize || tournament.perKillPrize) && (
                    <p className="text-[8px] font-bold text-neutral-400 uppercase tracking-tighter mt-1">
                      {tournament.winPrize && `Win: ₹${tournament.winPrize}`}
                      {tournament.winPrize && tournament.perKillPrize && ' • '}
                      {tournament.perKillPrize && `Kill: ₹${tournament.perKillPrize}`}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[10px] text-neutral-400 font-black uppercase tracking-widest">Entry Fee</p>
              <div className="flex items-center gap-2 justify-end">
                <p className="text-lg font-black italic text-indigo-600">₹{tournament.entryFee}</p>
                <div className="w-8 h-8 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                  <Wallet size={16} />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
            <div className="flex items-center gap-1.5 text-neutral-500">
              <Users size={12} />
              <span>{tournament.joinedPlayers.length} / {tournament.maxPlayers} Slots</span>
            </div>
            <span className={isFull ? 'text-red-500' : 'text-indigo-600'}>
              {isFull ? 'Full House' : `${Math.round(progress)}% Filled`}
            </span>
          </div>
          <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className={`h-full rounded-full ${isFull ? 'bg-red-500' : 'bg-indigo-600'}`}
            ></motion.div>
          </div>
          {joinError && (
            <p className="text-[10px] text-red-500 font-bold uppercase text-center mt-2">{joinError}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-neutral-50">
          <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest text-neutral-400">
            <div className="flex items-center gap-1.5">
              <MapPin size={12} className="text-indigo-400" />
              <span>{tournament.map || 'Erangel'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users size={12} className="text-indigo-400" />
              <span>{tournament.type || 'Solo'}</span>
            </div>
          </div>
          
          <button 
            onClick={() => setShowRules(true)}
            className="flex items-center gap-1.5 hover:text-indigo-600 transition-colors"
          >
            <LayoutGrid size={12} className="text-indigo-400" />
            <span>Rules</span>
          </button>
          
          <button 
            onClick={handleJoinClick}
            disabled={isFull || isJoined || tournament.status !== 'upcoming' || isJoining}
            className={`px-8 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all shadow-lg ${
              isJoined 
                ? 'bg-green-500 text-white shadow-green-100 cursor-default' 
                : isFull 
                  ? 'bg-neutral-100 text-neutral-400 shadow-none cursor-not-allowed'
                  : 'bg-indigo-600 text-white shadow-indigo-100 hover:bg-indigo-700 hover:-translate-y-0.5 active:translate-y-0'
            }`}
          >
            {isJoining ? 'Joining...' : isJoined ? 'Joined' : isFull ? 'Full' : 'Join Now'}
          </button>
        </div>
      </div>
      {/* Rules Modal */}
      <AnimatePresence>
        {showRules && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRules(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            ></motion.div>
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="bg-indigo-600 p-8 text-white">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    <LayoutGrid size={12} />
                    Guidelines
                  </div>
                  <button onClick={() => setShowRules(false)} className="text-white/60 hover:text-white transition-colors">
                    <LayoutGrid size={20} className="rotate-45" />
                  </button>
                </div>
                <h3 className="text-2xl font-black uppercase italic leading-tight">{tournament.title}</h3>
                <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest mt-1">Tournament Rules</p>
              </div>
              
              <div className="p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                {tournament.rules && tournament.rules.length > 0 ? (
                  <div className="space-y-4">
                    {tournament.rules.map((rule, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-black text-[10px] shrink-0">
                          {idx + 1}
                        </div>
                        <p className="text-sm font-medium text-neutral-600 leading-relaxed">{rule}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <LayoutGrid size={48} className="text-neutral-100 mx-auto mb-4" />
                    <p className="text-sm font-bold text-neutral-400">No specific rules listed for this tournament.</p>
                  </div>
                )}
              </div>
              
              <div className="p-8 pt-0">
                <button 
                  onClick={() => setShowRules(false)}
                  className="w-full py-4 bg-neutral-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-neutral-800 transition-all"
                >
                  Got it, Thanks
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TournamentCard;
