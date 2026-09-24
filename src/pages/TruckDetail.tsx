import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Circle, Wrench, FileText } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { MaintenanceTab, TruckDocsTab } from "./VehicleDetail";

type Tab = "maintenance" | "docs";

export default function TruckDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { vehicles } = useAppContext();

  const vehicle = vehicles.find((v) => v.id === id);
  const [tab, setTab] = useState<Tab>("maintenance");

  if (!vehicle) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-gray-400">Truck not found.</p>
        <button
          onClick={() => navigate("/trucks")}
          className="text-blue-400 text-sm hover:underline"
        >
          Back to Trucks
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Breadcrumb ─────────────────────────────────────── */}
      <button
        onClick={() => navigate("/trucks")}
        className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200 transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Trucks
      </button>

      {/* ── Truck Header ───────────────────────────────────── */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              {vehicle.name && (
                <h1 className="text-xl font-semibold text-white">
                  {vehicle.name}
                </h1>
              )}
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
        </div>
      </div>

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-gray-800">
        <button
          onClick={() => setTab("maintenance")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors relative ${
            tab === "maintenance"
              ? "text-blue-400"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <Wrench className="h-4 w-4" />
          Maintenance
          {tab === "maintenance" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
          )}
        </button>
        <button
          onClick={() => setTab("docs")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors relative ${
            tab === "docs"
              ? "text-blue-400"
              : "text-gray-400 hover:text-gray-200"
          }`}
        >
          <FileText className="h-4 w-4" />
          Truck Docs
          {tab === "docs" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-400 rounded-full" />
          )}
        </button>
      </div>

      {/* ── Tab Content ────────────────────────────────────── */}
      {tab === "maintenance" && <MaintenanceTab vehicleId={vehicle.id} />}
      {tab === "docs" && <TruckDocsTab vehicleId={vehicle.id} />}
    </div>
  );
}
