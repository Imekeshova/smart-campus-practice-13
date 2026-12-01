import { describe, expect, test } from "vitest";
import {
  checkDurationAvailability,
  durationReasonToCode,
  formatEndLabel,
  isValidClockLabel,
  isValidDuration,
  parseDurationText,
  type DurationInput,
} from "@/lib/durationAvailability";
import { ROOMS, type Room } from "@/lib/roomData";

function orionRoom(overrides: Partial<Room> = {}): Room {
  const orion = ROOMS.find((r) => r.id === "orion-o202") as Room;
  return { ...orion, bookings: orion.bookings.map((b) => ({ ...b })), ...overrides };
}

function makeInput(overrides: Partial<DurationInput> = {}): DurationInput {
  return {
    startLabel: "12:00",
    durationMinutes: 60,
    currentLabel: "09:00",
    room: orionRoom(),
    ...overrides,
  };
}

describe("checkDurationAvailability — acceptance suite T1–T10", () => {
  test("121-minute request provides actionable validation feedback", () => {
    const result = checkDurationAvailability(
      makeInput({
        startLabel: "14:00",
        durationMinutes: 121,
      })
    );

    expect(result.reasonCode).toBe("too-long");
    expect(result.outcome).toEqual({
      status: "unavailable",
      reasons: [
        "A booking cannot be longer than 120 minutes. You requested 121 minutes. Please reduce the duration to 120 minutes or less.",
      ],
    });
  });
  test("T1: 14:15, 45 min, open — available", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:15", durationMinutes: 45 })
    );
    expect(result.outcome.status).toBe("available");
    expect(result.reasonCode).toBe("available");
    expect(result.startMinutes).toBe(14 * 60 + 15);
    expect(result.endMinutes).toBe(14 * 60 + 60);
  });

  test("T2: 11:30, 60 min, open — overlap", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "11:30", durationMinutes: 60 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("overlap");
    if (result.outcome.status === "unavailable") {
      expect(result.outcome.reasons[0]).toContain("Overlaps existing booking");
    }
  });

  test("T3: 14:15, 45 min, blocked — room-blocked", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:15", durationMinutes: 45, room: orionRoom({ blocked: true, blockReason: "Equipment maintenance" }) })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("room-blocked");
  });

  test("T4: 14:15, 0 min, open — invalid-range", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:15", durationMinutes: 0 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("T5: 14:00, 121 min, open — too-long", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:00", durationMinutes: 121 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("too-long");
  });

  test("T6: 08:30, 30 min, open — past-time", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "08:30", durationMinutes: 30 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("past-time");
  });

  test("T7: 12:00, 60 min, open — available", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: 60 })
    );
    expect(result.outcome.status).toBe("available");
    expect(result.reasonCode).toBe("available");
  });

  test("T8: repeated identical checks produce consistent results and preserve booking data", () => {
    const input = makeInput({ startLabel: "12:00", durationMinutes: 60 });
    const bookingsBefore = JSON.stringify(input.room.bookings);

    const r1 = checkDurationAvailability(input);
    const r2 = checkDurationAvailability(input);
    const r3 = checkDurationAvailability(input);

    expect(r1).toEqual(r2);
    expect(r2).toEqual(r3);
    expect(JSON.stringify(input.room.bookings)).toBe(bookingsBefore);
  });

  test("T9: 14:00, 120 min, open — available", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:00", durationMinutes: 120 })
    );
    expect(result.outcome.status).toBe("available");
    expect(result.reasonCode).toBe("available");
  });

  test("T10: 14:15, non-numeric duration 'abc', open — invalid-range", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "14:15", durationMinutes: "abc" })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });
});

describe("checkDurationAvailability — supplementary cases", () => {
  test("rejects invalid current time (malformed label)", () => {
    const result = checkDurationAvailability(makeInput({ currentLabel: "25:00" }));
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-current-time");
  });

  test("rejects invalid current time (non-clock string)", () => {
    const result = checkDurationAvailability(makeInput({ currentLabel: "9am" }));
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-current-time");
  });

  test("rejects fractional duration", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: 60.5 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("rejects negative duration", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: -30 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("rejects non-finite duration (Infinity)", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: Number.POSITIVE_INFINITY })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("rejects missing start label (empty string)", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "" })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("rejects malformed start label", () => {
    for (const bad of ["9:00", "24:00", "abc", "11:60"]) {
      const result = checkDurationAvailability(makeInput({ startLabel: bad }));
      expect(result.outcome.status).toBe("unavailable");
      expect(result.reasonCode).toBe("invalid-range");
    }
  });

  test("rejects when start equals current time", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "09:00", durationMinutes: 30 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("past-time");
  });

  test("rejects interval extending beyond midnight", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "23:30", durationMinutes: 60 })
    );
    expect(result.outcome.status).toBe("unavailable");
    if (result.outcome.status === "unavailable") {
      expect(result.outcome.reasons).toEqual(
        expect.arrayContaining([
          expect.stringContaining("Times must satisfy"),
        ])
      );
    }
  });

  test("rejects null duration", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: null })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("rejects undefined duration", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "12:00", durationMinutes: undefined })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-range");
  });

  test("invalid current time takes priority over malformed start", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "bad", currentLabel: "99:99" })
    );
    expect(result.reasonCode).toBe("invalid-current-time");
  });

  test("does not mutate room bookings", () => {
    const room = orionRoom();
    const before = JSON.stringify(room.bookings);
    checkDurationAvailability({ startLabel: "12:00", durationMinutes: 60, currentLabel: "09:00", room });
    expect(JSON.stringify(room.bookings)).toBe(before);
  });
});

