"use server";

// Client-callable read of the shared cache (latest day only; history goes
// through the period actions). It never forces a reload;
// refresh and invalidation stay server-side in active-data-cache.ts.
import * as cached from "./active-data-cache";

export async function getLatestActiveEntry() {
  return cached.getLatestActiveEntry();
}
