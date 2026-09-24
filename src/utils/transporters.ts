// Transporter helpers: read the two-transporter model off a trip while still
// understanding trips saved under the older single-dealer shape.

import type { Trip, Transporter } from "../context/AppContext";
import { parsePhone } from "./phone";

/** How many transporters a single trip can hold. */
export const MAX_TRANSPORTERS = 2;

/** An entry is worth keeping once it has a name or a number on it. */
export function isFilledTransporter(t: Transporter): boolean {
  return !!(t.name.trim() || parsePhone(t.phone).national);
}

/**
 * The transporters on a trip, blank slots dropped.
 *
 * Trips saved before the two-transporter model have no `transporters` array —
 * their company/dealer/phone trio collapses into a single entry so old trips
 * keep showing up in the Trip Details card and the dashboard roll-up.
 */
export function tripTransporters(trip: Trip): Transporter[] {
  if (trip.transporters) {
    return trip.transporters.filter(isFilledTransporter);
  }
  const legacy: Transporter = {
    name: (trip.companyName || trip.dealerName || "").trim(),
    phone: trip.dealerPhone ?? "",
  };
  return isFilledTransporter(legacy) ? [legacy] : [];
}

/**
 * True when a trip still carries the legacy trio and has never been re-saved.
 * Those trips render the old Company / Dealer / Mobile layout so the dealer's
 * name isn't silently dropped from the screen.
 */
export function hasLegacyDealer(trip: Trip): boolean {
  return (
    !trip.transporters &&
    !!(trip.companyName || trip.dealerName || trip.dealerPhone)
  );
}

export interface TransporterSummary extends Transporter {
  /** Stable identity for the name+number pair. */
  key: string;
  /** Trips this transporter appears on, newest first. */
  trips: Trip[];
}

/** Case- and format-insensitive identity for a transporter. */
function transporterKey(t: Transporter): string {
  return `${t.name.trim().toLowerCase()}|${parsePhone(t.phone).national}`;
}

/**
 * Roll every trip's transporters up into one de-duplicated list, sorted by
 * how many trips each has run (busiest first, then alphabetically).
 */
export function aggregateTransporters(trips: Trip[]): TransporterSummary[] {
  const byKey = new Map<string, TransporterSummary>();

  for (const trip of trips) {
    for (const t of tripTransporters(trip)) {
      const key = transporterKey(t);
      const existing = byKey.get(key);
      if (existing) {
        existing.trips.push(trip);
        // Keep the first non-empty name/phone we saw for this pair.
        if (!existing.name.trim()) existing.name = t.name.trim();
        if (!parsePhone(existing.phone).national) existing.phone = t.phone;
      } else {
        byKey.set(key, { key, name: t.name.trim(), phone: t.phone, trips: [trip] });
      }
    }
  }

  for (const summary of byKey.values()) {
    summary.trips.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  return [...byKey.values()].sort(
    (a, b) =>
      b.trips.length - a.trips.length || a.name.localeCompare(b.name)
  );
}
