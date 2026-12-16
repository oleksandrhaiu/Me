export function UrgeScale({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between gap-4 text-sm font-bold">
        {label}
        <span className="font-mono text-lg text-glow tabular-nums">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={10}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-glow"
      />
    </label>
  );
}
