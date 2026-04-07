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
  const [loading, setLoading] = useState(true);

  const branchesQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, 'branches'), where('uid', '==', user.uid));
  }, [db, user]);

  const { data: branches, loading: branchLoading } = useCollection<Branch>(branchesQuery);

  const branch = useMemo(() => (branches && branches.length > 0 ? branches[0] : null), [branches]);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged((user) => {
      setUser(user);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [auth]);

  const roles = useMemo(() => {
    if (!user) return [];
    const email = user.email || '';
    if (email === 'healthboy100@gmail.com' || email === 'healthboy2023@gmail.com') {
      return ['admin'];
    }
    if (branch) {
      return ['branch'];
    }
    return [];
  }, [user, branch]);

  return { user, roles, branch, loading: loading || branchLoading };
};
