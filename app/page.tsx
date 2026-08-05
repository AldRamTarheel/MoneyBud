"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { PlaidLinkError } from "react-plaid-link";
import { usePlaidLink } from "react-plaid-link";
import { supabase } from "@/lib/supabase";
import type { Goal, TransactionRow } from "@/lib/database.types";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCards } from "@/components/dashboard/StatCards";
import { RecentSyncs } from "@/components/dashboard/RecentSyncs";
import { SavingsGoals } from "@/components/dashboard/SavingsGoals";
import { CryptoFuturesPlaceholder } from "@/components/dashboard/CryptoFuturesPlaceholder";
import { ManualQuickAdd } from "@/components/dashboard/ManualQuickAdd";

const PLAID_LINK_TOKEN_KEY = "plaid_link_token";

function clearOAuthParamsFromUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("oauth_state_id")) return;
  url.searchParams.delete("oauth_state_id");
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", next);
}

export default function Dashboard() {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [receivedRedirectUri, setReceivedRedirectUri] = useState<string | undefined>(undefined);
  const [balance, setBalance] = useState(0);
  const [linkedBankCount, setLinkedBankCount] = useState(0);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [linkInitError, setLinkInitError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const oauthResumeOpened = useRef(false);

  const loadData = useCallback(async () => {
    const [goalsRes, transRes, summaryRes] = await Promise.all([
      supabase.from("goals").select("*").order("created_at", { ascending: true }),
      supabase.from("transactions").select("*").order("created_at", { ascending: false }).limit(50),
      fetch("/api/dashboard/summary").then((r) => r.json().catch(() => ({}))),
    ]);

    if (goalsRes.data) setGoals(goalsRes.data as Goal[]);
    if (transRes.data) setTransactions(transRes.data as TransactionRow[]);
    if (summaryRes && typeof summaryRes.balance === "number") {
      setBalance(summaryRes.balance);
      setLinkedBankCount(Array.isArray(summaryRes.linked_banks) ? summaryRes.linked_banks.length : 0);
    }
  }, []);

  const runTransactionSync = useCallback(async () => {
    const res = await fetch("/api/plaid/sync-transactions", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || "Sync failed");
    }
    if (body.errors?.length) {
      console.warn("Partial sync errors:", body.errors);
    }
    return body;
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await runTransactionSync();
      await loadData();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Sync failed";
      if (msg.includes("No linked bank")) {
        await loadData();
      } else {
        alert(msg);
      }
    } finally {
      setRefreshing(false);
    }
  }, [loadData, runTransactionSync]);

  const onSuccess = useCallback(
    async (public_token: string) => {
      const res = await fetch("/api/plaid/exchange-public-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public_token }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(body.error || "Token exchange failed. Check server logs.");
        return;
      }
      if (body.supabase_error) {
        alert(
          `Bank linked, but saving data failed:\n\n${body.supabase_error}\n\n` +
            "Ensure you ran the Supabase migration and set SUPABASE_SERVICE_ROLE_KEY in .env.local."
        );
      }
      if (body.plaid_error) {
        alert(
          `Bank linked, but Plaid could not load transactions yet:\n\n${body.plaid_error}\n\n` +
            "Try Sync & Refresh in a few minutes."
        );
      }

      try {
        await runTransactionSync();
      } catch {
        /* exchange already imported; sync is best-effort */
      }

      try {
        sessionStorage.removeItem(PLAID_LINK_TOKEN_KEY);
      } catch {
        /* ignore */
      }
      clearOAuthParamsFromUrl();
      setReceivedRedirectUri(undefined);
      await loadData();

      const n = Number(body.imported) || 0;
      if (!body.supabase_error && !body.plaid_error) {
        const bank = body.institution_name ? ` (${body.institution_name})` : "";
        alert(
          n > 0
            ? `Bank connected${bank}. Imported ${n} transactions (last 30 days).`
            : `Bank connected${bank}. No transactions yet — Plaid may need a few minutes; use Sync & Refresh.`
        );
      }
    },
    [loadData, runTransactionSync]
  );

  const onExit = useCallback((error: PlaidLinkError | null) => {
    if (error) {
      console.error("Plaid Link onExit:", error);
      const msg = error.display_message || error.error_message || error.error_code || "Link error";
      alert(msg);
    }
    clearOAuthParamsFromUrl();
    setReceivedRedirectUri(undefined);
    oauthResumeOpened.current = false;
  }, []);

  const { open, ready } = usePlaidLink({
    token: linkToken,
    receivedRedirectUri,
    onSuccess,
    onExit,
  });

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const isOAuthReturn = params.has("oauth_state_id");

    if (isOAuthReturn) {
      const saved = sessionStorage.getItem(PLAID_LINK_TOKEN_KEY);
      if (saved) {
        setLinkToken(saved);
        setReceivedRedirectUri(window.location.href);
        setLinkInitError(null);
      } else {
        setLinkInitError(
          "OAuth return detected but the Link session was lost. Click Connect Real Bank again."
        );
      }
      return;
    }

    fetch("/api/plaid/create-link-token", { method: "POST" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        return data;
      })
      .then((data) => {
        if (data.link_token) {
          setLinkToken(data.link_token);
          setLinkInitError(null);
          try {
            sessionStorage.setItem(PLAID_LINK_TOKEN_KEY, data.link_token);
          } catch {
            /* ignore */
          }
        } else {
          setLinkInitError("No link_token in response.");
        }
      })
      .catch((e: Error) => {
        console.error(e);
        setLinkInitError(e.message || "Failed to create Link token.");
      });
  }, []);

  useEffect(() => {
    if (!receivedRedirectUri || !ready || !linkToken || oauthResumeOpened.current) return;
    oauthResumeOpened.current = true;
    open();
  }, [receivedRedirectUri, ready, linkToken, open]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 font-sans text-slate-900 md:p-12">
      <div className="mx-auto max-w-6xl">
        <DashboardHeader
          onConnectBank={() => open()}
          onRefresh={handleRefresh}
          connectDisabled={!ready || !linkToken}
          refreshing={refreshing}
          linkedBankCount={linkedBankCount}
        />

        {linkInitError && (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {linkInitError}
          </p>
        )}

        <StatCards balance={balance} goalsCount={goals.length} transactionCount={transactions.length} />

        <div className="mb-10">
          <CryptoFuturesPlaceholder />
        </div>

        <div className="mb-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <RecentSyncs transactions={transactions} />
          <SavingsGoals goals={goals} />
        </div>

        <ManualQuickAdd onAdded={loadData} />
      </div>
    </main>
  );
}
