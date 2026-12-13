import { formatCents, type DropCore } from "@/lib/hallway";

/** Meter + tier list. Every number comes from the projection; nothing is computed here. */
export function PriceLadder({ drop, showList = true }: { drop: DropCore; showList?: boolean }) {
  const label =
    drop.currentPriceCents === null
      ? `${drop.count} of ${drop.goal} units needed to reach the goal`
      : `${drop.count} units in, price ${formatCents(drop.currentPriceCents, { compact: true })}`;
  return (
    <div>
      <div
        className="meter"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={drop.maxUnits}
        aria-valuenow={drop.count}
        aria-valuetext={label}
      >
        <div className="meter-fill" style={{ width: `${drop.meterFraction * 100}%` }} />
        {drop.tiers.map((t) => (
          <span key={t.minUnits}>
            <span className="meter-mark" data-reached={t.reached} style={{ left: `${t.atFraction * 100}%` }} />
            <span className="meter-label" data-edge={t.atFraction === 1 ? "end" : undefined} style={{ left: `${t.atFraction * 100}%` }}>
              {t.minUnits} → {formatCents(t.priceCents, { compact: true })}
            </span>
          </span>
        ))}
      </div>
      {showList && (
        <ul className="tiers" aria-label="Price tiers">
          <li className="tier" data-reached="true">
            <span>Regular price</span>
            <span className="strike">{formatCents(drop.regularPriceCents, { compact: true })}</span>
          </li>
          {drop.tiers.map((t, i) => (
            <li key={t.minUnits} className="tier" data-reached={t.reached} data-current={t.current}>
              <span>
                {i === 0 ? "Goal: " : ""}
                {t.minUnits}+ units
                {t.current ? " · current price" : ""}
              </span>
              <span>
                {formatCents(t.priceCents, { compact: true })} <span className="muted small">(save {formatCents(t.savingsCents, { compact: true })})</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
