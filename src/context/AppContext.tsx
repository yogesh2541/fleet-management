import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../hooks/useAuth";

// ── Types ────────────────────────────────────────────────────

export interface Vehicle {
  id: string;
  name: string;
  truckNumber: string;
  type: string;
  model: string;
  odometer: number;
  loadCapacity: number;
  status: "Active" | "Idle";
  routeStatus: "On Route" | "Available";
  driverId: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  licenseStatus: "Verified" | "Reviewing" | "Expired";
  idProofStatus: "Verified" | "Reviewing" | "Pending";
  photoUrl?: string;
  licenseImageUrl?: string;
  idProofImageUrl?: string;
  /** Monthly salary in INR (optional). */
  salary?: number;
  /** True when this driver record is an assistant promoted to a top-level driver. */
  isAssistant?: boolean;
  /** For assistants: the id of the main driver they assist. */
  mainDriverId?: string;
}

export interface AssistantDriver {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string;
  idProof: string;
  photoUrl?: string;
  licenseImageUrl?: string;
  idProofImageUrl?: string;
}

export interface TripLine {
  detail: string;
  spent: number;
  received: number;
  /** ISO date (YYYY-MM-DD) the money moved. Older lines have none. */
  date?: string;
  /**
   * Where the money went through: a bank account id, or CASH_ACCOUNT_ID.
   * Lines against a bank account also show in that account's transactions.
   */
  accountId?: string;
}

/** `TripLine.accountId` for entries paid or received in cash. */
export const CASH_ACCOUNT_ID = "cash";

/** One transport company on a trip — just who they are and how to reach them. */
export interface Transporter {
  name: string;
  /** Canonical stored phone, e.g. "+91 9876543210". */
  phone: string;
}

export interface Trip {
  id: string;
  vehicleId?: string;
  tripNo?: string;
  from: string;
  to: string;
  date: string;
  endDate?: string;
  loadWeight: number;
  totalAmount: number;
  /**
   * Up to two transporters (name + mobile). Trips saved before this field
   * existed carry the legacy companyName/dealerName/dealerPhone trio instead —
   * read both through `tripTransporters()` in utils/transporters.
   */
  transporters?: Transporter[];
  /** @deprecated Legacy single-dealer fields, kept so old trips still read. */
  companyName?: string;
  /** @deprecated Legacy single-dealer fields, kept so old trips still read. */
  dealerName?: string;
  /** @deprecated Legacy single-dealer fields, kept so old trips still read. */
  dealerPhone?: string;
  lines: TripLine[];
  status: "In Progress" | "Completed";
  locked?: boolean;
}

export interface BankTransaction {
  id: string;
  date: string; // ISO date (YYYY-MM-DD)
  description: string;
  spent: number;
  received: number;
}

export interface BankAccount {
  id: string;
  holderName: string;
  bankName: string;
  email?: string;
  accountNo: string;
  accountType: "Savings" | "Current";
  ifsc: string;
  openingBalance?: number;
  transactions?: BankTransaction[];
}

/**
 * The built-in Cash ledger. It lives at bankAccounts/{CASH_ACCOUNT_ID} but is
 * kept out of `bankAccounts`: it can't be created, edited or deleted, and the
 * doc is only written once a cash entry is added by hand.
 */
function emptyCashAccount(): BankAccount {
  return {
    id: CASH_ACCOUNT_ID,
    holderName: "Cash",
    bankName: "Cash",
    accountNo: "",
    accountType: "Current",
    ifsc: "",
    openingBalance: 0,
    transactions: [],
  };
}

interface AppContextType {
  vehicles: Vehicle[];
  drivers: Driver[];
  trips: Trip[];
  /** Real bank accounts only — the Cash ledger is `cashAccount`. */
  bankAccounts: BankAccount[];
  cashAccount: BankAccount;
  loading: boolean;
  addVehicle: (vehicle: Omit<Vehicle, "id">) => Promise<void>;
  updateVehicle: (vehicle: Vehicle) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;
  addDriver: (driver: Omit<Driver, "id">) => Promise<string>;
  updateDriver: (driver: Driver) => Promise<void>;
  deleteDriver: (id: string) => Promise<void>;
  addTrip: (trip: Omit<Trip, "id">) => Promise<string | undefined>;
  updateTrip: (trip: Trip) => Promise<void>;
  deleteTrip: (id: string) => Promise<void>;
  addBankAccount: (account: Omit<BankAccount, "id">) => Promise<void>;
  restoreBankAccount: (account: BankAccount) => Promise<void>;
  updateBankAccount: (account: BankAccount) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;
}

// ── Context ──────────────────────────────────────────────────

const AppContext = createContext<AppContextType | null>(null);

// ── Provider ─────────────────────────────────────────────────

