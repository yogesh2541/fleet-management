import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Pencil, UserCog, User, Plus, Trash2, Wallet, Loader2 } from "lucide-react";
import { collection, getDocs, addDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../hooks/useAuth";
import { useAppContext } from "../context/AppContext";
import {
  PhotoAvatar,
  FormField,
  CompactDocRow,
  Lightbox,
} from "../components/DriverProfileParts";
import { resizeImageToBase64 } from "../utils/image";

type DriverForm = {
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  photoUrl: string;
  licenseImageUrl: string;
  idProofImageUrl: string;
  salary: string; // kept as string for the input; parsed to number on save
};

export default function DriverDetail() {
  const { id: driverId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { drivers, updateDriver, trips, vehicles } = useAppContext();

  const driver = drivers.find((d) => d.id === driverId);

  // ── Relationship: main ⇄ assistant ───────────────────────
  const mainDriver =
    driver?.isAssistant && driver.mainDriverId
      ? drivers.find((d) => d.id === driver.mainDriverId) ?? null
      : null;
  const assistantDriver = driver
    ? drivers.find((d) => d.isAssistant && d.mainDriverId === driver.id) ?? null
    : null;

  // For an assistant, "connected trips" follow the main driver's vehicles.
  const tripOwnerId = driver?.isAssistant ? driver.mainDriverId : driver?.id;
  const assignedVehicles = tripOwnerId
    ? vehicles.filter((v) => v.driverId === tripOwnerId)
    : [];
  const connectedTrips = driver
    ? trips.filter((t) => assignedVehicles.some((v) => v.id === t.vehicleId))
    : [];

  // ── Edit mode + form state ───────────────────────────────
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const buildDriverForm = (): DriverForm => ({
    name: driver?.name ?? "",
    phone: driver?.phone ?? "",
    licenseNumber: driver?.licenseNumber ?? "",
    idProof: driver?.idProof ?? "",
    photoUrl: driver?.photoUrl ?? "",
    licenseImageUrl: driver?.licenseImageUrl ?? "",
    idProofImageUrl: driver?.idProofImageUrl ?? "",
    salary: driver?.salary != null ? String(driver.salary) : "",
  });

  const [driverForm, setDriverForm] = useState<DriverForm>(buildDriverForm);
  const [tab, setTab] = useState<"salary" | "trips">("salary");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxTitle, setLightboxTitle] = useState<string>("");

  function openLightbox(src: string, title: string) {
    if (!src) return;
    setLightboxImage(src);
    setLightboxTitle(title);
  }
  function closeLightbox() {
    setLightboxImage(null);
    setLightboxTitle("");
  }

  // Reset form when the driver changes externally (and we're not editing).
  useEffect(() => {
    if (!editing) setDriverForm(buildDriverForm());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driver?.id, driver?.name, driver?.phone, driver?.licenseNumber, driver?.idProof, driver?.photoUrl, driver?.licenseImageUrl, driver?.idProofImageUrl, driver?.salary]);

  // ── Image upload handlers ────────────────────────────────
  const photoRef = useRef<HTMLInputElement>(null);
  const licenseRef = useRef<HTMLInputElement>(null);
  const idProofRef = useRef<HTMLInputElement>(null);

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    onUploaded: (dataUrl: string) => void
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToBase64(file);
      onUploaded(dataUrl);
    } catch {
      // ignore
    }
    e.target.value = "";
  }

  // ── Save ─────────────────────────────────────────────────
  async function handleSave() {
    if (!driver) return;
    setSaving(true);
    try {
      const parsedSalary = parseFloat(driverForm.salary.replace(/[^0-9.]/g, ""));
      await updateDriver({
        ...driver,
        name: driverForm.name.trim(),
        phone: driverForm.phone.trim(),
        licenseNumber: driverForm.licenseNumber.trim().toUpperCase(),
        idProof: driverForm.idProof.trim(),
        photoUrl: driverForm.photoUrl,
        licenseImageUrl: driverForm.licenseImageUrl,
        idProofImageUrl: driverForm.idProofImageUrl,
        salary: Number.isFinite(parsedSalary) ? parsedSalary : 0,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setDriverForm(buildDriverForm());
    setEditing(false);
  }

  if (!driver) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-400">Driver not found.</p>
        <button
          onClick={() => navigate(-1)}
          className="text-blue-400 text-sm hover:underline"
        >
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-white">
              {driver.isAssistant ? "Assistant Driver" : "Driver Profile"}
            </h1>
            {driver.isAssistant ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                <UserCog className="h-3 w-3" />
                Assistant
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                <User className="h-3 w-3" />
                Main Driver
              </span>
            )}
          </div>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200 transition-colors mt-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        </div>

        {!editing && (
          <button
            onClick={() => { setTab("salary"); setEditing(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-700 text-gray-200 hover:bg-gray-800 text-sm font-medium transition-colors"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </button>
        )}
      </div>

      {/* ── Relationship link ─────────────────────────────── */}
      {(mainDriver || assistantDriver) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {mainDriver && (
            <button
              onClick={() => navigate(`/drivers/${mainDriver.id}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-800 bg-gray-900 text-gray-300 hover:border-gray-700 transition-colors"
            >
              <User className="h-3.5 w-3.5 text-gray-500" />
              Main driver: <span className="text-white">{mainDriver.name}</span>
            </button>
          )}
          {assistantDriver && (
            <button
              onClick={() => navigate(`/drivers/${assistantDriver.id}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-800 bg-gray-900 text-gray-300 hover:border-gray-700 transition-colors"
            >
              <UserCog className="h-3.5 w-3.5 text-amber-400" />
              Assistant: <span className="text-white">{assistantDriver.name}</span>
            </button>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════
           Profile Card — horizontal: photo | details | docs
         ══════════════════════════════════════════════════ */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-8">
          {/* ── Photo ─────────────────────────────────────── */}
          <div className="flex flex-col items-center gap-2 shrink-0 lg:w-44">
            <PhotoAvatar
              src={driverForm.photoUrl}
              size="xl"
              onClick={() => { if (!editing) setEditing(true); photoRef.current?.click(); }}
            />
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setDriverForm((f) => ({ ...f, photoUrl: url }))
                )
              }
            />
            {(editing || driverForm.photoUrl) && (
              <div className="flex items-center gap-3">
                {editing && (
                  <button
                    onClick={() => photoRef.current?.click()}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    {driverForm.photoUrl ? "Change photo" : "Upload photo"}
                  </button>
                )}
                {driverForm.photoUrl && (
                  <button
                    type="button"
                    onClick={() => openLightbox(driverForm.photoUrl, "Driver photo")}
                    className="text-xs text-gray-400 hover:text-white transition-colors"
                  >
                    View photo
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ── Name + Mobile ─────────────────────────────── */}
          <div className="w-full lg:w-64 shrink-0 space-y-4">
            <FormField
              label="Name"
              value={driverForm.name}
              onChange={(v) => setDriverForm({ ...driverForm, name: v })}
              editing={editing}
              placeholder="e.g. Ramesh Kumar"
            />
            <FormField
              label="Mobile No."
              value={driverForm.phone}
              onChange={(v) => setDriverForm({ ...driverForm, phone: v })}
              editing={editing}
              placeholder="e.g. 9876543210"
              phone
            />
          </div>

          {/* ── Documents: License + Aadhar, each = field + image box ─── */}
          <div className="flex-1 min-w-0 space-y-4">
            <CompactDocRow
              label="License"
              value={driverForm.licenseNumber}
              onChange={(v) =>
                setDriverForm({ ...driverForm, licenseNumber: v.toUpperCase() })
              }
              imageUrl={driverForm.licenseImageUrl}
              onImageClick={() => editing && licenseRef.current?.click()}
              onImageView={() => openLightbox(driverForm.licenseImageUrl, "License")}
              onImageRemove={() => setDriverForm({ ...driverForm, licenseImageUrl: "" })}
              editing={editing}
              imageSize="md"
            />
            <input
              ref={licenseRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setDriverForm((f) => ({ ...f, licenseImageUrl: url }))
                )
              }
            />

            <CompactDocRow
              label="Aadhar"
              value={driverForm.idProof}
              onChange={(v) => setDriverForm({ ...driverForm, idProof: v })}
              imageUrl={driverForm.idProofImageUrl}
              onImageClick={() => editing && idProofRef.current?.click()}
              onImageView={() => openLightbox(driverForm.idProofImageUrl, "Aadhar / PAN")}
              onImageRemove={() => setDriverForm({ ...driverForm, idProofImageUrl: "" })}
              editing={editing}
              imageSize="md"
            />
            <input
              ref={idProofRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setDriverForm((f) => ({ ...f, idProofImageUrl: url }))
                )
              }
            />
          </div>
        </div>

        {/* ── Cancel / Save ─────────────────────────────────── */}
        {editing && (
          <div className="flex items-center gap-3 justify-end pt-6 mt-6 border-t border-gray-800">
            <button
              onClick={handleCancel}
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white transition-colors"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════
           Tabs — Salary | Connected Trips
         ══════════════════════════════════════════════════ */}
      <div>
        {/* ── Tab bar ──────────────────────────────────────── */}
        <div className="flex gap-1 border-b border-gray-800">
          <button
            onClick={() => setTab("salary")}
            className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
              tab === "salary" ? "text-blue-400" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Salary
            {tab === "salary" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
            )}
          </button>
          <button
            onClick={() => setTab("trips")}
            className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
              tab === "trips" ? "text-blue-400" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Connected Trips
            {tab === "trips" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
            )}
          </button>
        </div>

        {/* ── Tab content ──────────────────────────────────── */}
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 mt-4">
          {tab === "salary" ? (
            <SalaryTab
              driverId={driver.id}
              monthlySalary={driver.salary}
              editing={editing}
              salaryInput={driverForm.salary}
              onSalaryInputChange={(v) =>
                setDriverForm({ ...driverForm, salary: v })
              }
            />
          ) : (
            <div>
              <div className="flex items-center justify-end mb-4">
                <span className="text-xs text-gray-500">
                  {connectedTrips.length} trip{connectedTrips.length === 1 ? "" : "s"}
                </span>
              </div>
              {connectedTrips.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-700 p-6 text-sm text-gray-400">
                  {driver.isAssistant
                    ? "No trips connected to the main driver's assigned truck."
                    : "No trips are currently connected to this driver's assigned truck."}
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border border-gray-800">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-gray-800 text-gray-400">
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Vehicle</th>
                        <th className="px-4 py-3 font-medium">Route</th>
                        <th className="px-4 py-3 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {connectedTrips.map((trip) => {
                        const amount = trip.lines.reduce(
                          (sum, line) => sum + line.received - line.spent,
                          0
                        );
                        const vehicle = vehicles.find((v) => v.id === trip.vehicleId);
                        return (
                          <tr
                            key={trip.id}
                            className="border-b border-gray-800 last:border-0 hover:bg-gray-800/50 transition-colors"
                          >
                            <td className="px-4 py-3 text-gray-300">
                              {new Date(trip.date).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </td>
                            <td className="px-4 py-3 text-gray-300">
                              {vehicle?.truckNumber || vehicle?.name || trip.vehicleId}
                            </td>
                            <td className="px-4 py-3 text-gray-300">
                              {trip.from} → {trip.to}
                            </td>
                            <td className="px-4 py-3 text-right text-emerald-400 font-medium">
                              ₹{amount.toLocaleString("en-IN")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {lightboxImage && (
        <Lightbox src={lightboxImage} title={lightboxTitle} onClose={closeLightbox} />
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// Salary Tab — base salary + payment ledger
// ════════════════════════════════════════════════════════════════

const PAYMENT_TYPES = ["Salary", "Advance", "Bonus", "Deduction"] as const;
type PaymentType = (typeof PAYMENT_TYPES)[number];

interface SalaryPayment {
  id: string;
  date: string;
  type: PaymentType;
  amount: number;
  note?: string;
}

const paymentTypeColor: Record<PaymentType, string> = {
  Salary: "bg-emerald-500/15 text-emerald-400",
  Advance: "bg-blue-500/15 text-blue-400",
  Bonus: "bg-purple-500/15 text-purple-400",
  Deduction: "bg-rose-500/15 text-rose-400",
};

// Deductions reduce the amount disbursed; everything else adds to it.
function signedAmount(p: SalaryPayment): number {
  return p.type === "Deduction" ? -p.amount : p.amount;
}

function SalaryTab({
  driverId,
  monthlySalary,
  editing,
  salaryInput,
  onSalaryInputChange,
}: {
  driverId: string;
  monthlySalary?: number;
  editing: boolean;
  salaryInput: string;
  onSalaryInputChange: (v: string) => void;
}) {
  const { uid } = useAuth();
  const [payments, setPayments] = useState<SalaryPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<{ date: string; type: PaymentType; amount: string; note: string }>({
    date: new Date().toISOString().split("T")[0],
    type: "Salary",
    amount: "",
    note: "",
  });

  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    const col = collection(db, "users", uid, "drivers", driverId, "salaryPayments");
    getDocs(col)
      .then((snap) => {
        setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SalaryPayment));
      })
      .finally(() => setLoading(false));
  }, [uid, driverId]);

  const sorted = [...payments].sort((a, b) => b.date.localeCompare(a.date));
  const totalPaid = payments.reduce((sum, p) => sum + signedAmount(p), 0);

  async function handleAdd() {
    const amount = parseFloat(form.amount.replace(/[^0-9.]/g, ""));
    if (!form.date) { setError("Date is required."); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setError("Enter a valid amount."); return; }
    if (!uid) return;
    setError(null);
    setSaving(true);
    try {
      const data: Omit<SalaryPayment, "id"> = {
        date: form.date,
        type: form.type,
        amount,
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      };
      const col = collection(db, "users", uid, "drivers", driverId, "salaryPayments");
      const ref = await addDoc(col, data);
      setPayments((prev) => [...prev, { id: ref.id, ...data }]);
      setForm({ date: new Date().toISOString().split("T")[0], type: "Salary", amount: "", note: "" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || !uid) return;
    await deleteDoc(doc(db, "users", uid, "drivers", driverId, "salaryPayments", deleteTarget));
    setPayments((prev) => prev.filter((p) => p.id !== deleteTarget));
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      {/* Summary: monthly salary + total paid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-lg border border-gray-800 bg-gray-800/30 p-4">
          <p className="text-xs text-gray-500 mb-1">Monthly Salary</p>
          {editing ? (
            <input
              value={salaryInput}
              onChange={(e) => onSalaryInputChange(e.target.value.replace(/[^0-9.]/g, ""))}
              inputMode="numeric"
              placeholder="e.g. 25000"
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          ) : (
            <p className="text-2xl font-semibold text-white">
              {monthlySalary
                ? `₹${monthlySalary.toLocaleString("en-IN")}`
                : <span className="text-gray-600 text-base font-normal">Not set</span>}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-gray-800 bg-gray-800/30 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Total Paid</p>
            <p className="text-2xl font-semibold text-emerald-400">₹{totalPaid.toLocaleString("en-IN")}</p>
          </div>
        </div>
      </div>

      {/* Add payment */}
      <div className="rounded-lg border border-gray-800 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-white">Record Payment</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[9.5rem_8rem_8rem_1fr_auto] gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Type</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as PaymentType })}
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 transition-colors"
            >
              {PAYMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Amount (₹)</label>
            <input
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "") })}
              inputMode="numeric"
              placeholder="0"
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Note (optional)</label>
            <input
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g. June salary"
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <button
            onClick={handleAdd}
            disabled={saving}
            className="h-10 flex items-center justify-center gap-1.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>

      {/* Ledger */}
      <div className="overflow-hidden rounded-lg border border-gray-800">
        {loading ? (
          <div className="flex items-center justify-center h-24">
            <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-28 text-gray-500 text-sm gap-2">
            <Wallet className="h-6 w-6 opacity-40" />
            No payments recorded yet
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Note</th>
                <th className="px-5 py-3 font-medium text-right">Amount</th>
                <th className="px-5 py-3 font-medium w-10"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b border-gray-800 last:border-0 hover:bg-gray-800/50 transition-colors">
                  <td className="px-5 py-3 text-gray-300">
                    {new Date(p.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${paymentTypeColor[p.type]}`}>{p.type}</span>
                  </td>
                  <td className="px-5 py-3 text-gray-400">{p.note || <span className="text-gray-600">—</span>}</td>
                  <td className={`px-5 py-3 text-right font-medium ${p.type === "Deduction" ? "text-rose-400" : "text-gray-200"}`}>
                    {p.type === "Deduction" ? "−" : ""}₹{p.amount.toLocaleString("en-IN")}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => setDeleteTarget(p.id)}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Delete Payment</h2>
            <p className="text-sm text-gray-400">Remove this payment record? This cannot be undone.</p>
            <div className="flex items-center gap-3 justify-end">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={handleDelete} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white transition-colors">Yes, Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
