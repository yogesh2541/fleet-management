import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, User, Check } from "lucide-react";
import type { Driver } from "../context/AppContext";
import { formatPhone } from "../utils/phone";

interface DriverPickerProps {
  title: string;
  drivers: Driver[];
  /** Currently linked driver for this slot (highlighted, if any). */
  currentId?: string | null;
  /**
   * Drivers tied up on an ongoing trip → a short trip label. Keyed by driver
   * id. Listed drivers get a red dot and can't be picked; everyone else gets a
   * green "available" dot.
   */
  busyDrivers?: Map<string, string>;
  onSelect: (driver: Driver) => void;
  onClose: () => void;
}

/** Searchable popup to pick an existing driver to link into a slot. */
export default function DriverPicker({
  title,
  drivers,
  currentId,
  busyDrivers,
  onSelect,
  onClose,
}: DriverPickerProps) {
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-dismiss the "already assigned" toast.
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function showBusyToast(message: string) {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter((d) => {
      return (
        d.name.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.licenseNumber.toLowerCase().includes(q)
      );
    });
  }, [drivers, query]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-800 rounded-xl w-full max-w-md p-5 space-y-4 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500 pointer-events-none" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, or license…"
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto -mx-1 px-1">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-gray-500 text-sm gap-2">
              <User className="h-6 w-6 opacity-40" />
              No drivers found
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((d) => {
                const isCurrent = d.id === currentId;
                const busyLabel = busyDrivers?.get(d.id);
                const isBusy = !!busyLabel;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      isBusy
                        ? showBusyToast(`Already assigned to ${busyLabel} trip`)
                        : onSelect(d)
                    }
                    aria-disabled={isBusy}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                      isCurrent
                        ? "border-blue-600/60 bg-blue-500/10"
                        : isBusy
                        ? "border-gray-800 bg-gray-800/20 cursor-not-allowed"
                        : "border-gray-800 bg-gray-800/40 hover:border-gray-700 hover:bg-gray-800"
                    }`}
                  >
                    {d.photoUrl ? (
                      <img
                        src={d.photoUrl}
                        alt={d.name}
                        className={`h-10 w-10 rounded-full object-cover border border-gray-700 shrink-0 ${
                          isBusy ? "opacity-50" : ""
                        }`}
                      />
                    ) : (
                      <div
                        className={`h-10 w-10 rounded-full bg-gray-700 border border-gray-600 flex items-center justify-center text-gray-500 shrink-0 ${
                          isBusy ? "opacity-50" : ""
                        }`}
                      >
                        <User className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {/* Availability dot: red = on an ongoing trip, green = free. */}
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            isBusy ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                          title={isBusy ? `Assigned to ${busyLabel} trip` : "Available"}
                        />
                        <p
                          className={`text-sm font-medium truncate ${
                            isBusy ? "text-gray-400" : "text-white"
                          }`}
                        >
                          {d.name || "Unnamed"}
                        </p>
                        {d.isAssistant && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 shrink-0">
                            Assistant
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 truncate">
                        {formatPhone(d.phone)}
                        {d.licenseNumber ? ` · ${d.licenseNumber}` : ""}
                      </p>
                    </div>
                    {isCurrent && <Check className="h-4 w-4 text-blue-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* "Already assigned" toast */}
        {toast && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-medium shadow-lg">
            <span className="h-2 w-2 rounded-full bg-white/90 shrink-0" />
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
