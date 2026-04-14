'use client';
import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { useAuth, useFirestore } from '@/firebase';
import { doc, getDoc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { Admin } from '@/lib/types';

interface UseUserResult {
  user: User | null;
  admin: Admin | null;
  loading: boolean;
}

export const useUser = (): UseUserResult => {
  const auth = useAuth();
  const db = useFirestore();
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth || !db) {
      setLoading(false);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setLoading(true);
        try {
          const adminDocRef = doc(db, 'admins', user.uid);
          const adminDocSnap = await getDoc(adminDocRef);
          
          if (adminDocSnap.exists()) {
            const adminData = { id: adminDocSnap.id, ...adminDocSnap.data() } as Admin;
            
            if (adminData.active === false) {
              setAdmin(null);
              setUser(null);
              await auth.signOut();
            } else {
              setAdmin(adminData);
              setUser(user);
            }
          } else {
            // Bootstrap master admin if they log in and don't have a doc
            if (user.email === 'healthboygym@healthboygym.com') {
              try {
                const newAdminData = {
                    name: user.displayName || 'Master Admin',
                    email: user.email!,
                    isAdmin: true,
                    role: 'master' as const,
                    active: true,
                    createdBy: user.uid, // Self-created
                    createdAt: serverTimestamp(),
                };
                await setDoc(adminDocRef, newAdminData);

                const adminForState: Admin = {
                  id: user.uid,
                  name: newAdminData.name,
                  email: newAdminData.email,
                  isAdmin: newAdminData.isAdmin,
                  role: newAdminData.role,
                  active: newAdminData.active,
                  createdBy: newAdminData.createdBy,
                  createdAt: new Date().toISOString()
                };
                setAdmin(adminForState);
                setUser(user);
              } catch (e) {
                console.error("Failed to bootstrap master admin:", e);
                setAdmin(null);
                setUser(user);
              }
            } else {
              setAdmin(null);
              setUser(user); 
            }
          }
        } catch (error) {
          console.error("Error checking admin status:", error);
          setAdmin(null);
          setUser(user);
        } finally {
          setLoading(false);
        }
      } else {
        setUser(null);
        setAdmin(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [auth, db]);

  return { user, admin, loading };
};
