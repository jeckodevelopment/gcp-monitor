import type {
  GcpStatusResponse,
  MonitoredRegion,
  MonthlyServiceSlaItem,
  MonthlySlaReport,
  NormalizedIncident,
  ProbeResult,
  RegionHealthState,
  RegionSummary,
  ServiceBreakdownItem,
} from '../types';

const GCP_INCIDENTS_URL = 'https://status.cloud.google.com/incidents.json';
const MONITORED_REGIONS: readonly MonitoredRegion[] = [
  'europe-west12',
  'europe-west8',
];

const CORE_MONITORED_SERVICES: Array<{
  name: string;
  aliases: string[];
  hasLiveProbe: boolean;
  slaTargetPercent: number;
  slaTierNote: string;
}> = [
  {
    name: 'Compute Engine',
    aliases: ['compute engine', 'google compute engine'],
    hasLiveProbe: false,
    slaTargetPercent: 99.99,
    slaTierNote: 'Multi-zona regionale (Premium Tier)',
  },
  {
    name: 'BigQuery',
    aliases: ['bigquery', 'google bigquery'],
    hasLiveProbe: true,
    slaTargetPercent: 99.99,
    slaTierNote: 'On-demand / Enterprise',
  },
  {
    name: 'Cloud Run',
    aliases: ['cloud run', 'google cloud run'],
    hasLiveProbe: true,
    slaTargetPercent: 99.95,
    slaTierNote: 'Servizio regionale gestito',
  },
  {
    name: 'Google Kubernetes Engine (GKE)',
    aliases: ['kubernetes engine', 'gke', 'google kubernetes engine'],
    hasLiveProbe: false,
    slaTargetPercent: 99.95,
    slaTierNote: 'Control Plane Regionale / Autopilot',
  },
  {
    name: 'Cloud SQL',
    aliases: ['cloud sql', 'google cloud sql'],
    hasLiveProbe: false,
    slaTargetPercent: 99.95,
    slaTierNote: 'Enterprise High Availability',
  },
  {
    name: 'Cloud Storage',
    aliases: ['cloud storage', 'google cloud storage'],
    hasLiveProbe: false,
    slaTargetPercent: 99.9,
    slaTierNote: 'Standard Class Regionale',
  },
  {
    name: 'Cloud Networking',
    aliases: [
      'cloud networking',
      'cloud load balancing',
      'vpc',
      'google cloud networking',
    ],
    hasLiveProbe: false,
    slaTargetPercent: 99.99,
    slaTierNote: 'Cloud Load Balancing',
  },
  {
    name: 'Cloud Pub/Sub',
    aliases: ['pub/sub', 'cloud pub/sub', 'google cloud pub/sub'],
    hasLiveProbe: true,
    slaTargetPercent: 99.9,
    slaTierNote: 'Servizio messaggistica regionale',
  },
  {
    name: 'Vertex AI',
    aliases: ['vertex ai', 'ai platform'],
    hasLiveProbe: true,
    slaTargetPercent: 99.9,
    slaTierNote: 'Online Prediction (>= 2 nodi) / Training',
  },
  {
    name: 'Artifact Registry',
    aliases: ['artifact registry'],
    hasLiveProbe: true,
    slaTargetPercent: 99.9,
    slaTierNote: 'Repository regionale standard',
  },
  {
    name: 'Connettività Inter-Zone (a/b/c)',
    aliases: [
      'vpc',
      'virtual private cloud',
      'cloud networking',
      'google cloud networking',
      'cloud load balancing',
      'inter-zone',
    ],
    hasLiveProbe: false,
    slaTargetPercent: 99.99,
    slaTierNote: 'VPC / Compute Multi-Zona (Premium Tier)',
  },
  {
    name: 'Connettività Inter-Region (Torino ↔ Milano)',
    aliases: [
      'network connectivity',
      'cloud interconnect',
      'cloud vpn',
      'cloud router',
      'vpc',
      'virtual private cloud',
      'cloud networking',
      'google cloud networking',
      'cloud load balancing',
    ],
    hasLiveProbe: false,
    slaTargetPercent: 99.95,
    slaTierNote: 'Network Connectivity Center / Backbone privata',
  },
];

