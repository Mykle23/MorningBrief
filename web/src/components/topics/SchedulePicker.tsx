import { useState, useEffect } from "react";
import cronstrue from "cronstrue";

interface SchedulePickerProps {
  value: string;
  onChange: (cron: string) => void;
}

const presets = [
  { label: "Daily", cron: "0 H * * *" },
  { label: "Weekdays", cron: "0 H * * 1-5" },
  { label: "Weekly Monday", cron: "0 H * * 1" },
  { label: "Weekly Friday", cron: "0 H * * 5" },
  { label: "Every 2 days", cron: "0 H */2 * *" },
  { label: "Custom", cron: "" },
];

function buildCron(preset: string, hour: string, minute: string): string {
  if (preset === "") return "";
  return preset.replace("H", `${hour}`).replace(/^0 (\d+)/, `${minute} $1`);
}

function parseCron(cron: string): {
  preset: string;
  hour: string;
  minute: string;
} {
  const parts = cron.split(" ");
  if (parts.length !== 5)
    return { preset: "", hour: "7", minute: "0" };

  const minute = parts[0] ?? "0";
  const hour = parts[1] ?? "7";

  // Try to match a preset
  for (const p of presets) {
    if (p.cron === "") continue;
    const testCron = buildCron(p.cron, hour, minute);
    if (testCron === cron) {
      return { preset: p.cron, hour, minute };
    }
  }

  return { preset: "", hour, minute };
}

function getCronDescription(cron: string): string {
  try {
    return cronstrue.toString(cron);
  } catch {
    return "";
  }
}

export function SchedulePicker({ value, onChange }: SchedulePickerProps) {
  const parsed = parseCron(value);
  const [preset, setPreset] = useState(parsed.preset);
  const [hour, setHour] = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);
  const [customCron, setCustomCron] = useState(preset === "" ? value : "");

  useEffect(() => {
    if (preset === "") {
      if (customCron) onChange(customCron);
      return;
    }
    const cron = buildCron(preset, hour, minute);
    if (cron && cron !== value) onChange(cron);
  }, [preset, hour, minute, customCron, onChange, value]);

  const description = getCronDescription(value);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="mb-1 block text-sm font-medium">Frequency</label>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm"
          >
            {presets.map((p) => (
              <option key={p.label} value={p.cron}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {preset !== "" && (
          <>
            <div className="w-20">
              <label className="mb-1 block text-sm font-medium">Hour</label>
              <select
                value={hour}
                onChange={(e) => setHour(e.target.value)}
                className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm"
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={String(i)}>
                    {String(i).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-20">
              <label className="mb-1 block text-sm font-medium">Min</label>
              <select
                value={minute}
                onChange={(e) => setMinute(e.target.value)}
                className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm"
              >
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={String(m)}>
                    {String(m).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
      {preset === "" && (
        <div>
          <label className="mb-1 block text-sm font-medium">
            Cron expression
          </label>
          <input
            type="text"
            value={customCron}
            onChange={(e) => setCustomCron(e.target.value)}
            placeholder="0 7 * * *"
            className="border-border bg-background w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
      )}
      {description && (
        <p className="text-muted-foreground text-xs">{description}</p>
      )}
    </div>
  );
}
