import { checkAvailability, labelToMinutes, minutesToLabel, type CheckOutcome } from "@/lib/availability";
import type { Room } from "@/lib/roomData";

const MINUTES_IN_DAY = 1440;

export interface DurationInput {
  startLabel: string;
  durationMinutes: unknown;
  currentLabel: string;
  room: Room;
}

export interface DurationResult {
  outcome: CheckOutcome;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  reasonCode: DurationReasonCode;
}

export const DURATION_REASON_CODES = [
  "invalid-current-time",
  "invalid-range",
  "past-time",
  "too-long",
  "room-blocked",
  "overlap",
  "available",
  "unknown",
] as const;

export type DurationReasonCode = (typeof DURATION_REASON_CODES)[number];

const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidClockLabel(value: unknown): value is string {
  return typeof value === "string" && CLOCK_RE.test(value);
}

export function isValidDuration(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value > 0
  );
}

const DIGITS_RE = /^[1-9]\d{0,3}$/;

export function parseDurationText(value: string): number | null {
  if (typeof value !== "string" || !DIGITS_RE.test(value)) return null;
  const n = Number(value);
  return isValidDuration(n) ? n : null;
}

export function formatEndLabel(endMinutes: number): string {
  if (endMinutes > MINUTES_IN_DAY) return "Extends past midnight";
  return minutesToLabel(endMinutes);
}

export function durationReasonToCode(reason: string): DurationReasonCode {
  if (reason === "Current time is missing or invalid.") return "invalid-current-time";
  if (reason === "Start and end times are required.") return "invalid-range";
  if (reason.startsWith("Times must satisfy")) return "invalid-range";
  if (reason.startsWith("Start time must be strictly after")) return "past-time";
  if (reason.startsWith("A booking cannot be longer")) return "too-long";
  if (reason.startsWith("This room is currently blocked") || reason.startsWith("This room is blocked")) {
    return "room-blocked";
  }
  if (reason.startsWith("Overlaps existing booking")) return "overlap";
  return "unknown";
}

export function checkDurationAvailability(input: DurationInput): DurationResult {
  const { room } = input;

  if (!isValidClockLabel(input.currentLabel)) {
    return {
      outcome: { status: "unavailable", reasons: ["Current time is missing or invalid."] },
      startMinutes: NaN,
      endMinutes: NaN,
      durationMinutes: NaN,
      reasonCode: "invalid-current-time",
    };
  }

  const currentMinutes = labelToMinutes(input.currentLabel);

  if (
    !Number.isInteger(currentMinutes) ||
    currentMinutes < 0 ||
    currentMinutes >= MINUTES_IN_DAY
  ) {
    return {
      outcome: { status: "unavailable", reasons: ["Current time is missing or invalid."] },
      startMinutes: NaN,
      endMinutes: NaN,
      durationMinutes: NaN,
      reasonCode: "invalid-current-time",
    };
  }

  if (!isValidClockLabel(input.startLabel) || !isValidDuration(input.durationMinutes)) {
    return {
      outcome: {
        status: "unavailable",
        reasons: ["Times must satisfy 0 ≤ start < end ≤ 1440 (minutes from midnight)."],
      },
      startMinutes: NaN,
      endMinutes: NaN,
      durationMinutes: NaN,
      reasonCode: "invalid-range",
    };
  }

  const startMinutes = labelToMinutes(input.startLabel);
  const durationMinutes = input.durationMinutes;
  const endMinutes = startMinutes + durationMinutes;

  const outcome = checkAvailability({
    start: startMinutes,
    end: endMinutes,
    currentMinutes,
    room,
  });

  const reasonCode: DurationReasonCode =
    outcome.status === "available"
      ? "available"
      : durationReasonToCode(outcome.reasons[0]);

  return { outcome, startMinutes, endMinutes, durationMinutes, reasonCode };
}

export { minutesToLabel };
