import { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  Search,
  Trash2,
  Landmark,
  Plus,
  Truck,
  Wallet,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { CASH_ACCOUNT_ID, type BankTransaction } from "../context/AppContext";
import { accountLedger } from "../utils/ledger";

function formatCurrency(n: number) {
  const sign = n < 0 ? "-" : "";
  return sign + "₹" + Math.abs(n).toLocaleString("en-IN");
}

function formatDate(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}

export default function BankDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { bankAccounts, cashAccount, updateBankAccount, trips, vehicles } = useAppContext();

  const isCash = id === CASH_ACCOUNT_ID;
  const account = isCash ? cashAccount : bankAccounts.find((b) => b.id === id);

  // ── Transaction entry form ──────────────────────────────
  const today = new Date().toISOString().split("T")[0];
  const [txForm, setTxForm] = useState({
    date: today,
    description: "",
    amount: 0,
    direction: "spent" as "spent" | "received",
  });
  const [txDeleteConfirm, setTxDeleteConfirm] = useState<string | null>(null);
  const [txDeleteConfirmFinal, setTxDeleteConfirmFinal] = useState<string | null>(null);
  const [recentlyDeletedTx, setRecentlyDeletedTx] = useState<BankTransaction | null>(null);
  const [undoTxVisible, setUndoTxVisible] = useState(false);
  const [undoTxTimerId, setUndoTxTimerId] = useState<number | null>(null);

  // ── Search ──────────────────────────────────────────────
  const [search, setSearch] = useState("");

  // ── Derived ─────────────────────────────────────────────
  // The account's own entries plus trip financial lines booked against it.
  const transactions = useMemo(
    () => (account ? accountLedger(account, trips, vehicles) : []),
    [account, trips, vehicles]
  );

  // Sort transactions newest first. For same-day entries, fall back to
  // insertion order (later-added shown on top) so they keep a stable,
  // predictable order instead of jumping to the bottom of the day group.
  const sortedTransactions = useMemo(() => {
    return transactions
      .map((t, index) => ({ t, index }))
      .sort((a, b) => {
        const byDate = new Date(b.t.date).getTime() - new Date(a.t.date).getTime();
        if (byDate !== 0) return byDate;
        return b.index - a.index;
      })
      .map(({ t }) => t);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (!search.trim()) return sortedTransactions;
    const q = search.trim().toLowerCase();
    return sortedTransactions.filter(
      (t) =>
        t.description.toLowerCase().includes(q) ||
        t.date.includes(q)
    );
  }, [sortedTransactions, search]);

  // Running balance: oldest → newest
  const currentBalance = useMemo(() => {
    const total = transactions.reduce(
      (sum, t) => sum + (t.received || 0) - (t.spent || 0),
      0
    );
    return (account?.openingBalance || 0) + total;
  }, [transactions, account?.openingBalance]);

  // Compute balance-after-tx for each row (using chronological order).
  // Same-day entries accumulate in insertion order (earlier-added first), the
  // reverse of the display sort, so each row's running balance matches its
  // visual position.
  const balanceMap = useMemo(() => {
    const chronological = transactions
      .map((t, index) => ({ t, index }))
      .sort((a, b) => {
        const byDate = new Date(a.t.date).getTime() - new Date(b.t.date).getTime();
        if (byDate !== 0) return byDate;
        return a.index - b.index;
      })
      .map(({ t }) => t);
    const map = new Map<string, number>();
    let running = account?.openingBalance || 0;
    for (const t of chronological) {
      running += (t.received || 0) - (t.spent || 0);
      map.set(t.id, running);
    }
    return map;
  }, [transactions, account?.openingBalance]);

  if (!account) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-400">Bank account not found.</p>
        <button
          onClick={() => navigate("/")}
          className="text-blue-400 text-sm hover:underline"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  // Details are display-only on this page; edits happen via the Add/Edit modal.

  async function handleAddTransaction() {
    if (!account) return;
    if (!txForm.description.trim() || !txForm.amount || txForm.amount <= 0) return;

    const newTx: BankTransaction = {
      id: crypto.randomUUID(),
      date: txForm.date,
      description: txForm.description.trim(),
      spent: txForm.direction === "spent" ? txForm.amount : 0,
      received: txForm.direction === "received" ? txForm.amount : 0,
    };

    await updateBankAccount({
      ...account,
      transactions: [...(account.transactions ?? []), newTx],
    });

    setTxForm({
      date: today,
      description: "",
      amount: 0,
      direction: "spent",
    });
  }

  function handleDeleteTx(txId: string) {
    setTxDeleteConfirm(txId);
  }

  async function performDeleteTx(txId: string) {
    if (!account) return;
    const tx = (account.transactions ?? []).find((t) => t.id === txId) ?? null;
    await updateBankAccount({
      ...account,
      transactions: (account.transactions ?? []).filter((t) => t.id !== txId),
    });
    setRecentlyDeletedTx(tx);
    setUndoTxVisible(true);
    const tid = window.setTimeout(() => {
      setUndoTxVisible(false);
      setRecentlyDeletedTx(null);
      setUndoTxTimerId(null);
    }, 6000);
    setUndoTxTimerId(tid);
  }

  async function handleUndoTx() {
    if (!account || !recentlyDeletedTx) return;
    const restoredTx = recentlyDeletedTx;
    await updateBankAccount({
      ...account,
      transactions: [...(account.transactions ?? []), restoredTx],
    });
    setUndoTxVisible(false);
    if (undoTxTimerId) {
      clearTimeout(undoTxTimerId);
      setUndoTxTimerId(null);
    }
    setRecentlyDeletedTx(null);
  }

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
            {isCash ? (
              <Wallet className="h-6 w-6 text-amber-400" />
            ) : (
              <Landmark className="h-6 w-6 text-emerald-400" />
            )}
            {isCash ? "Cash" : "Bank Details"}
          </h1>
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200 transition-colors mt-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search transactions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-4 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* ── Cash summary: no bank details, just what's in hand ─────────── */}
      {isCash && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-gray-400 max-w-md">
            Cash and miscellaneous entries. Trip expenses and receipts marked
            <span className="text-gray-200"> Cash </span>show up here automatically.
          </p>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3 shrink-0">
            <p className="text-xs text-emerald-300/80">Cash in Hand</p>
            <p className="text-2xl font-semibold text-emerald-400 mt-0.5">{formatCurrency(currentBalance)}</p>
          </div>
        </div>
      )}

      {/* ── Bank Info Section (Details UI) ─────────────────────────────── */}
      {!isCash && (
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-gray-800/40 rounded-lg p-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-gray-400">Bank Name</dt>
                <dd className="mt-1 text-sm text-white font-medium">{account.bankName || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs text-gray-400">Account Holder</dt>
                <dd className="mt-1 text-sm text-white">{account.holderName || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs text-gray-400">Bank Email</dt>
                <dd className="mt-1 text-sm text-white">{account.email || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs text-gray-400">Account No.</dt>
                <dd className="mt-1 text-sm text-white">{account.accountNo || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs text-gray-400">IFSC</dt>
                <dd className="mt-1 text-sm text-white">{account.ifsc || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs text-gray-400">Account Type</dt>
                <dd className="mt-1 text-sm text-white">{account.accountType || '—'}</dd>
              </div>
            </dl>
          </div>

          <aside className="md:col-span-1">
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3">
              <p className="text-xs text-emerald-300/80">Current Balance</p>
              <p className="text-2xl font-semibold text-emerald-400 mt-0.5">{formatCurrency(currentBalance)}</p>
            </div>
          </aside>
        </div>
      </div>
      )}

      {/* ── Transactions Table ────────────────────────────── */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800/60 border-b border-gray-800 text-gray-400">
                <th className="px-4 py-3 font-medium text-left w-36">Date</th>
                <th className="px-4 py-3 font-medium text-left">Description</th>
                <th className="px-4 py-3 font-medium text-right w-32">Spend</th>
                <th className="px-4 py-3 font-medium text-right w-32">
                  Receive
                </th>
                <th className="px-4 py-3 font-medium text-right w-32">
                  Balance
                </th>
                <th className="px-4 py-3 w-14"></th>
              </tr>
            </thead>
            <tbody>
              {/* Entry row */}
              <tr className="border-b border-gray-800 bg-gray-800/30">
                <td className="px-4 py-2">
                  <input
                    type="date"
                    value={txForm.date}
                    onChange={(e) =>
                      setTxForm({ ...txForm, date: e.target.value })
                    }
                    className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-gray-200 outline-none focus:border-blue-500 transition-colors"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    placeholder="Type here…"
                    value={txForm.description}
                    onChange={(e) =>
                      setTxForm({ ...txForm, description: e.target.value })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTransaction();
                      }
                    }}
                    className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={
                      txForm.direction === "spent" && txForm.amount
                        ? txForm.amount
                        : ""
                    }
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        amount: Number(e.target.value),
                        direction: "spent",
                      })
                    }
                    disabled={txForm.direction === "received" && txForm.amount > 0}
                    className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-rose-400 text-right placeholder-gray-500 outline-none focus:border-blue-500 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={
                      txForm.direction === "received" && txForm.amount
                        ? txForm.amount
                        : ""
                    }
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        amount: Number(e.target.value),
                        direction: "received",
                      })
                    }
                    disabled={txForm.direction === "spent" && txForm.amount > 0}
                    className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-emerald-400 text-right placeholder-gray-500 outline-none focus:border-blue-500 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </td>
                <td className="px-4 py-2 text-right text-xs text-gray-600">
                  —
                </td>
                <td className="px-4 py-2 text-center">
                  <button
                    onClick={handleAddTransaction}
                    disabled={
                      !txForm.description.trim() ||
                      !txForm.amount ||
                      txForm.amount <= 0
                    }
                    className="flex items-center justify-center h-8 w-8 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
                    title="Save transaction"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </td>
              </tr>

              {/* Existing transactions */}
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-gray-500"
                  >
                    No transactions yet. Add your first transaction above.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => {
                  const balanceAfter = balanceMap.get(t.id) ?? 0;
                  return (
                    <tr
                      key={t.id}
                      className="border-b border-gray-800 last:border-0 hover:bg-gray-800/30 transition-colors"
                    >
                      <td className="px-4 py-3 text-gray-400 font-mono text-xs">
                        {formatDate(t.date)}
                      </td>
                      <td className="px-4 py-3 text-gray-300">
                        {t.trip && (
                          <span className="inline-flex items-center gap-1 mr-2 px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] font-semibold uppercase tracking-wider align-middle">
                            <Truck className="h-3 w-3" />
                            Trip
                          </span>
                        )}
                        {t.description}
                      </td>
                      <td className="px-4 py-3 text-right text-rose-400 font-medium">
                        {t.spent > 0 ? formatCurrency(-t.spent) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-medium">
                        {t.received > 0 ? "+" + formatCurrency(t.received) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-300 font-mono text-xs">
                        Bal: {formatCurrency(balanceAfter)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {t.trip ? (
                          // Trip entries are edited on the trip itself.
                          t.trip.vehicleId && (
                            <button
                              onClick={() => navigate(`/vehicles/${t.trip!.vehicleId}`)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-blue-400 hover:bg-gray-800 transition-colors"
                              title={`Open ${t.trip.truckNumber ?? "truck"} to edit this trip entry`}
                            >
                              <Truck className="h-3.5 w-3.5" />
                            </button>
                          )
                        ) : (
                        <button
                          onClick={() => handleDeleteTx(t.id)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-gray-800 transition-colors"
                          title="Delete transaction"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction delete initial confirmation */}
      {txDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm mx-4 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Delete Transaction</h2>
            <p className="text-sm text-gray-400">Are you sure you want to delete this transaction?</p>
            <div className="flex items-center gap-3 justify-end">
              <button onClick={() => setTxDeleteConfirm(null)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={() => { setTxDeleteConfirmFinal(txDeleteConfirm); setTxDeleteConfirm(null); }} className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-sm font-medium text-white transition-colors">Yes, Proceed</button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction delete final confirmation */}
      {txDeleteConfirmFinal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm mx-4 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Confirm Delete</h2>
            <p className="text-sm text-gray-400">This will permanently remove the transaction. Are you sure?</p>
            <div className="flex items-center gap-3 justify-end">
              <button onClick={() => setTxDeleteConfirmFinal(null)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={async () => { await performDeleteTx(txDeleteConfirmFinal); setTxDeleteConfirmFinal(null); }} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white transition-colors">Yes, Delete Now</button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction undo snackbar */}
      {undoTxVisible && (
        <div className="fixed bottom-6 right-6 z-60">
          <div className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 flex items-center gap-4 shadow-lg">
            <p className="text-sm text-gray-200">Transaction deleted</p>
            <button onClick={handleUndoTx} className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-sm text-white">Undo</button>
          </div>
        </div>
      )}
    </div>
  );
}
