'use client';
import { useState, useEffect, useMemo } from 'react';
import { User } from 'firebase/auth';
import { useAuth, useFirestore, useCollection, useDoc } from '@/firebase';
import { Branch, Admin } from '@/lib/types';
import { collection, query, where, doc } from 'firebase/firestore';

interface UseUserResult {
  user: User | null;
  roles: string[];
  branch: Branch | null;
  loading: boolean;
}

export const useUser = (): UseUserResult => {
  const auth = useAuth();
  const db = useFirestore();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // 1. Listen for auth state changes
  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [auth]);

  // 2. Check if the user is an admin by checking for a doc in /admins/{uid}
  const adminDocRef = useMemo(() => {
    if (!db || !user) return null;
    return doc(db, 'admins', user.uid);
  }, [db, user]);

  const { data: adminData, loading: adminLoading } = useDoc<Admin>(adminDocRef);
  const isAdmin = useMemo(() => !!adminData && adminData.isAdmin, [adminData]);

  // 3. If not an admin, check if they are a branch user
  const branchesQuery = useMemo(() => {
    // This part of the logic might not be used if only admins can log in,
    // but we keep it for potential future use.
    if (!db || !user || isAdmin || adminLoading) return null;
    return query(collection(db, 'branches'), where('uid', '==', user.uid));
  }, [db, user, isAdmin, adminLoading]);

  const { data: branches, loading: branchLoading } = useCollection<Branch>(branchesQuery);
  const branch = useMemo(() => (branches && branches.length > 0 ? branches[0] : null), [branches]);

  // 4. Determine roles based on the checks
  const roles = useMemo(() => {
    if (!user) return [];
    if (isAdmin) {
      return ['admin'];
    }
    if (branch) {
      return ['branch'];
    }
    return [];
  }, [user, isAdmin, branch]);

  // 5. Determine the final loading state. Loading is true until auth is resolved AND role is determined.
  const isRoleLoading = user ? (adminLoading || (!isAdmin && branchLoading)) : false;
  const loading = authLoading || isRoleLoading;
  
  return { user, roles, branch, loading };
};
