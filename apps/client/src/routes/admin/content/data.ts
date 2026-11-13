import type { DecipherWord, Question, Topic } from '@smartest/shared';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { tMessage } from '@/i18n';
import { ApiError, api } from '@/lib/api';

export type TopicWithCount = Topic & { questionCount: number };

/** Fetch JSON from an admin endpoint, with a reload function. */
export function useApi<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api<T>(path));
    } catch (err) {
      toast.error(tMessage(err instanceof ApiError ? err.error : { key: 'errors.server' }));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, loading, reload, setData };
}

export const useTopics = () => useApi<TopicWithCount[]>('/api/topics');
export const useQuestions = () => useApi<Question[]>('/api/questions');
export const useWords = () => useApi<DecipherWord[]>('/api/words');

/** Run an API call; show errors as toasts. Returns the result or undefined. */
export async function attempt<T>(fn: () => Promise<T>, successKey?: string): Promise<T | undefined> {
  try {
    const result = await fn();
    if (successKey) toast.success(tMessage({ key: successKey }));
    return result;
  } catch (err) {
    toast.error(tMessage(err instanceof ApiError ? err.error : { key: 'errors.server' }));
    return undefined;
  }
}

export async function uploadFile(file: File, kind?: 'image' | 'audio'): Promise<{ file: string; kind: string }> {
  const form = new FormData();
  form.append('file', file);
  return api(`/api/uploads${kind ? `?kind=${kind}` : ''}`, { method: 'POST', body: form });
}
