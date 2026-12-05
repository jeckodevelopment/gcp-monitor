import {useCallback, useEffect, useMemo, useState} from 'react';
import {AlertTriangle, Download, RefreshCw} from 'lucide-react';
import {IncidentsTable} from './components/IncidentsTable';
import {MonthlySlaTab} from './components/MonthlySlaTab';
import {ProbesSection} from './components/ProbesSection';
import {RegionStatusPanel} from './components/RegionStatusPanel';
import {ServiceBreakdownSection} from './components/ServiceBreakdownSection';
import {
  buildServiceBreakdown,
  exportIncidentsCsv,
  fetchPublicGcpStatus,
  runRegionalBrowserProbes,
} from './lib/gcpStatus';
import type {
  GcpStatusResponse,
  MonitoredRegion,
  NormalizedIncident,
  ProbeResult,
  RegionSummary,
} from './types';

function createSimulatedIncident(): NormalizedIncident {
  const now = new Date();
  const begin = new Date(now.getTime() - 42 * 60_000).toISOString();
  return {
    id: 'sim-ew12-ew8-test',
    begin,
    end: null,
    isActive: true,
    durationMinutes: 42,
    externalDesc:
      'Simulazione di test: elevata latenza di rete e timeout intermittenti su Cloud Run e Cloud SQL.',
    severity: 'high',
    statusImpact: 'SERVICE_OUTAGE',
    serviceName: 'Google Cloud Networking & Cloud Run',
    affectedProducts: ['Cloud Run', 'Cloud SQL', 'Cloud Load Balancing'],
    affectedRegions: ['europe-west12', 'europe-west8'],
    allLocations: [
      {id: 'europe-west12', title: 'Turin (europe-west12)'},
      {id: 'europe-west8', title: 'Milan (europe-west8)'},
    ],
    isMonitoredRegion: true,
    uri: 'https://status.cloud.google.com/',
    latestUpdateText:
      'Simulazione locale attivata per verificare il calcolo della disponibilità, dello SLA mensile e dei tempi di disservizio.',
    latestUpdateWhen: now.toISOString(),
    updates: [
      {
        when: now.toISOString(),
        status: 'SERVICE_OUTAGE',
        text: 'Evento di test simulato su Torino (europe-west12) e Milano (europe-west8). Nessun reale disservizio Google Cloud in corso.',
      },
    ],
    isSimulated: true,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'live' | 'sla'>('live');
  const [windowDays, setWindowDays] = useState<number>(90);
  const [statusData, setStatusData] = useState<GcpStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [probes, setProbes] = useState<ProbeResult[]>([]);
  const [probing, setProbing] = useState<boolean>(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [customEndpoints, setCustomEndpoints] = useState<
    Partial<Record<MonitoredRegion, string>>
  >({});

  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [simulationEnabled, setSimulationEnabled] = useState<boolean>(false);

  const fetchStatus = useCallback(
    async (force = false) => {
      setLoadingStatus(true);
      setStatusError(null);
      try {
        const data = await fetchPublicGcpStatus(windowDays, force);
        setStatusData(data);
      } catch (err) {
        setStatusError(
          err instanceof Error
            ? err.message
            : 'Impossibile recuperare il feed pubblico Google Cloud.',
        );
      } finally {
        setLoadingStatus(false);
      }
    },
    [windowDays],
  );

  const runProbes = useCallback(async () => {
    setProbing(true);
    setProbeError(null);
    try {
      const results = await runRegionalBrowserProbes(customEndpoints);
      setProbes(results);
    } catch (err) {
      setProbeError(
        err instanceof Error ? err.message : 'Errore durante il test sonde.',
      );
    } finally {
      setProbing(false);
    }
  }, [customEndpoints]);

  useEffect(() => {
    void fetchStatus(false);
  }, [fetchStatus]);

  useEffect(() => {
    void runProbes();
    // Initial probe run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      void fetchStatus(true);
      void runProbes();
    }, 60_000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchStatus, runProbes]);

  const effectiveView = useMemo(() => {
    if (!statusData) return null;
    if (!simulationEnabled) return statusData;

    const simIncident = createSimulatedIncident();
    const adjustSummary = (base: RegionSummary): RegionSummary => {
      const updatedTimeline = base.dailyTimeline.map((b, idx, arr) =>
        idx === arr.length - 1
          ? {...b, status: 'outage' as const, incidentCount: b.incidentCount + 1}
          : b,
      );
      const totalDowntimeMinutes =
        base.totalDowntimeMinutes + simIncident.durationMinutes;
      const totalWindowMinutes = statusData.windowDays * 24 * 60;
      const uptimePercent = Number(
        Math.max(
          0,
          ((totalWindowMinutes - totalDowntimeMinutes) / totalWindowMinutes) *
            100,
        ).toFixed(3),
      );
      return {
        ...base,
        currentStatus: 'outage',
        activeCount: base.activeCount + 1,
        totalIncidentsInWindow: base.totalIncidentsInWindow + 1,
        totalDowntimeMinutes,
        uptimePercent,
        dailyTimeline: updatedTimeline,
      };
    };

    const mergedRegional = [simIncident, ...statusData.regionalIncidents];
    return {
      ...statusData,
      regions: {
        'europe-west12': adjustSummary(statusData.regions['europe-west12']),
        'europe-west8': adjustSummary(statusData.regions['europe-west8']),
      },
      regionalIncidents: mergedRegional,
      serviceBreakdown: buildServiceBreakdown(mergedRegional),
    };
  }, [statusData, simulationEnabled]);

  const activeAlerts = useMemo(() => {
    if (!effectiveView) return [];
    return effectiveView.regionalIncidents.filter((inc) => inc.isActive);
  }, [effectiveView]);

  const unhealthyProbes = useMemo(
    () => probes.filter((p) => p.status !== 'up'),
    [probes],
  );

  const navigateToSection = (sectionId: string) => {
    setActiveTab('live');
    requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#panoramica"
            onClick={(e) => {
              e.preventDefault();
              navigateToSection('panoramica');
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Monitor Cloud Italia
          </a>

          <nav
            aria-label="Navigazione principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => navigateToSection('panoramica')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Panoramica
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('incidenti')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Incidenti
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('servizi')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Servizi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sla')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'sla'
                  ? 'text-blue-700 font-semibold'
                  : 'hover:text-slate-900'
              }`}
            >
              SLA Mensile
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                exportIncidentsCsv(effectiveView?.regionalIncidents ?? [])
              }
              disabled={!effectiveView}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Esporta CSV
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-8 space-y-8">
        {/* Hero / Workspace Control Bar */}
        <section id="panoramica" className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <div className="max-w-2xl">
              <p className="text-xs font-mono text-slate-500">
                europe-west12 (Torino) <span aria-hidden="true">/</span>{' '}
                europe-west8 (Milano)
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                Stato e misurazione disservizi Google Cloud
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Frontend statico basato su dati pubblici: legge e aggrega
                direttamente nel browser il feed Google Cloud Service Health,
                misura gli endpoint regionali e calcola lo SLA mensile per
                servizio.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {activeTab === 'live' && (
                <div
                  role="group"
                  aria-label="Finestra temporale"
                  className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
                >
                  {[30, 90, 365].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setWindowDays(days)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        windowDays === days
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {days} giorni
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                aria-pressed={autoRefresh}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  autoRefresh
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Auto-controllo 60s: {autoRefresh ? 'Attivo' : 'Off'}
              </button>

              <button
                type="button"
                onClick={() => setSimulationEnabled((v) => !v)}
                aria-pressed={simulationEnabled}
                className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  simulationEnabled
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {simulationEnabled
                  ? 'Disattiva test simulato'
                  : 'Simula disservizio'}
              </button>

              <button
                type="button"
                onClick={() => {
                  void fetchStatus(true);
                  void runProbes();
                }}
                disabled={loadingStatus || probing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Aggiorna
              </button>

              {typeof window !== 'undefined' &&
                window.location.protocol !== 'file:' && (
                  <a
                    href="./monitor-cloud-italia.html"
                    download="monitor-cloud-italia.html"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Scarica HTML locale
                  </a>
                )}
            </div>
          </div>

          {/* Dedicated Primary View Switcher Tabs */}
          <div className="border-b border-slate-200 flex items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Sezioni dashboard"
              className="flex items-center gap-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'live'}
                onClick={() => setActiveTab('live')}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'live'
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                Monitoraggio live
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sla'}
                onClick={() => setActiveTab('sla')}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'sla'
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                SLA Mensile
              </button>
            </div>

            {effectiveView && (
              <p className="hidden sm:block pb-3 text-xs text-slate-500 font-mono tabular-nums">
                Aggiornato:{' '}
                {new Date(effectiveView.fetchedAt).toLocaleTimeString('it-IT')}{' '}
                <span aria-hidden="true">·</span> Incidenti feed:{' '}
                {effectiveView.totalFeedIncidents}
              </p>
            )}
          </div>

          {statusError && (
            <div
              role="alert"
              className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700"
            >
              {statusError}
            </div>
          )}

          {activeTab === 'live' &&
            (activeAlerts.length > 0 || unhealthyProbes.length > 0) && (
              <div
                role="alert"
                className="px-5 py-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="text-xs text-amber-950 space-y-1">
                    <p className="font-semibold text-sm">
                      {activeAlerts.length > 0
                        ? `Rilevati ${activeAlerts.length} disservizi attivi su Torino / Milano`
                        : `Anomalia rilevata su ${unhealthyProbes.length} sonde HTTP`}
                      {simulationEnabled
                        ? ' (modalità simulazione di test)'
                        : ''}
                    </p>
                    <p className="text-amber-800">
                      Verifica i dettagli nel registro incidenti oppure controlla
                      l&apos;impatto nella tab SLA Mensile.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('sla')}
                    className="px-3.5 py-2 text-xs font-medium text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Vedi SLA Mensile
                  </button>
                  <a
                    href="#incidenti"
                    className="px-4 py-2 text-xs font-medium text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors whitespace-nowrap text-center"
                  >
                    Vai agli incidenti
                  </a>
                </div>
              </div>
            )}
        </section>

        {activeTab === 'sla' ? (
          <MonthlySlaTab
            regionalIncidents={effectiveView?.regionalIncidents ?? []}
            loading={loadingStatus}
            simulationEnabled={simulationEnabled}
          />
        ) : (
          <>
            {/* Dual Region Focal Cards */}
            {effectiveView ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                <RegionStatusPanel
                  summary={effectiveView.regions['europe-west12']}
                  windowDays={effectiveView.windowDays}
                  probes={probes.filter((p) => p.region === 'europe-west12')}
                />
                <RegionStatusPanel
                  summary={effectiveView.regions['europe-west8']}
                  windowDays={effectiveView.windowDays}
                  probes={probes.filter((p) => p.region === 'europe-west8')}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-6 h-64 animate-pulse"
                  >
                    <div className="h-5 bg-slate-200 rounded w-48 mb-4" />
                    <div className="grid grid-cols-4 gap-4 my-6">
                      <div className="h-10 bg-slate-100 rounded" />
                      <div className="h-10 bg-slate-100 rounded" />
                      <div className="h-10 bg-slate-100 rounded" />
                      <div className="h-10 bg-slate-100 rounded" />
                    </div>
                    <div className="h-7 bg-slate-100 rounded w-full" />
                  </div>
                ))}
              </div>
            )}

            <IncidentsTable
              regionalIncidents={effectiveView?.regionalIncidents ?? []}
              globalIncidents={effectiveView?.globalIncidents ?? []}
              loading={loadingStatus}
              onEnableSimulation={() => setSimulationEnabled(true)}
              simulationEnabled={simulationEnabled}
            />

            <ServiceBreakdownSection
              items={effectiveView?.serviceBreakdown ?? []}
              probes={probes}
            />

            <ProbesSection
              probes={probes}
              probing={probing}
              customEndpoints={customEndpoints}
              onChangeCustomEndpoint={(region, url) =>
                setCustomEndpoints((prev) => ({...prev, [region]: url}))
              }
              onRunProbes={() => void runProbes()}
              probeError={probeError}
            />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1320px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Monitor Cloud Italia — Torino (europe-west12) e Milano
            (europe-west8)
          </span>
          <a
            href="https://status.cloud.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-900 transition-colors"
          >
            Fonte dati pubblici: Google Cloud Service Health
          </a>
        </div>
      </footer>
    </div>
  );
}
