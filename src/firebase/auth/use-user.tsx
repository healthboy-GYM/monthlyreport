'use client';
import { useState, useEffect, useMemo } from 'react';
import { User } from 'firebase/auth';
import { useAuth, useFirestore, useCollection } from '@/firebase';
import { Branch } from '@/lib/types';
import { collection, query, where } from 'firebase/firestore';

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

  const isAdminByEmail = useMemo(() => {
    if (!user) return false;
    return (user.email || '').toLowerCase() === 'healthboy100@gmail.com';
  }, [user]);

  // Only query for branches if the user is not an admin
  const branchesQuery = useMemo(() => {
    if (!db || !user || isAdminByEmail) return null;
    return query(collection(db, 'branches'), where('uid', '==', user.uid));
  }, [db, user, isAdminByEmail]);

  const { data: branches, loading: branchLoading } = useCollection<Branch>(branchesQuery);

  const branch = useMemo(() => (branches && branches.length > 0 ? branches[0] : null), [branches]);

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

  const roles = useMemo(() => {
    if (!user) return [];
    if (isAdminByEmail) {
      return ['admin'];
    }
    if (branch) {
      return ['branch'];
    }
    return [];
  }, [user, isAdminByEmail, branch]);
  
  const loading = authLoading || (!isAdminByEmail && branchLoading);

  return { user, roles, branch, loading };
};
