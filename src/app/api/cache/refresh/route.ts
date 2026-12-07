import { getLandCardCollectionData } from "@/lib/backend/actions/region/land-card-collection-actions";
import {
  getAllActiveData,
  invalidateActiveDataCache,
} from "@/lib/backend/api/internal/active-data-cache";
import {
  getAllBurnData,
  invalidateBurnDataCache,
} from "@/lib/backend/api/internal/burn-data-cache";
import {
  getCachedRegionDataSSR,
  invalidateDeedCache,
} from "@/lib/backend/api/internal/deed-data-cache";
import {
  getPlayerProductionData,
  invalidatePlayerProductionDataCache,
} from "@/lib/backend/api/internal/player-production-data-cache";
import { getPlayerTradeHubPositionData } from "@/lib/backend/api/internal/player-trade-hub-data";
import {
  getAllResourceSupplyData,
  invalidateResourceSupplyDataCache,
} from "@/lib/backend/api/internal/resource-supply-data-cache";
import {
  getAllResourceTrackingdata,
  invalidateResourceTrackingDataCache,
} from "@/lib/backend/api/internal/resource-tracking-data-cache";
import {
  getAllTradeHubData,
  invalidateTradeHubDataCache,
} from "@/lib/backend/api/internal/trade-hub-data-cache";
import logger from "@/lib/frontend/log/logger.client";
import { NextRequest, NextResponse } from "next/server";

/**
 * Combined API endpoint to invalidate and warm cache
 * Call this single endpoint after your data_inject script completes
 *
 * Usage:
 * POST /api/cache/refresh
 * Headers: Authorization: Bearer YOUR_TOKEN
 */
export async function POST(request: NextRequest) {
  try {
    // Fails closed: without a configured token nobody may trigger a full
    // reload of every table (the worker also skips refreshing without one).
    const authHeader = request.headers.get("authorization");
    const expectedToken = process.env.CACHE_INVALIDATE_TOKEN;

    if (!expectedToken) {
      return NextResponse.json(
        { error: "Cache refresh is not configured" },
        { status: 503 }
      );
    }
    if (authHeader !== `Bearer ${expectedToken}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const startTime = Date.now();

    // Step 1: Invalidate all in-memory caches
    logger.info("🗑️ Invalidating all caches...");
    await Promise.all([
      invalidateDeedCache(),
      invalidateActiveDataCache(),
      invalidatePlayerProductionDataCache(),
      invalidateResourceSupplyDataCache(),
      invalidateResourceTrackingDataCache(),
      invalidateTradeHubDataCache(),
      invalidateBurnDataCache(),
    ]);

    // Step 2: Warm up all caches by fetching fresh data
    logger.info("🔥 Warming up all caches...");
    const [
      deeds,
      activeData,
      playerProduction,
      resourceSupply,
      resourceTracking,
      tradeHub,
      playerTradeHub,
      landCardCollection,
      burn,
    ] = await Promise.all([
      getCachedRegionDataSSR(true),
      getAllActiveData(true),
      getPlayerProductionData(true),
      getAllResourceSupplyData(true),
      getAllResourceTrackingdata(true),
      getAllTradeHubData(true),
      getPlayerTradeHubPositionData(),
      getLandCardCollectionData(),
      getAllBurnData(true),
    ]);

    const duration = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      message: "All caches invalidated and warmed successfully",
      steps: {
        invalidated: true,
        warmed: true,
      },
      recordCounts: {
        deeds: deeds.length,
        activeData: activeData.length,
        playerProduction: playerProduction.length,
        resourceSupply: resourceSupply.length,
        resourceTracking: resourceTracking.length,
        tradeHub: tradeHub.length,
        playerTradeHub: playerTradeHub.length,
        landCard: landCardCollection.totalRows,
        burn: burn.length,
      },
      durationMs: duration,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error("Cache refresh error:", error);
    return NextResponse.json(
      {
        error: "Failed to refresh cache",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
