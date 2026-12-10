"use client";

import { useState } from "react";
import {
  Button,
  Sheet,
  SlotPicker,
  Toaster,
  toast,
  type SlotDay,
} from "@/components/kit";

const days: SlotDay[] = [
  {
    key: "d1",
    weekday: "Thu",
    date: "11 Dec",
    slots: [{ value: "d1-20", label: "8 pm" }],
  },
  {
    key: "d2",
    weekday: "Fri",
    date: "12 Dec",
    slots: [
      { value: "d2-16", label: "4 pm" },
      { value: "d2-18", label: "6 pm" },
      { value: "d2-21", label: "9 pm" },
    ],
  },
  { key: "d3", weekday: "Sat", date: "13 Dec", slots: [] },
  {
    key: "d4",
    weekday: "Sun",
    date: "14 Dec",
    slots: [{ value: "d4-10", label: "10 am" }],
  },
];

export function InteractiveDemos() {
  const [slot, setSlot] = useState("");
  return (
    <div className="grid max-w-lg gap-5">
      <SlotPicker days={days} onChange={setSlot} />
      <p className="text-small text-muted">Picked: {slot || "nothing yet"}</p>
      <div className="flex flex-wrap gap-3">
        <Sheet
          title="Filters"
          description="Narrow the list. Your search stays."
          trigger={<Button variant="secondary">Open sheet</Button>}
        >
          <p>
            Price, female tutors only, time of day: the filter sheet lives here.
          </p>
          <Button block className="mt-4">
            Show tutors
          </Button>
        </Sheet>
        <Button
          variant="ghost"
          onClick={() => toast.success("Slot held for 15 minutes")}
        >
          Show toast
        </Button>
      </div>
      <Toaster />
    </div>
  );
}
