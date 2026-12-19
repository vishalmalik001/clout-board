export type Platform = "YouTube" | "Instagram";

export type Category =
  | "Gaming"
  | "Beauty"
  | "Finance"
  | "Comedy"
  | "Fitness"
  | "Lifestyle"
  | "Music"
  | "Tech";

export interface Creator {
  id: string;
  handle: string;
  platform: Platform;
  category: Category;
  description: string;
  /** Demo audience size: subscribers (YouTube) or followers (Instagram). 0 = not yet known. */
  audience: number;
  /** Cumulative amount claimed all-time, in whole demo dollars. */
  allTimeBid: number;
  /** Amount claimed since the current UTC day started. Resets daily. */
  todayBid: number;
  /** Demo click-through count. Explicit placeholder metric, not real traffic. */
  clicks: number;
  /** Hours since this creator's last claim/outbid action. */
  hoursAgo: number;
}
