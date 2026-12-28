// Máquina de estados imutável de corridas/entregas.
export type TripStatus = "REQUESTED" | "MATCHED" | "PICKUP_IN_PROGRESS" | "IN_TRANSIT" | "ARRIVED" | "COMPLETED" | "CANCELLED";
export type TripActor = "customer" | "driver" | "system";

const NEXT: Record<TripStatus, TripStatus[]> = {
  REQUESTED: ["MATCHED", "CANCELLED"],
  MATCHED: ["PICKUP_IN_PROGRESS", "CANCELLED"],
  PICKUP_IN_PROGRESS: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["ARRIVED"],
  ARRIVED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};
// Quem pode disparar cada destino.
const ALLOWED: Record<TripStatus, TripActor[]> = {
  REQUESTED: [], MATCHED: ["system", "driver"], PICKUP_IN_PROGRESS: ["driver"], IN_TRANSIT: ["driver"],
  ARRIVED: ["driver"], COMPLETED: ["driver", "system"], CANCELLED: ["customer", "driver", "system"],
};

export interface TripEvent { from: TripStatus | null; to: TripStatus; by: TripActor; at: number }
export interface Trip { readonly id: string; readonly status: TripStatus; readonly driverId: string | null; readonly history: readonly TripEvent[] }

export const isTerminal = (s: TripStatus) => NEXT[s].length === 0;
export const canTransition = (from: TripStatus, to: TripStatus, by: TripActor) => NEXT[from].includes(to) && ALLOWED[to].includes(by);

export function createTrip(id: string, at: number): Trip {
  if (!id) throw new Error("TRIP_ID_REQUIRED");
  return Object.freeze({ id, status: "REQUESTED", driverId: null, history: Object.freeze([{ from: null, to: "REQUESTED", by: "customer", at }]) as readonly TripEvent[] });
}

export function transition(trip: Trip, to: TripStatus, by: TripActor, at: number, driverId?: string): Trip {
  if (!canTransition(trip.status, to, by)) throw new Error(`INVALID_TRANSITION:${trip.status}->${to}:${by}`);
  const last = trip.history[trip.history.length - 1];
  if (at < last.at) throw new Error("CLOCK_REGRESSION");
  if (to === "MATCHED" && !driverId) throw new Error("DRIVER_REQUIRED");
  const ev: TripEvent = { from: trip.status, to, by, at };
  return Object.freeze({ ...trip, status: to, driverId: to === "MATCHED" ? driverId! : trip.driverId, history: Object.freeze([...trip.history, ev]) });
}