const COMPUTE_ENGINE_SLA_TIERS: Array<{
  name: string;
  aliases: string[];
  slaTargetPercent: number;
  slaTierNote: string;
}> = [
  {
    name: 'Compute Engine — Multi-Zona (Premium Tier)',
    aliases: ['compute engine', 'google compute engine'],
    slaTargetPercent: 99.99,
    slaTierNote: 'Istanze distribuite su più zone / Load Balancing',
  },
  {
    name: 'Compute Engine — Istanza Singola Memory-Optimized',
    aliases: ['compute engine', 'google compute engine'],
    slaTargetPercent: 99.95,
    slaTierNote: 'Singola VM famiglie M1, M2, M3',
  },
  {
    name: 'Compute Engine — Istanza Singola Standard',
    aliases: ['compute engine', 'google compute engine'],
    slaTargetPercent: 99.9,
    slaTierNote: 'Singola VM famiglie E2, N2, C2, C3',
  },
  {
    name: 'Compute Engine — Multi-Zona (Standard Tier)',
    aliases: ['compute engine', 'google compute engine'],
    slaTargetPercent: 99.9,
    slaTierNote: 'Istanze multi-zona su Standard Network Tier',
  },
];

const CLOUD_SQL_SLA_TIERS: Array<{
  name: string;
  aliases: string[];
  slaTargetPercent: number;
  slaTierNote: string;
}> = [
  {
    name: 'Cloud SQL — Enterprise Plus (HA / Read Pool ≥ 2 nodi)',
    aliases: ['cloud sql', 'google cloud sql'],
    slaTargetPercent: 99.99,
    slaTierNote: 'Alta affidabilità o Read Pool con almeno 2 nodi',
  },
  {
    name: 'Cloud SQL — Enterprise (High Availability)',
    aliases: ['cloud sql', 'google cloud sql'],
    slaTargetPercent: 99.95,
    slaTierNote: 'Configurazione regionale High Availability',
  },
];

const GCS_SLA_TIERS: Array<{
  name: string;
  aliases: string[];
  slaTargetPercent: number;
  slaTierNote: string;
}> = [
  {
    name: 'Cloud Storage — Standard (Dual-Region / Multi-Region)',
    aliases: ['cloud storage', 'google cloud storage'],
    slaTargetPercent: 99.95,
    slaTierNote: 'Bucket Standard replicati su più region (es. EU / Dual)',
  },
  {
    name: 'Cloud Storage — Standard Regionale / Nearline-Coldline Dual',
    aliases: ['cloud storage', 'google cloud storage'],
    slaTargetPercent: 99.9,
    slaTierNote: 'Standard su singola region o classi fredde Multi/Dual',
  },
  {
    name: 'Cloud Storage — Nearline / Coldline / Archive (Regionale)',
    aliases: ['cloud storage', 'google cloud storage'],
    slaTargetPercent: 99.0,
    slaTierNote: 'Archiviazione su singola region (Torino o Milano)',
  },
];

const MONTHLY_SLA_SERVICES: Array<{
  name: string;
  aliases: string[];
  slaTargetPercent: number;
  slaTierNote: string;
}> = [
  ...COMPUTE_ENGINE_SLA_TIERS,
  ...CORE_MONITORED_SERVICES.filter(
    (s) =>
      s.name !== 'Compute Engine' &&
      s.name !== 'Cloud SQL' &&
      s.name !== 'Cloud Storage',
  ).map((s) =>
    s.name === 'BigQuery'
      ? {
          ...s,
          name: 'BigQuery — Enterprise / Enterprise Plus',
          slaTierNote: 'Edizioni Enterprise, Enterprise Plus e On-demand',
        }
      : s,
  ),
  ...CLOUD_SQL_SLA_TIERS,
  ...GCS_SLA_TIERS,
];

