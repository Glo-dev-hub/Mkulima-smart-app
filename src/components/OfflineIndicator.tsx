import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 shadow-md max-w-xs"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700" />
      <span>Offline Mode — Cached guides available. Submitting enquiries or listings requires connectivity.</span>
    </div>
  );
};
