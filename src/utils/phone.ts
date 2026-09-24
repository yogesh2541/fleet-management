// Phone number utilities: country-code aware parsing, formatting, and validation.
//
// Storage format: "<dialCode> <nationalNumber>", e.g. "+91 9876543210".
// Legacy values stored without a dial code are treated as India (+91) on display.

export interface CountryCode {
  /** ISO 3166-1 alpha-2 code, used as a stable key. */
  iso: string;
  /** Dial code including the leading "+", e.g. "+91". */
  dial: string;
  /** Human label for the dropdown. */
  label: string;
  /** Expected length of the national (local) number, for validation. */
  nationalLength: number;
}

export const COUNTRY_CODES: CountryCode[] = [
  { iso: "IN", dial: "+91", label: "India (+91)", nationalLength: 10 },
  { iso: "US", dial: "+1", label: "United States (+1)", nationalLength: 10 },
  { iso: "GB", dial: "+44", label: "United Kingdom (+44)", nationalLength: 10 },
  { iso: "AE", dial: "+971", label: "UAE (+971)", nationalLength: 9 },
  { iso: "SG", dial: "+65", label: "Singapore (+65)", nationalLength: 8 },
  { iso: "AU", dial: "+61", label: "Australia (+61)", nationalLength: 9 },
  { iso: "CA", dial: "+1", label: "Canada (+1)", nationalLength: 10 },
  { iso: "NP", dial: "+977", label: "Nepal (+977)", nationalLength: 10 },
  { iso: "BD", dial: "+880", label: "Bangladesh (+880)", nationalLength: 10 },
  { iso: "LK", dial: "+94", label: "Sri Lanka (+94)", nationalLength: 9 },
];

/** Default country used for new inputs and for legacy numbers without a code. */
export const DEFAULT_DIAL = "+91";

export interface ParsedPhone {
  /** Dial code including "+", e.g. "+91". */
  dial: string;
  /** Digits-only national number, e.g. "9876543210". */
  national: string;
}

/**
 * Parse a stored phone string into its dial code and national number.
 * Accepts the canonical "+91 9876543210" form as well as legacy values
 * such as bare "9876543210" or "+919876543210". Legacy bare numbers are
 * assumed to be {@link DEFAULT_DIAL}.
 */
export function parsePhone(raw: string | undefined | null): ParsedPhone {
  const value = (raw ?? "").trim();
  if (!value) return { dial: DEFAULT_DIAL, national: "" };

  if (value.startsWith("+")) {
    // Prefer matching a known dial code (longest first) so e.g. +1 vs +91
    // and +91 vs +977 resolve correctly.
    const known = [...COUNTRY_CODES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => value.startsWith(c.dial));
    if (known) {
      return {
        dial: known.dial,
        national: value.slice(known.dial.length).replace(/\D/g, ""),
      };
    }
    // Unknown "+" prefix: split leading + and digits from the rest.
    const m = value.match(/^\+(\d{1,4})\D*(.*)$/);
    if (m) {
      return { dial: "+" + m[1], national: m[2].replace(/\D/g, "") };
    }
  }

  // Legacy bare number → assume default country.
  return { dial: DEFAULT_DIAL, national: value.replace(/\D/g, "") };
}

/** Combine a dial code and national number into the canonical stored form. */
export function buildPhone(dial: string, national: string): string {
  const digits = (national ?? "").replace(/\D/g, "");
  return `${dial} ${digits}`.trim();
}

/**
 * Format a stored phone for display, e.g. "+91 98765 43210".
 * Returns an empty string for empty input.
 */
export function formatPhone(raw: string | undefined | null): string {
  const { dial, national } = parsePhone(raw);
  if (!national) return "";
  // Group a 10-digit national number as "XXXXX XXXXX" for readability;
  // otherwise show the digits as-is after the dial code.
  const grouped =
    national.length === 10
      ? `${national.slice(0, 5)} ${national.slice(5)}`
      : national;
  return `${dial} ${grouped}`;
}

/**
 * Validate the national number for the given dial code.
 * Returns an error message, or undefined when valid.
 */
export function validatePhone(dial: string, national: string): string | undefined {
  const digits = (national ?? "").replace(/\D/g, "");
  if (!digits) return "Phone number is required.";

  const country = COUNTRY_CODES.find((c) => c.dial === dial);

  // India keeps the stricter mobile rule (starts 6–9, 10 digits).
  if (dial === "+91") {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return "Enter a valid 10-digit Indian mobile number.";
    }
    return undefined;
  }

  if (country) {
    if (digits.length !== country.nationalLength) {
      return `Enter a valid ${country.nationalLength}-digit number.`;
    }
    return undefined;
  }

  // Unknown country: accept a reasonable range of lengths.
  if (digits.length < 6 || digits.length > 14) {
    return "Enter a valid phone number.";
  }
  return undefined;
}