interface GcpLocationRaw {
  id: string;
  title?: string;
}

interface GcpProductRaw {
  id: string;
  title: string;
  current_title?: string;
}

interface GcpUpdateRaw {
  created?: string;
  modified?: string;
  when: string;
  text: string;
  status: string;
  affected_locations?: GcpLocationRaw[];
}

interface GcpIncidentRaw {
  id: string;
  begin: string;
  end: string | null;
  modified?: string;
  external_desc?: string;
  severity?: string;
  status_impact?: string;
  service_name?: string;
  affected_products?: GcpProductRaw[];
  uri?: string;
  currently_affected_locations?: GcpLocationRaw[];
  previously_affected_locations?: GcpLocationRaw[];
  updates?: GcpUpdateRaw[];
  most_recent_update?: GcpUpdateRaw;
}

function extractLocations(raw: GcpIncidentRaw): Array<{id: string; title: string}> {
  const map = new Map<string, {id: string; title: string}>();
  const addAll = (list?: GcpLocationRaw[]) => {
    if (!Array.isArray(list)) return;
    for (const loc of list) {
      if (loc && typeof loc.id === 'string' && !map.has(loc.id)) {
        map.set(loc.id, {id: loc.id, title: loc.title || loc.id});
      }
    }
  };
  addAll(raw.currently_affected_locations);
  addAll(raw.previously_affected_locations);
  if (Array.isArray(raw.updates)) {
    for (const upd of raw.updates) {
      addAll(upd.affected_locations);
    }
  }
  return Array.from(map.values());
}

function normalizeIncident(raw: GcpIncidentRaw, nowMs: number): NormalizedIncident {
  const allLocations = extractLocations(raw);
  const currentIds = new Set(
    (raw.currently_affected_locations ?? []).map((l) => l.id),
  );
  const affectedRegions = MONITORED_REGIONS.filter(
    (region) =>
      currentIds.has(region) || allLocations.some((l) => l.id === region),
  );

  const beginMs = Date.parse(raw.begin);
  const endMs = raw.end ? Date.parse(raw.end) : nowMs;
  const durationMinutes =
    Number.isFinite(beginMs) && Number.isFinite(endMs) && endMs >= beginMs
      ? Math.max(1, Math.round((endMs - beginMs) / 60_000))
      : 0;

  const products = (raw.affected_products ?? [])
    .map((p) => p.current_title || p.title)
    .filter(Boolean);
  if (products.length === 0 && raw.service_name) {
    products.push(raw.service_name);
  }

  const latestUpdate =
    raw.most_recent_update ??
    (Array.isArray(raw.updates) && raw.updates.length > 0
      ? raw.updates[0]
      : undefined);

  return {
    id: raw.id,
    begin: raw.begin,
    end: raw.end,
    isActive: raw.end === null,
    durationMinutes,
    externalDesc: raw.external_desc || 'Incidente Google Cloud',
    severity: (raw.severity || 'medium').toLowerCase(),
    statusImpact: raw.status_impact || 'SERVICE_DISRUPTION',
    serviceName: raw.service_name || products[0] || 'Google Cloud Platform',
    affectedProducts: products,
    affectedRegions,
    allLocations,
    isMonitoredRegion: affectedRegions.length > 0,
    uri: raw.uri
      ? `https://status.cloud.google.com/${raw.uri.replace(/^\/+/, '')}`
      : 'https://status.cloud.google.com/',
    latestUpdateText: latestUpdate?.text ?? '',
    latestUpdateWhen: latestUpdate?.when ?? raw.modified ?? raw.begin,
    updates: (raw.updates ?? []).slice(0, 6).map((u) => ({
      when: u.when,
      status: u.status,
      text: u.text,
    })),
  };
}

