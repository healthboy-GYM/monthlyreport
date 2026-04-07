'use client';

import { useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handlePermissionError = (error: FirestorePermissionError) => {
      console.error('Firestore Permission Error:', error.message);
      
      // In a development environment, you might throw the error to see the overlay
      if (process.env.NODE_ENV === 'development') {
        // This makes the Next.js error overlay appear
        throw error;
      }

      // In production, show a user-friendly toast
      toast({
        variant: 'destructive',
        title: '권한 오류',
        description: '요청한 작업을 수행할 권한이 없습니다.',
      });
    };

    errorEmitter.on('permission-error', handlePermissionError);

    return () => {
      errorEmitter.off('permission-error', handlePermissionError);
    };
  }, [toast]);

  return null; // This component does not render anything
}
