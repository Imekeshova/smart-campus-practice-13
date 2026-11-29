import { useState } from "react";
import { Clock, Search, Calculator, Lock, LockOpen, CheckCircle2, XCircle } from "lucide-react";
import { ROOMS } from "@/lib/roomData";
import { minutesToLabel, labelToMinutes } from "@/lib/availability";
import {
  checkDurationAvailability,
  formatEndLabel,
  isValidClockLabel,
  parseDurationText,
  type DurationResult,
} from "@/lib/durationAvailability";

const ORION = ROOMS.find((r) => r.id === "orion-o202")!;
const DEFAULT_CURRENT = "09:00";

export default function DurationChecker() {
  const [startLabel, setStartLabel] = useState("12:00");
  const [durationInput, setDurationInput] = useState("60");
  const [currentLabel, setCurrentLabel] = useState(DEFAULT_CURRENT);
  const [blocked, setBlocked] = useState(false);
  const [result, setResult] = useState<DurationResult | null>(null);

  const room = {
    ...ORION,
    bookings: ORION.bookings.map((b) => ({ ...b })),
    blocked,
    blockReason: blocked ? "Equipment maintenance" : undefined,
  };

  const parsedDuration = parseDurationText(durationInput);
  const durationValid = parsedDuration !== null;
  const startValid = isValidClockLabel(startLabel);
  const currentValid = isValidClockLabel(currentLabel);

  const startMin = startValid ? labelToMinutes(startLabel) : NaN;
  const endMin = durationValid && startValid ? startMin + parsedDuration : NaN;

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkDurationAvailability({
      startLabel,
      durationMinutes: durationValid ? parsedDuration : durationInput,
      currentLabel,
      room,
    });
    setResult(res);
  };

  const reasonMessage: Record<string, string> = {
    available: "The room is free for this time slot.",
    "invalid-current-time": "The current time is missing or invalid.",
    "invalid-range": "The time range is invalid. Use a valid HH:mm start time and a positive whole-minute duration.",
    "past-time": "The start time must be strictly after the current time.",
    "too-long": "A booking cannot be longer than 120 minutes.",
    "room-blocked": "This room is currently blocked.",
    overlap: "The requested time overlaps an existing booking.",
    unknown: "The time range cannot be booked.",
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-800">Duration Checker — Orion Computer Lab O-202</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Check availability by start time and duration. The room and its booking schedule are fixed.
        </p>

        <div className="mt-4 rounded-lg bg-slate-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Room &mdash; Read-Only Booking Schedule
          </p>
          <p className="mt-1.5 text-sm font-semibold text-slate-700">{ORION.name}</p>
          <p className="text-xs text-slate-500">{ORION.location} · {ORION.capacity} seats</p>
          <ul className="mt-2 space-y-1">
            {ORION.bookings.map((b, i) => (
              <li key={i} className="text-xs text-slate-600">
                {minutesToLabel(b.start)}–{minutesToLabel(b.end)}
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={handleCheck} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Start time (HH:mm)</span>
              <input
                type="time"
                value={startLabel}
                onChange={(e) => { setStartLabel(e.target.value); setResult(null); }}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-800 outline-none transition focus:ring-2 ${
                  startValid || !startLabel
                    ? "border-slate-300 focus:border-sky-500 focus:ring-sky-200"
                    : "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                }`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Duration (minutes)</span>
              <input
                type="text"
                inputMode="numeric"
                value={durationInput}
                onChange={(e) => { setDurationInput(e.target.value); setResult(null); }}
                placeholder="e.g. 60"
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-800 outline-none transition focus:ring-2 ${
                  durationValid || durationInput.trim() === ""
                    ? "border-slate-300 focus:border-sky-500 focus:ring-sky-200"
                    : "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                }`}
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600">Current time (for testing)</span>
              <input
                type="time"
                value={currentLabel}
                onChange={(e) => { setCurrentLabel(e.target.value); setResult(null); }}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-800 outline-none transition focus:ring-2 ${
                  currentValid
                    ? "border-slate-300 focus:border-sky-500 focus:ring-sky-200"
                    : "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                }`}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => { setBlocked(!blocked); setResult(null); }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                blocked
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-emerald-300 bg-emerald-50 text-emerald-700"
              }`}
            >
              {blocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
              {blocked ? "Blocked" : "Open"}
            </button>
            <span className="text-[10px] text-slate-400">Toggle to test blocked-room behavior.</span>
          </div>

          {startValid && durationValid && !isNaN(endMin) && (
            <div className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">
              <span className="font-semibold">Calculated:</span> {minutesToLabel(startMin)} – {formatEndLabel(endMin)}
              {" "}({parsedDuration} min)
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300 sm:w-auto"
          >
            <Search className="h-4 w-4" />
            Check Availability
          </button>
        </form>
      </section>

      {result && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-sm font-bold text-slate-800">Result</h3>
          <div className="mt-3">
            {result.outcome.status === "available" ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-emerald-800">Available</p>
                  <p className="text-xs text-emerald-700">{reasonMessage.available}</p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <div className="flex items-center gap-3">
                  <XCircle className="h-6 w-6 shrink-0 text-rose-600" />
                  <div>
                    <p className="text-sm font-semibold text-rose-800">Unavailable</p>
                    <p className="text-xs text-rose-700">{reasonMessage[result.reasonCode] ?? reasonMessage.unknown}</p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 pl-9">
                  {result.outcome.reasons.map((reason, i) => (
                    <li key={i} className="text-xs text-rose-700">— {reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-[10px] text-slate-400">
            <span>Reason code: <code className="font-semibold text-slate-600">{result.reasonCode}</code></span>
            {!isNaN(result.startMinutes) && (
              <span>Interval: {minutesToLabel(result.startMinutes)} – {formatEndLabel(result.endMinutes)}</span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              No booking is created or saved.
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
