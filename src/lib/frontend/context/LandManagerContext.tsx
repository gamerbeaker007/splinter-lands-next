"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { useSplSession } from "@/hooks/useSplSession";
import {
  getProductionOverview,
  invalidatePlayerRegionCaches,
} from "@/lib/frontend/land-data";
import { getOwnedLandManagerRegions } from "@/lib/frontend/ownedLandRegions";
import {
  createDefaultLandManagerConfig,
  LandManagerOwnedRegion,
  LandManagerConfig,
  LandManagerConfigSection,
} from "@/types/landManager";
import { SplProductionOverviewRegion } from "@/types/spl/landManager";
import { usePathname } from "next/navigation";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";

export interface LandManagerAuthStatus {
  authenticated: boolean;
  username: string | null | undefined;
}

interface LandManagerContextType {
  auth: LandManagerAuthStatus;
  config: LandManagerConfig;
  setConfig: (config: LandManagerConfig) => void;
  allRegions: LandManagerOwnedRegion[];
  productionRegions: SplProductionOverviewRegion[];
  /** True until the player's region list has loaded (browser JWT read). */
  regionsLoading: boolean;
  regionsError: string | null;
  /**
   * The server session exists but this browser holds no SPL token (cleared
   * site data, or a login from before browser-side reads): log in again.
   */
  sessionMissing: boolean;
  refreshKey: number;
  triggerRefresh: () => void;
  configDialogOpen: boolean;
  configDialogSection: LandManagerConfigSection | null;
  openConfigDialog: (section?: LandManagerConfigSection) => void;
  closeConfigDialog: () => void;
}

const LandManagerContext = createContext<LandManagerContextType | undefined>(
  undefined
);

interface ProviderProps {
  auth: LandManagerAuthStatus;
  initialConfig: LandManagerConfig;
  children: ReactNode;
}

const NO_OWNED_REGIONS: LandManagerOwnedRegion[] = [];
const NO_PRODUCTION_REGIONS: SplProductionOverviewRegion[] = [];
const noopSubscribe = () => () => {};

export function LandManagerContextProvider({
  auth,
  initialConfig,
  children,
}: ProviderProps) {
  // Loaded once per session from the browser, as the server layout did once
  // per page load; a failure leaves the list empty (as before). The browser
  // session is unknown until hydration, so that counts as loading too.
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const session = useSplSession();
  const pathname = usePathname();
  const sessionMissing = hydrated && auth.authenticated && !session;
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [configDialogSection, setConfigDialogSection] =
    useState<LandManagerConfigSection | null>(null);
  const isHarvestPage = pathname?.startsWith("/land-manager/harvest") ?? false;
  const isAlertsPage = pathname?.startsWith("/land-manager/alerts") ?? false;
  const isProductionPage =
    pathname?.startsWith("/land-manager/production") ?? false;
  const needsProductionOverview = isHarvestPage;
  const needsOwnedRegions =
    !isHarvestPage &&
    (pathname?.startsWith("/land-manager/buildings") ||
      isProductionPage ||
      isAlertsPage ||
      configDialogOpen);

  const productionKey =
    auth.authenticated && session && needsProductionOverview
      ? `production-overview:${session.username}`
      : null;
  const { data: overview, loading: productionLoading } = useAsyncData(
    productionKey,
    () => getProductionOverview()
  );
  const ownedRegionsKey =
    auth.authenticated && session && needsOwnedRegions
      ? `owned-regions:${session.username}`
      : null;
  const {
    data: ownedRegionsData,
    loading: ownedRegionsLoading,
    error: ownedRegionsError,
  } = useAsyncData(ownedRegionsKey, () => getOwnedLandManagerRegions());
  const productionRegions = overview?.regions ?? NO_PRODUCTION_REGIONS;
  const allRegions = isHarvestPage
    ? productionRegions.map((region) => ({
        region_uid: region.region_uid,
        region_number: region.region_number,
        name: region.name,
        plots_owned: region.plots_owned,
      }))
    : (ownedRegionsData ?? NO_OWNED_REGIONS);
  const regionsLoading = !hydrated || productionLoading || ownedRegionsLoading;
  const regionsError = isHarvestPage
    ? (overview?.error ?? null)
    : ownedRegionsError;

  const [config, setConfig] = useState<LandManagerConfig>(initialConfig);
  const [refreshKey, setRefreshKey] = useState(0);
  // A refresh asks for live data, so a warmed memo (see LandManagerProvider)
  // must not answer it.
  const triggerRefresh = useCallback(() => {
    void invalidatePlayerRegionCaches();
    setRefreshKey((k) => k + 1);
  }, []);
  const openConfigDialog = useCallback((section?: LandManagerConfigSection) => {
    setConfigDialogSection(section ?? null);
    setConfigDialogOpen(true);
  }, []);
  const closeConfigDialog = useCallback(() => {
    setConfigDialogOpen(false);
    setConfigDialogSection(null);
  }, []);

  return (
    <LandManagerContext.Provider
      value={{
        auth,
        config,
        setConfig,
        allRegions,
        productionRegions,
        regionsLoading,
        regionsError,
        sessionMissing,
        refreshKey,
        triggerRefresh,
        configDialogOpen,
        configDialogSection,
        openConfigDialog,
        closeConfigDialog,
      }}
    >
      {children}
    </LandManagerContext.Provider>
  );
}

export function useLandManagerContext(): LandManagerContextType {
  const ctx = useContext(LandManagerContext);
  if (!ctx)
    throw new Error(
      "useLandManagerContext must be used within LandManagerContextProvider"
    );
  return ctx;
}

export const DEFAULT_LAND_MANAGER_CONFIG = (
  username: string
): LandManagerConfig => createDefaultLandManagerConfig(username);
