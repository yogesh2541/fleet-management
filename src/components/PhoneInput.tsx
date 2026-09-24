import { parsePhone, buildPhone, COUNTRY_CODES } from "../utils/phone";

interface PhoneInputProps {
  /** Stored phone value, e.g. "+91 9876543210". */
  value: string;
  /** Called with the new combined stored value, e.g. "+91 9876543210". */
  onChange: (value: string) => void;
  hasError?: boolean;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
}

/**
 * Country-code dropdown + national number field. Emits the combined value
 * in the canonical "<dial> <national>" storage form via {@link buildPhone}.
 */
export default function PhoneInput({
  value,
  onChange,
  hasError = false,
  placeholder = "e.g. 9876543210",
  id,
  disabled = false,
}: PhoneInputProps) {
  const { dial, national } = parsePhone(value);

  const borderClasses = hasError
    ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500"
    : "border-gray-700 focus:border-blue-500 focus:ring-blue-500";
  const disabledClasses = "disabled:opacity-60 disabled:cursor-not-allowed";

  return (
    <div className="flex gap-2">
      <select
        aria-label="Country code"
        value={dial}
        disabled={disabled}
        onChange={(e) => onChange(buildPhone(e.target.value, national))}
        className={`h-10 px-2 rounded-lg bg-gray-800 border text-sm text-gray-200 outline-none focus:ring-1 transition-colors ${borderClasses} ${disabledClasses}`}
      >
        {COUNTRY_CODES.map((c) => (
          // ISO is the stable key; value is the dial code we store.
          <option key={c.iso} value={c.dial}>
            {c.dial}
          </option>
        ))}
      </select>
      <input
        id={id}
        type="tel"
        value={national}
        disabled={disabled}
        onChange={(e) =>
          onChange(buildPhone(dial, e.target.value.replace(/\D/g, "").slice(0, 14)))
        }
        placeholder={placeholder}
        maxLength={14}
        className={`w-full h-10 px-3 rounded-lg bg-gray-800 border text-sm text-gray-200 placeholder-gray-500 outline-none focus:ring-1 transition-colors ${borderClasses} ${disabledClasses}`}
      />
    </div>
  );
}
