import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { Share2, Users, IndianRupee, Copy, CheckCircle2, AlertCircle, ChevronRight, Gift, Trophy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const Referral: React.FC = () => {
  const { user, userData, token } = useAuth();
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [fetchingReferrals, setFetchingReferrals] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchReferrals = async () => {
      if (!user) return;
      try {
        const q = query(
          collection(db, 'referrals'),
          where('referrerId', '==', user.uid),
          orderBy('timestamp', 'desc'),
          limit(10)
        );
        const snapshot = await getDocs(q);
        const referralData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setReferrals(referralData);
      } catch (error) {
        console.error('Error fetching referrals:', error);
      } finally {
        setFetchingReferrals(false);
      }
    };

    fetchReferrals();
  }, [user]);

  const handleApplyCode = async () => {
    if (!referralCode.trim()) return;
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch('/api/referral/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user?.uid,
          referralCode: referralCode.trim().toUpperCase()
        })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage({ type: 'success', text: data.message });
        setReferralCode('');
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to apply code' });
      }
    } catch (error) {
      console.error('Referral error:', error);
      setMessage({ type: 'error', text: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (userData?.referralCode) {
      navigator.clipboard.writeText(userData.referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareReferral = () => {
    if (navigator.share && userData?.referralCode) {
      navigator.share({
        title: 'Join Clutch Arena',
        text: `Join Clutch Arena and win real prizes! Use my referral code: ${userData.referralCode}`,
        url: window.location.origin
      }).catch(console.error);
    } else {
      copyToClipboard();
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header Card */}
      <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-indigo-100 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
        <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-indigo-400/20 rounded-full blur-3xl"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-2 bg-white/20 w-fit px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-4">
            <Gift size={12} />
            Refer & Earn
          </div>
          <h1 className="text-3xl font-black uppercase italic leading-tight mb-2">Invite Friends,<br />Earn Rewards</h1>
          <p className="text-indigo-100 text-xs font-bold uppercase tracking-widest">Get ₹20 for every friend who joins</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
          <div className="w-10 h-10 bg-green-50 text-green-600 rounded-xl flex items-center justify-center mb-3">
            <IndianRupee size={20} />
          </div>
          <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Total Earnings</p>
          <p className="text-2xl font-black text-neutral-900">₹{userData?.referralEarnings || 0}</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
          <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-3">
            <Users size={20} />
          </div>
          <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">Total Referrals</p>
          <p className="text-2xl font-black text-neutral-900">{referrals.length}</p>
        </div>
      </div>

      {/* Share Code Section */}
      <div className="bg-white p-8 rounded-[2.5rem] border border-neutral-100 shadow-sm text-center">
        <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest mb-4">Your Unique Code</p>
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="bg-neutral-50 px-8 py-4 rounded-2xl border-2 border-dashed border-neutral-200 text-2xl font-black text-indigo-600 tracking-[0.2em]">
            {userData?.referralCode || 'LOADING...'}
          </div>
          <button 
            onClick={copyToClipboard}
            className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${copied ? 'bg-green-500 text-white' : 'bg-neutral-900 text-white hover:bg-neutral-800'}`}
          >
            {copied ? <CheckCircle2 size={24} /> : <Copy size={24} />}
          </button>
        </div>
        <button 
          onClick={shareReferral}
          className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95"
        >
          <Share2 size={18} /> Share with Friends
        </button>
      </div>

      {/* Apply Code Section */}
      {!userData?.referredBy && (
        <div className="bg-neutral-900 p-8 rounded-[2.5rem] text-white shadow-xl">
          <h3 className="text-lg font-black uppercase italic mb-2">Have a Referral Code?</h3>
          <p className="text-neutral-400 text-xs font-bold uppercase tracking-widest mb-6">Enter it below to support your friend</p>
          
          <div className="space-y-4">
            <div className="relative">
              <Trophy className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" size={18} />
              <input 
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE"
                className="w-full pl-12 pr-4 py-4 bg-white/10 border border-white/10 rounded-2xl text-sm font-black tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
            </div>

            {message && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex items-center gap-2 p-4 rounded-2xl text-xs font-bold ${message.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}
              >
                {message.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                {message.text}
              </motion.div>
            )}

            <button 
              onClick={handleApplyCode}
              disabled={loading || !referralCode.trim()}
              className="w-full py-4 bg-white text-neutral-900 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-neutral-100 transition-all disabled:opacity-50"
            >
              {loading ? 'Applying...' : 'Apply Code'}
            </button>
          </div>
        </div>
      )}

      {/* Referral History */}
      <div className="bg-white rounded-[2.5rem] border border-neutral-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-neutral-50 flex items-center justify-between">
          <h3 className="font-black uppercase italic">Recent Referrals</h3>
          <div className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
            History
          </div>
        </div>
        
        <div className="divide-y divide-neutral-50">
          {fetchingReferrals ? (
            <div className="p-8 text-center">
              <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
            </div>
          ) : referrals.length > 0 ? (
            referrals.map((ref) => (
              <div key={ref.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-neutral-50 rounded-xl flex items-center justify-center text-neutral-400">
                    <Users size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-neutral-900">{ref.referredName}</p>
                    <p className="text-[10px] text-neutral-400 font-bold uppercase">Successful Join</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-green-600">+₹{ref.rewardAmount}</p>
                  <p className="text-[10px] text-neutral-400 font-bold uppercase">Bonus</p>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center">
              <Users size={40} className="text-neutral-100 mx-auto mb-4" />
              <p className="text-sm font-bold text-neutral-400">No referrals yet.</p>
              <p className="text-[10px] text-neutral-300 uppercase tracking-widest mt-1">Start sharing your code!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Referral;
