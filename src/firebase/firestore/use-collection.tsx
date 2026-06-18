'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  where,
  Query,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
} from 'firebase/firestore';
import { useFirestore } from '../provider';
import { errorEmitter } from '../error-emitter';
import { FirestorePermissionError } from '../errors';

interface UseCollectionResult<T> {
  data: T[] | null;
  loading: boolean;
  error: FirestoreError | null;
}

export const useCollection = <T extends DocumentData>(
  q: Query | null
): UseCollectionResult<T> => {
  const [data, setData] = useState<T[] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | null>(null);
  
  useEffect(() => {
    if (!q) {
      setLoading(false);
      setData([]);
      return;
    }
    
    setLoading(true);

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot: QuerySnapshot) => {
        const documents = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as unknown as T[];
        setData(documents);
        setLoading(false);
      },
      (err: FirestoreError) => {
        console.error(err);
        const permissionError = new FirestorePermissionError({
            path: q.toString(), // This is not perfect but gives some context
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [q]);

  return { data, loading, error };
};
