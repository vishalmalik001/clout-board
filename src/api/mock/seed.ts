import type { Creator } from "../../types";

/**
 * Demo/mock data only. Handles, audience sizes, bid amounts, click counts and timestamps
 * below are placeholders for local development — none of this reflects
 * real creators, real payments, or real traffic. This is the single
 * source of "seed" state; api/mock/mockClient.ts is the only module that
 * reads or mutates it.
 */
export const SEED_CREATORS: Creator[] = [
  { id: "wanderwithneha", audience: 1240000, handle: "@wanderwithneha", platform: "YouTube", category: "Lifestyle", description: "Travel vlogs from every corner of India", allTimeBid: 812, todayBid: 30, clicks: 2851, hoursAgo: 2 },
  { id: "studiomira", audience: 480000, handle: "@studio.mira", platform: "Instagram", category: "Beauty", description: "Everyday makeup looks, no filter needed", allTimeBid: 705, todayBid: 25, clicks: 1859, hoursAgo: 5 },
  { id: "currymadeeasy", audience: 98000, handle: "@currymadeeasy", platform: "YouTube", category: "Lifestyle", description: "Home-style recipes in under 20 minutes", allTimeBid: 410, todayBid: 0, clicks: 966, hoursAgo: 9 },
  { id: "runwithkabir", audience: 76000, handle: "@runwithkabir", platform: "Instagram", category: "Fitness", description: "Marathon training logs and form tips", allTimeBid: 300, todayBid: 0, clicks: 612, hoursAgo: 12 },
  { id: "pixelpatch", audience: 51000, handle: "@pixelpatch", platform: "YouTube", category: "Gaming", description: "Indie game reviews and speedrun breakdowns", allTimeBid: 255, todayBid: 17, clicks: 451, hoursAgo: 2 },
  { id: "moneywithmaya", audience: 132000, handle: "@moneywithmaya", platform: "Instagram", category: "Finance", description: "Personal finance explained simply", allTimeBid: 190, todayBid: 0, clicks: 322, hoursAgo: 16 },
  { id: "lategamelaughs", audience: 214000, handle: "@lategamelaughs", platform: "YouTube", category: "Comedy", description: "Sketch comedy and gaming parody clips", allTimeBid: 140, todayBid: 0, clicks: 266, hoursAgo: 24 },
  { id: "thriftedbyzo", audience: 22000, handle: "@thriftedbyzo", platform: "Instagram", category: "Lifestyle", description: "Thrift flips and budget outfit ideas", allTimeBid: 95, todayBid: 10, clicks: 180, hoursAgo: 5 },
  { id: "loopstationbeats", audience: 18500, handle: "@loopstation.beats", platform: "YouTube", category: "Music", description: "Beat-making sessions and gear reviews", allTimeBid: 60, todayBid: 0, clicks: 120, hoursAgo: 48 },
  { id: "devdiaryraj", audience: 9400, handle: "@devdiary.raj", platform: "Instagram", category: "Tech", description: "Building in public, one commit at a time", allTimeBid: 35, todayBid: 0, clicks: 74, hoursAgo: 72 },
];
