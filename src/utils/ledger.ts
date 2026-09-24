// Bank ledger helpers: trip financial entries booked against a bank account
// show up in that account's transactions alongside the ones typed in directly.

import {
  CASH_ACCOUNT_ID,
  type BankAccount,
  type BankTransaction,
  type Trip,
  type Vehicle,
} from "../context/AppContext";

/** A transaction row on a bank account, tagged when it came from a trip. */
export interface LedgerEntry extends BankTransaction {
  /** Set for entries pulled in from a trip's financial details. */
  trip?: { id: string; vehicleId?: string; truckNumber?: string };
}

/** Short label for an account picker: "HDFC • 1234", or "Cash". */
export function accountLabel(
  accountId: string | undefined,
  accounts: BankAccount[]
): string {
  if (!accountId) return "—";
  if (accountId === CASH_ACCOUNT_ID) return "Cash";
  const a = accounts.find((b) => b.id === accountId);
  if (!a) return "Deleted account";
  const last4 = a.accountNo?.slice(-4);
  return [a.bankName || a.holderName || "Bank", last4].filter(Boolean).join(" • ");
}

/**
 * Every transaction on an account: its own entries plus the trip lines
 * booked against it. Trip lines without a date fall back to the trip's date.
 */
export function accountLedger(
  account: BankAccount,
  trips: Trip[],
  vehicles: Vehicle[]
): LedgerEntry[] {
  const fromTrips: LedgerEntry[] = [];
  for (const trip of trips) {
    const truckNumber = vehicles.find((v) => v.id === trip.vehicleId)?.truckNumber;
    trip.lines.forEach((line, i) => {
      if (line.accountId !== account.id) return;
      const route = [trip.from, trip.to].filter(Boolean).join(" → ");
      fromTrips.push({
        id: `trip:${trip.id}:${i}`,
        date: line.date || trip.date.slice(0, 10),
        description: [line.detail, [truckNumber, route].filter(Boolean).join(" · ")]
          .filter(Boolean)
          .join(" — "),
        spent: line.spent || 0,
        received: line.received || 0,
        trip: { id: trip.id, vehicleId: trip.vehicleId, truckNumber },
      });
    });
  }
  return [...(account.transactions ?? []), ...fromTrips];
}
