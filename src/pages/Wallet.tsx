import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Wallet, ArrowUpRight, ArrowDownLeft, CreditCard, QrCode, History, Plus, X, Upload, CheckCircle2, AlertCircle, Loader2, IndianRupee, Gamepad2, Trophy } from 'lucide-react';
import { format } from 'date-fns';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';

const WalletPage: React.FC = () => {
  const { user, userData } = useAuth();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'balance' | 'deposit' | 'withdraw' | 'history'>('balance');
  
  // Deposit State
  const [depositAmount, setDepositAmount] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Withdraw State
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTransactions(data);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshot(reader.result as string);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const verifyScreenshot = async () => {
    if (!screenshot || !user) return;
    
    setIsVerifying(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64Data = screenshot.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: "image/png",
                  data: base64Data
                }
              },
              {
                text: "Extract the Transaction ID (UTR), Amount, and Date from this UPI payment screenshot. Return the data in JSON format with keys: transactionId, amount, date. If the image is not a valid payment screenshot, return an error message in JSON with key 'error'."
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transactionId: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              date: { type: Type.STRING },
              error: { type: Type.STRING }
            }
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      
      if (result.error) {
        throw new Error(result.error);
      }

      if (!result.transactionId || !result.amount) {
        throw new Error("Could not extract transaction details. Please ensure the screenshot is clear.");
      }

      setVerificationResult(result);
      
      // Call backend to finalize deposit
      const idToken = await user.getIdToken();
      const depositResponse = await fetch('/api/wallet/verify-deposit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          userId: user.uid,
          transactionId: result.transactionId,
          amount: result.amount,
          screenshotData: screenshot.substring(0, 1000)
        })
      });

      const depositData = await depositResponse.json();
      if (!depositResponse.ok) {
        throw new Error(depositData.error || 'Verification failed');
      }

      setVerificationResult({ ...result, success: true });
      setScreenshot(null);
      setDepositAmount('');
    } catch (err: any) {
      console.error("Verification error:", err);
      setError(err.message || "Failed to verify screenshot");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !withdrawAmount || !upiId) return;
    
    setIsWithdrawing(true);
    setError(null);
    
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/wallet/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          userId: user.uid,
          amount: Number(withdrawAmount),
          upiId
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Withdrawal failed');
      }

      setSuccessMessage("Withdrawal request submitted successfully!");
      setWithdrawAmount('');
      setUpiId('');
      setTimeout(() => {
        setSuccessMessage(null);
        setActiveTab('balance');
      }, 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsWithdrawing(false);
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <Wallet size={64} className="text-neutral-200 mb-4" />
        <h2 className="text-xl font-bold">Please login to view wallet</h2>
        <p className="text-neutral-500 text-sm mt-2">Manage your deposits, withdrawals and winnings.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight italic uppercase">Clutch Wallet</h1>
        <div className="flex bg-neutral-100 p-1 rounded-xl">
          {(['balance', 'history'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                activeTab === tab ? 'bg-white text-indigo-600 shadow-sm' : 'text-neutral-400'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'balance' && (
        <div className="space-y-6">
          {/* Balance Card */}
          <div className="bg-indigo-600 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-indigo-500/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Wallet size={160} />
            </div>
            <div className="relative z-10">
              <p className="text-[10px] font-black opacity-80 uppercase tracking-[0.2em] mb-2">Available Balance</p>
              <div className="flex items-baseline gap-2 mb-8">
                <span className="text-2xl font-black italic">₹</span>
                <h2 className="text-6xl font-black italic tracking-tighter">{userData?.walletBalance || 0}</h2>
              </div>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setActiveTab('deposit')}
                  className="flex-1 bg-white text-indigo-600 py-4 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-neutral-50 transition-all active:scale-95 shadow-lg shadow-white/10"
                >
                  <Plus size={18} /> Add Money
                </button>
                <button 
                  onClick={() => setActiveTab('withdraw')}
                  className="flex-1 bg-indigo-500/50 backdrop-blur-md text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-indigo-400/50 transition-all active:scale-95 border border-white/10"
                >
                  <ArrowUpRight size={18} /> Withdraw
                </button>
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">Total Winnings</p>
              <p className="text-2xl font-black italic text-green-600">₹{userData?.totalWinnings || 0}</p>
            </div>
            <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm">
              <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2">Matches Played</p>
              <p className="text-2xl font-black italic text-indigo-600">{userData?.matchesPlayed || 0}</p>
            </div>
          </div>

          {/* Recent History Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-widest text-neutral-400">Recent Activity</h2>
              <button onClick={() => setActiveTab('history')} className="text-indigo-600 text-[10px] font-black uppercase tracking-widest">View All</button>
            </div>
            <div className="space-y-3">
              {transactions.slice(0, 3).map((tx) => (
                <TransactionItem key={tx.id} tx={tx} />
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'deposit' && (
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2.5rem] border border-neutral-100 shadow-sm text-center">
            <button onClick={() => setActiveTab('balance')} className="absolute top-4 left-4 p-2 hover:bg-neutral-50 rounded-full transition-colors">
              <X size={20} />
            </button>
            
            <h2 className="text-xl font-black italic uppercase mb-2">Deposit via UPI</h2>
            <p className="text-xs text-neutral-400 font-medium mb-8">Scan the QR code and upload a screenshot</p>

            <div className="max-w-[240px] mx-auto bg-neutral-50 p-6 rounded-3xl mb-8 border border-neutral-100">
              <img 
                src="https://ais-pre-zdzb32p2ji5wtzueej3y6l-20705116556.asia-southeast1.run.app/upi-qr.png" 
                alt="UPI QR Code" 
                className="w-full h-auto rounded-xl shadow-sm"
                onError={(e) => {
                  // Fallback if image not found
                  e.currentTarget.src = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=pratikrajput1240@okaxis%26pn=Pratik%20Parmar";
                }}
              />
              <p className="mt-4 text-[10px] font-black text-neutral-400 uppercase tracking-widest">pratikrajput1240@okaxis</p>
            </div>

            <div className="space-y-4">
              {!screenshot ? (
                <label className="block w-full py-8 border-2 border-dashed border-neutral-200 rounded-3xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group">
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 bg-neutral-50 rounded-2xl flex items-center justify-center text-neutral-400 group-hover:text-indigo-600 group-hover:bg-white transition-all">
                      <Upload size={24} />
                    </div>
                    <p className="text-xs font-black uppercase tracking-widest text-neutral-400 group-hover:text-indigo-600">Upload Screenshot</p>
                  </div>
                </label>
              ) : (
                <div className="space-y-4">
                  <div className="relative aspect-[9/16] max-w-[200px] mx-auto rounded-2xl overflow-hidden border border-neutral-200 shadow-lg">
                    <img src={screenshot} alt="Screenshot" className="w-full h-full object-cover" />
                    <button 
                      onClick={() => setScreenshot(null)}
                      className="absolute top-2 right-2 w-8 h-8 bg-black/50 backdrop-blur-md text-white rounded-full flex items-center justify-center hover:bg-black/70 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  
                  {error && (
                    <div className="p-4 bg-red-50 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold">
                      <AlertCircle size={18} />
                      <p>{error}</p>
                    </div>
                  )}

                  {verificationResult?.success ? (
                    <div className="p-4 bg-green-50 rounded-2xl flex flex-col items-center gap-2 text-green-600">
                      <CheckCircle2 size={32} />
                      <p className="text-sm font-black uppercase tracking-widest">Deposit Successful!</p>
                      <p className="text-xs font-bold">₹{verificationResult.amount} added to wallet</p>
                      <button 
                        onClick={() => {
                          setVerificationResult(null);
                          setActiveTab('balance');
                        }}
                        className="mt-2 text-xs font-black uppercase tracking-widest underline"
                      >
                        Back to Wallet
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={verifyScreenshot}
                      disabled={isVerifying}
                      className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-200 disabled:opacity-50"
                    >
                      {isVerifying ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          Verifying Payment...
                        </>
                      ) : (
                        'Verify & Deposit'
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-8 p-4 bg-amber-50 rounded-2xl text-left">
              <h4 className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-2 flex items-center gap-2">
                <AlertCircle size={12} />
                Important Instructions
              </h4>
              <ul className="text-[10px] text-amber-700 font-medium space-y-1 list-disc pl-4">
                <li>Take a clear screenshot of the payment confirmation.</li>
                <li>Ensure Transaction ID (UTR) and Amount are clearly visible.</li>
                <li>Fake screenshots will lead to permanent account ban.</li>
                <li>Verification usually takes 10-30 seconds.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'withdraw' && (
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2.5rem] border border-neutral-100 shadow-sm">
            <button onClick={() => setActiveTab('balance')} className="absolute top-4 left-4 p-2 hover:bg-neutral-50 rounded-full transition-colors">
              <X size={20} />
            </button>

            <h2 className="text-xl font-black italic uppercase mb-2 text-center">Withdraw Funds</h2>
            <p className="text-xs text-neutral-400 font-medium mb-8 text-center">Transfer winnings to your UPI account</p>

            <form onSubmit={handleWithdraw} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Withdraw Amount (₹)</label>
                <div className="relative">
                  <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                  <input 
                    required
                    type="number" 
                    min="100"
                    placeholder="Min ₹100"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-neutral-50 border border-neutral-100 rounded-2xl text-lg font-black italic focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">Your UPI ID</label>
                <div className="relative">
                  <QrCode className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
                  <input 
                    required
                    type="text" 
                    placeholder="e.g. username@upi"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-neutral-50 border border-neutral-100 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold">
                  <AlertCircle size={18} />
                  <p>{error}</p>
                </div>
              )}

              {successMessage && (
                <div className="p-4 bg-green-50 rounded-2xl flex items-center gap-3 text-green-600 text-xs font-bold">
                  <CheckCircle2 size={18} />
                  <p>{successMessage}</p>
                </div>
              )}

              <button 
                type="submit"
                disabled={isWithdrawing}
                className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-200 disabled:opacity-50"
              >
                {isWithdrawing ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Request Withdrawal'
                )}
              </button>
            </form>

            <div className="mt-8 p-4 bg-neutral-50 rounded-2xl">
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-neutral-400 mb-2">
                <span>Processing Time</span>
                <span className="text-indigo-600">2-4 Hours</span>
              </div>
              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-neutral-400">
                <span>Service Fee</span>
                <span className="text-green-600">₹0 (Free)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white">
              <History size={20} />
            </div>
            <div>
              <h2 className="text-lg font-black italic uppercase">Transaction History</h2>
              <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">All your wallet activity</p>
            </div>
          </div>

          <div className="space-y-3">
            {loading ? (
              [1, 2, 3, 4, 5].map(i => <div key={i} className="h-20 bg-neutral-100 animate-pulse rounded-3xl"></div>)
            ) : transactions.length > 0 ? (
              transactions.map((tx) => (
                <TransactionItem key={tx.id} tx={tx} />
              ))
            ) : (
              <div className="bg-white p-12 rounded-[2.5rem] border border-dashed border-neutral-200 text-center">
                <History size={48} className="text-neutral-200 mx-auto mb-4" />
                <p className="text-neutral-400 text-sm font-bold uppercase tracking-widest">No transactions yet</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const TransactionItem = ({ tx }: { tx: any }) => {
  const isPositive = tx.amount > 0;
  
  const getIcon = () => {
    switch (tx.type) {
      case 'deposit': return <ArrowDownLeft size={20} />;
      case 'withdrawal': return <ArrowUpRight size={20} />;
      case 'entry_fee': return <Gamepad2 size={20} />;
      case 'prize_win': return <Trophy size={20} />;
      default: return <History size={20} />;
    }
  };

  const getColor = () => {
    if (tx.status === 'pending') return 'text-amber-500 bg-amber-50';
    if (tx.status === 'failed') return 'text-red-500 bg-red-50';
    return isPositive ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50';
  };

  return (
    <div className="bg-white p-5 rounded-3xl border border-neutral-100 shadow-sm flex items-center justify-between hover:shadow-md transition-shadow">
      <div className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${getColor()}`}>
          {getIcon()}
        </div>
        <div>
          <p className="text-sm font-black uppercase italic">{tx.type.replace('_', ' ')}</p>
          <p className="text-[10px] text-neutral-400 font-bold">
            {tx.timestamp?.toDate ? format(tx.timestamp.toDate(), 'MMM d, h:mm a') : 'Just now'}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className={`text-lg font-black italic ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
          {isPositive ? '+' : ''}₹{Math.abs(tx.amount)}
        </p>
        {tx.status && (
          <p className={`text-[9px] font-black uppercase tracking-widest ${
            tx.status === 'completed' || tx.status === 'verified' ? 'text-green-500' : 
            tx.status === 'pending' ? 'text-amber-500' : 'text-red-500'
          }`}>
            {tx.status}
          </p>
        )}
      </div>
    </div>
  );
};

export default WalletPage;
