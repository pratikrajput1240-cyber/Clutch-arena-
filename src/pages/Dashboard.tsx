import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit, getDocs } from 'firebase/firestore';
import { 
  User, Wallet, Trophy, History, Share2, Settings, 
  ChevronRight, LogOut, Bell, Shield, Mail, Phone,
  Gamepad2, ArrowUpRight, ArrowDownLeft, Gift,
  CheckCircle2, Copy, Share, AlertCircle, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import TournamentCard from '../components/TournamentCard';
import { format } from 'date-fns';

const Dashboard: React.FC = () => {
  const { user, userData, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'matches' | 'history' | 'wallet' | 'referral' | 'settings'>('overview');
  
  // Data states
  const [myMatches, setMyMatches] = useState<any[]>([]);
  const [matchHistory, setMatchHistory] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/profile');
      return;
    }

    setLoading(true);

    // Fetch My Matches (Upcoming)
    const matchesQuery = query(
      collection(db, 'tournaments'),
      where('joinedPlayers', 'array-contains', user.uid),
      where('status', '==', 'upcoming'),
      orderBy('startTime', 'asc')
    );

    const unsubscribeMatches = onSnapshot(matchesQuery, (snapshot) => {
      setMyMatches(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Fetch Match History (Completed/Cancelled)
    const historyQuery = query(
      collection(db, 'tournaments'),
      where('joinedPlayers', 'array-contains', user.uid),
      where('status', 'in', ['completed', 'cancelled']),
      orderBy('startTime', 'desc'),
      limit(10)
    );

    const unsubscribeHistory = onSnapshot(historyQuery, (snapshot) => {
      setMatchHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Fetch Transactions
    const txQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubscribeTx = onSnapshot(txQuery, (snapshot) => {
      setTransactions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Fetch Referrals
    const refQuery = query(
      collection(db, 'referrals'),
      where('referrerId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(5)
    );

    const unsubscribeRef = onSnapshot(refQuery, (snapshot) => {
      setReferrals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    return () => {
      unsubscribeMatches();
      unsubscribeHistory();
      unsubscribeTx();
      unsubscribeRef();
    };
  }, [user, authLoading, navigate]);

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/');
  };

  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center h-[80vh]">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  const tabs = [
    { id: 'overview', name: 'Overview', icon: User },
    { id: 'matches', name: 'My Matches', icon: Gamepad2 },
    { id: 'history', name: 'History', icon: History },
    { id: 'wallet', name: 'Wallet', icon: Wallet },
    { id: 'referral', name: 'Referral', icon: Gift },
    { id: 'settings', name: 'Settings', icon: Settings },
  ] as const;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24">
      {/* Header Profile Summary */}
      <div className="bg-white p-6 rounded-[2.5rem] border border-neutral-100 shadow-sm flex items-center gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-indigo-50 shadow-sm">
            <img 
              src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || user.phoneNumber}&background=4f46e5&color=fff`} 
              alt="Profile" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-indigo-600 rounded-lg border-2 border-white flex items-center justify-center text-white">
            <Shield size={12} />
          </div>
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-black uppercase italic leading-tight">{user.displayName || 'Arena Player'}</h1>
          <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest flex items-center gap-1 mt-0.5">
            {user.email || user.phoneNumber}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-neutral-400 font-black uppercase tracking-widest mb-1">Balance</p>
          <p className="text-xl font-black italic text-indigo-600">₹{userData?.walletBalance || 0}</p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex bg-white p-2 rounded-2xl border border-neutral-100 shadow-sm overflow-x-auto no-scrollbar gap-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${
              activeTab === tab.id 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' 
                : 'text-neutral-400 hover:bg-neutral-50'
            }`}
          >
            <tab.icon size={16} />
            {tab.name}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="min-h-[50vh]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'overview' && <OverviewTab userData={userData} matchesCount={myMatches.length} historyCount={matchHistory.length} transactions={transactions} navigate={navigate} setActiveTab={setActiveTab} />}
            {activeTab === 'matches' && <MatchesTab matches={myMatches} loading={loading} />}
            {activeTab === 'history' && <HistoryTab history={matchHistory} transactions={transactions} loading={loading} />}
            {activeTab === 'wallet' && <WalletTab userData={userData} transactions={transactions} navigate={navigate} />}
            {activeTab === 'referral' && <ReferralTab userData={userData} referrals={referrals} navigate={navigate} />}
            {activeTab === 'settings' && <SettingsTab user={user} handleLogout={handleLogout} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

// --- Sub-components for Tabs ---

const OverviewTab = ({ userData, matchesCount, historyCount, transactions, navigate, setActiveTab }: any) => (
  <div className="space-y-6">
    <div className="grid grid-cols-2 gap-4">
      <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
        <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-3">
          <Gamepad2 size={20} />
        </div>
        <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Active Matches</p>
        <p className="text-2xl font-black text-neutral-900">{matchesCount}</p>
      </div>
      <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
        <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mb-3">
          <Trophy size={20} />
        </div>
        <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Total Winnings</p>
        <p className="text-2xl font-black text-neutral-900">₹{userData?.totalWinnings || 0}</p>
      </div>
    </div>

    <div className="bg-indigo-600 p-6 rounded-[2.5rem] text-white flex items-center justify-between shadow-xl shadow-indigo-100">
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mb-1">Refer & Earn</p>
        <h3 className="text-lg font-black uppercase italic">Get ₹20 per friend</h3>
      </div>
      <button 
        onClick={() => setActiveTab('referral')}
        className="bg-white text-indigo-600 px-6 py-2.5 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg"
      >
        Invite Now
      </button>
    </div>

    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400">Recent Transactions</h3>
        <button onClick={() => setActiveTab('wallet')} className="text-indigo-600 text-[10px] font-black uppercase tracking-widest">View All</button>
      </div>
      <div className="space-y-3">
        {transactions.slice(0, 3).map((tx: any) => (
          <TransactionItem key={tx.id} tx={tx} />
        ))}
        {transactions.length === 0 && (
          <div className="bg-white p-8 rounded-3xl border border-dashed border-neutral-100 text-center text-neutral-400 text-xs font-bold uppercase tracking-widest">
            No recent activity
          </div>
        )}
      </div>
    </div>
  </div>
);

const MatchesTab = ({ matches, loading }: any) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400">Joined Tournaments</h3>
      <span className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">{matches.length} Matches</span>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {loading ? (
        [1, 2].map(i => <div key={i} className="h-64 bg-neutral-100 animate-pulse rounded-[2rem]"></div>)
      ) : matches.length > 0 ? (
        matches.map((m: any) => (
          <TournamentCard key={m.id} tournament={m} onJoin={() => {}} isJoined={true} />
        ))
      ) : (
        <div className="col-span-full bg-white p-12 rounded-[2.5rem] border border-dashed border-neutral-200 text-center">
          <Gamepad2 size={48} className="text-neutral-100 mx-auto mb-4" />
          <p className="text-neutral-400 text-sm font-bold uppercase tracking-widest">No active matches</p>
          <p className="text-[10px] text-neutral-300 uppercase tracking-widest mt-1">Join a tournament to start playing!</p>
        </div>
      )}
    </div>
  </div>
);

const HistoryTab = ({ history, transactions, loading }: any) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400">Match History</h3>
      <span className="bg-neutral-100 text-neutral-500 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">Past 10 Matches</span>
    </div>
    <div className="space-y-3">
      {loading ? (
        [1, 2, 3].map(i => <div key={i} className="h-24 bg-neutral-100 animate-pulse rounded-3xl"></div>)
      ) : history.length > 0 ? (
        history.map((m: any) => {
          const winningTx = transactions.find((tx: any) => tx.type === 'match_winning' && tx.metadata?.tournamentId === m.id);
          return (
            <div key={m.id} className="bg-white p-5 rounded-3xl border border-neutral-100 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-neutral-50 rounded-2xl flex items-center justify-center text-neutral-400">
                  <Trophy size={20} />
                </div>
                <div>
                  <p className="text-sm font-black uppercase italic">{m.title}</p>
                  <p className="text-[10px] text-neutral-400 font-bold uppercase">{m.game} • {format(m.startTime.toDate(), 'MMM d, yyyy')}</p>
                </div>
              </div>
              <div className="text-right">
                {winningTx ? (
                  <p className="text-sm font-black text-green-600 italic">+₹{winningTx.amount}</p>
                ) : (
                  <p className={`text-xs font-black uppercase tracking-widest ${m.status === 'completed' ? 'text-green-500' : 'text-red-500'}`}>
                    {m.status}
                  </p>
                )}
                <p className="text-[10px] text-neutral-400 font-bold uppercase">{winningTx ? 'Winnings' : 'Result'}</p>
              </div>
            </div>
          );
        })
      ) : (
        <div className="bg-white p-12 rounded-[2.5rem] border border-dashed border-neutral-200 text-center">
          <History size={48} className="text-neutral-100 mx-auto mb-4" />
          <p className="text-neutral-400 text-sm font-bold uppercase tracking-widest">No history found</p>
        </div>
      )}
    </div>
  </div>
);

const WalletTab = ({ userData, transactions, navigate }: any) => (
  <div className="space-y-6">
    <div className="bg-neutral-900 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-8 opacity-10">
        <Wallet size={120} />
      </div>
      <div className="relative z-10">
        <p className="text-[10px] font-black opacity-60 uppercase tracking-widest mb-2">Available Balance</p>
        <h2 className="text-5xl font-black italic tracking-tighter mb-8">₹{userData?.walletBalance || 0}</h2>
        <div className="flex gap-3">
          <button onClick={() => navigate('/wallet')} className="flex-1 bg-white text-neutral-900 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg">Add Money</button>
          <button onClick={() => navigate('/wallet')} className="flex-1 bg-white/10 backdrop-blur-md text-white py-3 rounded-xl font-black uppercase tracking-widest text-[10px] border border-white/10">Withdraw</button>
        </div>
      </div>
    </div>

    <div className="space-y-4">
      <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400">Recent Transactions</h3>
      <div className="space-y-3">
        {transactions.map((tx: any) => (
          <TransactionItem key={tx.id} tx={tx} />
        ))}
      </div>
    </div>
  </div>
);

const ReferralTab = ({ userData, referrals, navigate }: any) => (
  <div className="space-y-6">
    <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
      <div className="relative z-10">
        <p className="text-[10px] font-black opacity-80 uppercase tracking-widest mb-2">Your Referral Code</p>
        <div className="flex items-center gap-4 mb-8">
          <div className="bg-white/20 px-6 py-3 rounded-2xl border-2 border-dashed border-white/30 text-2xl font-black tracking-widest">
            {userData?.referralCode || 'CLUTCH123'}
          </div>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(userData?.referralCode || '');
              alert('Code copied!');
            }}
            className="w-12 h-12 bg-white text-indigo-600 rounded-xl flex items-center justify-center shadow-lg"
          >
            <Copy size={20} />
          </button>
        </div>
        <button onClick={() => navigate('/referral')} className="w-full bg-white text-indigo-600 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-lg">View Referral Details</button>
      </div>
    </div>

    <div className="space-y-4">
      <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400">Recent Referrals</h3>
      <div className="space-y-3">
        {referrals.map((ref: any) => (
          <div key={ref.id} className="bg-white p-4 rounded-3xl border border-neutral-100 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-neutral-50 rounded-xl flex items-center justify-center text-neutral-400">
                <User size={18} />
              </div>
              <p className="text-sm font-bold">{ref.referredName}</p>
            </div>
            <p className="text-sm font-black text-green-600">+₹{ref.rewardAmount}</p>
          </div>
        ))}
        {referrals.length === 0 && (
          <div className="bg-white p-8 rounded-3xl border border-dashed border-neutral-100 text-center text-neutral-400 text-xs font-bold uppercase tracking-widest">
            No referrals yet
          </div>
        )}
      </div>
    </div>
  </div>
);

const SettingsTab = ({ user, handleLogout }: any) => (
  <div className="space-y-6">
    <div className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden divide-y divide-neutral-50">
      <div className="p-6">
        <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400 mb-4">Account Information</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <User size={18} className="text-neutral-400" />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Display Name</p>
                <p className="text-sm font-bold">{user.displayName || 'Not set'}</p>
              </div>
            </div>
            <button className="text-indigo-600 text-[10px] font-black uppercase tracking-widest">Edit</button>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Mail size={18} className="text-neutral-400" />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Email Address</p>
                <p className="text-sm font-bold">{user.email || 'Not set'}</p>
              </div>
            </div>
            {user.email && <CheckCircle2 size={16} className="text-green-500" />}
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Phone size={18} className="text-neutral-400" />
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Phone Number</p>
                <p className="text-sm font-bold">{user.phoneNumber || 'Not set'}</p>
              </div>
            </div>
            {user.phoneNumber && <CheckCircle2 size={16} className="text-green-500" />}
          </div>
        </div>
      </div>

      <div className="p-6">
        <h3 className="text-sm font-black uppercase tracking-widest text-neutral-400 mb-4">Preferences</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Push Notifications</span>
            <div className="w-10 h-5 bg-indigo-600 rounded-full relative">
              <div className="absolute right-0.5 top-0.5 w-4 h-4 bg-white rounded-full"></div>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Dark Mode</span>
            <div className="w-10 h-5 bg-neutral-200 rounded-full relative">
              <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full"></div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <button 
          onClick={handleLogout}
          className="w-full py-4 bg-red-50 text-red-600 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-red-100 transition-all"
        >
          <LogOut size={18} /> Logout from Arena
        </button>
      </div>
    </div>
    
    <div className="text-center">
      <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Version 1.0.4 (Stable)</p>
      <p className="text-[10px] text-neutral-300 font-medium mt-1">© 2026 Clutch Arena Gaming</p>
    </div>
  </div>
);

const TransactionItem = ({ tx }: { tx: any }) => {
  const isPositive = tx.amount > 0;
  const getColor = () => {
    if (tx.status === 'pending') return 'text-amber-500 bg-amber-50';
    if (tx.status === 'failed') return 'text-red-500 bg-red-50';
    return isPositive ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50';
  };

  return (
    <div className="bg-white p-4 rounded-2xl border border-neutral-100 shadow-sm flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getColor()}`}>
          {isPositive ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
        </div>
        <div>
          <p className="text-xs font-black uppercase italic">{tx.type.replace('_', ' ')}</p>
          <p className="text-[9px] text-neutral-400 font-bold">{tx.timestamp?.toDate ? format(tx.timestamp.toDate(), 'MMM d') : 'Just now'}</p>
        </div>
      </div>
      <p className={`text-sm font-black italic ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
        {isPositive ? '+' : ''}₹{Math.abs(tx.amount)}
      </p>
    </div>
  );
};

export default Dashboard;