function mergeIntervalsMs(intervals: Array<[number, number]>): number {
  if (intervals.length === 0) return 0;
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [curStart, curEnd] = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const [nextStart, nextEnd] = sorted[i];
    if (nextStart <= curEnd) {
      curEnd = Math.max(curEnd, nextEnd);
    } else {
      total += curEnd - curStart;
      curStart = nextStart;
      curEnd = nextEnd;
    }
  }
  total += curEnd - curStart;
  return total;
}

export function buildRegionSummary(
  region: MonitoredRegion,
  incidents: NormalizedIncident[],
  windowDays: number,
  nowMs: number,
): RegionSummary {
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  const windowStartMs = nowMs - windowMs;
  const regionIncidents = incidents.filter((inc) =>
    inc.affectedRegions.includes(region),
  );

  const windowIncidents = regionIncidents.filter((inc) => {
    const endMs = inc.end ? Date.parse(inc.end) : nowMs;
    return Number.isFinite(endMs) && endMs >= windowStartMs;
  });

  const activeIncidents = regionIncidents.filter((inc) => inc.isActive);

  const intervals: Array<[number, number]> = [];
  for (const inc of windowIncidents) {
    const start = Math.max(windowStartMs, Date.parse(inc.begin));
    const end = Math.min(nowMs, inc.end ? Date.parse(inc.end) : nowMs);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      intervals.push([start, end]);
    }
  }

  const totalDowntimeMs = mergeIntervalsMs(intervals);
  const totalDowntimeMinutes = Math.round(totalDowntimeMs / 60_000);
  const uptimePercent = Math.max(
    0,
    Math.min(100, ((windowMs - totalDowntimeMs) / windowMs) * 100),
  );

  const resolvedWindow = windowIncidents.filter((inc) => !inc.isActive);
  const mttrMinutes =
    resolvedWindow.length > 0
      ? Math.round(
          resolvedWindow.reduce((sum, inc) => sum + inc.durationMinutes, 0) /
            resolvedWindow.length,
        )
      : 0;

  const bucketDays = Math.min(windowDays, 90);
  const dailyTimeline = [];
  const oneDayMs = 24 * 60 * 60 * 1000;
  for (let i = bucketDays - 1; i >= 0; i--) {
    const dayEnd = nowMs - i * oneDayMs;
    const dayStart = dayEnd - oneDayMs;
    const dayIncidents = regionIncidents.filter((inc) => {
      const b = Date.parse(inc.begin);
      const e = inc.end ? Date.parse(inc.end) : nowMs;
      return b <= dayEnd && e >= dayStart;
    });
    const hasHigh = dayIncidents.some(
      (inc) => inc.severity === 'high' || inc.statusImpact === 'SERVICE_OUTAGE',
    );
    const status =
      dayIncidents.length === 0
        ? ('operational' as const)
        : hasHigh
          ? ('outage' as const)
          : ('disruption' as const);
    dailyTimeline.push({
      date: new Date(dayStart).toISOString().slice(0, 10),
      status,
      incidentCount: dayIncidents.length,
    });
  }

  let currentStatus: RegionHealthState = 'operational';
  if (activeIncidents.length > 0) {
    const hasOutage = activeIncidents.some(
      (inc) => inc.severity === 'high' || inc.statusImpact === 'SERVICE_OUTAGE',
    );
    currentStatus = hasOutage ? 'outage' : 'disruption';
  }

  return {
    region,
    label: region === 'europe-west12' ? 'Torino, Italia' : 'Milano, Italia',
    currentStatus,
    activeCount: activeIncidents.length,
    totalIncidentsInWindow: windowIncidents.length,
    totalDowntimeMinutes,
    mttrMinutes,
    uptimePercent: Number(uptimePercent.toFixed(3)),
    dailyTimeline,
  };
}

function matchCoreServiceNames(rawName: string): string[] {
  const lower = rawName.toLowerCase();
  const matches: string[] = [];
  for (const core of CORE_MONITORED_SERVICES) {
    if (core.aliases.some((alias) => lower.includes(alias))) {
      matches.push(core.name);
    }
  }
  return matches;
}

