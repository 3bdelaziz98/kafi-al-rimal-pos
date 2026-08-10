import { useSyncExternalStore } from "react";
import { toast } from "sonner";

type Listener = () => void;

export interface Store<T> {
  get: () => T;
  set: (updater: T | ((prev: T) => T)) => void;
  subscribe: (l: Listener) => () => void;
}

export function createStore<T>(key: string, initial: T): Store<T> {
  const load = (): T => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      return JSON.parse(raw) as T;
    } catch {
      return initial;
    }
  };
  let state = load();
  let hydrated = typeof window === "undefined" ? false : true;
  const listeners = new Set<Listener>();
  const save = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // id ثابت حتى لا تتكرر الرسالة مع كل محاولة حفظ فاشلة
        toast.error("تعذّر حفظ البيانات محلياً — قد تكون مساحة التخزين ممتلئة", {
          id: "storage-save-error",
          description: "صدّر نسخة احتياطية من صفحة الإعدادات فوراً لتجنّب فقدان البيانات",
          duration: 10000,
        });
      }
    }
  };
  const store: Store<T> = {
    get: () => state,
    set: (updater) => {
      state = typeof updater === "function" ? (updater as (p: T) => T)(state) : updater;
      save();
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      // lazy hydrate on client first subscribe
      if (typeof window !== "undefined" && !hydrated) {
        state = load();
        hydrated = true;
      }
      return () => {
        listeners.delete(l);
      };
    },
  };
  return store;
}

export function useStore<T, S = T>(store: Store<T>, selector?: (s: T) => S): S {
  const sel = selector ?? ((s: T) => s as unknown as S);
  return useSyncExternalStore(
    store.subscribe,
    () => sel(store.get()),
    () => sel(store.get()),
  );
}
