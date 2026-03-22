import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Trophy, Wallet, User, Bell, LogOut, Menu, X, Shield, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth, db } from '../firebase';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, where, onSnapshot, orderBy, limit, updateDoc, doc } from 'firebase/firestore';
import { requestNotificationPermission, onMessageListener } from '../services/NotificationService';
import { format } from 'date-fns';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, userData, token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isNotifOpen, setIsNotifOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<any[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
    if (user && token) {
      // Register for FCM
      requestNotificationPermission(user.uid, token);

      // Listen for foreground messages
      onMessageListener().then((payload: any) => {
        console.log('Foreground notification:', payload);
        // You could show a toast here
      });

      // Subscribe to in-app notifications
      const q = query(
        collection(db, 'notifications'),
        where('userId', '==', user.uid),
        orderBy('timestamp', 'desc'),
        limit(20)
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        setNotifications(data);
        setUnreadCount(data.filter((n: any) => !n.read).length);
      });

      return () => unsubscribe();
    }
  }, [user, token]);

  const markAsRead = async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const unread = notifications.filter(n => !n.read);
      for (const n of unread) {
        await updateDoc(doc(db, 'notifications', n.id), { read: true });
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const navItems = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Tournaments', path: '/tournaments', icon: Trophy },
    { name: 'Wallet', path: '/wallet', icon: Wallet },
    { name: 'Leaderboard', path: '/leaderboard', icon: Trophy },
    { name: 'Dashboard', path: '/dashboard', icon: User },
  ];

  const { isAdmin } = useAuth();
  if (isAdmin) {
    navItems.push({ name: 'Admin', path: '/admin', icon: Shield });
  }

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-neutral-100 shadow-sm px-4 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold">C</div>
          <span className="text-xl font-bold tracking-tight text-neutral-900">Clutch Arena</span>
        </Link>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <div className="relative">
                <button 
                  onClick={() => setIsNotifOpen(!isNotifOpen)}
                  className="relative p-2 text-neutral-500 hover:bg-neutral-50 rounded-full transition-colors"
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-500 text-white text-[8px] font-black flex items-center justify-center rounded-full border-2 border-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {isNotifOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsNotifOpen(false)}
                      ></div>
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-neutral-100 z-50 overflow-hidden"
                      >
                        <div className="p-4 border-b border-neutral-50 flex items-center justify-between">
                          <h3 className="text-xs font-black uppercase tracking-widest">Notifications</h3>
                          {unreadCount > 0 && (
                            <button 
                              onClick={markAllAsRead}
                              className="text-[10px] text-indigo-600 font-black uppercase tracking-widest hover:underline"
                            >
                              Mark all as read
                            </button>
                          )}
                        </div>
                        <div className="max-h-96 overflow-y-auto no-scrollbar">
                          {notifications.length > 0 ? (
                            notifications.map((notif) => (
                              <div 
                                key={notif.id}
                                onClick={() => markAsRead(notif.id)}
                                className={`p-4 border-b border-neutral-50 last:border-0 transition-colors cursor-pointer hover:bg-neutral-50 ${!notif.read ? 'bg-indigo-50/30' : ''}`}
                              >
                                <div className="flex justify-between gap-2 mb-1">
                                  <p className={`text-xs font-black uppercase italic ${!notif.read ? 'text-indigo-600' : 'text-neutral-900'}`}>{notif.title}</p>
                                  <span className="text-[9px] text-neutral-400 font-bold whitespace-nowrap">
                                    {notif.timestamp?.toDate ? format(notif.timestamp.toDate(), 'h:mm a') : 'Now'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-neutral-500 font-medium leading-relaxed">{notif.message}</p>
                                {!notif.read && (
                                  <div className="mt-2 flex items-center gap-1 text-[9px] text-indigo-600 font-black uppercase tracking-widest">
                                    <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>
                                    New
                                  </div>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="p-12 text-center">
                              <Bell size={32} className="text-neutral-100 mx-auto mb-3" />
                              <p className="text-[10px] text-neutral-400 font-black uppercase tracking-widest">No notifications yet</p>
                            </div>
                          )}
                        </div>
                        <div className="p-3 bg-neutral-50 text-center">
                          <button className="text-[10px] text-neutral-400 font-black uppercase tracking-widest hover:text-indigo-600 transition-colors">
                            View all notifications
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              <div className="hidden md:flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-full">
                <Wallet size={16} className="text-indigo-600" />
                <span className="text-sm font-semibold text-indigo-700">₹{userData?.walletBalance || 0}</span>
              </div>
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 text-neutral-500 hover:bg-neutral-50 rounded-full"
              >
                {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </>
          ) : (
            <Link to="/dashboard" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors">
              Login
            </Link>
          )}
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-white pt-20 px-6 md:hidden"
          >
            <nav className="flex flex-col gap-6">
              {navItems.map((item) => (
                <Link 
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMenuOpen(false)}
                  className={`flex items-center gap-4 text-lg font-medium ${location.pathname === item.path ? 'text-indigo-600' : 'text-neutral-600'}`}
                >
                  <item.icon size={24} />
                  {item.name}
                </Link>
              ))}
              <button 
                onClick={handleLogout}
                className="flex items-center gap-4 text-lg font-medium text-red-600 pt-6 border-t border-neutral-100"
              >
                <LogOut size={24} />
                Logout
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-6 pb-24 md:pb-6">
        {children}
      </main>

      {/* Bottom Navigation (Mobile) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-neutral-100 px-6 py-3 flex items-center justify-between md:hidden">
        {navItems.map((item) => (
          <Link 
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center gap-1 ${location.pathname === item.path ? 'text-indigo-600' : 'text-neutral-400'}`}
          >
            <item.icon size={20} />
            <span className="text-[10px] font-medium">{item.name}</span>
          </Link>
        ))}
      </nav>

      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex fixed left-0 top-16 bottom-0 w-64 bg-white border-r border-neutral-100 flex-col py-6 px-4">
        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map((item) => (
            <Link 
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${location.pathname === item.path ? 'bg-indigo-50 text-indigo-600 font-semibold' : 'text-neutral-500 hover:bg-neutral-50'}`}
            >
              <item.icon size={20} />
              {item.name}
            </Link>
          ))}
        </nav>
        {user && (
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 text-neutral-500 hover:bg-red-50 hover:text-red-600 rounded-xl transition-all"
          >
            <LogOut size={20} />
            Logout
          </button>
        )}
      </aside>

      {/* Adjust main content for desktop sidebar */}
      <style>{`
        @media (min-width: 768px) {
          main { margin-left: 16rem; }
        }
      `}</style>
    </div>
  );
};

export default Layout;