function computeRegionServiceState(
  incidents: NormalizedIncident[],
  region: MonitoredRegion,
): RegionHealthState {
  const active = incidents.filter(
    (inc) => inc.isActive && inc.affectedRegions.includes(region),
  );
  if (active.length === 0) return 'operational';
  const hasOutage = active.some(
    (inc) => inc.severity === 'high' || inc.statusImpact === 'SERVICE_OUTAGE',
  );
  return hasOutage ? 'outage' : 'disruption';
}

export function buildServiceBreakdown(
  incidents: NormalizedIncident[],
): ServiceBreakdownItem[] {
  const buckets = new Map<
    string,
    {
      serviceName: string;
      hasLiveProbe: boolean;
      incidents: NormalizedIncident[];
    }
  >();

  for (const core of CORE_MONITORED_SERVICES) {
    buckets.set(core.name, {
      serviceName: core.name,
      hasLiveProbe: core.hasLiveProbe,
      incidents: [],
    });
  }

  for (const inc of incidents) {
    const productNames = Array.from(
      new Set([
        ...inc.affectedProducts,
        ...(inc.serviceName ? [inc.serviceName] : []),
      ]),
    );
    const matchedThisIncident = new Set<string>();

    for (const rawName of productNames) {
      const matched = matchCoreServiceNames(rawName);
      const targets = matched.length > 0 ? matched : [rawName];
      for (const canonical of targets) {
        if (matchedThisIncident.has(canonical)) continue;
        matchedThisIncident.add(canonical);

        const existing = buckets.get(canonical);
        if (existing) {
          existing.incidents.push(inc);
        } else {
          buckets.set(canonical, {
            serviceName: canonical,
            hasLiveProbe: false,
            incidents: [inc],
          });
        }
      }
    }
  }

  return Array.from(buckets.values()).map((entry) => {
    const sorted = [...entry.incidents].sort(
      (a, b) => Date.parse(b.begin) - Date.parse(a.begin),
    );
    const totalMinutes = entry.incidents.reduce(
      (sum, inc) => sum + inc.durationMinutes,
      0,
    );
    return {
      serviceName: entry.serviceName,
      hasLiveProbe: entry.hasLiveProbe,
      torinoStatus: computeRegionServiceState(entry.incidents, 'europe-west12'),
      milanoStatus: computeRegionServiceState(entry.incidents, 'europe-west8'),
      incidentCount: entry.incidents.length,
      totalMinutes,
      latestBegin: sorted[0]?.begin ?? null,
    };
  });
}

