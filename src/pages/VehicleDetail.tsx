import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Circle,
  MapPin,
  User,
  Phone,
  Plus,
  Trash2,
  Search,
  Loader2,
  Pencil,
  X,
  Building2,
  Hash,
  Weight,
  IndianRupee,
  Calendar,
  Gauge,
  Lock,
  Unlock,
  Repeat,
  Wrench,
  FileText,
  Tag,
  Eye,
  Upload,
  Printer,
} from "lucide-react";
import { collection, getDocs, getDoc, setDoc, addDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../hooks/useAuth";
import { useAppContext } from "../context/AppContext";
import { CASH_ACCOUNT_ID } from "../context/AppContext";
import type { Trip, TripLine, Transporter, Vehicle } from "../context/AppContext";
import { accountLabel } from "../utils/ledger";
import PhoneInput from "../components/PhoneInput";
import { parsePhone, formatPhone, validatePhone, DEFAULT_DIAL } from "../utils/phone";
import {
  MAX_TRANSPORTERS,
  isFilledTransporter,
  tripTransporters,
  hasLegacyDealer,
} from "../utils/transporters";
import {
  FormField,
} from "../components/DriverProfileParts";
import DriverPicker from "../components/DriverPicker";
import { resizeImageToBase64 } from "../utils/image";

type Tab = "driver" | "trips";

export default function VehicleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    vehicles,
    drivers,
    trips,
    updateVehicle,
    addDriver,
    updateDriver,
    deleteDriver,
    addTrip,
    updateTrip,
    deleteTrip,
  } = useAppContext();

  const vehicle = vehicles.find((v) => v.id === id);
  const [tab, setTab] = useState<Tab>("driver");

  if (!vehicle) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-400">Vehicle not found.</p>
        <button
          onClick={() => navigate("/")}
          className="text-blue-400 text-sm hover:underline"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const driver = drivers.find((d) => d.id === vehicle.driverId);
  const vehicleTrips = trips.filter((t) => t.vehicleId === vehicle.id);

  return (
    <div className="space-y-6">
      {/* ── Breadcrumb ─────────────────────────────────────── */}
      <button
        onClick={() => navigate("/")}
        className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Dashboard
      </button>

      {/* ── Vehicle Header ─────────────────────────────────── */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-xl font-semibold text-white">
                {vehicle.name}
              </h1>
              <h1 className="text-xl font-semibold text-white">
                {vehicle.truckNumber}
              </h1>
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <Circle
                  className={`h-2 w-2 fill-current ${
                    vehicle.status === "Active"
                      ? "text-emerald-400"
                      : "text-gray-500"
                  }`}
                />
                <span
                  className={
                    vehicle.status === "Active"
                      ? "text-emerald-400"
                      : "text-gray-500"
                  }
                >
                  {vehicle.status}
                </span>
              </span>
              {vehicle.routeStatus && (
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    vehicle.routeStatus === "On Route"
                      ? "bg-blue-500/15 text-blue-400"
                      : "bg-gray-700/50 text-gray-400"
                  }`}
                >
                  {vehicle.routeStatus}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-400">
              {vehicle.type && (
                <span>
                  Type: <span className="text-gray-300">{vehicle.type}</span>
                </span>
              )}
              {vehicle.model && (
                <span>
                  Model: <span className="text-gray-300">{vehicle.model}</span>
                </span>
              )}
              <span>
                Odometer:{" "}
                <span className="text-gray-300">
                  {(vehicle.odometer ?? 0).toLocaleString("en-IN")} km
                </span>
              </span>
            </div>
          </div>

          {/* <button
            onClick={async () => {
              await deleteVehicle(vehicle.id);
              navigate("/");
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-sm font-medium transition-colors self-start"
          >
            <Trash2 className="h-4 w-4" />
            Delete Vehicle
          </button> */}
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-gray-800">
        <button
          onClick={() => setTab("driver")}
          className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
            tab === "driver"
              ? "text-blue-400"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          Driver Details
          {tab === "driver" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
          )}
        </button>
        <button
          onClick={() => setTab("trips")}
          className={`px-4 py-2.5 text-sm font-medium transition-colors relative ${
            tab === "trips"
              ? "text-blue-400"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          Trip Details
          {tab === "trips" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
          )}
        </button>
      </div>

      {/* ── Tab Content ────────────────────────────────────── */}
      {tab === "driver" && (
        <DriverTab
          vehicle={vehicle}
          driver={driver ?? null}
          addDriver={addDriver}
          updateDriver={updateDriver}
          deleteDriver={deleteDriver}
          updateVehicle={updateVehicle}
        />
      )}
      {tab === "trips" && (
        <TripTab
          vehicleId={vehicle.id}
          vehicle={vehicle}
          driverName={driver?.name ?? ""}
          trips={vehicleTrips}
          addTrip={addTrip}
          updateTrip={updateTrip}
          deleteTrip={deleteTrip}
          updateVehicle={updateVehicle}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ── Assistant Driver helpers ──────────────────────────────────
// ═══════════════════════════════════════════════════════════════

// (Assistant validation/helpers removed — the assistant is now edited inline
//  inside the driver profile card; optional fields don't gate the save.)

// ═══════════════════════════════════════════════════════════════
// ── Driver Tab ────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

interface DriverTabProps {
  vehicle: ReturnType<typeof useAppContext>["vehicles"][number];
  driver: ReturnType<typeof useAppContext>["drivers"][number] | null;
  addDriver: ReturnType<typeof useAppContext>["addDriver"];
  updateDriver: ReturnType<typeof useAppContext>["updateDriver"];
  deleteDriver: ReturnType<typeof useAppContext>["deleteDriver"];
  updateVehicle: ReturnType<typeof useAppContext>["updateVehicle"];
}

type DriverFormErrors = {
  name?: string;
  phone?: string;
  licenseNumber?: string;
  idProof?: string;
};

function validateDriverForm(form: {
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
}): DriverFormErrors {
  const errors: DriverFormErrors = {};

  if (!form.name.trim()) {
    errors.name = "Name is required.";
  } else if (!/^[A-Za-z\s]{2,50}$/.test(form.name.trim())) {
    errors.name = "Name must be 2–50 letters only.";
  }

  {
    const { dial, national } = parsePhone(form.phone);
    const phoneError = validatePhone(dial, national);
    if (phoneError) errors.phone = phoneError;
  }

  // The truck's Driver Details tab is deliberately name + mobile only, so a
  // license number is optional here — it's still format-checked when given,
  // and stays required on the full driver profile page.
  if (
    form.licenseNumber.trim() &&
    !/^[A-Z]{2}[-\s]?\d{2}[-\s]?\d{4}\d{7}$/.test(
      form.licenseNumber.trim().toUpperCase()
    )
  ) {
    errors.licenseNumber =
      "Format: XX-00-YYYY0000000 (e.g. MH-04-20210012345).";
  }

  if (form.idProof.trim() && form.idProof.trim().length < 4) {
    errors.idProof = "ID proof must be at least 4 characters.";
  }

  return errors;
}

type ProfileForm = {
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  photoUrl: string;
  licenseImageUrl: string;
  idProofImageUrl: string;
};

function buildProfileForm(d?: {
  name?: string;
  phone?: string;
  licenseNumber?: string;
  idProof?: string;
  photoUrl?: string;
  licenseImageUrl?: string;
  idProofImageUrl?: string;
} | null): ProfileForm {
  return {
    name: d?.name ?? "",
    phone: d?.phone ?? "",
    licenseNumber: d?.licenseNumber ?? "",
    idProof: d?.idProof ?? "",
    photoUrl: d?.photoUrl ?? "",
    licenseImageUrl: d?.licenseImageUrl ?? "",
    idProofImageUrl: d?.idProofImageUrl ?? "",
  };
}

function DriverTab({
  vehicle,
  driver,
  addDriver,
  updateDriver,
  deleteDriver,
  updateVehicle,
}: DriverTabProps) {
  const navigate = useNavigate();
  const { drivers, vehicles, trips } = useAppContext();

  // ── Assistant driver — a real top-level driver linked via mainDriverId ──
  const assistant = driver
    ? drivers.find((d) => d.isAssistant && d.mainDriverId === driver.id) ?? null
    : null;

  // ── Busy map: which drivers are tied up on an ongoing trip ──────
  // A driver is "busy" if they're the main driver of a truck that has an
  // In-Progress trip — OR an assistant whose main driver is in that state.
  // Value = a short label of the trip, shown in the picker's toast.
  const busyDrivers = useMemo(() => {
    const map = new Map<string, string>();

    // Vehicles that currently have an ongoing trip → the trip label.
    const ongoingByVehicle = new Map<string, string>();
    for (const t of trips) {
      if (t.status !== "In Progress" || !t.vehicleId) continue;
      const label =
        t.from && t.to ? `${t.from} → ${t.to}` : t.from || t.to || "an ongoing";
      // Keep the first ongoing trip found for a vehicle.
      if (!ongoingByVehicle.has(t.vehicleId)) {
        ongoingByVehicle.set(t.vehicleId, label);
      }
    }

    for (const v of vehicles) {
      const label = ongoingByVehicle.get(v.id);
      if (!label || !v.driverId) continue;
      // Main driver of this truck is busy.
      map.set(v.driverId, label);
      // Their assistant (if any) is busy on the same trip.
      const asst = drivers.find(
        (d) => d.isAssistant && d.mainDriverId === v.driverId
      );
      if (asst) map.set(asst.id, label);
    }

    // The driver/assistant currently filling THIS truck's slots aren't
    // "unavailable" from this screen's perspective — they're already here.
    if (driver) map.delete(driver.id);
    if (assistant) map.delete(assistant.id);

    return map;
  }, [vehicles, trips, drivers, driver, assistant]);

  // ── Form state ───────────────────────────────────────────────
  // Fields are always editable here: the tab is a short name + mobile form
  // with one Save, so there's no view/edit toggle to step through.
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<DriverFormErrors>({});
  // The 2nd driver slot stays folded behind a "+" until someone's assigned
  // or the user asks to add one.
  const [showAssistant, setShowAssistant] = useState(() => !!assistant);

  const [driverForm, setDriverForm] = useState<ProfileForm>(() =>
    buildProfileForm(driver)
  );
  const [assistantForm, setAssistantForm] = useState<ProfileForm>(() =>
    buildProfileForm(null)
  );

  // Which slot's driver-picker popup is open (null = closed).
  const [pickerSlot, setPickerSlot] = useState<"main" | "assistant" | null>(null);

  // Re-seed a slot only when a *different* person fills it (picker swap,
  // removal, first save). Syncing on every field change would clobber
  // whatever the user is typing, since the inputs are always live.
  useEffect(() => {
    setDriverForm(buildProfileForm(driver));
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driver?.id]);

  useEffect(() => {
    setAssistantForm(buildProfileForm(assistant));
    if (assistant) setShowAssistant(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.id]);

  // ── Save ─────────────────────────────────────────────────────
  async function handleSave() {
    const validationErrors = validateDriverForm({
      name: driverForm.name,
      phone: driverForm.phone,
      licenseNumber: driverForm.licenseNumber,
      idProof: driverForm.idProof,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors({});
    setSaving(true);

    try {
      const cleaned = {
        name: driverForm.name.trim(),
        phone: driverForm.phone.trim(),
        licenseNumber: driverForm.licenseNumber.trim().toUpperCase(),
        idProof: driverForm.idProof.trim(),
        photoUrl: driverForm.photoUrl,
        licenseImageUrl: driverForm.licenseImageUrl,
        idProofImageUrl: driverForm.idProofImageUrl,
      };

      // 1) Save driver (create + link to vehicle, or update existing)
      let activeDriverId = driver?.id;
      if (driver) {
        await updateDriver({
          ...driver,
          ...cleaned,
        });
      } else {
        const newId = await addDriver({
          ...cleaned,
          licenseStatus: "Reviewing",
          idProofStatus: "Pending",
        });
        await updateVehicle({ ...vehicle, driverId: newId });
        activeDriverId = newId;
      }

      // 2) Save assistant as a SEPARATE top-level driver (so it gets its
      //    own card on /drivers), linked back to the main driver.
      const asstFilled =
        assistantForm.name.trim() ||
        parsePhone(assistantForm.phone).national ||
        assistantForm.licenseNumber.trim() ||
        assistantForm.idProof.trim() ||
        assistantForm.photoUrl ||
        assistantForm.licenseImageUrl ||
        assistantForm.idProofImageUrl;

      if (asstFilled && activeDriverId) {
        const asstData = {
          name: assistantForm.name.trim(),
          phone: assistantForm.phone.trim(),
          licenseNumber: assistantForm.licenseNumber.trim().toUpperCase(),
          idProof: assistantForm.idProof.trim(),
          photoUrl: assistantForm.photoUrl,
          licenseImageUrl: assistantForm.licenseImageUrl,
          idProofImageUrl: assistantForm.idProofImageUrl,
          isAssistant: true,
          mainDriverId: activeDriverId,
        };
        if (assistant) {
          await updateDriver({
            ...assistant,
            ...asstData,
          });
        } else {
          await addDriver({
            ...asstData,
            licenseStatus: "Reviewing",
            idProofStatus: "Pending",
          });
        }
      }

    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveDriver() {
    if (!driver) return;
    await deleteDriver(driver.id);
    await updateVehicle({ ...vehicle, driverId: "" });
  }

  async function handleRemoveAssistant() {
    if (!assistant) return;
    await deleteDriver(assistant.id);
    setAssistantForm(buildProfileForm(null));
    setShowAssistant(false);
  }

  /** Fold away an unsaved 2nd driver slot, discarding whatever was typed. */
  function handleCancelAssistant() {
    setAssistantForm(buildProfileForm(null));
    setShowAssistant(false);
  }

  // ── Replace via picker: link an existing driver into a slot ──────
  async function handleReplaceMain(selected: ReturnType<typeof useAppContext>["drivers"][number]) {
    setPickerSlot(null);
    if (selected.id === driver?.id) return; // already the main driver

    // The picked driver becomes this truck's main driver. If it was an
    // assistant somewhere, clear those flags — it's a main driver now.
    if (selected.isAssistant || selected.mainDriverId) {
      await updateDriver({ ...selected, isAssistant: false, mainDriverId: "" });
    }
    await updateVehicle({ ...vehicle, driverId: selected.id });
  }

  async function handleReplaceAssistant(selected: ReturnType<typeof useAppContext>["drivers"][number]) {
    setPickerSlot(null);
    if (!driver) return; // need a main driver first
    if (selected.id === driver.id) return; // can't assist itself
    if (selected.id === assistant?.id) return; // already the assistant

    // Unlink the previous assistant, if any.
    if (assistant) {
      await updateDriver({ ...assistant, isAssistant: false, mainDriverId: "" });
    }
    // Link the picked driver as this main driver's assistant.
    await updateDriver({ ...selected, isAssistant: true, mainDriverId: driver.id });
  }

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 space-y-6">
        {/* ── Header ──────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">Driver Details</h3>
          {driver && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate(`/drivers/${driver.id}`)}
                className="px-3 py-1.5 rounded-lg border border-blue-600/50 text-blue-400 hover:bg-blue-500/10 text-xs font-medium transition-colors"
              >
                View Full Profile
              </button>
              <button
                onClick={handleRemoveDriver}
                className="px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 text-xs font-medium transition-colors"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {/* ── 1st Driver ──────────────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              1st Driver
            </h4>
            <button
              onClick={() => setPickerSlot("main")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white text-xs font-medium transition-colors"
            >
              <Repeat className="h-3.5 w-3.5" />
              {driver ? "Replace" : "Add from existing"}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Name"
              value={driverForm.name}
              onChange={(v) => {
                setDriverForm({ ...driverForm, name: v });
                setErrors((e) => ({ ...e, name: undefined }));
              }}
              editing
              placeholder="e.g. Ramesh Kumar"
              error={errors.name}
            />
            <FormField
              label="Mobile No."
              value={driverForm.phone}
              onChange={(v) => {
                setDriverForm({ ...driverForm, phone: v });
                setErrors((e) => ({ ...e, phone: undefined }));
              }}
              editing
              placeholder="e.g. 9876543210"
              phone
              error={errors.phone}
            />
          </div>
        </div>

        <div className="border-t border-gray-800" />

        {/* ── 2nd Driver ──────────────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              2nd Driver
              <span className="ml-2 normal-case tracking-normal font-normal text-gray-600">
                optional
              </span>
            </h4>
            {!showAssistant ? (
              <button
                onClick={() => setShowAssistant(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white text-xs font-medium transition-colors"
                title="Add 2nd driver"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            ) : (
            <div className="flex items-center gap-1.5">
              {driver && (
                <button
                  onClick={() => setPickerSlot("assistant")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 hover:text-white text-xs font-medium transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5" />
                  {assistant ? "Replace" : "Assign existing"}
                </button>
              )}
              {assistant && (
                <button
                  onClick={handleRemoveAssistant}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-gray-800 transition-colors"
                  title="Remove 2nd driver"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              {!assistant && (
                <button
                  onClick={handleCancelAssistant}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-200 hover:bg-gray-800 transition-colors"
                  title="Cancel"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            )}
          </div>
          {showAssistant && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Name"
              value={assistantForm.name}
              onChange={(v) => setAssistantForm({ ...assistantForm, name: v })}
              editing
              placeholder="e.g. Suresh Kumar"
            />
            <FormField
              label="Mobile No."
              value={assistantForm.phone}
              onChange={(v) => setAssistantForm({ ...assistantForm, phone: v })}
              editing
              phone
              placeholder="e.g. 9876543210"
            />
          </div>
          )}
        </div>

        {/* ── Save ────────────────────────────────────────── */}
        <div className="flex items-center justify-end pt-4 border-t border-gray-800">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white transition-colors"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {pickerSlot && (
        <DriverPicker
          title={
            pickerSlot === "main"
              ? driver ? "Replace 1st Driver" : "Select 1st Driver"
              : assistant ? "Replace 2nd Driver" : "Assign 2nd Driver"
          }
          // All drivers, minus whoever fills the *other* slot of this truck
          // (a person can't be both 1st and 2nd driver of the same truck).
          drivers={drivers.filter((d) =>
            pickerSlot === "main" ? d.id !== assistant?.id : d.id !== driver?.id
          )}
          currentId={pickerSlot === "main" ? driver?.id : assistant?.id}
          busyDrivers={busyDrivers}
          onSelect={(d) =>
            pickerSlot === "main" ? handleReplaceMain(d) : handleReplaceAssistant(d)
          }
          onClose={() => setPickerSlot(null)}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ── City Search Component ─────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

interface NominatimResult {
  display_name: string;
  address: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
  };
}

interface CitySearchProps {
  value: string;
  onChange: (city: string) => void;
  placeholder: string;
  hasError?: boolean;
}

function CitySearch({ value, onChange, placeholder, hasError }: CitySearchProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Sync external value changes (e.g. when editing an existing trip)
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // Close dropdown on outside click
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const fetchCities = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        q
      )}&countrycodes=in&limit=8&format=json&addressdetails=1`;
      const res = await fetch(url, {
        headers: { "Accept-Language": "en" },
      });
      const data: NominatimResult[] = await res.json();
      const cities = data
        .map((item) => {
          const a = item.address;
          const city =
            a.city || a.town || a.village || a.municipality || a.county || "";
          const state = a.state || "";
          return city ? (state ? `${city}, ${state}` : city) : "";
        })
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i);
      setResults(cities);
      setOpen(cities.length > 0);
    } catch {
      setResults([]);
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleInput(q: string) {
    setQuery(q);
    onChange(q);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchCities(q), 400);
  }

  function select(city: string) {
    setQuery(city);
    onChange(city);
    setResults([]);
    setOpen(false);
  }

  return (
    <div ref={wrapperRef} className="relative flex-1">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500 pointer-events-none" />
        <input
          value={query}
          onChange={(e) => handleInput(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className={`w-full h-10 pl-8 pr-8 rounded-lg bg-gray-800 border text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 transition-colors ${
            hasError
              ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
              : "border-gray-700 focus:border-blue-500 focus:ring-blue-500"
          }`}
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500 animate-spin" />
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute z-50 left-0 right-0 top-11 bg-gray-800 border border-gray-700 rounded-lg shadow-2xl overflow-hidden">
          {results.map((city, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                select(city);
              }}
              className="w-full px-3 py-2.5 text-sm text-left text-gray-200 hover:bg-gray-700 flex items-center gap-2 transition-colors"
            >
              <MapPin className="h-3.5 w-3.5 text-gray-500 shrink-0" />
              {city}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ── Trip Sheet Printing ───────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );
}

function printDate(iso: string | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function printRupees(n: number): string {
  return "\u20B9" + n.toLocaleString("en-IN");
}

/**
 * Render the trip as a printable A4 sheet in its own window and hand it to the
 * browser's print dialog. A separate document keeps the app's dark theme and
 * chrome out of the printout without fighting it in CSS.
 */
function printTripSheet(opts: {
  trip: Trip;
  tripNumber: number | string;
  vehicle: Vehicle;
  driverName: string;
  transporters: Transporter[];
}) {
  const { trip, tripNumber, vehicle, driverName, transporters } = opts;

  const spent = trip.lines.reduce((sum, l) => sum + l.spent, 0);
  const received = trip.lines.reduce((sum, l) => sum + l.received, 0);
  const net = received - spent;

  const field = (label: string, value: string) =>
    `<div class="field"><span class="label">${escapeHtml(label)}</span><span class="value">${escapeHtml(value)}</span></div>`;

  const transporterBlocks = transporters.length
    ? transporters
        .map(
          (t, i) => `
          <div class="party">
            <p class="party-title">Transporter ${i + 1}</p>
            ${field("Name", t.name || "—")}
            ${field("Mobile No.", formatPhone(t.phone) || "—")}
          </div>`
        )
        .join("")
    : `<p class="empty">No transporter recorded.</p>`;

  const financialRows = trip.lines.length
    ? trip.lines
        .map(
          (l) => `
          <tr>
            <td>${escapeHtml(l.detail || "—")}</td>
            <td class="num">${l.spent > 0 ? printRupees(l.spent) : "—"}</td>
            <td class="num">${l.received > 0 ? printRupees(l.received) : "—"}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="3" class="empty-row">No financial entries recorded.</td></tr>`;

  const title = `Trip ${tripNumber} \u2014 ${vehicle.truckNumber}`;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font: 12px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #111827;
    background: #fff;
  }
  h1 { font-size: 20px; margin: 0; letter-spacing: -0.01em; }
  .sheet-head {
    display: flex; align-items: flex-end; justify-content: space-between;
    gap: 16px; padding-bottom: 12px; border-bottom: 2px solid #111827;
  }
  .sheet-head .sub { margin: 4px 0 0; color: #6b7280; font-size: 12px; }
  .badge {
    font-size: 11px; font-weight: 600; text-transform: uppercase;
    letter-spacing: 0.06em; padding: 4px 10px; border-radius: 999px;
    border: 1px solid #111827; white-space: nowrap;
  }
  section { margin-top: 20px; page-break-inside: avoid; }
  h2 {
    font-size: 11px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.08em; color: #6b7280; margin: 0 0 8px;
  }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 20px; }
  .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .field { display: flex; flex-direction: column; gap: 1px; padding: 4px 0; }
  .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
  .value { font-size: 13px; font-weight: 500; }
  .party { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
  .party-title {
    margin: 0 0 6px; font-size: 10px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.06em; color: #6b7280;
  }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; text-align: left; }
  th {
    font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em;
    color: #6b7280; border-bottom: 1px solid #9ca3af;
  }
  th.num, td.num { text-align: right; }
  th:first-child { width: 56%; }
  .empty, .empty-row { color: #6b7280; font-style: italic; }
  .empty-row { text-align: center; padding: 14px; }
  .totals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-top: 10px; }
  .totals .value { font-size: 15px; font-weight: 700; }
  .sign {
    margin-top: 34px; display: grid; grid-template-columns: repeat(2, 1fr);
    gap: 40px; page-break-inside: avoid;
  }
  .sign div { border-top: 1px solid #9ca3af; padding-top: 6px; font-size: 11px; color: #6b7280; }
  footer { margin-top: 26px; font-size: 10px; color: #9ca3af; }
</style>
</head>
<body>
  <div class="sheet-head">
    <div>
      <h1>Trip Sheet #${escapeHtml(String(tripNumber))}</h1>
      <p class="sub">${escapeHtml(vehicle.truckNumber)}${
        vehicle.name ? " \u00B7 " + escapeHtml(vehicle.name) : ""
      }</p>
    </div>
    <span class="badge">${escapeHtml(trip.status)}</span>
  </div>

  <section>
    <h2>Vehicle &amp; Driver</h2>
    <div class="grid">
      ${field("Truck No.", vehicle.truckNumber)}
      ${field("Model", vehicle.model || "—")}
      ${field("Driver", driverName || "Not assigned")}
    </div>
  </section>

  <section>
    <h2>Trip</h2>
    <div class="grid">
      ${field("Start Date", printDate(trip.date))}
      ${field("End Date", printDate(trip.endDate))}
      ${field("Odometer", `${(vehicle.odometer ?? 0).toLocaleString("en-IN")} km`)}
      ${field("Route", `${trip.from || "—"} \u2192 ${trip.to || "—"}`)}
      ${field("Load", `${(trip.loadWeight ?? 0).toLocaleString("en-IN")} Tons`)}
      ${field("Fare", printRupees(trip.totalAmount ?? 0))}
    </div>
  </section>

  <section>
    <h2>Transporter Details</h2>
    <div class="grid-2">${transporterBlocks}</div>
  </section>

  <section>
    <h2>Financial Details</h2>
    <table>
      <thead>
        <tr><th>Details</th><th class="num">Money Spent</th><th class="num">Money Received</th></tr>
      </thead>
      <tbody>${financialRows}</tbody>
    </table>
    <div class="totals">
      ${field("Total Spent", printRupees(spent))}
      ${field("Total Received", printRupees(received))}
      ${field("Net Profit / Loss", `${net >= 0 ? "+" : "-"}${printRupees(Math.abs(net))}`)}
    </div>
  </section>

  <div class="sign">
    <div>Driver Signature</div>
    <div>Authorised Signature</div>
  </div>

  <footer>Printed ${escapeHtml(
    new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
  )} \u00B7 Fleet Manager</footer>
</body>
</html>`;

  const win = window.open("", "_blank", "width=900,height=1000");
  if (!win) {
    // Popup blocked — the caller surfaces this to the user.
    return false;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  // Let the new document lay out before handing it to the print dialog.
  win.setTimeout(() => win.print(), 250);
  return true;
}

// ═══════════════════════════════════════════════════════════════
// ── Trip Tab ──────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

interface TripTabProps {
  vehicleId: string;
  vehicle: ReturnType<typeof useAppContext>["vehicles"][number];
  driverName: string;
  trips: ReturnType<typeof useAppContext>["trips"];
  addTrip: ReturnType<typeof useAppContext>["addTrip"];
  updateTrip: ReturnType<typeof useAppContext>["updateTrip"];
  deleteTrip: ReturnType<typeof useAppContext>["deleteTrip"];
  updateVehicle: ReturnType<typeof useAppContext>["updateVehicle"];
}

type TripFormErrors = {
  from?: string;
  to?: string;
  /** One slot per transporter, index-aligned with `form.transporters`. */
  transporterPhones?: (string | undefined)[];
};

/** A trip form always renders MAX_TRANSPORTERS slots, blank ones included. */
function buildTransporterSlots(source: Transporter[] = []): Transporter[] {
  return Array.from({ length: MAX_TRANSPORTERS }, (_, i) => ({
    name: source[i]?.name ?? "",
    phone: source[i]?.phone || `${DEFAULT_DIAL} `,
  }));
}

function TripTab({ vehicleId, vehicle, driverName, trips, addTrip, updateTrip, deleteTrip, updateVehicle }: TripTabProps) {
  const { bankAccounts } = useAppContext();
  const [editingTrip, setEditingTrip] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("list");
  const [tripErrors, setTripErrors] = useState<TripFormErrors>({});
  const [tripSaving, setTripSaving] = useState(false);
  const [deleteTripTarget, setDeleteTripTarget] = useState<string | null>(null);
  // Saving state for financial line add/remove on the trip detail screen.
  const [finSaving, setFinSaving] = useState(false);
  // Draft for the single "add new entry" input row at the bottom of the table.
  // Date defaults to today and the account to Cash; both stick after a save
  // so a run of entries from the same day/account needs no re-picking.
  const emptyFinDraft = {
    detail: "",
    spent: "",
    received: "",
    date: new Date().toISOString().slice(0, 10),
    accountId: CASH_ACCOUNT_ID,
  };
  const [finDraft, setFinDraft] = useState(emptyFinDraft);
  // Inline End-km (final odometer) editing shown after a trip is delivered.
  const [endKm, setEndKm] = useState("");
  const [endKmError, setEndKmError] = useState<string | undefined>();
  const [endKmSaving, setEndKmSaving] = useState(false);
  // Set when the browser refused the print window, so we can say why.
  const [printBlocked, setPrintBlocked] = useState(false);

  // Sort oldest→newest so Trip #1 is oldest, highest # is newest
  const sortedTrips = [...trips].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  function getTripNumber(tripId: string) {
    const idx = sortedTrips.findIndex((t) => t.id === tripId);
    return idx === -1 ? "?" : idx + 1;
  }

  function openView(tripId: string) {
    if (!openTabs.includes(tripId)) {
      setOpenTabs((prev) => [...prev, tripId]);
    }
    setActiveTab(tripId);
    setShowForm(false);
  }

  function closeTab(tripId: string, e: React.MouseEvent) {
    e.stopPropagation();
    setOpenTabs((prev) => prev.filter((id) => id !== tripId));
    if (activeTab === tripId) setActiveTab("list");
  }

  const emptyForm = {
    date: new Date().toISOString().split("T")[0],
    from: "",
    to: "",
    loadWeight: 0,
    totalAmount: 0,
    transporters: buildTransporterSlots(),
    lines: [] as TripLine[],
    status: "In Progress" as "In Progress" | "Completed",
  };

  const [form, setForm] = useState(emptyForm);

  // Reset per-trip drafts whenever the open trip changes.
  useEffect(() => {
    setFinDraft(emptyFinDraft);
    setEndKm("");
    setEndKmError(undefined);
    setPrintBlocked(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  function openNew() {
    setEditingTrip(null);
    setForm(emptyForm);
    setTripErrors({});
    setShowForm(true);
  }

  function openEdit(tripId: string) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t) return;
    setEditingTrip(tripId);
    setForm({
      date: t.date,
      from: t.from,
      to: t.to,
      loadWeight: t.loadWeight,
      totalAmount: t.totalAmount,
      // Legacy trips fold their dealer trio into the first slot.
      transporters: buildTransporterSlots(tripTransporters(t)),
      lines: t.lines, // carried through unchanged; financial is edited on the detail screen
      status: t.status as "In Progress" | "Completed",
    });
    setTripErrors({});
    setShowForm(true);
  }

  function validateTrip(): boolean {
    const errs: TripFormErrors = {};
    if (!form.from.trim()) errs.from = "Origin city is required.";
    if (!form.to.trim()) errs.to = "Destination city is required.";

    // Transporter numbers are optional: only validate the ones filled in.
    const phoneErrors = form.transporters.map((t) => {
      const { dial, national } = parsePhone(t.phone);
      return national ? validatePhone(dial, national) : undefined;
    });
    if (phoneErrors.some(Boolean)) errs.transporterPhones = phoneErrors;

    if (Object.keys(errs).length > 0) {
      setTripErrors(errs);
      return false;
    }
    return true;
  }

  async function handleSave() {
    if (!validateTrip()) return;
    setTripSaving(true);
    try {
      const cleaned = {
        ...form,
        from: form.from.trim(),
        to: form.to.trim(),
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
      };
      if (editingTrip) {
        await updateTrip({ id: editingTrip, vehicleId, ...cleaned });
        if (!openTabs.includes(editingTrip)) {
          setOpenTabs((prev) => [...prev, editingTrip]);
        }
        setActiveTab(editingTrip);
      } else {
        const newId = await addTrip({ vehicleId, ...cleaned });
        if (newId) {
          setOpenTabs((prev) => (prev.includes(newId) ? prev : [...prev, newId]));
          setActiveTab(newId);
        }
      }
      setShowForm(false);
      setEditingTrip(null);
      setTripErrors({});
    } finally {
      setTripSaving(false);
    }
  }

  async function handleComplete(tripId: string) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t) return;
    // Mark delivered and stamp an end date (defaults to today, editable inline after).
    const endDate = t.endDate || new Date().toISOString().split("T")[0];
    await updateTrip({ ...t, status: "Completed", endDate });
  }

  // Persist an inline change to the trip's end date.
  async function updateTripEndDate(tripId: string, endDate: string) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t || t.locked) return;
    await updateTrip({ ...t, endDate });
  }

  // Lock/unlock the whole trip detail to prevent accidental edits.
  async function toggleLock(tripId: string) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t) return;
    await updateTrip({ ...t, locked: !t.locked });
  }

  // Save the End km (final odometer) onto the vehicle. Odometers only go up.
  async function saveEndKm() {
    const activeTrip = trips.find((tr) => tr.id === activeTab);
    if (activeTrip?.locked) return;
    const km = Number(endKm);
    if (!endKm.trim() || Number.isNaN(km)) {
      setEndKmError("Enter the final odometer reading.");
      return;
    }
    const current = vehicle.odometer ?? 0;
    if (km < current) {
      setEndKmError(`Must be ≥ current ${current.toLocaleString("en-IN")} km.`);
      return;
    }
    setEndKmError(undefined);
    setEndKmSaving(true);
    try {
      await updateVehicle({ ...vehicle, odometer: km });
      setEndKm("");
    } finally {
      setEndKmSaving(false);
    }
  }

  // ── Financial Details (trip detail screen) ───────────────
  // Saved lines render as text rows; new entries are added via the draft row
  // at the bottom and persisted immediately (mirrors the Bank section).
  async function commitFinDraft(tripId: string) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t || t.locked) return;
    const detail = finDraft.detail.trim();
    const spentInput = Number(finDraft.spent) || 0;
    const receivedInput = Number(finDraft.received) || 0;
    // A line is either money spent OR money received, never both.
    const spent = spentInput > 0 ? spentInput : 0;
    const received = spent > 0 ? 0 : receivedInput;
    // Need a label and at least one amount before a line is worth saving.
    if (!detail || (spent <= 0 && received <= 0)) return;
    const line: TripLine = {
      detail,
      spent,
      received,
      date: finDraft.date || new Date().toISOString().slice(0, 10),
      accountId: finDraft.accountId || CASH_ACCOUNT_ID,
    };
    setFinSaving(true);
    try {
      await updateTrip({ ...t, lines: [...t.lines, line] });
      setFinDraft({ ...emptyFinDraft, date: line.date!, accountId: line.accountId! });
    } finally {
      setFinSaving(false);
    }
  }

  async function removeFinLine(tripId: string, index: number) {
    const t = trips.find((tr) => tr.id === tripId);
    if (!t || t.locked) return;
    setFinSaving(true);
    try {
      await updateTrip({ ...t, lines: t.lines.filter((_, i) => i !== index) });
    } finally {
      setFinSaving(false);
    }
  }

  function formatCurrency(n: number) {
    return "₹" + n.toLocaleString("en-IN");
  }

  function handlePrintTrip(trip: ReturnType<typeof useAppContext>["trips"][number]) {
    const opened = printTripSheet({
      trip,
      tripNumber: getTripNumber(trip.id),
      vehicle,
      driverName,
      transporters: tripTransporters(trip),
    });
    setPrintBlocked(!opened);
  }

  async function confirmDeleteTrip() {
    if (!deleteTripTarget) return;
    const id = deleteTripTarget;
    setDeleteTripTarget(null);
    setOpenTabs((prev) => prev.filter((t) => t !== id));
    if (activeTab === id) setActiveTab("list");
    await deleteTrip(id);
  }

  // ── Delete confirmation modal (shared across views) ──────
  const deleteTripModal = deleteTripTarget && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Delete Trip</h2>
        <p className="text-sm text-gray-400">
          Are you sure you want to delete{" "}
          <span className="text-gray-200">Trip #{getTripNumber(deleteTripTarget)}</span>?
          This action cannot be undone.
        </p>
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={() => setDeleteTripTarget(null)}
            className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={confirmDeleteTrip}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white transition-colors"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );

  // ── Tab bar (always rendered) ────────────────────────────
  const tabBar = (
    <div className="flex items-center border-b border-gray-800 overflow-x-auto scrollbar-none">
      {/* Trips list tab */}
      <button
        onClick={() => { setActiveTab("list"); setShowForm(false); }}
        className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors shrink-0 ${
          activeTab === "list" && !showForm
            ? "border-blue-500 text-white"
            : "border-transparent text-gray-500 hover:text-gray-300"
        }`}
      >
        All Trips
      </button>

      {/* Open trip tabs */}
      {openTabs.map((tabId) => {
        const trip = trips.find((t) => t.id === tabId);
        if (!trip) return null;
        const isActive = activeTab === tabId && !showForm;
        return (
          <div
            key={tabId}
            onClick={() => {
              setActiveTab(tabId);
              setShowForm(false);
            }}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
              isActive
                ? "border-blue-500 text-white"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            <span>Trip #{getTripNumber(tabId)}</span>
            <button
              onClick={(e) => closeTab(tabId, e)}
              className={`rounded hover:bg-gray-700 p-0.5 transition-colors ${
                isActive ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-gray-400"
              }`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}

      {/* Add new trip */}
      <button
        onClick={openNew}
        className="flex items-center justify-center px-3 py-2.5 text-gray-500 hover:text-gray-300 border-b-2 border-transparent transition-colors shrink-0"
        title="Add Trip"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );

  // ── Form view ───────────────────────────────────────────
  if (showForm) {
    return (
      <div className="space-y-0">
        {tabBar}
        <div className="pt-5 space-y-6">
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {editingTrip ? "Edit Trip" : "New Trip"}
              </h3>
              <span className="flex items-center gap-1 text-sm font-semibold text-blue-400">
                <Hash className="h-3.5 w-3.5" />
                {editingTrip ? getTripNumber(editingTrip) : sortedTrips.length + 1}
              </span>
            </div>

            {/* Date */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">Trip Date (Start)</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full sm:w-64 h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 transition-colors"
              />
            </div>

            {/* Route — a From box (origin + Transporter 1) beside a To box
                (destination + Transporter 2). */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                {
                  key: "from" as const,
                  title: "From",
                  placeholder: "Search origin city…",
                },
                {
                  key: "to" as const,
                  title: "To",
                  placeholder: "Search destination city…",
                },
              ]).map((side, i) => {
                const t = form.transporters[i];
                const phoneError = tripErrors.transporterPhones?.[i];
                const cityError = tripErrors[side.key];

                function patchTransporter(patch: Partial<Transporter>) {
                  setForm({
                    ...form,
                    transporters: form.transporters.map((slot, j) =>
                      j === i ? { ...slot, ...patch } : slot
                    ),
                  });
                }

                return (
                  <div
                    key={side.key}
                    className="rounded-lg border border-gray-700 bg-gray-800/30 p-4 space-y-4"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                        {side.title} <span className="text-rose-400">*</span>
                      </label>
                      <CitySearch
                        value={form[side.key]}
                        onChange={(city) => {
                          setForm({ ...form, [side.key]: city });
                          setTripErrors((prev) => ({ ...prev, [side.key]: undefined }));
                        }}
                        placeholder={side.placeholder}
                        hasError={!!cityError}
                      />
                      {cityError && (
                        <p className="mt-1 text-xs text-rose-400">{cityError}</p>
                      )}
                    </div>

                    {t && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          Transporter {i + 1}
                          {i > 0 && (
                            <span className="ml-2 normal-case tracking-normal font-normal text-gray-600">
                              optional
                            </span>
                          )}
                        </h4>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Name</label>
                          <input
                            placeholder="e.g. Charbhuja Transport"
                            value={t.name}
                            onChange={(e) => patchTransporter({ name: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Mobile No.</label>
                          <PhoneInput
                            placeholder="e.g. 9445254710"
                            value={t.phone}
                            onChange={(v) => {
                              patchTransporter({ phone: v });
                              setTripErrors((prev) => ({
                                ...prev,
                                transporterPhones: prev.transporterPhones?.map((err, j) =>
                                  j === i ? undefined : err
                                ),
                              }));
                            }}
                            hasError={!!phoneError}
                          />
                          {phoneError && (
                            <p className="mt-1 text-xs text-rose-400">{phoneError}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Cargo & Logistics */}
            <div>
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                Cargo & Logistics
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Load Weight (Tons)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={form.loadWeight || ""}
                    onChange={(e) => setForm({ ...form, loadWeight: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Load Fare (₹)</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={form.totalAmount || ""}
                    onChange={(e) => setForm({ ...form, totalAmount: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>
            </div>

          </div>

          <div className="flex items-center gap-3 justify-end">
            <button
              onClick={() => { setShowForm(false); setEditingTrip(null); setTripErrors({}); }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
            >
              Discard
            </button>
            <button
              onClick={handleSave}
              disabled={tripSaving}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed text-sm font-medium text-white transition-colors"
            >
              {tripSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {tripSaving ? "Saving…" : editingTrip ? "Save Changes" : "Start Trip"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Trip Detail (summary) tab content ───────────────────
  const viewTrip = trips.find((t) => t.id === activeTab);
  if (activeTab !== "list" && viewTrip) {
    const isCompleted = viewTrip.status === "Completed";
    const locked = !!viewTrip.locked;
    const finLines = viewTrip.lines;
    const spent = finLines.reduce((s, l) => s + l.spent, 0);
    const received = finLines.reduce((s, l) => s + l.received, 0);
    const net = received - spent;
    const viewTransporters = tripTransporters(viewTrip);
    const tripDate = new Date(viewTrip.date).toLocaleDateString("en-IN", {
      day: "2-digit", month: "2-digit", year: "numeric",
    });

    return (
      <div className="space-y-0">
        {tabBar}
        <div className="pt-5 space-y-4">
          {/* ── Summary card ─────────────────────────────── */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 space-y-5">
            {/* Header: Trip No + status + Edit */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-base font-semibold text-white">
                  <Hash className="h-4 w-4 text-blue-400" />
                  {getTripNumber(viewTrip.id)}
                </span>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  viewTrip.status === "Completed"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}>
                  {viewTrip.status}
                </span>
              </div>
              {!isCompleted && !locked && (
                <button
                  onClick={() => openEdit(viewTrip.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 text-xs font-medium transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
            </div>

            {/* Start date — plus End date & End km once delivered */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-gray-300 pb-4 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-gray-500 shrink-0" />
                <span className="text-gray-500">Start:</span>
                {tripDate}
              </div>
              {isCompleted && (
                <>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-gray-500 shrink-0" />
                    <span className="text-gray-500">End:</span>
                    <input
                      type="date"
                      value={viewTrip.endDate || ""}
                      disabled={locked}
                      onChange={(e) => updateTripEndDate(viewTrip.id, e.target.value)}
                      className="h-8 px-2 rounded bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 transition-colors [color-scheme:dark] disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Gauge className="h-4 w-4 text-gray-500 shrink-0" />
                      <span className="text-gray-500">End km:</span>
                      <input
                        type="number"
                        placeholder={(vehicle.odometer ?? 0).toLocaleString("en-IN")}
                        value={endKm}
                        disabled={locked}
                        onChange={(e) => { setEndKm(e.target.value); setEndKmError(undefined); }}
                        onKeyDown={(e) => e.key === "Enter" && saveEndKm()}
                        className={`h-8 w-28 px-2 rounded bg-gray-800 border text-sm text-gray-200 text-right placeholder-gray-500 outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                          endKmError ? "border-rose-500 focus:border-rose-500" : "border-gray-700 focus:border-blue-500"
                        }`}
                      />
                      <button
                        onClick={saveEndKm}
                        disabled={locked || endKmSaving || !endKm.trim()}
                        className="flex items-center gap-1 px-2.5 h-8 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-medium text-white transition-colors"
                      >
                        {endKmSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                        Update
                      </button>
                    </div>
                    {endKmError && <p className="text-xs text-rose-400 pl-6">{endKmError}</p>}
                  </div>
                </>
              )}

              <div className="ml-auto flex items-center gap-2">
                {/* Print — opens a clean A4 trip sheet in the print dialog. */}
                <button
                  onClick={() => handlePrintTrip(viewTrip)}
                  title="Print this trip sheet"
                  className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-gray-700 text-gray-400 hover:bg-gray-800 hover:text-white text-xs font-medium transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>

                {/* Lock toggle — freezes all editing for this trip. Always available. */}
                <button
                  onClick={() => toggleLock(viewTrip.id)}
                  title={locked ? "Unlock to edit" : "Lock editing"}
                  className={`flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-xs font-medium transition-colors ${
                    locked
                      ? "border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                      : "border-gray-700 text-gray-400 hover:bg-gray-800"
                  }`}
                >
                  {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                  {locked ? "Locked" : "Lock"}
                </button>
              </div>
            </div>

            {printBlocked && (
              <div className="flex items-start justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                <p className="text-xs text-amber-300">
                  The print window was blocked by your browser. Allow pop-ups for this
                  site, then press Print again.
                </p>
                <button
                  onClick={() => setPrintBlocked(false)}
                  className="text-amber-400 hover:text-amber-200 transition-colors shrink-0"
                  title="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Route + load + fare */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <p className="text-xs text-gray-500 mb-1">Route</p>
                <p className="flex items-center gap-1.5 text-sm font-medium text-white">
                  <MapPin className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                  {viewTrip.from} → {viewTrip.to}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Load</p>
                <p className="flex items-center gap-1.5 text-sm font-medium text-white">
                  <Weight className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                  {viewTrip.loadWeight.toLocaleString("en-IN")} Tons
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Fare</p>
                <p className="flex items-center gap-1 text-sm font-medium text-white">
                  <IndianRupee className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                  {viewTrip.totalAmount.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Transporters — legacy trips keep the old dealer layout so the
                dealer's name isn't dropped from the screen until re-saved. */}
            {hasLegacyDealer(viewTrip) ? (
              <div className="pt-4 border-t border-gray-800">
                <p className="text-xs text-gray-500 mb-3 font-semibold uppercase tracking-wider">
                  Transport Dealer Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Company Name</p>
                    <p className="flex items-center gap-1.5 text-sm text-gray-200">
                      <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                      {viewTrip.companyName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Dealer Name</p>
                    <p className="flex items-center gap-1.5 text-sm text-gray-200">
                      <User className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                      {viewTrip.dealerName || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Mobile Number</p>
                    <p className="flex items-center gap-1.5 text-sm text-gray-200">
                      <Phone className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                      {formatPhone(viewTrip.dealerPhone) || "—"}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              viewTransporters.length > 0 && (
                <div className="pt-4 border-t border-gray-800">
                  <p className="text-xs text-gray-500 mb-3 font-semibold uppercase tracking-wider">
                    Transporter Details
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {viewTransporters.map((t, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-gray-800 bg-gray-800/30 p-4 space-y-3"
                      >
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                          Transporter {i + 1}
                        </p>
                        <div>
                          <p className="text-xs text-gray-500 mb-1">Name</p>
                          <p className="flex items-center gap-1.5 text-sm text-gray-200">
                            <Building2 className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {t.name || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 mb-1">Mobile No.</p>
                          <p className="flex items-center gap-1.5 text-sm text-gray-200">
                            <Phone className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            {formatPhone(t.phone) || "—"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>

          {/* ── Financial Details ───────────────────────── */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Financial Details</p>
            </div>
            <div className="bg-gray-800/50 rounded-lg border border-gray-700 overflow-hidden">
              <table className="w-full text-sm table-fixed">
                {/* Date : Details : Account : Spent : Received, plus a slim actions column. */}
                <colgroup>
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "31%" }} />
                  <col style={{ width: "20%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "17%" }} />
                  <col className="w-10" />
                </colgroup>
                <thead>
                  <tr className="border-b border-gray-700 text-gray-400">
                    <th className="px-4 py-2.5 text-left font-medium">Date</th>
                    <th className="px-4 py-2.5 text-left font-medium">Details</th>
                    <th className="px-4 py-2.5 text-left font-medium">Account</th>
                    <th className="px-4 py-2.5 text-right font-medium">Money Spent</th>
                    <th className="px-4 py-2.5 text-right font-medium">Money Received</th>
                    <th className="px-4 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {/* Saved lines render as plain text rows (not input boxes). */}
                  {finLines.map((line, i) => (
                    <tr key={i} className="border-b border-gray-700 last:border-0 hover:bg-gray-800/30 transition-colors">
                      <td className="px-4 py-3 text-gray-400 text-xs font-mono">
                        {line.date
                          ? new Date(line.date).toLocaleDateString("en-IN", {
                              day: "2-digit", month: "2-digit", year: "2-digit",
                            })
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-300 truncate">{line.detail || "—"}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs truncate">
                        {accountLabel(line.accountId, bankAccounts)}
                      </td>
                      <td className="px-4 py-3 text-right text-rose-400 font-medium">
                        {line.spent > 0 ? formatCurrency(line.spent) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-400 font-medium">
                        {line.received > 0 ? formatCurrency(line.received) : "—"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {!locked && (
                          <button
                            onClick={() => removeFinLine(viewTrip.id, i)}
                            disabled={finSaving}
                            className="text-gray-500 hover:text-rose-400 disabled:opacity-60 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}

                  {finLines.length === 0 && (
                    <tr className="border-b border-gray-700">
                      <td colSpan={6} className="px-4 py-6 text-center text-sm text-gray-500">
                        No financial entries yet.
                      </td>
                    </tr>
                  )}

                  {/* New-entry input row — hidden when the trip is locked. */}
                  {!locked && (
                    <tr>
                      <td className="px-4 py-2">
                        <input
                          type="date"
                          value={finDraft.date}
                          onChange={(e) => setFinDraft({ ...finDraft, date: e.target.value })}
                          aria-label="Entry date"
                          className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-gray-200 outline-none focus:border-blue-500 transition-colors"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          placeholder="e.g. Fuel, Advance Payment"
                          value={finDraft.detail}
                          onChange={(e) => setFinDraft({ ...finDraft, detail: e.target.value })}
                          onKeyDown={(e) => e.key === "Enter" && commitFinDraft(viewTrip.id)}
                          className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <select
                          value={finDraft.accountId}
                          onChange={(e) => setFinDraft({ ...finDraft, accountId: e.target.value })}
                          aria-label="Bank account or cash"
                          className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-xs text-gray-200 outline-none focus:border-blue-500 transition-colors cursor-pointer"
                        >
                          <option value={CASH_ACCOUNT_ID}>Cash</option>
                          {bankAccounts.map((b) => (
                            <option key={b.id} value={b.id}>
                              {accountLabel(b.id, bankAccounts)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          placeholder="0"
                          value={finDraft.spent}
                          // A line is either money spent OR money received, not both.
                          disabled={Number(finDraft.received) > 0}
                          onChange={(e) => setFinDraft({ ...finDraft, spent: e.target.value })}
                          onKeyDown={(e) => e.key === "Enter" && commitFinDraft(viewTrip.id)}
                          className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-sm text-gray-200 text-right placeholder-gray-500 outline-none focus:border-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          placeholder="0"
                          value={finDraft.received}
                          disabled={Number(finDraft.spent) > 0}
                          onChange={(e) => setFinDraft({ ...finDraft, received: e.target.value })}
                          onKeyDown={(e) => e.key === "Enter" && commitFinDraft(viewTrip.id)}
                          className="w-full h-8 px-2 rounded bg-gray-800 border border-gray-700 text-sm text-gray-200 text-right placeholder-gray-500 outline-none focus:border-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-4 py-2"></td>
                    </tr>
                  )}
                </tbody>
              </table>
              {!locked && (
                <button
                  onClick={() => commitFinDraft(viewTrip.id)}
                  disabled={finSaving}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-blue-400 hover:text-blue-300 disabled:opacity-60 transition-colors w-full border-t border-gray-700"
                >
                  {finSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                  {finSaving ? "Saving…" : "Add Entry"}
                </button>
              )}
            </div>
          </div>

          {/* ── Financial Summary ────────────────────────── */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
            <p className="text-xs text-gray-500 mb-3 font-semibold uppercase tracking-wider">Financial Summary</p>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500 mb-1">Total Spent</p>
                <p className="text-base font-bold text-rose-400">{formatCurrency(spent)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Total Received</p>
                <p className="text-base font-bold text-emerald-400">{formatCurrency(received)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Net Profit / Loss</p>
                <p className={`text-base font-bold ${net >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {net >= 0 ? "+" : ""}{formatCurrency(net)}
                </p>
              </div>
            </div>
          </div>

          {/* ── Actions (hidden while locked) ────────────── */}
          {!locked && (
            <div className="flex items-center justify-end gap-2">
              {!isCompleted && (
                <button
                  onClick={() => handleComplete(viewTrip.id)}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white transition-colors"
                >
                  Delivered
                </button>
              )}
              <button
                onClick={() => setDeleteTripTarget(viewTrip.id)}
                className="px-4 py-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-xs font-medium transition-colors"
              >
                Delete
              </button>
            </div>
          )}
        </div>
        {deleteTripModal}
      </div>
    );
  }

  // ── Trip List tab content ───────────────────────────────
  return (
    <div className="space-y-0">
      {tabBar}
      <div className="pt-5 space-y-3">
        {trips.length === 0 ? (
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center">
            <MapPin className="h-10 w-10 text-gray-600 mx-auto mb-3" />
            <p className="text-sm text-gray-500">No trips recorded for this vehicle yet.</p>
          </div>
        ) : (
          sortedTrips.map((t) => {
            const spent = t.lines.reduce((s, l) => s + l.spent, 0);
            const received = t.lines.reduce((s, l) => s + l.received, 0);
            return (
              <div
                key={t.id}
                className="bg-gray-900 rounded-xl border border-gray-800 p-4 hover:border-gray-700 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                        Trip #{getTripNumber(t.id)}
                      </span>
                      <span className="text-sm font-medium text-white">
                        {t.from} → {t.to}
                      </span>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          t.status === "Completed"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-amber-500/15 text-amber-400"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {new Date(t.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {t.loadWeight.toLocaleString("en-IN")} Tons ·{" "}
                      {formatCurrency(t.totalAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-rose-400">Spent: {formatCurrency(spent)}</span>
                    <span className="text-emerald-400">Received: {formatCurrency(received)}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => openView(t.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors"
                      >
                        View
                      </button>
                      {t.status !== "Completed" && (
                        <button
                          onClick={() => handleComplete(t.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white transition-colors"
                        >
                          Delivered
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTripTarget(t.id)}
                        className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 text-xs font-medium transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      {deleteTripModal}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ── Maintenance Tab ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

interface MaintenanceEntry {
  id: string;
  date: string;
  description: string;
  cost: number;
}

export function MaintenanceTab({ vehicleId }: { vehicleId: string }) {
  const { uid } = useAuth();
  const [entries, setEntries] = useState<MaintenanceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    description: "",
    cost: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    const col = collection(db, "users", uid, "vehicles", vehicleId, "maintenance");
    getDocs(col)
      .then((snap) => {
        setEntries(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MaintenanceEntry)
        );
      })
      .finally(() => setLoading(false));
  }, [uid, vehicleId]);

  const total = entries.reduce((sum, e) => sum + (e.cost || 0), 0);
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  async function handleAdd() {
    const cost = parseFloat(form.cost.replace(/[^0-9.]/g, ""));
    if (!form.description.trim()) { setError("Description is required."); return; }
    if (!form.date) { setError("Date is required."); return; }
    if (!Number.isFinite(cost) || cost <= 0) { setError("Enter a valid cost."); return; }
    if (!uid) return;
    setError(null);
    setSaving(true);
    try {
      const data = { date: form.date, description: form.description.trim(), cost };
      const col = collection(db, "users", uid, "vehicles", vehicleId, "maintenance");
      const ref = await addDoc(col, data);
      setEntries((prev) => [...prev, { id: ref.id, ...data }]);
      setForm({ date: new Date().toISOString().split("T")[0], description: "", cost: "" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || !uid) return;
    await deleteDoc(doc(db, "users", uid, "vehicles", vehicleId, "maintenance", deleteTarget));
    setEntries((prev) => prev.filter((e) => e.id !== deleteTarget));
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
            <Wrench className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <p className="text-xs text-gray-500">Total Maintenance Cost</p>
            <p className="text-2xl font-semibold text-amber-400">₹{total.toLocaleString("en-IN")}</p>
          </div>
        </div>
        <p className="text-xs text-gray-500">{entries.length} entr{entries.length === 1 ? "y" : "ies"}</p>
      </div>

      {/* Add entry */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Add Cost Entry</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[10rem_1fr_9rem_auto] gap-3 items-end">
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
            <label className="block text-xs text-gray-500 mb-1">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Oil change, brake pads"
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Cost (₹)</label>
            <input
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value.replace(/[^0-9.]/g, "") })}
              inputMode="numeric"
              placeholder="0"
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

      {/* List */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-24">
            <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-28 text-gray-500 text-sm gap-2">
            <Wrench className="h-6 w-6 opacity-40" />
            No maintenance entries yet
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 font-medium text-right">Cost</th>
                <th className="px-5 py-3 font-medium w-10"></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) => (
                <tr key={e.id} className="border-b border-gray-800 last:border-0 hover:bg-gray-800/50 transition-colors">
                  <td className="px-5 py-3 text-gray-300">
                    {new Date(e.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-5 py-3 text-gray-300">{e.description}</td>
                  <td className="px-5 py-3 text-right text-amber-400 font-medium">₹{e.cost.toLocaleString("en-IN")}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      onClick={() => setDeleteTarget(e.id)}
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
            <h2 className="text-lg font-semibold text-white">Delete Entry</h2>
            <p className="text-sm text-gray-400">Remove this maintenance cost entry? This cannot be undone.</p>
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

// ═══════════════════════════════════════════════════════════════
// ── Truck Docs Tab ────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════

const DOC_TAGS = ["RC", "Insurance", "Permit", "Fitness", "PUC", "Other"] as const;
type DocTag = (typeof DOC_TAGS)[number];

/** One file inside a document entry. Its bytes live in a sub-document. */
interface DocFileRef {
  id: string;
  name: string;
  kind: "image" | "pdf";
}

/**
 * A document entry can hold several images/PDFs. Each file is stored as its
 * own Firestore doc under `documents/{id}/files/{fileId}` so one entry isn't
 * squeezed into Firestore's 1 MB-per-document limit.
 */
interface TruckDoc {
  id: string;
  name: string;
  tag: DocTag;
  files?: DocFileRef[];
  /** Small preview of the first image, shown on the card. */
  thumbUrl?: string;
  /** @deprecated Single inline image from before multi-file entries. */
  imageUrl?: string;
}

/** A file picked in the Add form, not yet saved. */
interface PendingFile extends DocFileRef {
  dataUrl: string;
  thumbUrl?: string;
}

/** Firestore rejects a document over 1 MiB; leave room for the field name. */
const MAX_FILE_DATA_URL = 1_000_000;

const tagColor: Record<DocTag, string> = {
  RC: "bg-blue-500/15 text-blue-400",
  Insurance: "bg-emerald-500/15 text-emerald-400",
  Permit: "bg-purple-500/15 text-purple-400",
  Fitness: "bg-amber-500/15 text-amber-400",
  PUC: "bg-cyan-500/15 text-cyan-400",
  Other: "bg-gray-600/40 text-gray-300",
};

/** Files on an entry, treating a legacy single-image entry as one file. */
function docFiles(d: TruckDoc): DocFileRef[] {
  if (d.files?.length) return d.files;
  return d.imageUrl ? [{ id: "legacy", name: d.name, kind: "image" }] : [];
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Turn a data: URL into a blob: URL — browsers won't render PDFs from data: URLs in frames. */
function dataUrlToObjectUrl(dataUrl: string): string {
  const [head, body] = dataUrl.split(",", 2);
  const mime = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

export function TruckDocsTab({ vehicleId }: { vehicleId: string }) {
  const { uid } = useAuth();
  const [docs, setDocs] = useState<TruckDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [filter, setFilter] = useState<DocTag | "All">("All");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [viewing, setViewing] = useState<TruckDoc | null>(null);

  const [form, setForm] = useState<{ name: string; tag: DocTag; files: PendingFile[] }>({
    name: "", tag: "RC", files: [],
  });
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const docsCol = useCallback(
    () => collection(db, "users", uid!, "vehicles", vehicleId, "documents"),
    [uid, vehicleId]
  );

  useEffect(() => {
    if (!uid) { setLoading(false); return; }
    getDocs(docsCol())
      .then((snap) => {
        setDocs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as TruckDoc));
      })
      .finally(() => setLoading(false));
  }, [uid, docsCol]);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;
    setReading(true);
    const added: PendingFile[] = [];
    const tooBig: string[] = [];
    try {
      for (const file of picked) {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        const isImage = file.type.startsWith("image/");
        if (!isPdf && !isImage) continue;
        try {
          if (isPdf) {
            const dataUrl = await readAsDataUrl(file);
            if (dataUrl.length > MAX_FILE_DATA_URL) { tooBig.push(file.name); continue; }
            added.push({ id: crypto.randomUUID(), name: file.name, kind: "pdf", dataUrl });
          } else {
            // Big enough to read a scanned document, small enough to store.
            const dataUrl = await resizeImageToBase64(file, 1600);
            if (dataUrl.length > MAX_FILE_DATA_URL) { tooBig.push(file.name); continue; }
            const thumbUrl = await resizeImageToBase64(file, 400);
            added.push({ id: crypto.randomUUID(), name: file.name, kind: "image", dataUrl, thumbUrl });
          }
        } catch {
          // Unreadable file — skip it.
        }
      }
    } finally {
      setReading(false);
    }
    setForm((f) => ({ ...f, files: [...f.files, ...added] }));
    setError(
      tooBig.length
        ? `Too large to store (max ~700 KB per PDF): ${tooBig.join(", ")}`
        : null
    );
  }

  function removePending(id: string) {
    setForm((f) => ({ ...f, files: f.files.filter((p) => p.id !== id) }));
  }

  async function handleAdd() {
    if (!form.name.trim()) { setError("Document name is required."); return; }
    if (form.files.length === 0) { setError("Please upload at least one image or PDF."); return; }
    if (!uid) return;
    setError(null);
    setSaving(true);
    try {
      const parentRef = doc(docsCol());
      const files: DocFileRef[] = form.files.map(({ id, name, kind }) => ({ id, name, kind }));
      const thumbUrl = form.files.find((f) => f.thumbUrl)?.thumbUrl ?? "";
      const data = { name: form.name.trim(), tag: form.tag, files, thumbUrl };

      // Files first, parent last: a half-finished save never shows up as an
      // entry pointing at missing files.
      for (const f of form.files) {
        await setDoc(doc(parentRef, "files", f.id), { data: f.dataUrl });
      }
      await setDoc(parentRef, data);

      setDocs((prev) => [...prev, { id: parentRef.id, ...data }]);
      setForm({ name: "", tag: form.tag, files: [] });
    } catch {
      setError("Couldn't save the document. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || !uid) return;
    const target = docs.find((d) => d.id === deleteTarget);
    const parentRef = doc(docsCol(), deleteTarget);
    for (const f of target?.files ?? []) {
      await deleteDoc(doc(parentRef, "files", f.id));
    }
    await deleteDoc(parentRef);
    setDocs((prev) => prev.filter((d) => d.id !== deleteTarget));
    setDeleteTarget(null);
  }

  const visible = filter === "All" ? docs : docs.filter((d) => d.tag === filter);

  return (
    <div className="space-y-6">
      {/* Add doc */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Add Document</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_10rem_auto] gap-3 items-end">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Document Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. RC Book, Insurance 2024"
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Tag</label>
            <select
              value={form.tag}
              onChange={(e) => setForm({ ...form, tag: e.target.value as DocTag })}
              className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 outline-none focus:border-blue-500 transition-colors"
            >
              {DOC_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={reading}
              className="h-10 flex items-center gap-1.5 px-3 rounded-lg border border-gray-700 text-gray-300 hover:bg-gray-800 disabled:opacity-60 text-sm font-medium transition-colors"
            >
              {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {form.files.length ? "Add more" : "Upload"}
            </button>
            <button
              onClick={handleAdd}
              disabled={saving || reading}
              className="h-10 flex items-center gap-1.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-medium text-white transition-colors"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {saving ? "Saving…" : "Add"}
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="hidden"
            onChange={handleFiles}
          />
        </div>
        <p className="text-xs text-gray-500">
          You can select several images and PDFs at once — they're saved together as one document.
        </p>
        {form.files.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {form.files.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg bg-gray-800 border border-gray-700 max-w-[14rem]"
              >
                {f.kind === "image" ? (
                  <img src={f.thumbUrl} alt="" className="h-8 w-8 rounded object-cover shrink-0" />
                ) : (
                  <div className="h-8 w-8 rounded bg-rose-500/15 flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 text-rose-400" />
                  </div>
                )}
                <span className="text-xs text-gray-300 truncate" title={f.name}>{f.name}</span>
                <button
                  onClick={() => removePending(f.id)}
                  className="p-0.5 rounded text-gray-500 hover:text-rose-400 shrink-0"
                  title="Remove"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-gray-500 flex items-center gap-1"><Tag className="h-3.5 w-3.5" />Filter:</span>
        {(["All", ...DOC_TAGS] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`text-xs font-medium px-3 py-1 rounded-full border transition-colors ${
              filter === t
                ? "border-blue-500 bg-blue-500/15 text-blue-400"
                : "border-gray-700 text-gray-400 hover:border-gray-600 hover:text-gray-200"
            }`}
          >
            {t}
            {t !== "All" && (
              <span className="ml-1 text-gray-500">{docs.filter((d) => d.tag === t).length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Doc grid */}
      {loading ? (
        <div className="flex items-center justify-center h-24">
          <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-28 rounded-xl border border-dashed border-gray-700 text-gray-500 text-sm gap-2">
          <FileText className="h-6 w-6 opacity-40" />
          {docs.length === 0 ? "No documents yet" : "No documents match this filter"}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {visible.map((d) => {
            const files = docFiles(d);
            const preview = d.thumbUrl || d.imageUrl;
            const pdfs = files.filter((f) => f.kind === "pdf").length;
            return (
              <div key={d.id} className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden group">
                <button
                  type="button"
                  onClick={() => setViewing(d)}
                  className="relative block w-full h-32 bg-gray-800 overflow-hidden"
                >
                  {preview ? (
                    <img src={preview} alt={d.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-1 text-rose-400">
                      <FileText className="h-8 w-8" />
                      <span className="text-[10px] font-semibold uppercase tracking-wider">PDF</span>
                    </div>
                  )}
                  {files.length > 1 && (
                    <span className="absolute top-2 right-2 text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/70 text-gray-100">
                      {files.length} files{pdfs ? ` · ${pdfs} PDF` : ""}
                    </span>
                  )}
                </button>
                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-white truncate" title={d.name}>{d.name}</p>
                    <button
                      onClick={() => setDeleteTarget(d.id)}
                      className="p-1 rounded-lg text-gray-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${tagColor[d.tag]}`}>{d.tag}</span>
                    <button
                      onClick={() => setViewing(d)}
                      className="text-xs text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
                    >
                      <Eye className="h-3 w-3" />View
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Delete Document</h2>
            <p className="text-sm text-gray-400">Remove this document and all its files? This cannot be undone.</p>
            <div className="flex items-center gap-3 justify-end">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={handleDelete} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-medium text-white transition-colors">Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {viewing && uid && (
        <DocViewer
          entry={viewing}
          fileRef={(fileId) => doc(docsCol(), viewing.id, "files", fileId)}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

/** Full-screen viewer that pages through every image/PDF on one entry. */
function DocViewer({
  entry,
  fileRef,
  onClose,
}: {
  entry: TruckDoc;
  fileRef: (fileId: string) => ReturnType<typeof doc>;
  onClose: () => void;
}) {
  const files = docFiles(entry);
  const [index, setIndex] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const current = files[index];

  // Load the current file's bytes on demand and expose them as a blob: URL.
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setFailed(false);
    const load = async () => {
      const dataUrl =
        current.id === "legacy"
          ? entry.imageUrl ?? ""
          : ((await getDoc(fileRef(current.id))).data()?.data as string | undefined) ?? "";
      if (!dataUrl) throw new Error("missing");
      objectUrl = dataUrlToObjectUrl(dataUrl);
      if (!cancelled) setUrl(objectUrl);
    };
    load().catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id, current?.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-gray-950">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-800">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{entry.name}</p>
            {current && (
              <p className="text-xs text-gray-500 truncate">
                {current.name} · {index + 1} of {files.length}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                download={current?.name}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-300 hover:bg-gray-800 transition-colors"
              >
                Open / Download
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-0 flex items-center justify-center bg-black">
          {failed ? (
            <p className="text-sm text-gray-500">Couldn't load this file.</p>
          ) : !url ? (
            <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
          ) : current?.kind === "pdf" ? (
            <iframe src={url} title={current.name} className="h-full w-full bg-white" />
          ) : (
            <img src={url} alt={current?.name} className="max-h-full max-w-full object-contain" />
          )}

          {files.length > 1 && (
            <>
              <button
                onClick={() => setIndex((i) => (i - 1 + files.length) % files.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-gray-200 hover:text-white"
                title="Previous file"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={() => setIndex((i) => (i + 1) % files.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/70 text-gray-200 hover:text-white"
                title="Next file"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {files.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-4 py-3 border-t border-gray-800">
            {files.map((f, i) => (
              <button
                key={f.id}
                onClick={() => setIndex(i)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap border transition-colors ${
                  i === index
                    ? "border-blue-500 bg-blue-500/15 text-blue-300"
                    : "border-gray-700 text-gray-400 hover:text-gray-200"
                }`}
              >
                <FileText className={`h-3.5 w-3.5 ${f.kind === "pdf" ? "text-rose-400" : "text-gray-500"}`} />
                <span className="max-w-[10rem] truncate">{f.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
