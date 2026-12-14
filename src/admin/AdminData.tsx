import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from '@/services/admin';
import type { AdminConference, ConferenceInput } from '@/services/admin';

type AdminData = {
  /** Every conference, or undefined while loading. */
  conferences: AdminConference[] | undefined;
  failed: boolean;
  retry: () => void;
  addConferences: (items: ConferenceInput[]) => Promise<AdminConference[]>;
  updateConference: (id: string, changes: Partial<ConferenceInput>) => Promise<AdminConference>;
  removeConference: (id: string) => Promise<void>;
};

const AdminDataContext = createContext<AdminData | null>(null);

/**
 * The conference list shared by the admin pages, loaded once from the API and kept in step with every change,
 * so a conference added, imported, edited or deleted on one page shows on the others.
 */
export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [conferences, setConferences] = useState<AdminConference[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    api.allConferences().then(
      (list) => live && setConferences(list),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const addConferences = useCallback(async (items: ConferenceInput[]) => {
    const created = items.length === 1 ? [await api.createConference(items[0])] : await api.createConferences(items);
    setConferences((list) => [...created, ...(list ?? [])]);
    return created;
  }, []);

  const updateConference = useCallback(async (id: string, changes: Partial<ConferenceInput>) => {
    const saved = await api.updateConference(id, changes);
    setConferences((list) => list?.map((c) => (c.id === id ? { ...c, ...saved } : c)));
    return saved;
  }, []);

  const removeConference = useCallback(async (id: string) => {
    await api.deleteConference(id);
    setConferences((list) => list?.filter((c) => c.id !== id));
  }, []);

  const value = useMemo(
    () => ({ conferences, failed, retry, addConferences, updateConference, removeConference }),
    [conferences, failed, retry, addConferences, updateConference, removeConference],
  );
  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error('useAdminData must be used inside <AdminDataProvider>');
  return ctx;
}
