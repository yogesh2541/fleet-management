// Shared building blocks for the driver-profile UI.
// Used by both the full Driver Profile page (DriverDetail) and the
// "Driver Details" tab when adding/editing a truck's driver (VehicleDetail).

import { User, Camera, ImagePlus, X } from "lucide-react";
import PhoneInput from "./PhoneInput";
import { formatPhone } from "../utils/phone";

export function PhotoAvatar({
  src,
  size,
  onClick,
}: {
  src: string;
  size: "xl" | "lg" | "sm";
  onClick?: () => void;
}) {
  const dims = size === "xl" ? "h-36 w-36" : size === "lg" ? "h-20 w-20" : "h-14 w-14";
  const iconSize = size === "xl" ? "h-16 w-16" : size === "lg" ? "h-9 w-9" : "h-6 w-6";

  return (
    <button
      onClick={onClick}
      className={`relative ${dims} shrink-0 rounded-full border-2 border-gray-700 overflow-hidden cursor-pointer group`}
      title="Click to upload photo"
    >
      {src ? (
        <img src={src} alt="Profile" className="h-full w-full object-cover" />
      ) : (
        <div className="h-full w-full bg-gray-800 flex items-center justify-center text-gray-500">
          <User className={iconSize} />
        </div>
      )}
      {/* Camera overlay on hover signals the photo is clickable to change. */}
      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
        <Camera className="h-5 w-5 text-white" />
      </div>
    </button>
  );
}

export function FormField({
  label,
  value,
  onChange,
  editing,
  placeholder,
  maxLength,
  phone = false,
  center = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  editing: boolean;
  placeholder?: string;
  maxLength?: number;
  phone?: boolean;
  center?: boolean;
  error?: string;
}) {
  const display = phone ? formatPhone(value) : value;
  return (
    <div className={center ? "text-center" : undefined}>
      <label className="block text-xs font-medium text-gray-400 mb-1">
        {label}
      </label>
      {editing ? (
        phone ? (
          <PhoneInput value={value} onChange={onChange} placeholder={placeholder} hasError={!!error} />
        ) : (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            className={`w-full h-10 px-3 rounded-lg bg-gray-800 border text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 transition-colors ${center ? "text-center" : ""} ${
              error
                ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                : "border-gray-700 focus:border-blue-500 focus:ring-blue-500"
            }`}
          />
        )
      ) : (
        <p className={`h-10 px-3 flex items-center text-sm text-gray-200 ${center ? "justify-center" : ""}`}>
          {display || <span className="text-gray-600">—</span>}
        </p>
      )}
      {editing && error && (
        <p className={`mt-1 text-xs text-rose-400 ${center ? "text-center" : ""}`}>{error}</p>
      )}
    </div>
  );
}

export function DocumentCard({
  title,
  numberLabel,
  numberValue,
  onNumberChange,
  imageUrl,
  onImageClick,
  onImageRemove,
  onImageView,
  editing,
  error,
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
  error?: string;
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
            className={`w-full h-9 px-3 rounded-lg bg-gray-900 border text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 transition-colors font-mono ${
              error
                ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                : "border-gray-700 focus:border-blue-500 focus:ring-blue-500"
            }`}
          />
        ) : (
          <p className="h-9 px-3 flex items-center text-sm text-gray-200 font-mono">
            {numberValue || <span className="text-gray-600">—</span>}
          </p>
        )}
        {editing && error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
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
                  className="h-20 w-auto max-w-full object-cover"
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

export function CompactDocRow({
  label,
  value,
  onChange,
  imageUrl,
  onImageClick,
  onImageRemove,
  onImageView,
  editing,
  error,
  imageSize = "sm",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  imageUrl: string;
  onImageClick: () => void;
  onImageRemove: () => void;
  onImageView: () => void;
  editing: boolean;
  error?: string;
  imageSize?: "sm" | "md";
}) {
  const box = imageSize === "md" ? "h-12 w-12" : "h-9 w-9";
  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="flex-1 min-w-0">
          <label className="block text-xs text-gray-500 mb-1">{label}</label>
          {editing ? (
            <input
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Enter number"
              className={`w-full h-9 px-3 rounded-lg bg-gray-800 border text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 transition-colors font-mono ${
                error
                  ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
                  : "border-gray-700 focus:border-blue-500 focus:ring-blue-500"
              }`}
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
                className={`${box} overflow-hidden rounded-lg border border-gray-700`}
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
              className={`${box} rounded-lg border border-dashed flex items-center justify-center transition-colors ${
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
      {editing && error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
    </div>
  );
}

/** Full-screen image lightbox shared by both screens. */
export function Lightbox({
  src,
  title,
  onClose,
}: {
  src: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-3xl border border-white/10 bg-black">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-full bg-black/70 p-2 text-gray-200 hover:text-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="flex min-h-[200px] items-center justify-center p-4">
          <img
            src={src}
            alt={title}
            className="max-h-[80vh] max-w-[80vw] object-contain rounded-2xl"
          />
        </div>
        <p className="px-6 pb-5 text-center text-sm text-gray-300">{title}</p>
      </div>
    </div>
  );
}
