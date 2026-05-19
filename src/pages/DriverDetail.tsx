import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../hooks/useAuth";
import { useAppContext, type AssistantDriver } from "../context/AppContext";
import {
  ChevronLeft,
  User,
  Camera,
  Pencil,
  Trash2,
  ImagePlus,
  X,
} from "lucide-react";

function resizeImageToBase64(file: File, maxPx = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const ratio = Math.min(maxPx / img.width, maxPx / img.height, 1);
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas unavailable")); return; }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Image load failed"));
    };
    img.src = objectUrl;
  });
}

type DriverForm = {
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  photoUrl: string;
  licenseImageUrl: string;
  idProofImageUrl: string;
};

type AssistantForm = {
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  photoUrl: string;
  licenseImageUrl: string;
  idProofImageUrl: string;
};

export default function DriverDetail() {
  const { id: driverId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { uid } = useAuth();
  const { drivers, updateDriver, trips, vehicles } = useAppContext();

  const driver = drivers.find((d) => d.id === driverId);

  const assignedVehicles = driver
    ? vehicles.filter((v) => v.driverId === driver.id)
    : [];

  const connectedTrips = driver
    ? trips.filter((t) => assignedVehicles.some((v) => v.id === t.vehicleId))
    : [];

  // ── Assistant driver (first one) ─────────────────────────
  const [assistants, setAssistants] = useState<AssistantDriver[]>([]);
  const [loadingAssistants, setLoadingAssistants] = useState(true);
  const assistant = assistants[0] ?? null;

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
  });

  const buildAssistantForm = (a?: AssistantDriver | null): AssistantForm => ({
    name: a?.name ?? "",
    phone: a?.phone ?? "",
    licenseNumber: a?.licenseNumber ?? "",
    idProof: a?.idProof ?? "",
    photoUrl: a?.photoUrl ?? "",
    licenseImageUrl: a?.licenseImageUrl ?? "",
    idProofImageUrl: a?.idProofImageUrl ?? "",
  });

  const [driverForm, setDriverForm] = useState<DriverForm>(buildDriverForm);
  const [assistantForm, setAssistantForm] = useState<AssistantForm>(() =>
    buildAssistantForm(null)
  );
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxTitle, setLightboxTitle] = useState<string>("");

  function openLightbox(src: string, title: string) {
    setLightboxImage(src);
    setLightboxTitle(title);
  }

  function closeLightbox() {
    setLightboxImage(null);
    setLightboxTitle("");
  }

  // Reset forms when driver or assistant changes externally
  useEffect(() => {
    if (!editing) setDriverForm(buildDriverForm());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driver?.id, driver?.name, driver?.phone, driver?.licenseNumber, driver?.idProof, driver?.photoUrl, driver?.licenseImageUrl, driver?.idProofImageUrl]);

  useEffect(() => {
    if (!editing) setAssistantForm(buildAssistantForm(assistant));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.id, assistant?.name, assistant?.phone, assistant?.licenseNumber, assistant?.idProof, assistant?.photoUrl, assistant?.licenseImageUrl, assistant?.idProofImageUrl]);

  // ── Fetch assistant drivers ──────────────────────────────
  useEffect(() => {
    if (!uid || !driverId) return;
    const col = collection(
      db,
      "users",
      uid,
      "drivers",
      driverId,
      "assistantDrivers"
    );
    getDocs(col)
      .then((snap) => {
        setAssistants(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AssistantDriver)
        );
      })
      .finally(() => setLoadingAssistants(false));
  }, [uid, driverId]);

  // ── Image upload handlers ────────────────────────────────
  const driverPhotoRef = useRef<HTMLInputElement>(null);
  const driverLicenseRef = useRef<HTMLInputElement>(null);
  const driverIdProofRef = useRef<HTMLInputElement>(null);
  const asstPhotoRef = useRef<HTMLInputElement>(null);
  const asstLicenseRef = useRef<HTMLInputElement>(null);
  const asstIdProofRef = useRef<HTMLInputElement>(null);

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

  // ── Save ────────────────────────────────────────────────
  async function handleSave() {
    if (!driver || !uid || !driverId) return;
    setSaving(true);
    try {
      // 1) Update main driver
      await updateDriver({
        ...driver,
        name: driverForm.name.trim(),
        phone: driverForm.phone.trim(),
        licenseNumber: driverForm.licenseNumber.trim().toUpperCase(),
        idProof: driverForm.idProof.trim(),
        photoUrl: driverForm.photoUrl,
        licenseImageUrl: driverForm.licenseImageUrl,
        idProofImageUrl: driverForm.idProofImageUrl,
      });

      // 2) Save assistant (create / update / skip if empty)
      const asstFilled =
        assistantForm.name.trim() ||
        assistantForm.phone.trim() ||
        assistantForm.licenseNumber.trim() ||
        assistantForm.idProof.trim() ||
        assistantForm.photoUrl ||
        assistantForm.licenseImageUrl ||
        assistantForm.idProofImageUrl;

      if (asstFilled) {
        const asstData = {
          name: assistantForm.name.trim(),
          phone: assistantForm.phone.trim(),
          licenseNumber: assistantForm.licenseNumber.trim().toUpperCase(),
          idProof: assistantForm.idProof.trim(),
          photoUrl: assistantForm.photoUrl,
          licenseImageUrl: assistantForm.licenseImageUrl,
          idProofImageUrl: assistantForm.idProofImageUrl,
        };
        const colRef = collection(
          db,
          "users",
          uid,
          "drivers",
          driverId,
          "assistantDrivers"
        );

        if (assistant) {
          await updateDoc(
            doc(
              db,
              "users",
              uid,
              "drivers",
              driverId,
              "assistantDrivers",
              assistant.id
            ),
            asstData
          );
          setAssistants((prev) =>
            prev.map((a) =>
              a.id === assistant.id ? { ...a, ...asstData } : a
            )
          );
        } else {
          const ref = await addDoc(colRef, asstData);
          setAssistants((prev) => [...prev, { id: ref.id, ...asstData }]);
        }
      }

      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setDriverForm(buildDriverForm());
    setAssistantForm(buildAssistantForm(assistant));
    setEditing(false);
  }

  async function handleRemoveAssistant() {
    if (!assistant || !uid || !driverId) return;
    await deleteDoc(
      doc(
        db,
        "users",
        uid,
        "drivers",
        driverId,
        "assistantDrivers",
        assistant.id
      )
    );
    setAssistants((prev) => prev.filter((a) => a.id !== assistant.id));
    setAssistantForm(buildAssistantForm(null));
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
          <h1 className="text-2xl font-semibold text-white">Driver Profile</h1>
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
            onClick={() => setEditing(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-700 text-gray-200 hover:bg-gray-800 text-sm font-medium transition-colors"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════════════
           Single Card — Main Driver + Assistant Driver
         ══════════════════════════════════════════════════ */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6">
        {/* ── TOP: Main Driver (two columns) ─────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT: Driver Profile */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <PhotoAvatar
                src={driverForm.photoUrl}
                editing={editing}
                size="lg"
                onClick={() => editing && driverPhotoRef.current?.click()}
              />
              <input
                ref={driverPhotoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleImageUpload(e, (url) =>
                    setDriverForm((f) => ({ ...f, photoUrl: url }))
                  )
                }
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-500 mb-1">Profile photo</p>
                <div className="flex flex-wrap items-center gap-3">
                  {editing && (
                    <button
                      onClick={() => driverPhotoRef.current?.click()}
                      className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      {driverForm.photoUrl ? "Change photo" : "Upload photo"}
                    </button>
                  )}
                  {driverForm.photoUrl && (
                    <button
                      type="button"
                      onClick={() => openLightbox(driverForm.photoUrl, "Driver photo")}
                      className="text-xs text-gray-300 hover:text-white transition-colors"
                    >
                      View photo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <FormField
              label="Driver Name"
              value={driverForm.name}
              onChange={(v) => setDriverForm({ ...driverForm, name: v })}
              editing={editing}
              placeholder="e.g. Ramesh Kumar"
            />
            <FormField
              label="Mobile"
              value={driverForm.phone}
              onChange={(v) =>
                setDriverForm({
                  ...driverForm,
                  phone: v.replace(/\D/g, "").slice(0, 10),
                })
              }
              editing={editing}
              placeholder="e.g. 9876543210"
              maxLength={10}
            />
          </div>

          {/* RIGHT: Driver Documents */}
          <div className="space-y-5">
            <h3 className="text-sm font-semibold text-white">Documents</h3>

            <DocumentCard
              title="License"
              numberLabel="License No."
              numberValue={driverForm.licenseNumber}
              onNumberChange={(v) =>
                setDriverForm({ ...driverForm, licenseNumber: v.toUpperCase() })
              }
              imageUrl={driverForm.licenseImageUrl}
              onImageClick={() => editing && driverLicenseRef.current?.click()}
              onImageView={() => openLightbox(driverForm.licenseImageUrl, "Driver License")}
              onImageRemove={() =>
                setDriverForm({ ...driverForm, licenseImageUrl: "" })
              }
              editing={editing}
            />
            <input
              ref={driverLicenseRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setDriverForm((f) => ({ ...f, licenseImageUrl: url }))
                )
              }
            />

            <DocumentCard
              title="Aadhar / PAN"
              numberLabel="No."
              numberValue={driverForm.idProof}
              onNumberChange={(v) =>
                setDriverForm({ ...driverForm, idProof: v })
              }
              imageUrl={driverForm.idProofImageUrl}
              onImageClick={() => editing && driverIdProofRef.current?.click()}
              onImageView={() => openLightbox(driverForm.idProofImageUrl, "Driver Aadhar / PAN")}
              onImageRemove={() =>
                setDriverForm({ ...driverForm, idProofImageUrl: "" })
              }
              editing={editing}
            />
            <input
              ref={driverIdProofRef}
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

        {/* ── FULL-WIDTH DIVIDER ──────────────────────────── */}
        <div className="border-t border-gray-800 my-8" />

        {/* ── BOTTOM: Assistant Driver (two columns) ─────── */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-white">Assistant Driver</h3>
          {!editing && assistant && (
            <button
              onClick={handleRemoveAssistant}
              className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-gray-800 transition-colors"
              title="Remove assistant"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT: Assistant Profile (compact) */}
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <PhotoAvatar
                src={assistantForm.photoUrl}
                editing={editing}
                size="sm"
                onClick={() => editing && asstPhotoRef.current?.click()}
              />
              <input
                ref={asstPhotoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleImageUpload(e, (url) =>
                    setAssistantForm((f) => ({ ...f, photoUrl: url }))
                  )
                }
              />
              <div className="flex flex-wrap items-center gap-3">
                {editing && (
                  <button
                    onClick={() => asstPhotoRef.current?.click()}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    {assistantForm.photoUrl ? "Change photo" : "Upload photo"}
                  </button>
                )}
                {assistantForm.photoUrl && (
                  <button
                    type="button"
                    onClick={() => openLightbox(assistantForm.photoUrl, "Assistant photo")}
                    className="text-xs text-gray-300 hover:text-white transition-colors"
                  >
                    View photo
                  </button>
                )}
              </div>
            </div>

            <FormField
              label="Name"
              value={assistantForm.name}
              onChange={(v) => setAssistantForm({ ...assistantForm, name: v })}
              editing={editing}
              placeholder="Assistant name"
            />
            <FormField
              label="Mobile No."
              value={assistantForm.phone}
              onChange={(v) =>
                setAssistantForm({
                  ...assistantForm,
                  phone: v.replace(/\D/g, "").slice(0, 10),
                })
              }
              editing={editing}
              placeholder="e.g. 9876543210"
              maxLength={10}
            />
          </div>

          {/* RIGHT: Assistant Doc. (compact rows) */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Doc.
            </h4>

            <CompactDocRow
              label="License No."
              value={assistantForm.licenseNumber}
              onChange={(v) =>
                setAssistantForm({
                  ...assistantForm,
                  licenseNumber: v.toUpperCase(),
                })
              }
              imageUrl={assistantForm.licenseImageUrl}
              onImageClick={() => editing && asstLicenseRef.current?.click()}
              onImageView={() => openLightbox(assistantForm.licenseImageUrl, "Assistant License")}
              onImageRemove={() =>
                setAssistantForm({ ...assistantForm, licenseImageUrl: "" })
              }
              editing={editing}
            />
            <input
              ref={asstLicenseRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setAssistantForm((f) => ({ ...f, licenseImageUrl: url }))
                )
              }
            />

            <CompactDocRow
              label="Aadhar No."
              value={assistantForm.idProof}
              onChange={(v) =>
                setAssistantForm({ ...assistantForm, idProof: v })
              }
              imageUrl={assistantForm.idProofImageUrl}
              onImageClick={() => editing && asstIdProofRef.current?.click()}
              onImageView={() => openLightbox(assistantForm.idProofImageUrl, "Assistant Aadhar / PAN")}
              onImageRemove={() =>
                setAssistantForm({ ...assistantForm, idProofImageUrl: "" })
              }
              editing={editing}
            />
            <input
              ref={asstIdProofRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageUpload(e, (url) =>
                  setAssistantForm((f) => ({ ...f, idProofImageUrl: url }))
                )
              }
            />
          </div>
        </div>

        {/* ── Cancel / Save (inside the card) ─────────────── */}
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

      {/* ── Connected Trips ─────────────────────────────── */}
      {!loadingAssistants && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Connected Trips</h2>
          {connectedTrips.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-700 bg-gray-900 p-6 text-sm text-gray-400">
              No trips are currently connected to this driver's assigned truck.
            </div>
          ) : (
            <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Vehicle</th>
                    <th className="px-5 py-3 font-medium">Route</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {connectedTrips.map((trip) => {
                    const amount = trip.lines.reduce(
                      (sum, line) => sum + line.received - line.spent,
                      0
                    );
                    const vehicle = vehicles.find(
                      (v) => v.id === trip.vehicleId
                    );
                    return (
                      <tr
                        key={trip.id}
                        className="border-b border-gray-800 last:border-0 hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="px-5 py-3 text-gray-300">
                          {new Date(trip.date).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-5 py-3 text-gray-300">
                          {vehicle?.truckNumber ||
                            vehicle?.name ||
                            trip.vehicleId}
                        </td>
                        <td className="px-5 py-3 text-gray-300">
                          {trip.from} → {trip.to}
                        </td>
                        <td className="px-5 py-3 text-right text-emerald-400 font-medium">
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

      {lightboxImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="absolute inset-0" onClick={closeLightbox} />
          <div className="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-3xl border border-white/10 bg-black">
            <button
              type="button"
              onClick={closeLightbox}
              className="absolute right-4 top-4 z-10 rounded-full bg-black/70 p-2 text-gray-200 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="flex min-h-[200px] items-center justify-center p-4">
              <img
                src={lightboxImage}
                alt={lightboxTitle}
                className="max-h-[80vh] max-w-[80vw] object-contain rounded-2xl"
              />
            </div>
            <p className="px-6 pb-5 text-center text-sm text-gray-300">{lightboxTitle}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// Helper Components
// ════════════════════════════════════════════════════════════════

function PhotoAvatar({
  src,
  editing,
  size,
  onClick,
}: {
  src: string;
  editing: boolean;
  size: "lg" | "sm";
  onClick?: () => void;
}) {
  const dims = size === "lg" ? "h-20 w-20" : "h-14 w-14";
  const iconSize = size === "lg" ? "h-9 w-9" : "h-6 w-6";

  return (
    <button
      onClick={onClick}
      disabled={!editing}
      className={`relative ${dims} shrink-0 rounded-full border-2 border-gray-700 overflow-hidden ${
        editing ? "cursor-pointer group" : "cursor-default"
      }`}
      title={editing ? "Click to upload photo" : ""}
    >
      {src ? (
        <img src={src} alt="Profile" className="h-full w-full object-cover" />
      ) : (
        <div className="h-full w-full bg-gray-800 flex items-center justify-center text-gray-500">
          <User className={iconSize} />
        </div>
      )}
      {editing && (
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
          <Camera className="h-5 w-5 text-white" />
        </div>
      )}
    </button>
  );
}

function FormField({
  label,
  value,
  onChange,
  editing,
  placeholder,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  editing: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 mb-1">
        {label}
      </label>
      {editing ? (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className="w-full h-10 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
        />
      ) : (
        <p className="h-10 px-3 flex items-center text-sm text-gray-200">
          {value || <span className="text-gray-600">—</span>}
        </p>
      )}
    </div>
  );
}

function DocumentCard({
  title,
  numberLabel,
  numberValue,
  onNumberChange,
  imageUrl,
  onImageClick,
  onImageRemove,
  onImageView,
  editing,
}: {
  title: string;
  numberLabel: string;
  numberValue: string;
  onNumberChange: (v: string) => void;
  imageUrl: string;
  onImageClick: () => void;
  onImageRemove: () => void;
  onImageView: () => void;
  editing: boolean;
}) {
  return (
    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4 space-y-3">
      <h4 className="text-sm font-medium text-white">{title}</h4>
      <div>
        <label className="block text-xs font-medium text-gray-400 mb-1">
          {numberLabel}
        </label>
        {editing ? (
          <input
            value={numberValue}
            onChange={(e) => onNumberChange(e.target.value)}
            placeholder="Enter number"
            className="w-full h-9 px-3 rounded-lg bg-gray-900 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
          />
        ) : (
          <p className="h-9 px-3 flex items-center text-sm text-gray-200 font-mono">
            {numberValue || <span className="text-gray-600">—</span>}
          </p>
        )}
      </div>

      <div>
        {imageUrl ? (
          <div className="space-y-2">
            <div className="relative inline-block">
              <button
                type="button"
                onClick={onImageView}
                className="group inline-flex overflow-hidden rounded-lg border border-gray-700"
              >
                <img
                  src={imageUrl}
                  alt={title}
                  className="h-24 w-auto max-w-full object-cover"
                />
              </button>
              {editing && (
                <button
                  onClick={onImageRemove}
                  className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white shadow-lg transition-colors"
                  title="Remove image"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onImageView}
                className="text-xs text-gray-300 hover:text-white transition-colors"
              >
                View
              </button>
              {editing && (
                <button
                  onClick={onImageClick}
                  className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                  Change
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            onClick={onImageClick}
            disabled={!editing}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed text-xs font-medium transition-colors ${
              editing
                ? "border-gray-600 text-gray-300 hover:border-blue-500 hover:text-blue-400 cursor-pointer"
                : "border-gray-700 text-gray-600 cursor-not-allowed"
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {editing ? "Add image" : "No image"}
          </button>
        )}
      </div>
    </div>
  );
}

function CompactDocRow({
  label,
  value,
  onChange,
  imageUrl,
  onImageClick,
  onImageRemove,
  onImageView,
  editing,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  imageUrl: string;
  onImageClick: () => void;
  onImageRemove: () => void;
  onImageView: () => void;
  editing: boolean;
}) {
  return (
    <div className="flex items-end gap-2">
      <div className="flex-1 min-w-0">
        <label className="block text-xs text-gray-500 mb-1">{label}</label>
        {editing ? (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter number"
            className="w-full h-9 px-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 placeholder-gray-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors font-mono"
          />
        ) : (
          <p className="h-9 px-3 flex items-center text-sm text-gray-200 font-mono bg-gray-800/30 rounded-lg">
            {value || <span className="text-gray-600">—</span>}
          </p>
        )}
      </div>
      <div className="shrink-0">
        {imageUrl ? (
          <div className="relative">
            <button
              type="button"
              onClick={onImageView}
              className="h-9 w-9 overflow-hidden rounded-lg border border-gray-700"
              title="View image"
            >
              <img
                src={imageUrl}
                alt={label}
                className="h-full w-full object-cover"
              />
            </button>
            {editing && (
              <button
                onClick={onImageRemove}
                className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white"
                title="Remove image"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={onImageClick}
            disabled={!editing}
            className={`h-9 w-9 rounded-lg border border-dashed flex items-center justify-center transition-colors ${
              editing
                ? "border-gray-600 text-gray-400 hover:border-blue-500 hover:text-blue-400 cursor-pointer"
                : "border-gray-700 text-gray-700 cursor-not-allowed"
            }`}
            title="Add image"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
