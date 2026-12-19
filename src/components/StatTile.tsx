interface StatTileProps {
  value: string;
  label: string;
  lead?: boolean;
}

export function StatTile({ value, label, lead = false }: StatTileProps) {
  return (
    <div className={`stat-tile${lead ? " stat-tile--lead" : ""}`}>
      <div className="stat-tile__value">{value}</div>
      <div className="stat-tile__label">{label}</div>
    </div>
  );
}