export function AppProvider({ children }: { children: ReactNode }) {
  const { uid } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [cashAccount, setCashAccount] = useState<BankAccount>(emptyCashAccount);
  const [loading, setLoading] = useState(true);

  // ── Collection refs ──────────────────────────────────────

  const vehiclesCol = uid ? collection(db, "users", uid, "vehicles") : null;
  const driversCol = uid ? collection(db, "users", uid, "drivers") : null;
  const tripsCol = uid ? collection(db, "users", uid, "trips") : null;
  const bankAccountsCol = uid ? collection(db, "users", uid, "bankAccounts") : null;

  // ── Fetch all data ───────────────────────────────────────

  const fetchData = useCallback(async () => {
    if (!vehiclesCol || !driversCol || !tripsCol || !bankAccountsCol) return;
    setLoading(true);
    const [vSnap, dSnap, tSnap, bSnap] = await Promise.all([
      getDocs(vehiclesCol),
      getDocs(driversCol),
      getDocs(tripsCol),
      getDocs(bankAccountsCol),
    ]);
    setVehicles(vSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vehicle));
    setDrivers(dSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Driver));
    setTrips(tSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trip));
    const accounts = bSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as BankAccount);
    setBankAccounts(accounts.filter((a) => a.id !== CASH_ACCOUNT_ID));
    setCashAccount({
      ...emptyCashAccount(),
      transactions: accounts.find((a) => a.id === CASH_ACCOUNT_ID)?.transactions ?? [],
    });
    setLoading(false);
  }, [uid]);

  useEffect(() => {
    if (uid) {
      fetchData();
    } else {
      setVehicles([]);
      setDrivers([]);
      setTrips([]);
      setBankAccounts([]);
      setCashAccount(emptyCashAccount());
      setLoading(false);
    }
  }, [uid, fetchData]);

  // ── Vehicles ─────────────────────────────────────────────

  async function addVehicle(vehicle: Omit<Vehicle, "id">) {
    if (!vehiclesCol) return;
    const ref = await addDoc(vehiclesCol, vehicle);
    setVehicles((prev) => [...prev, { id: ref.id, ...vehicle } as Vehicle]);
  }

  async function updateVehicle(vehicle: Vehicle) {
    if (!uid) return;
    const { id, ...data } = vehicle;
    await updateDoc(doc(db, "users", uid, "vehicles", id), data);
    setVehicles((prev) => prev.map((v) => (v.id === id ? vehicle : v)));
  }

  async function deleteVehicle(id: string) {
    if (!uid) return;
    await deleteDoc(doc(db, "users", uid, "vehicles", id));
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  }

  // ── Drivers ──────────────────────────────────────────────

  async function addDriver(driver: Omit<Driver, "id">): Promise<string> {
    if (!driversCol) return "";
    const ref = await addDoc(driversCol, driver);
    setDrivers((prev) => [...prev, { id: ref.id, ...driver } as Driver]);
    return ref.id;
  }

  async function updateDriver(driver: Driver) {
    if (!uid) return;
    const { id, ...data } = driver;
    await updateDoc(doc(db, "users", uid, "drivers", id), data);
    setDrivers((prev) => prev.map((d) => (d.id === id ? driver : d)));
  }

  async function deleteDriver(id: string) {
    if (!uid) return;
    await deleteDoc(doc(db, "users", uid, "drivers", id));
    setDrivers((prev) => prev.filter((d) => d.id !== id));
  }

  // ── Trips ────────────────────────────────────────────────

  async function addTrip(trip: Omit<Trip, "id">) {
    if (!tripsCol) return;
    const ref = await addDoc(tripsCol, trip);
    setTrips((prev) => [{ id: ref.id, ...trip } as Trip, ...prev]);
    return ref.id;
  }

  async function updateTrip(trip: Trip) {
    if (!uid) return;
    const { id, ...data } = trip;
    await updateDoc(doc(db, "users", uid, "trips", id), data);
    setTrips((prev) => prev.map((t) => (t.id === id ? trip : t)));
  }

  async function deleteTrip(id: string) {
    if (!uid) return;
    await deleteDoc(doc(db, "users", uid, "trips", id));
    setTrips((prev) => prev.filter((t) => t.id !== id));
  }

  // ── Bank Accounts ───────────────────────────────────────

  async function addBankAccount(account: Omit<BankAccount, "id">) {
    if (!bankAccountsCol) return;
    const ref = await addDoc(bankAccountsCol, account);
    setBankAccounts((prev) => [...prev, { id: ref.id, ...account } as BankAccount]);
  }

  async function restoreBankAccount(account: BankAccount) {
    if (!uid) return;
    // restore with the same id
    await setDoc(doc(db, "users", uid, "bankAccounts", account.id), {
      holderName: account.holderName,
      bankName: account.bankName,
      email: account.email,
      accountNo: account.accountNo,
      accountType: account.accountType,
      ifsc: account.ifsc,
      openingBalance: account.openingBalance,
      transactions: account.transactions ?? [],
    });
    setBankAccounts((prev) => [...prev, account]);
  }

  async function updateBankAccount(account: BankAccount) {
    if (!uid) return;
    if (account.id === CASH_ACCOUNT_ID) {
      // Only the entries are the user's to change; the doc may not exist yet.
      const transactions = account.transactions ?? [];
      await setDoc(
        doc(db, "users", uid, "bankAccounts", CASH_ACCOUNT_ID),
        { holderName: "Cash", bankName: "Cash", transactions },
        { merge: true }
      );
      setCashAccount({ ...emptyCashAccount(), transactions });
      return;
    }
    const { id, ...data } = account;
    await updateDoc(doc(db, "users", uid, "bankAccounts", id), data);
    setBankAccounts((prev) => prev.map((a) => (a.id === id ? account : a)));
  }

  async function deleteBankAccount(id: string) {
    if (!uid) return;
    await deleteDoc(doc(db, "users", uid, "bankAccounts", id));
    setBankAccounts((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <AppContext.Provider
      value={{
        vehicles, drivers, trips, bankAccounts, cashAccount, loading,
        addVehicle, updateVehicle, deleteVehicle,
        addDriver, updateDriver, deleteDriver,
        addTrip, updateTrip, deleteTrip,
        addBankAccount, restoreBankAccount, updateBankAccount, deleteBankAccount,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return context;
}
