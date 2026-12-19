import { Link } from "react-router-dom";
import type { RankedCreator } from "../types";
import { MIN_OUTBID_INCREMENT } from "../domain/rules";
import { Avatar } from "./Avatar";
import { PlatformBadge } from "./PlatformBadge";
import { audienceLabel, formatCurrency } from "../utils/format";

interface CreatorCardProps {
  creator: RankedCreator;
  flash: boolean;
  onOutbidClick: (creator: RankedCreator) => void;
}

export function CreatorCard({ creator, flash, onOutbidClick }: CreatorCardProps) {
  const price = creator.value + MIN_OUTBID_INCREMENT;
  const classes = ["row", creator.rank === 1 ? "is-top" : creator.rank <= 3 ? `is-rank-${creator.rank}` : "", flash ? "is-flash" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={classes}>
      <span className="row__rank">#{creator.rank}</span>
      <Avatar handle={creator.handle} size={creator.rank === 1 ? 40 : 38} />
      <div className="row__main">
        <Link to={`/c/${creator.id}`} className="row__handle">
          {creator.handle}
        </Link>
        <div className="row__meta">
          <PlatformBadge platform={creator.platform} />
          <span>{audienceLabel(creator)}</span>
          <span>{creator.category}</span>
        </div>
      </div>
      <div className="row__bid">
        <span className="row__amount">{formatCurrency(creator.value)}</span>
        <button
          type="button"
          className="outbid-btn"
          onClick={() => onOutbidClick(creator)}
          aria-label={`Outbid ${creator.handle} for ${formatCurrency(price)}`}
        >
          Outbid&nbsp;<span className="num">{formatCurrency(price)}</span>
        </button>
      </div>
    </li>
  );
}
