import { useSyncExternalStore } from "react";
import { toast } from "sonner";

type Listener = () => void;

// throttle the warning so a burst of failing writes doesn't flood the UI
let lastSaveErrorAt = 0;
function notifySaveFailure(key: string) {
  const now = Date.now();
  if (now - lastSaveErrorAt < 5000) return;
  lastSaveErrorAt = now;
  console.error(`فشل حفظ البيانات في localStorage (${key})`);
  toast.error("تعذّر حفظ البيانات على هذا الجهاز", {
    description: "قد تكون مساحة التخزين ممتلئة. صدّر نسخة احتياطية فوراً من الإعدادات.",
    duration: 8000,
  });
}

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
        notifySaveFailure(key);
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
