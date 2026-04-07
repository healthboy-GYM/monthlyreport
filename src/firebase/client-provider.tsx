'use client';
import React, { useMemo } from 'react';
import { FirebaseProvider, FirebaseContextValue } from './provider';
import { initializeFirebase } from './index';

export const FirebaseClientProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const firebaseContextValue: FirebaseContextValue = useMemo(() => {
    const { app, auth, firestore } = initializeFirebase();
    return { app, auth, firestore };
  }, []);

  return (
    <FirebaseProvider value={firebaseContextValue}>{children}</FirebaseProvider>
  );
};
