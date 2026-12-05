export type MonitoredRegion = 'europe-west12' | 'europe-west8';

export type RegionHealthState = 'operational' | 'disruption' | 'outage';

export interface DailyTimelineBucket {
  date: string;
  status: RegionHealthState;
  incidentCount: number;
}

export interface RegionSummary {
  region: MonitoredRegion;
  label: string;
  currentStatus: RegionHealthState;
  activeCount: number;
  totalIncidentsInWindow: number;
  totalDowntimeMinutes: number;
  mttrMinutes: number;
  uptimePercent: number;
  dailyTimeline: DailyTimelineBucket[];
}

export interface ServiceBreakdownItem {
  serviceName: string;
  hasLiveProbe: boolean;
  torinoStatus: RegionHealthState;
  milanoStatus: RegionHealthState;
  incidentCount: number;
  totalMinutes: number;
  latestBegin: string | null;
}

export interface MonthlyServiceSlaItem {
  serviceName: string;
  slaTierNote: string;
  slaTargetPercent: number;
  torinoSlaPercent: number;
  milanoSlaPercent: number;
  combinedSlaPercent: number;
  torinoDowntimeMinutes: number;
  milanoDowntimeMinutes: number;
  combinedDowntimeMinutes: number;
  allowedDowntimeMinutes: number;
  remainingBudgetMinutes: number;
  compliantTorino: boolean;
  compliantMilano: boolean;
  compliantCombined: boolean;
  incidentsInMonth: number;
}

export interface MonthlySlaReport {
  monthKey: string;
  monthLabel: string;
  elapsedMinutes: number;
  fullMonthMinutes: number;
  isCurrentMonth: boolean;
  items: MonthlyServiceSlaItem[];
}

export interface NormalizedIncident {
  id: string;
  begin: string;
  end: string | null;
  isActive: boolean;
  durationMinutes: number;
  externalDesc: string;
  severity: string;
  statusImpact: string;
  serviceName: string;
  affectedProducts: string[];
  affectedRegions: MonitoredRegion[];
  allLocations: Array<{id: string; title: string}>;
  isMonitoredRegion: boolean;
  uri: string;
  latestUpdateText: string;
  latestUpdateWhen: string;
  updates: Array<{
    when: string;
    status: string;
    text: string;
  }>;
  isSimulated?: boolean;
}

export interface GcpStatusResponse {
  sourceUrl: string;
  fetchedAt: string;
  windowDays: number;
  regions: Record<MonitoredRegion, RegionSummary>;
  regionalIncidents: NormalizedIncident[];
  globalIncidents: NormalizedIncident[];
  serviceBreakdown: ServiceBreakdownItem[];
  totalFeedIncidents: number;
}

export interface ProbeResult {
  id: string;
  region: MonitoredRegion;
  serviceLabel: string;
  url: string;
  isCustom: boolean;
  status: 'up' | 'degraded' | 'down';
  httpStatus: number | null;
  opaqueResponse?: boolean;
  latencyMs: number;
  checkedAt: string;
  error: string | null;
}
