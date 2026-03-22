import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { auth, googleProvider, facebookProvider, appleProvider, db } from '../firebase';
import { 
  signInWithPopup, 
  signOut, 
  RecaptchaVerifier, 
  signInWithPhoneNumber, 
  ConfirmationResult 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { 
  User, Mail, Shield, Settings, LogOut, Share2, HelpCircle, 
  ChevronRight, Gamepad2, Phone, Apple, Facebook, ArrowLeft,
  CheckCircle2, AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { useNavigate } from 'react-router-dom';

const Profile: React.FC = () => {
  const { user, userData, loading } = useAuth();
  const navigate = useNavigate();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'initial' | 'phone' | 'otp'>('initial');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(0);

  useEffect(() => {
    if (user && !loading) {
      navigate('/dashboard');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    let interval: any;
    if (timer > 0) {
      interval = setInterval(() => setTimer(t => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const setupRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
        callback: () => {
          console.log('Recaptcha resolved');
        }
      });
    }
  };

  const handleSocialLogin = async (provider: any) => {
    setIsLoggingIn(true);
    setError('');
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to login');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      setError('Please enter a valid phone number');
      return;
    }

    setIsLoggingIn(true);
    setError('');
    setupRecaptcha();

    try {
      const appVerifier = (window as any).recaptchaVerifier;
      const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;
      const result = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(result);
      setLoginMethod('otp');
      setTimer(60);
    } catch (err: any) {
      console.error('OTP error:', err);
      setError(err.message || 'Failed to send OTP');
      if ((window as any).recaptchaVerifier) {
        (window as any).recaptchaVerifier.clear();
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setIsLoggingIn(true);
    setError('');

    try {
      if (confirmationResult) {
        await confirmationResult.confirm(otp);
      }
    } catch (err: any) {
      console.error('Verify error:', err);
      setError('Invalid OTP. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setLoginMethod('initial');
    setPhoneNumber('');
    setOtp('');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] px-6 py-12">
        <div id="recaptcha-container"></div>
        
        <AnimatePresence mode="wait">
          {loginMethod === 'initial' && (
            <motion.div 
              key="initial"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-sm space-y-8"
            >
              <div className="text-center">
                <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white mx-auto mb-6 shadow-xl shadow-indigo-200">
                  <Shield size={40} />
                </div>
                <h1 className="text-3xl font-black tracking-tight mb-2 uppercase italic">Clutch Arena</h1>
                <p className="text-neutral-500 text-sm">Join the ultimate gaming community and win real prizes.</p>
              </div>

              <div className="space-y-3">
                <button 
                  onClick={() => setLoginMethod('phone')}
                  className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95"
                >
                  <Phone size={20} /> Continue with Phone
                </button>

                <div className="relative py-4">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-neutral-100"></div></div>
                  <div className="relative flex justify-center text-xs uppercase"><span className="bg-neutral-50 px-2 text-neutral-400 font-bold tracking-widest">Or continue with</span></div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <button 
                    onClick={() => handleSocialLogin(googleProvider)}
                    className="p-4 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center hover:bg-neutral-50 transition-all shadow-sm"
                  >
                    <img src="https://www.google.com/favicon.ico" alt="Google" className="w-6 h-6" />
                  </button>
                  <button 
                    onClick={() => handleSocialLogin(facebookProvider)}
                    className="p-4 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center hover:bg-neutral-50 transition-all shadow-sm text-blue-600"
                  >
                    <Facebook size={24} fill="currentColor" />
                  </button>
                  <button 
                    onClick={() => handleSocialLogin(appleProvider)}
                    className="p-4 bg-white border border-neutral-100 rounded-2xl flex items-center justify-center hover:bg-neutral-50 transition-all shadow-sm"
                  >
                    <Apple size={24} fill="currentColor" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {loginMethod === 'phone' && (
            <motion.div 
              key="phone"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-sm space-y-6"
            >
              <button onClick={() => setLoginMethod('initial')} className="p-2 text-neutral-400 hover:text-neutral-600">
                <ArrowLeft size={24} />
              </button>
              <div>
                <h2 className="text-2xl font-black mb-2">Enter Mobile Number</h2>
                <p className="text-neutral-500 text-sm">We'll send a 6-digit OTP to verify your number.</p>
              </div>

              <div className="space-y-4">
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-neutral-400">+91</span>
                  <input 
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="00000 00000"
                    className="w-full pl-14 pr-4 py-4 bg-white border border-neutral-100 rounded-2xl text-lg font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-sm"
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-red-500 text-xs font-bold bg-red-50 p-3 rounded-xl">
                    <AlertCircle size={14} /> {error}
                  </div>
                )}

                <button 
                  onClick={handleSendOtp}
                  disabled={isLoggingIn || phoneNumber.length < 10}
                  className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? 'Sending...' : 'Get OTP'}
                </button>
              </div>
            </motion.div>
          )}

          {loginMethod === 'otp' && (
            <motion.div 
              key="otp"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-sm space-y-6"
            >
              <button onClick={() => setLoginMethod('phone')} className="p-2 text-neutral-400 hover:text-neutral-600">
                <ArrowLeft size={24} />
              </button>
              <div>
                <h2 className="text-2xl font-black mb-2">Verify OTP</h2>
                <p className="text-neutral-500 text-sm">Sent to +91 {phoneNumber}</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="tel"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="0 0 0 0 0 0"
                  className="w-full px-4 py-4 bg-white border border-neutral-100 rounded-2xl text-center text-2xl font-black tracking-[1em] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-sm"
                />

                {error && (
                  <div className="flex items-center gap-2 text-red-500 text-xs font-bold bg-red-50 p-3 rounded-xl">
                    <AlertCircle size={14} /> {error}
                  </div>
                )}

                <button 
                  onClick={handleVerifyOtp}
                  disabled={isLoggingIn || otp.length < 6}
                  className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50"
                >
                  {isLoggingIn ? 'Verifying...' : 'Verify & Login'}
                </button>

                <div className="text-center">
                  {timer > 0 ? (
                    <p className="text-xs text-neutral-400 font-bold">Resend OTP in {timer}s</p>
                  ) : (
                    <button onClick={handleSendOtp} className="text-xs text-indigo-600 font-bold hover:underline">Resend OTP</button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const menuItems = [
    { name: 'My Tournaments', icon: Gamepad2, color: 'text-blue-500', bg: 'bg-blue-50', path: '/tournaments' },
    { name: 'Refer & Earn', icon: Share2, color: 'text-green-500', bg: 'bg-green-50', path: '/referral' },
    { name: 'Account Settings', icon: Settings, color: 'text-neutral-500', bg: 'bg-neutral-50', path: '#' },
    { name: 'Help & Support', icon: HelpCircle, color: 'text-amber-500', bg: 'bg-amber-50', path: '#' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-neutral-100 shadow-sm flex flex-col items-center text-center">
        <div className="relative mb-4">
          <div className="w-24 h-24 rounded-full border-4 border-indigo-50 overflow-hidden shadow-lg">
            <img 
              src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName || user.phoneNumber}`} 
              alt={user.displayName || 'User'} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="absolute bottom-0 right-0 w-8 h-8 bg-indigo-600 rounded-full border-4 border-white flex items-center justify-center text-white">
            <Shield size={14} />
          </div>
        </div>
        <h2 className="text-xl font-bold">{user.displayName || 'Arena Player'}</h2>
        <p className="text-sm text-neutral-400 font-medium flex items-center gap-1">
          {user.email ? <><Mail size={14} /> {user.email}</> : <><Phone size={14} /> {user.phoneNumber}</>}
        </p>
        
        <div className="grid grid-cols-2 gap-4 w-full mt-6">
          <div className="bg-neutral-50 p-3 rounded-2xl">
            <p className="text-[10px] text-neutral-400 font-bold uppercase">Wallet</p>
            <p className="text-lg font-black text-indigo-600">₹{userData?.walletBalance || 0}</p>
          </div>
          <div className="bg-neutral-50 p-3 rounded-2xl">
            <p className="text-[10px] text-neutral-400 font-bold uppercase">Rank</p>
            <p className="text-lg font-black text-amber-600">#452</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-neutral-100 shadow-sm overflow-hidden divide-y divide-neutral-50">
        {menuItems.map((item) => (
          <button 
            key={item.name} 
            onClick={() => item.path !== '#' && navigate(item.path)}
            className="w-full p-4 flex items-center justify-between hover:bg-neutral-50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 ${item.bg} ${item.color} rounded-xl flex items-center justify-center`}>
                <item.icon size={20} />
              </div>
              <span className="text-sm font-bold">{item.name}</span>
            </div>
            <ChevronRight size={18} className="text-neutral-300" />
          </button>
        ))}
      </div>

      <div 
        onClick={() => navigate('/referral')}
        className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100 flex flex-col items-center text-center cursor-pointer hover:bg-indigo-100 transition-colors"
      >
        <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest mb-2">Your Referral Code</p>
        <div className="bg-white px-6 py-3 rounded-2xl border-2 border-dashed border-indigo-200 text-xl font-black text-indigo-700 tracking-widest mb-4">
          {userData?.referralCode || 'CLUTCH123'}
        </div>
        <p className="text-[10px] text-indigo-400 font-medium max-w-xs">Share this code with your friends and get ₹20 for every successful referral.</p>
      </div>

      <button 
        onClick={handleLogout}
        className="w-full py-4 text-red-600 font-bold flex items-center justify-center gap-2 hover:bg-red-50 rounded-2xl transition-colors"
      >
        <LogOut size={20} /> Logout
      </button>
    </div>
  );
};

export default Profile;
