export const champ = "block w-full min-w-0 max-w-full appearance-none rounded-lg border border-line bg-card px-3 py-2 text-base [&::-webkit-date-and-time-value]:text-left";

export function Champ({
  label, facultatif, ...props
}: { label: string; facultatif?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">
      <span>{label}{facultatif && <em className="font-normal text-mute"> (facultatif)</em>}</span>
      <input className={`${champ} ${props.type === "date" ? "min-h-[2.75rem]" : ""}`} {...props} />
    </label>
  );
}

export function Message({ type, children }: { type: "info" | "ok" | "alerte" | "erreur"; children: React.ReactNode }) {
  const c = {
    info: "border-blue/40 bg-blue/10",
    ok: "border-green-600/40 bg-green-600/10",
    alerte: "border-amber-500/50 bg-amber-500/10",
    erreur: "border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300",
  }[type];
  return <div className={`rounded-lg border p-3 text-sm ${c}`}>{children}</div>;
}

export function Case({ coche, onChange, children }: { coche: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${coche ? "border-blue bg-blue/10" : "border-line bg-card"}`}>
      <input type="checkbox" className="mt-0.5 size-4" checked={coche} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export const Plaque = ({ n }: { n: string }) => (
  <span className="inline-block min-w-12 rounded-md border-2 border-ink bg-white px-2 py-0.5 text-center font-mono text-lg font-black text-black">{n}</span>
);