describe("isValidClockLabel", () => {
  test("accepts valid HH:mm values", () => {
    expect(isValidClockLabel("09:00")).toBe(true);
    expect(isValidClockLabel("23:59")).toBe(true);
    expect(isValidClockLabel("00:00")).toBe(true);
  });

  test("rejects malformed values", () => {
    expect(isValidClockLabel("9:00")).toBe(false);
    expect(isValidClockLabel("24:00")).toBe(false);
    expect(isValidClockLabel("")).toBe(false);
    expect(isValidClockLabel(null)).toBe(false);
    expect(isValidClockLabel(900)).toBe(false);
  });
});

describe("isValidDuration", () => {
  test("accepts positive integers", () => {
    expect(isValidDuration(1)).toBe(true);
    expect(isValidDuration(60)).toBe(true);
    expect(isValidDuration(120)).toBe(true);
  });

  test("rejects zero, negative, fractional, non-finite, non-number", () => {
    expect(isValidDuration(0)).toBe(false);
    expect(isValidDuration(-5)).toBe(false);
    expect(isValidDuration(30.5)).toBe(false);
    expect(isValidDuration(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidDuration(NaN)).toBe(false);
    expect(isValidDuration("60")).toBe(false);
    expect(isValidDuration(null)).toBe(false);
    expect(isValidDuration(undefined)).toBe(false);
  });
});

describe("durationReasonToCode", () => {
  test("maps each reason correctly", () => {
    expect(durationReasonToCode("Current time is missing or invalid.")).toBe("invalid-current-time");
    expect(durationReasonToCode("Times must satisfy 0 ≤ start < end ≤ 1440 (minutes from midnight).")).toBe("invalid-range");
    expect(durationReasonToCode("Start and end times are required.")).toBe("invalid-range");
    expect(durationReasonToCode("Start time must be strictly after the current time (09:00).")).toBe("past-time");
    expect(durationReasonToCode("A booking cannot be longer than 120 minutes.")).toBe("too-long");
    expect(durationReasonToCode("This room is blocked: Equipment maintenance.")).toBe("room-blocked");
    expect(durationReasonToCode("This room is currently blocked.")).toBe("room-blocked");
    expect(durationReasonToCode("Overlaps existing booking (11:00–12:00).")).toBe("overlap");
  });
});

describe("rejection priority", () => {
  test("past-time takes priority over too-long: 08:30, 130 min, open", () => {
    const result = checkDurationAvailability(
      makeInput({ startLabel: "08:30", durationMinutes: 130 })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("past-time");
  });

  test("room-blocked takes priority over overlap: 11:30, 60 min, blocked", () => {
    const result = checkDurationAvailability(
      makeInput({
        startLabel: "11:30",
        durationMinutes: 60,
        room: orionRoom({ blocked: true, blockReason: "Equipment maintenance" }),
      })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("room-blocked");
  });

  test("invalid-current-time takes priority over malformed duration", () => {
    const result = checkDurationAvailability(
      makeInput({ currentLabel: "99:99", durationMinutes: "abc" })
    );
    expect(result.outcome.status).toBe("unavailable");
    expect(result.reasonCode).toBe("invalid-current-time");
  });
});

describe("parseDurationText", () => {
  test("accepts plain digit strings", () => {
    expect(parseDurationText("60")).toBe(60);
    expect(parseDurationText("1")).toBe(1);
    expect(parseDurationText("120")).toBe(120);
  });

  test("rejects scientific notation '1e2'", () => {
    expect(parseDurationText("1e2")).toBeNull();
  });

  test("rejects leading plus '+45'", () => {
    expect(parseDurationText("+45")).toBeNull();
  });

  test("rejects trailing decimal '45.0'", () => {
    expect(parseDurationText("45.0")).toBeNull();
  });

  test("rejects '0', negative strings, empty, whitespace, non-numeric", () => {
    expect(parseDurationText("0")).toBeNull();
    expect(parseDurationText("-5")).toBeNull();
    expect(parseDurationText("")).toBeNull();
    expect(parseDurationText("   ")).toBeNull();
    expect(parseDurationText("abc")).toBeNull();
    expect(parseDurationText("60abc")).toBeNull();
  });

  test("rejects leading/trailing whitespace around digits", () => {
    expect(parseDurationText(" 60 ")).toBeNull();
  });
});

describe("formatEndLabel", () => {
  test("formats valid end times within the day", () => {
    expect(formatEndLabel(780)).toBe("13:00");
    expect(formatEndLabel(840)).toBe("14:00");
  });

  test("formats end time exactly at midnight (1440)", () => {
    expect(formatEndLabel(1440)).toBe("24:00");
  });

  test("returns extends-past-midnight message for end > 1440", () => {
    expect(formatEndLabel(1470)).toBe("Extends past midnight");
    expect(formatEndLabel(1500)).toBe("Extends past midnight");
  });
});
