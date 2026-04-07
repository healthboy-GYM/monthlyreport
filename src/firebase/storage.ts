'use client';

import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { initializeFirebase } from './index';

export const uploadFile = async (file: File, path: string): Promise<string> => {
    const { app } = initializeFirebase();
    const storage = getStorage(app);
    const storageRef = ref(storage, path);
    
    await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(storageRef);
    
    return downloadURL;
}
