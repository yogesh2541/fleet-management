import { useState } from "react";
import { Plus, X, ArrowRight, Trash2, Eye } from "lucide-react";
import { useAppContext, type Trip, type TripLine, type Transporter } from "../context/AppContext";
import PhoneInput from "../components/PhoneInput";
import { parsePhone, formatPhone, DEFAULT_DIAL } from "../utils/phone";
import {
  MAX_TRANSPORTERS,
  isFilledTransporter,
  tripTransporters,
} from "../utils/transporters";

function formatCurrency(n: number) {
  return "₹" + n.toLocaleString("en-IN");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const emptyForm = {
  vehicleId: "",
  tripNo: "",
  from: "",
  to: "",
  date: new Date().toISOString().split("T")[0],
  endDate: "",
  loadWeight: 0,
  totalAmount: 0,
  transporters: buildTransporterSlots(),
  status: "In Progress" as "In Progress" | "Completed",
  lines: [] as TripLine[],
};

/** A trip form always renders MAX_TRANSPORTERS slots, blank ones included. */
function buildTransporterSlots(source: Transporter[] = []): Transporter[] {
  return Array.from({ length: MAX_TRANSPORTERS }, (_, i) => ({
    name: source[i]?.name ?? "",
    phone: source[i]?.phone || `${DEFAULT_DIAL} `,
  }));
}

function createEmptyForm(tripNumber?: string) {
  return {
    ...emptyForm,
    // Fresh slots: the shared emptyForm array must never be handed out twice.
    transporters: buildTransporterSlots(),
    tripNo: tripNumber ?? "",
  };
}

export default function Trips() {
  const { vehicles, trips, addTrip, updateTrip, deleteTrip } = useAppContext();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Trip | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [form, setForm] = useState(createEmptyForm());

  function getVehicleLabel(vehicleId: string) {
    const v = vehicles.find((v) => v.id === vehicleId);
    return v ? v.truckNumber || v.name : vehicleId;
  }

  function openAdd() {
    setEditTarget(null);
    setForm(createEmptyForm(`#${trips.length + 1}`));
    setShowModal(true);
  }

  function openEdit(t: Trip) {
    setEditTarget(t);
    setForm({
      vehicleId: t.vehicleId ?? "",
      tripNo: t.tripNo ?? "",
      from: t.from,
      to: t.to,
      date: t.date,
      endDate: t.endDate ?? "",
      loadWeight: t.loadWeight,
      totalAmount: t.totalAmount,
      // Legacy trips fold their dealer trio into the first slot.
      transporters: buildTransporterSlots(tripTransporters(t)),
      status: t.status,
      lines: t.lines.length ? t.lines : [],
    });
    setShowModal(true);
  }

  function handleSubmit(e: { preventDefault: () => void }) {
    e.preventDefault();
    if (
      !form.from.trim() ||
      !form.to.trim() ||
      !form.date ||
      !form.loadWeight ||
      !form.totalAmount
    )
      return;

    const tripPayload = {
      ...form,
      date: form.date,
      transporters: form.transporters
        .map((t) => ({
          name: t.name.trim(),
          // Store empty when no number was entered, rather than a lone dial code.
          phone: parsePhone(t.phone).national ? t.phone.trim() : "",
        }))
        .filter(isFilledTransporter),
      // Blank the legacy trio so a re-saved trip has one source of truth.
      companyName: "",
      dealerName: "",
      dealerPhone: "",
      lines: form.lines ?? [],
    };

    if (editTarget) {
      updateTrip({ id: editTarget.id, ...tripPayload });
    } else {
      addTrip(tripPayload);
    }

    setForm(createEmptyForm(`#${trips.length + 2}`));
    setEditTarget(null);
    setShowModal(false);
  }

  const isCompletedView = editTarget !== null && form.status === "Completed";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Trips</h1>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
        >
          <Plus className="h-4 w-4" />
          Start Trip
        </button>
      </div>

      {/* Trip Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {trips.map((t) => {
          const totalSpent = t.lines.reduce((s, l) => s + l.spent, 0);
          const totalReceived = t.lines.reduce((s, l) => s + l.received, 0);
          const net = totalReceived - totalSpent;
          return (
            <div
              key={t.id}
              className="bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors"
            >
              <div className="p-6 space-y-5">
                <div className="flex items-start gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      Trip No.
                    </p>
                    <p className="text-xl font-semibold text-white">
                      {t.tripNo || `#${t.id.slice(0, 6).toUpperCase()}`}
                    </p>
                    <p className="text-sm text-gray-400 mt-1">
                      {t.from} <ArrowRight className="inline h-4 w-4 text-gray-500 mx-1" /> {t.to}
                    </p>
                  </div>
                  <span
                    className={`ml-auto text-xs font-semibold px-3 py-1.5 rounded-full ${
                      t.status === "Completed"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-gray-800 bg-gray-950/40 p-4">
                    <p className="text-xs text-gray-500">Trip Date</p>
                    <p className="mt-2 text-sm text-white">{formatDate(t.date)}</p>
                    {t.endDate && (
                      <p className="mt-1 text-xs text-gray-400">
                        End: {formatDate(t.endDate)}
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl border border-gray-800 bg-gray-950/40 p-4">
                    <p className="text-xs text-gray-500">Load Weight</p>
                    <p className="mt-2 text-sm text-white">
                      {t.loadWeight.toLocaleString("en-IN")} tons
                    </p>
                  </div>
                  <div className="rounded-2xl border border-gray-800 bg-gray-950/40 p-4">
                    <p className="text-xs text-gray-500">Load Fare</p>
                    <p className="mt-2 text-sm text-emerald-400">
                      {formatCurrency(t.totalAmount)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-gray-800 bg-gray-950/40 p-4">
                    <p className="text-xs text-gray-500">Transporter</p>
                    {tripTransporters(t).length === 0 ? (
                      <p className="mt-2 text-sm text-white">—</p>
                    ) : (
                      tripTransporters(t).map((tr, i) => (
                        <div key={i} className={i === 0 ? "mt-2" : "mt-3"}>
                          <p className="text-sm text-white">{tr.name || "—"}</p>
                          <p className="mt-1 text-xs text-gray-400">
                            {formatPhone(tr.phone) || "—"}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-sm text-gray-400">
                    <p>
                      <span className="text-white">Vehicle:</span>{" "}
                      {t.vehicleId ? getVehicleLabel(t.vehicleId) : "Not assigned"}
                    </p>
                    <p>
                      <span className="text-white">Net:</span>{" "}
                      <span className={net >= 0 ? "text-emerald-400" : "text-rose-400"}>
                        {net >= 0 ? "+" : ""}{formatCurrency(net)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(t)}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
                    >
                      <Eye className="h-4 w-4" />
                      View
                    </button>
                    <button
                      onClick={() => setDeleteTarget(t.id)}
                      className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Delete Trip</h2>
            <p className="text-sm text-gray-400">
              Are you sure you want to delete this trip? This action cannot be
              undone.
            </p>
            <div className="flex items-center gap-3 justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteTrip(deleteTarget);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white transition-colors"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Trip Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editTarget ? "View Trip Details" : "Start Trip"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditTarget(null);
                }}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    Trip No.
                  </label>
                  <input
                    type="text"
                    value={form.tripNo}
                    disabled
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    disabled={isCompletedView}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    disabled={isCompletedView}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">
                      From
                    </label>
                    <input
                      type="text"
                      value={form.from}
                      disabled={isCompletedView}
                      onChange={(e) => setForm({ ...form, from: e.target.value })}
                      placeholder="From"
                      className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1.5">
                      To
                    </label>
                    <input
                      type="text"
                      value={form.to}
                      disabled={isCompletedView}
                      onChange={(e) => setForm({ ...form, to: e.target.value })}
                      placeholder="To"
                      className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    Load Weight (tons)
                  </label>
                  <input
                    type="number"
                    value={form.loadWeight || ""}
                    disabled={isCompletedView}
                    onChange={(e) =>
                      setForm({ ...form, loadWeight: Number(e.target.value) })
                    }
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">
                    Load Fare (₹)
                  </label>
                  <input
                    type="number"
                    value={form.totalAmount || ""}
                    disabled={isCompletedView}
                    onChange={(e) =>
                      setForm({ ...form, totalAmount: Number(e.target.value) })
                    }
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {form.transporters.map((t, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-gray-700 bg-gray-800/30 p-4 space-y-3"
                  >
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Transporter {i + 1}
                      {i > 0 && (
                        <span className="ml-2 normal-case tracking-normal font-normal text-gray-600">
                          optional
                        </span>
                      )}
                    </p>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">
                        Name
                      </label>
                      <input
                        type="text"
                        value={t.name}
                        disabled={isCompletedView}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            transporters: form.transporters.map((slot, j) =>
                              j === i ? { ...slot, name: e.target.value } : slot
                            ),
                          })
                        }
                        placeholder="Transporter Name"
                        className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">
                        Mobile No.
                      </label>
                      <PhoneInput
                        value={t.phone}
                        disabled={isCompletedView}
                        onChange={(v) =>
                          setForm({
                            ...form,
                            transporters: form.transporters.map((slot, j) =>
                              j === i ? { ...slot, phone: v } : slot
                            ),
                          })
                        }
                        placeholder="Mobile No."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {isCompletedView && (
              <div className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-400">
                This trip is completed and cannot be edited.
              </div>
            )}
            <div className="flex items-center gap-3 justify-end pt-2">
              {editTarget && (
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditTarget(null);
                    setForm(createEmptyForm());
                  }}
                  className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-sm font-medium text-gray-300 transition-colors"
                >
                  {isCompletedView ? "Close" : "Discard"}
                </button>
              )}
              {!isCompletedView && (
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
                >
                  {editTarget ? "Save Changes" : "Start Trip"}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
