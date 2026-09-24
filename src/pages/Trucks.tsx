import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Truck, Circle, User, Gauge, Trash2 } from "lucide-react";
import { useAppContext } from "../context/AppContext";

export default function Trucks() {
  const { vehicles, drivers, deleteVehicle } = useAppContext();
  const navigate = useNavigate();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Trucks</h1>
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-sm font-medium text-white transition-colors"
        >
          <Truck className="h-4 w-4" />
          Add Truck
        </button>
      </div>

      {/* Truck cards */}
      {vehicles.length === 0 ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-10 text-center">
          <Truck className="h-10 w-10 text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500">
            No trucks added yet. Add one from the Dashboard to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => {
            const driverName = v.driverId
              ? drivers.find((d) => d.id === v.driverId)?.name ?? "Unknown Driver"
              : "No Driver Assigned";
            return (
              <div
                key={v.id}
                onClick={() => navigate(`/trucks/${v.id}`)}
                className="bg-gray-900 rounded-xl p-5 border border-gray-800 hover:border-gray-700 transition-colors space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                      <Truck className="h-5 w-5 text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {v.truckNumber}
                      </p>
                      {v.name && (
                        <p className="text-xs text-gray-500 truncate">{v.name}</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget(v.id); }}
                    className="p-1.5 rounded-lg text-gray-500 hover:bg-rose-500/10 hover:text-rose-400 transition-colors shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{driverName}</span>
                </div>

                {(v.type || v.model) && (
                  <div className="text-sm text-gray-400">
                    {[v.type, v.model].filter(Boolean).join(" · ")}
                  </div>
                )}

                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Gauge className="h-3.5 w-3.5 shrink-0" />
                  <span>{(v.odometer ?? 0).toLocaleString("en-IN")} km</span>
                </div>

                <div className="flex items-center gap-3 pt-1 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <Circle
                      className={`h-2 w-2 fill-current ${
                        v.status === "Active" ? "text-emerald-400" : "text-gray-500"
                      }`}
                    />
                    <span className={v.status === "Active" ? "text-emerald-400" : "text-gray-500"}>
                      {v.status}
                    </span>
                  </span>
                  {v.routeStatus && (
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        v.routeStatus === "On Route"
                          ? "bg-blue-500/15 text-blue-400"
                          : "bg-gray-700/50 text-gray-400"
                      }`}
                    >
                      {v.routeStatus}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-white">Delete Truck</h2>
            <p className="text-sm text-gray-400">
              Are you sure you want to delete{" "}
              <span className="text-gray-200">
                {vehicles.find((v) => v.id === deleteTarget)?.truckNumber}
              </span>
              ? This action cannot be undone.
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
                  deleteVehicle(deleteTarget);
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
    </div>
  );
}
