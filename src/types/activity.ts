export type ActivityKind = "claimed-top" | "moved" | "entered";

export interface ActivityEntry {
  creatorId: string;
  handle: string;
  kind: ActivityKind;
  /** Current all-time rank of the creator. */
  rank: number;
  amount: number;
  hoursAgo: number;
}
