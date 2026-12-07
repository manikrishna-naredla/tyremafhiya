import React, {useState, useEffect} from 'react';
import {WifiOff} from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="bg-amber-500 text-neutral-950 px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>You are currently offline. Viewing cached pass data.</span>
    </div>
  );
}
