import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type PinUnlockContextValue = {
  isUnlocked: (scanId: string) => boolean;
  markUnlocked: (scanId: string) => void;
  forgetUnlock: (scanId: string) => void;
};

const PinUnlockContext = createContext<PinUnlockContextValue | null>(null);

export function PinUnlockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState<Record<string, true>>({});

  const isUnlocked = useCallback(
    (scanId: string) => {
      return unlocked[scanId] === true;
    },
    [unlocked],
  );

  const markUnlocked = useCallback((scanId: string) => {
    setUnlocked((prev) => ({ ...prev, [scanId]: true }));
  }, []);

  const forgetUnlock = useCallback((scanId: string) => {
    setUnlocked((prev) => {
      const next = { ...prev };
      delete next[scanId];
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ isUnlocked, markUnlocked, forgetUnlock }),
    [isUnlocked, markUnlocked, forgetUnlock],
  );

  return <PinUnlockContext.Provider value={value}>{children}</PinUnlockContext.Provider>;
}

export function usePinUnlock(): PinUnlockContextValue {
  const ctx = useContext(PinUnlockContext);
  if (!ctx) {
    throw new Error('usePinUnlock must be used within PinUnlockProvider');
  }
  return ctx;
}
