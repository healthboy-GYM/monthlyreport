'use client';

import { useState, useEffect } from 'react';

/**
 * A hook to check if the component is mounted on the client.
 * Helps to avoid hydration errors with SSR.
 *
 * @returns {boolean} - True if the component is mounted, false otherwise.
 */
export function useMounted() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted;
}
