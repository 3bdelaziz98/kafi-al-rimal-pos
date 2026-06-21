import { useStore } from "./storage";
import { currentUserStore, usersStore } from "./appStore";
import type { User } from "./types";

export function useCurrentUser(): User | null {
  const session = useStore(currentUserStore);
  const users = useStore(usersStore);
  if (!session.userId) return null;
  return users.find((u) => u.id === session.userId) || null;
}

export function login(email: string, password: string): User | null {
  const u = usersStore
    .get()
    .find((x) => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
  if (!u) return null;
  currentUserStore.set({ userId: u.id });
  return u;
}

export function logout() {
  currentUserStore.set({ userId: null });
}
