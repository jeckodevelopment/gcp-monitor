import {AlertTriangle, CheckCircle2, XCircle} from 'lucide-react';
import type {
  MonitoredRegion,
  ProbeResult,
  RegionHealthState,
  ServiceBreakdownItem,
} from '../types';

interface ServiceBreakdownSectionProps {
  items: ServiceBreakdownItem[];
  probes: ProbeResult[];
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 min';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function resolveProbeOverlayState(
  baseState: RegionHealthState,
  serviceName: string,
  region: MonitoredRegion,
  probes: ProbeResult[],
): RegionHealthState {
  if (baseState === 'outage') return 'outage';
  const matchKey = serviceName.toLowerCase();
  const matchingProbe = probes.find((p) => {
    if (p.region !== region || p.isCustom) return false;
    const label = p.serviceLabel.toLowerCase();
    if (matchKey.includes('bigquery') && label.includes('bigquery')) return true;
    if (matchKey.includes('cloud run') && label.includes('cloud run'))
      return true;
    if (matchKey.includes('pub/sub') && label.includes('pub/sub')) return true;
    if (matchKey.includes('vertex ai') && label.includes('vertex ai'))
      return true;
    if (
      matchKey.includes('artifact registry') &&
      label.includes('artifact registry')
    )
      return true;
    return false;
  });

  if (!matchingProbe || matchingProbe.status === 'up') return baseState;
  return matchingProbe.status === 'down' ? 'outage' : 'disruption';
}

function StateCell({state}: {state: RegionHealthState}) {
  if (state === 'operational') {
    return (
      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Operativo
      </span>
    );
  }
  if (state === 'disruption') {
    return (
      <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Degradato
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Disservizio
    </span>
  );
}

export function ServiceBreakdownSection({
  items,
  probes,
}: ServiceBreakdownSectionProps) {
  return (
    <section
      id="servizi"
      aria-labelledby="services-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2
            id="services-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Stato principali servizi Google Cloud
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitoraggio di Compute Engine, BigQuery, Cloud Run, GKE, Cloud SQL,
            Cloud Storage, Networking, Pub/Sub, Vertex AI, Artifact Registry e
            connettività Inter-Zone / Inter-Region (Torino ↔ Milano).
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
          {items.length} servizi monitorati
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/40">
              <th className="py-2.5 pl-6 pr-3">Servizio Google Cloud</th>
              <th className="py-2.5 px-3">Copertura rilevamento</th>
              <th className="py-2.5 px-3">europe-west12 (Torino)</th>
              <th className="py-2.5 px-3">europe-west8 (Milano)</th>
              <th className="py-2.5 px-3 text-right">Incidenti</th>
              <th className="py-2.5 px-3 text-right">Durata cumulata</th>
              <th className="py-2.5 pl-3 pr-6 text-right">Ultimo evento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((item) => {
              const torinoState = resolveProbeOverlayState(
                item.torinoStatus,
                item.serviceName,
                'europe-west12',
                probes,
              );
              const milanoState = resolveProbeOverlayState(
                item.milanoStatus,
                item.serviceName,
                'europe-west8',
                probes,
              );

              return (
                <tr key={item.serviceName} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-6 pr-3 font-medium text-slate-900 whitespace-nowrap">
                    {item.serviceName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                    {item.hasLiveProbe
                      ? 'Feed ufficiale · Sonda HTTP'
                      : 'Feed ufficiale Service Health'}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <StateCell state={torinoState} />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <StateCell state={milanoState} />
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {item.incidentCount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatDuration(item.totalMinutes)}
                  </td>
                  <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {item.latestBegin
                      ? new Date(item.latestBegin).toLocaleDateString('it-IT')
                      : 'Nessuno'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
