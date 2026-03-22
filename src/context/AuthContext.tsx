import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User, getIdToken } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';

interface AuthContextType {
  user: User | null;
  userData: any | null;
  token: string | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  userData: null,
  token: null,
  loading: true,
  isAdmin: false,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<any | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Get JWT Token for session management
        const idToken = await getIdToken(user);
        setToken(idToken);

        // Listen to user data changes in real-time
        const userDocRef = doc(db, 'users', user.uid);
        const unsubUser = onSnapshot(userDocRef, async (snapshot) => {
          if (snapshot.exists()) {
            setUserData(snapshot.data());
          } else {
            // Create user profile if it doesn't exist
            const newUserData = {
              uid: user.uid,
              displayName: user.displayName || (user.phoneNumber ? `Player ${user.phoneNumber.slice(-4)}` : 'Arena Player'),
              email: user.email || null,
              phoneNumber: user.phoneNumber || null,
              photoURL: user.photoURL || null,
              walletBalance: 0,
              role: 'user',
              referralCode: `CLUTCH${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
              createdAt: serverTimestamp()
            };
            await setDoc(userDocRef, newUserData);
            // The snapshot listener will trigger again with the new data
          }
        });
        setLoading(false);
        return () => unsubUser();
      } else {
        setUserData(null);
        setToken(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const isAdmin = userData?.role === 'admin' || user?.email === 'pratikrajput1240@gmail.com';

  return (
    <AuthContext.Provider value={{ user, userData, token, loading, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};
