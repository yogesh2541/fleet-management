import { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  Search,
  Save,
  Trash2,
  Landmark,
  Plus,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import type { BankTransaction } from "../context/AppContext";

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
  const { bankAccounts, updateBankAccount } = useAppContext();

  const account = bankAccounts.find((b) => b.id === id);

  // ── Bank info form state ────────────────────────────────
  const [info, setInfo] = useState({
    holderName: account?.holderName ?? "",
    bankName: account?.bankName ?? "",
    email: account?.email ?? "",
    accountNo: account?.accountNo ?? "",
    accountType: account?.accountType ?? ("Savings" as "Savings" | "Current"),
    ifsc: account?.ifsc ?? "",
    openingBalance: account?.openingBalance ?? 0,
  });
  const [infoSaving, setInfoSaving] = useState(false);

  // ── Transaction entry form ──────────────────────────────
  const today = new Date().toISOString().split("T")[0];
  const [txForm, setTxForm] = useState({
    date: today,
    description: "",
    amount: 0,
    direction: "spent" as "spent" | "received",
  });

  // ── Search ──────────────────────────────────────────────
  const [search, setSearch] = useState("");

  // ── Derived ─────────────────────────────────────────────
  const transactions = useMemo(
    () => account?.transactions ?? [],
    [account]
  );

  // Sort transactions newest first
  const sortedTransactions = useMemo(() => {
    return [...transactions].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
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
    return (info.openingBalance || 0) + total;
  }, [transactions, info.openingBalance]);

  // Compute balance-after-tx for each row (using chronological order)
  const balanceMap = useMemo(() => {
    const chronological = [...transactions].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const map = new Map<string, number>();
    let running = info.openingBalance || 0;
    for (const t of chronological) {
      running += (t.received || 0) - (t.spent || 0);
      map.set(t.id, running);
    }
    return map;
  }, [transactions, info.openingBalance]);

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

  async function handleSaveInfo() {
    if (!account) return;
    setInfoSaving(true);
    await updateBankAccount({
      ...account,
      holderName: info.holderName,
      bankName: info.bankName,
      email: info.email,
      accountNo: info.accountNo,
      accountType: info.accountType,
      ifsc: info.ifsc,
      openingBalance: info.openingBalance,
    });
    setInfoSaving(false);
  }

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

  async function handleDeleteTx(txId: string) {
    if (!account) return;
    await updateBankAccount({
      ...account,
      transactions: (account.transactions ?? []).filter((t) => t.id !== txId),
    });
  }

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-3">
            <Landmark className="h-6 w-6 text-emerald-400" />
            Bank Details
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

      {/* ── Bank Info Section ─────────────────────────────── */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">
                Bank Name
              </label>
              <input
                value={info.bankName}
                onChange={(e) => setInfo({ ...info, bankName: e.target.value })}
                placeholder="e.g. ICICI Bank"
                className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">
                Account Holder Name
              </label>
              <input
                value={info.holderName}
                onChange={(e) =>
                  setInfo({ ...info, holderName: e.target.value })
                }
                placeholder="e.g. Yogesh Sharma"
                className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">
                Bank Email ID
              </label>
              <input
                type="email"
                value={info.email}
                onChange={(e) => setInfo({ ...info, email: e.target.value })}
                placeholder="e.g. you@example.com"
                className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">
                Account No.
              </label>
              <input
                value={info.accountNo}
                onChange={(e) =>
                  setInfo({
                    ...info,
                    accountNo: e.target.value.replace(/\D/g, ""),
                  })
                }
                placeholder="Account number"
                className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">
                IFSC Code
              </label>
              <input
                value={info.ifsc}
                onChange={(e) =>
                  setInfo({ ...info, ifsc: e.target.value.toUpperCase() })
                }
                placeholder="e.g. ICIC0001234"
                maxLength={11}
                className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
              />
            </div>

            {/* Current Balance Card */}
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-300/80">Current Balance</p>
                  <p className="text-2xl font-semibold text-emerald-400 mt-0.5">
                    {formatCurrency(currentBalance)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-300/60 mb-0.5">
                    Opening
                  </p>
                  <input
                    type="number"
                    value={info.openingBalance || ""}
                    onChange={(e) =>
                      setInfo({
                        ...info,
                        openingBalance: Number(e.target.value),
                      })
                    }
                    placeholder="0"
                    className="w-28 h-8 px-2 rounded bg-gray-900/60 border border-emerald-500/30 text-sm text-right text-emerald-200 placeholder-emerald-700 outline-none focus:border-emerald-400 transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-5">
          <button
            onClick={handleSaveInfo}
            disabled={infoSaving}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
          >
            <Save className="h-4 w-4" />
            {infoSaving ? "Saving..." : "Save Details"}
          </button>
        </div>
      </div>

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
                        <button
                          onClick={() => handleDeleteTx(t.id)}
                          className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-gray-800 transition-colors"
                          title="Delete transaction"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
