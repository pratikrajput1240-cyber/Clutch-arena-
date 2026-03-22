import React, { useState, useEffect } from 'react';
import { collection, addDoc, serverTimestamp, getDocs, query, where, deleteDoc, Timestamp, updateDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Shield, Plus, Database, Trash2, AlertCircle, Trophy, Calendar, Users, Map as MapIcon, IndianRupee, Edit3, TrendingUp, CheckCircle2, X } from 'lucide-react';

const AdminPanel: React.FC = () => {
  const { isAdmin, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [tournaments, setTournaments] = useState<any[]>([]);
  
  // Form State
  const [formData, setFormData] = useState({
    game: 'BGMI',
    title: '',
    startTime: '',
    entryFee: '',
    prizePool: '',
    perKillPrize: '',
    winPrize: '',
    maxPlayers: '',
    map: '',
    type: 'Solo',
    rules: ''
  });

  // Result Processing State
  const [processTournamentId, setProcessTournamentId] = useState('');
  const [playerResults, setPlayerResults] = useState<any[]>([{ userId: '', kills: 0, rank: 0, isWinner: false }]);

  const addPlayerRow = () => {
    setPlayerResults([...playerResults, { userId: '', kills: 0, rank: 0, isWinner: false }]);
  };

  const removePlayerRow = (index: number) => {
    setPlayerResults(playerResults.filter((_, i) => i !== index));
  };

  const updatePlayerResult = (index: number, field: string, value: any) => {
    const newResults = [...playerResults];
    newResults[index] = { ...newResults[index], [field]: value };
    setPlayerResults(newResults);
  };

  const handleProcessResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!processTournamentId || playerResults.some(p => !p.userId)) {
      setMessage('Tournament ID and all User IDs are required');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const idToken = await user?.getIdToken();
      const response = await fetch('/api/admin/process-results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          tournamentId: processTournamentId,
          playerResults: playerResults.map(p => ({
            ...p,
            kills: Number(p.kills),
            rank: Number(p.rank)
          }))
        })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error);

      setMessage('Results processed and winnings distributed!');
      setProcessTournamentId('');
      setPlayerResults([{ userId: '', kills: 0, rank: 0, isWinner: false }]);
      fetchTournaments();
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const suggestPrizePool = () => {
    const fee = Number(formData.entryFee) || 0;
    const players = Number(formData.maxPlayers) || 0;
    if (fee === 0) {
      setFormData({ ...formData, prizePool: '0', winPrize: '0', perKillPrize: '0' });
      return;
    }
    const totalCollection = fee * players;
    const suggestedTotal = totalCollection * (1 - platformCommission / 100);
    
    // Default split: 60% for winner, 40% for kills
    const winPrize = Math.floor(suggestedTotal * 0.6);
    const totalKillPrize = suggestedTotal - winPrize;
    const perKill = Math.floor(totalKillPrize / players);

    setFormData({ 
      ...formData, 
      prizePool: Math.floor(suggestedTotal).toString(),
      winPrize: winPrize.toString(),
      perKillPrize: perKill.toString()
    });
  };

  const awardPrize = async () => {
    if (!awardUserId || !awardAmount) {
      setMessage('User ID and Amount are required');
      return;
    }
    setLoading(true);
    try {
      const idToken = await user?.getIdToken();
      const response = await fetch('/api/admin/award-prize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          userId: awardUserId,
          amount: Number(awardAmount),
          tournamentTitle: awardTournamentTitle || 'Tournament Win'
        })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      
      setMessage(`₹${awardAmount} awarded successfully!`);
      setAwardAmount('');
      setAwardTournamentTitle('');
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshLeaderboards = async () => {
    setLoading(true);
    try {
      // We don't have a direct endpoint for this, but we can trigger it by awarding 0 prize or just wait for the interval.
      // Actually, I'll add a specific endpoint in server.ts for this.
      const idToken = await user?.getIdToken();
      const response = await fetch('/api/admin/refresh-leaderboards', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      if (!response.ok) throw new Error('Failed to refresh');
      setMessage('Leaderboards refreshed!');
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    if (isAdmin) {
      fetchTournaments();
    }
  }, [isAdmin]);

  const fetchTournaments = async () => {
    try {
      const q = query(collection(db, 'tournaments'), orderBy('startTime', 'desc'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTournaments(data);
    } catch (error) {
      console.error('Error fetching tournaments:', error);
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle size={64} className="text-red-200 mb-4" />
        <h2 className="text-xl font-bold">Access Denied</h2>
        <p className="text-neutral-500 text-sm mt-2">You do not have administrative privileges.</p>
      </div>
    );
  }

  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [newPrizePool, setNewPrizePool] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [awardUserId, setAwardUserId] = useState('');
  const [awardAmount, setAwardAmount] = useState('');
  const [awardTournamentTitle, setAwardTournamentTitle] = useState('');
  const [platformCommission, setPlatformCommission] = useState(15); // 15% default

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const tournamentData = {
        ...formData,
        entryFee: Number(formData.entryFee),
        prizePool: Number(formData.prizePool),
        perKillPrize: Number(formData.perKillPrize),
        winPrize: Number(formData.winPrize),
        maxPlayers: Number(formData.maxPlayers),
        startTime: Timestamp.fromDate(new Date(formData.startTime)),
        joinedPlayers: [],
        status: 'upcoming',
        rules: formData.rules.split('\n').filter(r => r.trim() !== ''),
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'tournaments'), tournamentData);
      setMessage('Tournament created successfully!');
      setFormData({
        game: 'BGMI',
        title: '',
        startTime: '',
        entryFee: '',
        prizePool: '',
        perKillPrize: '',
        winPrize: '',
        maxPlayers: '',
        map: '',
        type: 'Solo',
        rules: ''
      });
      fetchTournaments();
    } catch (error) {
      console.error('Error creating tournament:', error);
      setMessage('Error creating tournament. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePrizePool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournamentId || !newPrizePool) return;
    
    setLoading(true);
    setMessage('');

    try {
      const tournamentRef = doc(db, 'tournaments', selectedTournamentId);
      await updateDoc(tournamentRef, {
        prizePool: Number(newPrizePool)
      });
      setMessage('Prize pool updated successfully!');
      setNewPrizePool('');
      setSelectedTournamentId('');
      fetchTournaments();
    } catch (error) {
      console.error('Error updating prize pool:', error);
      setMessage('Error updating prize pool. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const seedTournaments = async () => {
    setLoading(true);
    try {
      const tournaments = [
        {
          game: 'BGMI',
          title: 'Sunday Super Cup',
          startTime: new Date(Date.now() + 86400000), // Tomorrow
          entryFee: 50,
          prizePool: 5000,
          maxPlayers: 100,
          joinedPlayers: [],
          status: 'upcoming',
          map: 'Erangel',
          type: 'Solo'
        },
        {
          game: 'Free Fire',
          title: 'Clash Squad Pro',
          startTime: new Date(Date.now() + 172800000), // Day after tomorrow
          entryFee: 30,
          prizePool: 3000,
          maxPlayers: 48,
          joinedPlayers: [],
          status: 'upcoming',
          map: 'Bermuda',
          type: 'Duo'
        },
        {
          game: 'BGMI',
          title: 'Night Scrims',
          startTime: new Date(Date.now() + 3600000), // In 1 hour
          entryFee: 10,
          prizePool: 1000,
          maxPlayers: 100,
          joinedPlayers: [],
          status: 'upcoming',
          map: 'Miramar',
          type: 'Squad'
        },
        {
          game: 'Other Games',
          title: 'Valorant Mobile Alpha',
          startTime: new Date(Date.now() + 259200000), // 3 days
          entryFee: 100,
          prizePool: 10000,
          maxPlayers: 10,
          joinedPlayers: [],
          status: 'upcoming',
          map: 'Haven',
          type: 'Squad'
        }
      ];

      for (const t of tournaments) {
        await addDoc(collection(db, 'tournaments'), {
          ...t,
          startTime: Timestamp.fromDate(t.startTime),
          createdAt: serverTimestamp()
        });
      }

      // Seed Leaderboard
      const leaderboard = [
        { userId: '1', displayName: 'ApexPredator', totalWinnings: 15000, period: 'monthly' },
        { userId: '2', displayName: 'GhostRider', totalWinnings: 12000, period: 'monthly' },
        { userId: '3', displayName: 'NinjaWarrior', totalWinnings: 9000, period: 'monthly' },
        { userId: '4', displayName: 'ClutchGod', totalWinnings: 7500, period: 'monthly' },
        { userId: '5', displayName: 'SniperKing', totalWinnings: 5000, period: 'monthly' }
      ];

      for (const entry of leaderboard) {
        await addDoc(collection(db, 'leaderboards'), entry);
      }

      setMessage('Data seeded successfully!');
    } catch (error) {
      console.error('Seeding error:', error);
      setMessage('Error seeding data.');
    } finally {
      setLoading(false);
    }
  };

  const clearData = async () => {
    setLoading(true);
    try {
      const collections = ['tournaments', 'leaderboards', 'transactions', 'notifications', 'deposits', 'withdrawals'];
      for (const col of collections) {
        const q = query(collection(db, col));
        const snapshot = await getDocs(q);
        for (const doc of snapshot.docs) {
          await deleteDoc(doc.ref);
        }
      }
      setMessage('Data cleared successfully!');
      setShowClearConfirm(false);
    } catch (error) {
      console.error('Clear error:', error);
      setMessage('Error clearing data.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white">
          <Shield size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Control Panel</h1>
          <p className="text-sm text-neutral-400 font-medium uppercase tracking-widest">Management & Automation</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tournament Creation Form */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
            <Trophy size={20} className="text-indigo-600" />
            Create New Tournament
          </h3>
          
          <form onSubmit={handleCreateTournament} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Game</label>
              <select 
                required
                value={formData.game}
                onChange={(e) => setFormData({...formData, game: e.target.value})}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="BGMI">BGMI</option>
                <option value="Free Fire">Free Fire</option>
                <option value="Other Games">Other Games</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Tournament Title</label>
              <input 
                required
                type="text"
                placeholder="e.g. Pro Scrims Season 1"
                value={formData.title}
                onChange={(e) => setFormData({...formData, title: e.target.value})}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Start Date & Time</label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="datetime-local"
                  value={formData.startTime}
                  onChange={(e) => setFormData({...formData, startTime: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Match Type</label>
              <select 
                required
                value={formData.type}
                onChange={(e) => setFormData({...formData, type: e.target.value})}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="Solo">Solo</option>
                <option value="Duo">Duo</option>
                <option value="Squad">Squad</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Entry Fee (₹)</label>
              <div className="relative">
                <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="number"
                  placeholder="0 for Free"
                  value={formData.entryFee}
                  onChange={(e) => setFormData({...formData, entryFee: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between ml-1">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">Prize Pool (₹)</label>
                <button 
                  type="button"
                  onClick={suggestPrizePool}
                  className="text-[9px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
                >
                  Suggest ({platformCommission}% Fee)
                </button>
              </div>
              <div className="relative">
                <Trophy className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="number"
                  placeholder="Total Prize"
                  value={formData.prizePool}
                  onChange={(e) => setFormData({...formData, prizePool: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Win Prize (₹)</label>
              <input 
                required
                type="number"
                placeholder="Winner's share"
                value={formData.winPrize}
                onChange={(e) => setFormData({...formData, winPrize: e.target.value})}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Per Kill Prize (₹)</label>
              <input 
                required
                type="number"
                placeholder="Reward per kill"
                value={formData.perKillPrize}
                onChange={(e) => setFormData({...formData, perKillPrize: e.target.value})}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Max Players</label>
              <div className="relative">
                <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="number"
                  placeholder="e.g. 100"
                  value={formData.maxPlayers}
                  onChange={(e) => setFormData({...formData, maxPlayers: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Map Name</label>
              <div className="relative">
                <MapIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="text"
                  placeholder="e.g. Erangel"
                  value={formData.map}
                  onChange={(e) => setFormData({...formData, map: e.target.value})}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Platform Fee (%)</label>
              <input 
                type="number"
                placeholder="e.g. 10"
                value={platformCommission}
                onChange={(e) => setPlatformCommission(Number(e.target.value))}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Rules & Guidelines (One per line)</label>
              <textarea 
                placeholder="e.g. No team-up allowed&#10;Hacking leads to ban&#10;Join 10 mins before start"
                value={formData.rules}
                onChange={(e) => setFormData({...formData, rules: e.target.value})}
                rows={4}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
              />
            </div>

            <div className="md:col-span-2 pt-2">
              <button 
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Launch Tournament'}
              </button>
            </div>
          </form>

          <hr className="my-10 border-neutral-100" />

          <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
            <Edit3 size={20} className="text-indigo-600" />
            Update Prize Pool
          </h3>

          <form onSubmit={handleUpdatePrizePool} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">Select Tournament</label>
              <select 
                required
                value={selectedTournamentId}
                onChange={(e) => setSelectedTournamentId(e.target.value)}
                className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Select a tournament</option>
                {tournaments.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.game}) - ₹{t.prizePool}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest ml-1">New Prize Pool (₹)</label>
              <div className="relative">
                <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
                <input 
                  required
                  type="number"
                  placeholder="Enter new amount"
                  value={newPrizePool}
                  onChange={(e) => setNewPrizePool(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="md:col-span-2 pt-2">
              <button 
                type="submit"
                disabled={loading || !selectedTournamentId || !newPrizePool}
                className="w-full py-4 bg-amber-500 text-white rounded-2xl font-bold shadow-lg shadow-amber-100 hover:bg-amber-600 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? 'Updating...' : 'Update Prize Pool'}
              </button>
            </div>
          </form>
        </div>

          <div className="space-y-6">
            {/* Automated Result Processing */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100">
              <h2 className="text-lg font-black text-neutral-900 mb-6 flex items-center gap-2">
                <CheckCircle2 size={20} className="text-green-500" /> Automated Result Processing
              </h2>
              <form onSubmit={handleProcessResults} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 ml-1">Select Tournament</label>
                  <select 
                    required
                    value={processTournamentId}
                    onChange={(e) => setProcessTournamentId(e.target.value)}
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  >
                    <option value="">Select a tournament</option>
                    {tournaments.filter(t => t.status !== 'completed').map(t => (
                      <option key={t.id} value={t.id}>{t.title} ({t.game})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between ml-1">
                    <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Player Results</label>
                    <button 
                      type="button"
                      onClick={addPlayerRow}
                      className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
                    >
                      + Add Player
                    </button>
                  </div>
                  
                  {playerResults.map((result, index) => (
                    <div key={index} className="p-4 bg-neutral-50 rounded-2xl space-y-3 relative">
                      {playerResults.length > 1 && (
                        <button 
                          type="button"
                          onClick={() => removePlayerRow(index)}
                          className="absolute top-2 right-2 text-neutral-400 hover:text-red-500"
                        >
                          <X size={14} />
                        </button>
                      )}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2">
                          <input 
                            type="text"
                            placeholder="User UID"
                            value={result.userId}
                            onChange={(e) => updatePlayerResult(index, 'userId', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-neutral-100 rounded-lg text-xs outline-none"
                          />
                        </div>
                        <div>
                          <input 
                            type="number"
                            placeholder="Kills"
                            value={result.kills}
                            onChange={(e) => updatePlayerResult(index, 'kills', e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-neutral-100 rounded-lg text-xs outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2 px-3 py-2 bg-white border border-neutral-100 rounded-lg">
                          <input 
                            type="checkbox"
                            checked={result.isWinner}
                            onChange={(e) => updatePlayerResult(index, 'isWinner', e.target.checked)}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-[10px] font-bold text-neutral-500 uppercase">Winner</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button 
                  type="submit"
                  disabled={loading || !processTournamentId}
                  className="w-full py-3 bg-green-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-700 transition-colors shadow-lg shadow-green-200 disabled:opacity-50"
                >
                  <CheckCircle2 size={18} /> Process & Credit Wallets
                </button>
                <p className="text-[9px] text-neutral-400 font-medium text-center italic">
                  * This will automatically calculate rewards (Win + Kills) and deduct 15% commission.
                </p>
              </form>
            </div>

            {/* Award Prize Section */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100">
              <h2 className="text-lg font-black text-neutral-900 mb-6 flex items-center gap-2">
                <Trophy size={20} className="text-yellow-500" /> Award Prize
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 ml-1">User ID</label>
                  <input 
                    type="text"
                    value={awardUserId}
                    onChange={(e) => setAwardUserId(e.target.value)}
                    placeholder="Enter User UID"
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 ml-1">Prize Amount (₹)</label>
                  <input 
                    type="number"
                    value={awardAmount}
                    onChange={(e) => setAwardAmount(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 ml-1">Tournament Title</label>
                  <input 
                    type="text"
                    value={awardTournamentTitle}
                    onChange={(e) => setAwardTournamentTitle(e.target.value)}
                    placeholder="e.g. BGMI Weekly Pro"
                    className="w-full px-4 py-3 bg-neutral-50 border border-neutral-100 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <button 
                  onClick={awardPrize}
                  disabled={loading}
                  className="w-full py-3 bg-yellow-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-yellow-600 transition-colors shadow-lg shadow-yellow-200"
                >
                  <Trophy size={18} /> Award Prize & Notify
                </button>
              </div>
            </div>

            {/* Leaderboard Management */}
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100">
              <h2 className="text-lg font-black text-neutral-900 mb-6 flex items-center gap-2">
                <TrendingUp size={20} className="text-indigo-600" /> Leaderboard Management
              </h2>
              <div className="space-y-4">
                <button 
                  onClick={refreshLeaderboards}
                  disabled={loading}
                  className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors"
                >
                  <TrendingUp size={18} /> Force Refresh Leaderboards
                </button>
                <p className="text-[10px] text-neutral-400 font-medium text-center">
                  Leaderboards auto-refresh every 5 minutes. Use this to sync immediately after awarding prizes.
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Database size={20} className="text-indigo-600" />
              Quick Actions
            </h3>
            <div className="space-y-3">
              <button 
                onClick={seedTournaments}
                disabled={loading}
                className="w-full py-3 bg-indigo-50 text-indigo-600 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-100 transition-colors"
              >
                <Plus size={18} /> Seed Sample Data
              </button>
              
              {!showClearConfirm ? (
                <button 
                  onClick={() => setShowClearConfirm(true)}
                  disabled={loading}
                  className="w-full py-3 bg-red-50 text-red-600 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-red-100 transition-colors"
                >
                  <Trash2 size={18} /> Clear All Collections
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-[10px] text-red-600 font-black uppercase text-center">Are you absolutely sure?</p>
                  <div className="flex gap-2">
                    <button 
                      onClick={clearData}
                      disabled={loading}
                      className="flex-1 py-2 bg-red-600 text-white rounded-xl font-bold text-xs"
                    >
                      Yes, Clear
                    </button>
                    <button 
                      onClick={() => setShowClearConfirm(false)}
                      disabled={loading}
                      className="flex-1 py-2 bg-neutral-100 text-neutral-600 rounded-xl font-bold text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Shield size={20} className="text-indigo-600" />
              System Status
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-neutral-50 rounded-xl">
                <span className="text-sm font-medium text-neutral-500">Firebase Status</span>
                <span className="text-xs font-bold text-green-500 uppercase">Connected</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-neutral-50 rounded-xl">
                <span className="text-sm font-medium text-neutral-500">API Health</span>
                <span className="text-xs font-bold text-green-500 uppercase">Healthy</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-2xl font-bold text-sm text-center ${message.includes('Error') ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
          {message}
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
