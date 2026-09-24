import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Phone,
  MapPin,
  Search,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { formatPhone, parsePhone } from "../utils/phone";
import { aggregateTransporters } from "../utils/transporters";

/** Trim + collapse whitespace so "Delhi " and "delhi" land on one option. */
function normLocation(s: string | undefined) {
  return (s ?? "").trim().replace(/\s+/g, " ");
}

/** A transporter belongs to the place its trips start from. */
function tripStartsAt(trip: { from: string }, loc: string) {
  return normLocation(trip.from).toLowerCase() === loc.toLowerCase();
}

/** Distinct "from" locations across a set of trips, in first-seen order. */
function uniqueFromLocations(trips: { from: string }[]) {
  const seen = new Map<string, string>();
  for (const trip of trips) {
    const loc = normLocation(trip.from);
    if (loc && !seen.has(loc.toLowerCase())) seen.set(loc.toLowerCase(), loc);
  }
  return [...seen.values()];
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function Transporters() {
  const navigate = useNavigate();
  const { trips, vehicles } = useAppContext();

  // Every transport company seen across every trip, de-duplicated by
  // name + number and ordered by how much work they've sent our way.
  const transporters = useMemo(() => aggregateTransporters(trips), [trips]);

  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  // Every "from" location seen on a transporter's trip, for the filter.
  const locations = useMemo(
    () =>
      uniqueFromLocations(transporters.flatMap((t) => t.trips)).sort((a, b) =>
        a.localeCompare(b)
      ),
    [transporters]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Digits typed into the search box match the number, anything else the name.
    const digits = q.replace(/\D/g, "");
    return transporters
      .filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          (!!digits && parsePhone(t.phone).national.includes(digits))
      )
      // With a location picked, keep only the trips that start from there.
      .map((t) =>
        location ? { ...t, trips: t.trips.filter((trip) => tripStartsAt(trip, location)) } : t
      )
      .filter((t) => t.trips.length > 0);
  }, [transporters, query, location]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white">Transporter Details</h1>
          <p className="text-sm text-gray-500 mt-1">
            Every transport company from your trips, with their contact number.
          </p>
        </div>
        {transporters.length > 0 && (
          <span className="text-xs text-gray-500 shrink-0">
            {transporters.length} transporter{transporters.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {transporters.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or mobile number…"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <div className="relative w-full sm:w-60">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Filter by from location"
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors appearance-none cursor-pointer"
            >
              <option value="">All from locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
          </div>
        </div>
      )}

      {transporters.length === 0 ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-10 text-center">
          <Building2 className="h-10 w-10 text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500">
            No transporters yet. They appear here automatically once you add
            transporter details to a trip.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-10 text-center">
          <Search className="h-10 w-10 text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500">
            No transporter matches
            {query.trim() && <> "{query.trim()}"</>}
            {location && <> from {location}</>}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((t) => {
            const open = expanded === t.key;
            const froms = uniqueFromLocations(t.trips);
            return (
              <div
                key={t.key}
                className="bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors overflow-hidden"
              >
                <button
                  onClick={() => setExpanded(open ? null : t.key)}
                  aria-expanded={open}
                  className="w-full flex items-center gap-4 p-4 text-left"
                >
                  <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                    <Building2 className="h-5 w-5 text-amber-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {t.name || "Unnamed transporter"}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-gray-500 mt-0.5">
                      <Phone className="h-3 w-3 shrink-0" />
                      {formatPhone(t.phone) || "No number on file"}
                    </p>
                  </div>
                  <div className="hidden sm:block text-right shrink-0 max-w-xs">
                    <p
                      className="flex items-center justify-end gap-1.5 text-sm font-medium text-gray-200"
                      title={froms.join("\n")}
                    >
                      <MapPin className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                      <span className="truncate">{froms[0] ?? "—"}</span>
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {froms.length > 1
                        ? `from · +${froms.length - 1} more`
                        : "from"}
                    </p>
                  </div>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-800 text-gray-300 shrink-0">
                    {t.trips.length} trip{t.trips.length === 1 ? "" : "s"}
                  </span>
                  {open ? (
                    <ChevronDown className="h-4 w-4 text-gray-500 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-gray-500 shrink-0" />
                  )}
                </button>

                {open && (
                  <div className="border-t border-gray-800 divide-y divide-gray-800">
                    {t.trips.map((trip) => {
                      const vehicle = vehicles.find((v) => v.id === trip.vehicleId);
                      return (
                        <button
                          key={trip.id}
                          onClick={() => vehicle && navigate(`/vehicles/${vehicle.id}`)}
                          disabled={!vehicle}
                          title={vehicle ? `Open ${vehicle.truckNumber}` : undefined}
                          className="w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-gray-800/50 disabled:hover:bg-transparent disabled:cursor-default transition-colors"
                        >
                          <span className="text-xs font-mono text-blue-400 w-28 shrink-0">
                            {vehicle?.truckNumber ?? "—"}
                          </span>
                          <span className="flex items-center gap-1.5 text-sm text-gray-200 min-w-0 flex-1">
                            <MapPin className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            <span className="truncate">
                              {trip.from} → {trip.to}
                            </span>
                          </span>
                          <span className="text-xs text-gray-500 shrink-0">
                            {formatDate(trip.date)}
                          </span>
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${
                              trip.status === "Completed"
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-amber-500/15 text-amber-400"
                            }`}
                          >
                            {trip.status === "Completed" ? "Delivered" : "Picked"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
