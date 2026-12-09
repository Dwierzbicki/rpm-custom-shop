"use client";
import { useEffect, useState } from "react";
const BASE = process.env.NEXT_PUBLIC_ITB_BASE_PATH === "/itb-designer" ? "/itb-designer" : "";
type Account = { configured: boolean; authenticated: boolean; user: null | { id: string; name: string; email: string } };
export default function ItbAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    fetch(`${BASE}/api/auth/session`, { cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error("session"); return response.json() as Promise<Account>; })
      .then(setAccount).catch(() => setAccount(null));
  }, []);
  return <div className="rounded-lg border border-white/15 bg-[#17191e] p-3 text-xs text-zinc-200">
    <div className="mb-2 font-semibold text-white">Moje konto · ITB Designer</div>
    {!account ? <span>Sprawdzanie sesji…</span> :
      account.authenticated && account.user ? <div className="flex flex-wrap items-center justify-between gap-2">
        <span>Witaj, {account.user.name}</span>
        <button type="button" className="rounded border border-white/20 px-3 py-1.5 hover:bg-white/10" onClick={async () => {
          const response = await fetch(`${BASE}/api/auth/logout`, { method: "POST" });
          if (response.ok) window.location.reload();
        }}>Wyloguj</button>
      </div> : account.configured ?
      <a className="inline-block rounded bg-rpm-500 px-3 py-2 font-semibold text-white hover:bg-rpm-400" href={`${BASE}/api/auth/google`}>Zaloguj przez Google</a> :
      <span className="text-amber-300">Logowanie Google oczekuje na konfigurację administratora.</span>}
    <p className="mt-2 text-zinc-400">Prywatne projekty i symulacje CFD będą dostępne po wdrożeniu bazy danych i kontroli uprawnień.</p>
  </div>;
}