export function getRecentMonthOptions(nowMs = Date.now()): Array<{
  monthKey: string;
  label: string;
}> {
  const now = new Date(nowMs);
  const options: Array<{monthKey: string; label: string}> = [];
  for (let offset = 0; offset < 4; offset++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const monthKey = `${yyyy}-${mm}`;
    const rawLabel = d.toLocaleDateString('it-IT', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
    options.push({monthKey, label});
  }
  return options;
}

export function buildMonthlySlaReport(
  incidents: NormalizedIncident[],
  monthKey: string,
  nowMs = Date.now(),
): MonthlySlaReport {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const monthStartMs = Date.UTC(year, monthIdx, 1, 0, 0, 0, 0);
  const monthEndFullMs = Date.UTC(year, monthIdx + 1, 1, 0, 0, 0, 0);

  const nowDate = new Date(nowMs);
  const currentMonthKey = `${nowDate.getUTCFullYear()}-${String(
    nowDate.getUTCMonth() + 1,
  ).padStart(2, '0')}`;
  const isCurrentMonth = monthKey === currentMonthKey;

  const effectiveEndMs = Math.min(nowMs, monthEndFullMs);
  const elapsedMs = Math.max(60_000, effectiveEndMs - monthStartMs);
  const fullMonthMs = monthEndFullMs - monthStartMs;
  const elapsedMinutes = Math.round(elapsedMs / 60_000);
  const fullMonthMinutes = Math.round(fullMonthMs / 60_000);

  const monthLabelRaw = new Date(monthStartMs).toLocaleDateString('it-IT', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const monthLabel =
    monthLabelRaw.charAt(0).toUpperCase() + monthLabelRaw.slice(1);

  const computeServiceWindowIntervals = (
    serviceIncidents: NormalizedIncident[],
    regionFilter?: MonitoredRegion,
  ): number => {
    const intervals: Array<[number, number]> = [];
    for (const inc of serviceIncidents) {
      if (regionFilter && !inc.affectedRegions.includes(regionFilter)) continue;
      const b = Date.parse(inc.begin);
      const e = inc.end ? Date.parse(inc.end) : nowMs;
      if (!Number.isFinite(b) || !Number.isFinite(e)) continue;
      const start = Math.max(monthStartMs, b);
      const end = Math.min(effectiveEndMs, e);
      if (end > start) {
        intervals.push([start, end]);
      }
    }
    return mergeIntervalsMs(intervals);
  };

  const buckets = new Map<
    string,
    {
      serviceName: string;
      slaTargetPercent: number;
      slaTierNote: string;
      incidents: NormalizedIncident[];
    }
  >();

  for (const core of MONTHLY_SLA_SERVICES) {
    buckets.set(core.name, {
      serviceName: core.name,
      slaTargetPercent: core.slaTargetPercent,
      slaTierNote: core.slaTierNote,
      incidents: [],
    });
  }

  const matchMonthlyServiceNames = (rawName: string): string[] => {
    const lower = rawName.toLowerCase();
    const matches: string[] = [];
    for (const svc of MONTHLY_SLA_SERVICES) {
      if (svc.aliases.some((alias) => lower.includes(alias))) {
        matches.push(svc.name);
      }
    }
    return matches;
  };

  for (const inc of incidents) {
    const b = Date.parse(inc.begin);
    const e = inc.end ? Date.parse(inc.end) : nowMs;
    if (!Number.isFinite(b) || !Number.isFinite(e)) continue;
    if (e < monthStartMs || b > effectiveEndMs) continue;

    const productNames = Array.from(
      new Set([
        ...inc.affectedProducts,
        ...(inc.serviceName ? [inc.serviceName] : []),
      ]),
    );
    const matchedThisIncident = new Set<string>();
    for (const rawName of productNames) {
      const matched = matchMonthlyServiceNames(rawName);
      const targets = matched.length > 0 ? matched : [rawName];
      for (const canonical of targets) {
        if (matchedThisIncident.has(canonical)) continue;
        matchedThisIncident.add(canonical);

        const existing = buckets.get(canonical);
        if (existing) {
          existing.incidents.push(inc);
        } else {
          buckets.set(canonical, {
            serviceName: canonical,
            slaTargetPercent: 99.9,
            slaTierNote: 'SLA standard regionale',
            incidents: [inc],
          });
        }
      }
    }
  }

  const items: MonthlyServiceSlaItem[] = Array.from(buckets.values()).map(
    (entry) => {
      const torinoMs = computeServiceWindowIntervals(
        entry.incidents,
        'europe-west12',
      );
      const milanoMs = computeServiceWindowIntervals(
        entry.incidents,
        'europe-west8',
      );
      const combinedMs = computeServiceWindowIntervals(entry.incidents);

      const toPercent = (downMs: number) =>
        Number(
          Math.max(0, Math.min(100, ((elapsedMs - downMs) / elapsedMs) * 100)).toFixed(3),
        );

      const torinoSlaPercent = toPercent(torinoMs);
      const milanoSlaPercent = toPercent(milanoMs);
      const combinedSlaPercent = toPercent(combinedMs);

      const torinoDowntimeMinutes = Math.round(torinoMs / 60_000);
      const milanoDowntimeMinutes = Math.round(milanoMs / 60_000);
      const combinedDowntimeMinutes = Math.round(combinedMs / 60_000);

      const allowedDowntimeMinutes = Math.round(
        fullMonthMinutes * (1 - entry.slaTargetPercent / 100),
      );
      const remainingBudgetMinutes =
        allowedDowntimeMinutes - combinedDowntimeMinutes;

      return {
        serviceName: entry.serviceName,
        slaTierNote: entry.slaTierNote,
        slaTargetPercent: entry.slaTargetPercent,
        torinoSlaPercent,
        milanoSlaPercent,
        combinedSlaPercent,
        torinoDowntimeMinutes,
        milanoDowntimeMinutes,
        combinedDowntimeMinutes,
        allowedDowntimeMinutes,
        remainingBudgetMinutes,
        compliantTorino: torinoSlaPercent >= entry.slaTargetPercent,
        compliantMilano: milanoSlaPercent >= entry.slaTargetPercent,
        compliantCombined: combinedSlaPercent >= entry.slaTargetPercent,
        incidentsInMonth: entry.incidents.length,
      };
    },
  );

  return {
    monthKey,
    monthLabel,
    elapsedMinutes,
    fullMonthMinutes,
    isCurrentMonth,
    items,
  };
}

export async function fetchPublicGcpStatus(
  windowDays: number,
  force = false,
): Promise<GcpStatusResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(GCP_INCIDENTS_URL, {
      signal: controller.signal,
      cache: force ? 'no-store' : 'default',
      headers: {Accept: 'application/json'},
    });
    if (!res.ok) {
      throw new Error(`Feed Google Cloud HTTP ${res.status}`);
    }
    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) {
      throw new Error('Formato del feed Google Cloud non valido.');
    }

    const nowMs = Date.now();
    const normalized = (raw as GcpIncidentRaw[])
      .map((item) => normalizeIncident(item, nowMs))
      .sort((a, b) => Date.parse(b.begin) - Date.parse(a.begin));

    const regionalIncidents = normalized.filter((inc) => inc.isMonitoredRegion);

    return {
      sourceUrl: 'https://status.cloud.google.com/',
      fetchedAt: new Date(nowMs).toISOString(),
      windowDays,
      regions: {
        'europe-west12': buildRegionSummary(
          'europe-west12',
          normalized,
          windowDays,
          nowMs,
        ),
        'europe-west8': buildRegionSummary(
          'europe-west8',
          normalized,
          windowDays,
          nowMs,
        ),
      },
      regionalIncidents,
      globalIncidents: normalized.slice(0, 40),
      serviceBreakdown: buildServiceBreakdown(regionalIncidents),
      totalFeedIncidents: normalized.length,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function runBrowserProbe(
  id: string,
  region: MonitoredRegion,
  serviceLabel: string,
  url: string,
  isCustom: boolean,
): Promise<ProbeResult> {
  const checkedAt = new Date().toISOString();
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Sono consentiti solo URL HTTP o HTTPS');
    }
  } catch (err) {
    return {
      id,
      region,
      serviceLabel,
      url,
      isCustom,
      status: 'down',
      httpStatus: null,
      latencyMs: 0,
      checkedAt,
      error: err instanceof Error ? err.message : 'URL non valido',
    };
  }

  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - startedAt);
    const healthy = res.status >= 200 && res.status < 400;
    return {
      id,
      region,
      serviceLabel,
      url: parsed.toString(),
      isCustom,
      status: healthy ? 'up' : 'degraded',
      httpStatus: res.status,
      latencyMs,
      checkedAt,
      error: healthy ? null : `HTTP ${res.status}`,
    };
  } catch (corsOrNetErr) {
    if (!isCustom) {
      return {
        id,
        region,
        serviceLabel,
        url: parsed.toString(),
        isCustom,
        status: 'down',
        httpStatus: null,
        latencyMs: Math.round(performance.now() - startedAt),
        checkedAt,
        error:
          corsOrNetErr instanceof Error
            ? corsOrNetErr.message
            : 'Errore di rete',
      };
    }

    const opaqueStart = performance.now();
    try {
      await fetch(parsed.toString(), {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      return {
        id,
        region,
        serviceLabel,
        url: parsed.toString(),
        isCustom,
        status: 'up',
        httpStatus: null,
        opaqueResponse: true,
        latencyMs: Math.round(performance.now() - opaqueStart),
        checkedAt,
        error: null,
      };
    } catch (netErr) {
      return {
        id,
        region,
        serviceLabel,
        url: parsed.toString(),
        isCustom,
        status: 'down',
        httpStatus: null,
        latencyMs: Math.round(performance.now() - opaqueStart),
        checkedAt,
        error:
          netErr instanceof Error ? netErr.message : 'Endpoint irraggiungibile',
      };
    }
  } finally {
    clearTimeout(timeout);
  }
}

export async function runRegionalBrowserProbes(
  customEndpoints: Partial<Record<MonitoredRegion, string>>,
): Promise<ProbeResult[]> {
  const targets: Array<{
    id: string;
    region: MonitoredRegion;
    serviceLabel: string;
    url: string;
    isCustom: boolean;
  }> = [];

  for (const region of MONITORED_REGIONS) {
    const city = region === 'europe-west12' ? 'Torino' : 'Milano';
    targets.push(
      {
        id: `${region}-run`,
        region,
        serviceLabel: `Cloud Run (${city})`,
        url: `https://${region}-run.googleapis.com/$discovery/rest?version=v2`,
        isCustom: false,
      },
      {
        id: `${region}-bigquery`,
        region,
        serviceLabel: `BigQuery (${city})`,
        url: `https://${region}-bigquery.googleapis.com/$discovery/rest?version=v2`,
        isCustom: false,
      },
      {
        id: `${region}-pubsub`,
        region,
        serviceLabel: `Cloud Pub/Sub (${city})`,
        url: `https://${region}-pubsub.googleapis.com/$discovery/rest?version=v1`,
        isCustom: false,
      },
      {
        id: `${region}-aiplatform`,
        region,
        serviceLabel: `Vertex AI (${city})`,
        url: `https://${region}-aiplatform.googleapis.com/$discovery/rest?version=v1`,
        isCustom: false,
      },
      {
        id: `${region}-ar`,
        region,
        serviceLabel: `Artifact Registry (${city})`,
        url: `https://${region}-artifactregistry.googleapis.com/$discovery/rest?version=v1`,
        isCustom: false,
      },
    );

    const customUrl = customEndpoints[region];
    if (typeof customUrl === 'string' && customUrl.trim().length > 0) {
      targets.push({
        id: `${region}-custom`,
        region,
        serviceLabel: `Endpoint personalizzato (${city})`,
        url: customUrl.trim(),
        isCustom: true,
      });
    }
  }

  return Promise.all(
    targets.map((t) =>
      runBrowserProbe(t.id, t.region, t.serviceLabel, t.url, t.isCustom),
    ),
  );
}

export function exportIncidentsCsv(incidents: NormalizedIncident[]): void {
  const escapeCsv = (val: string | number | null): string => {
    const str = val === null ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const headers = [
    'ID',
    'Servizio',
    'Region',
    'Stato',
    'Severita',
    'Inizio',
    'Fine',
    'Durata_Minuti',
    'Descrizione',
    'URL',
  ];

  const rows = incidents.map((inc) =>
    [
      inc.id,
      inc.serviceName,
      inc.affectedRegions.join(';') ||
        inc.allLocations.map((l) => l.id).join(';'),
      inc.isActive ? 'Attivo' : 'Risolto',
      inc.severity,
      inc.begin,
      inc.end ?? 'In corso',
      inc.durationMinutes,
      inc.externalDesc,
      inc.uri,
    ]
      .map(escapeCsv)
      .join(','),
  );

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gcp-disservizi-torino-milano-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
