import {useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2, XCircle} from 'lucide-react';
import {
  buildMonthlySlaReport,
  getRecentMonthOptions,
} from '../lib/gcpStatus';
import type {MonitoredRegion, NormalizedIncident} from '../types';

interface MonthlySlaTabProps {
  regionalIncidents: NormalizedIncident[];
  loading: boolean;
  simulationEnabled: boolean;
}

function formatMinutes(minutes: number): string {
  const abs = Math.abs(minutes);
  const sign = minutes < 0 ? '-' : '';
  if (abs < 60) return `${sign}${abs} min`;
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m > 0 ? `${sign}${h}h ${m}m` : `${sign}${h}h`;
}

export function MonthlySlaTab({
  regionalIncidents,
  loading,
  simulationEnabled,
}: MonthlySlaTabProps) {
  const monthOptions = useMemo(() => getRecentMonthOptions(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => monthOptions[0]?.monthKey ?? new Date().toISOString().slice(0, 7),
  );
  const [regionScope, setRegionScope] = useState<'combined' | MonitoredRegion>(
    'combined',
  );

  const report = useMemo(
    () => buildMonthlySlaReport(regionalIncidents, selectedMonth),
    [regionalIncidents, selectedMonth],
  );

  const summary = useMemo(() => {
    const total = report.items.length;
    const compliantCount = report.items.filter((item) => {
      if (regionScope === 'europe-west12') return item.compliantTorino;
      if (regionScope === 'europe-west8') return item.compliantMilano;
      return item.compliantCombined;
    }).length;

    const avgSla =
      total > 0
        ? report.items.reduce((sum, item) => {
            const val =
              regionScope === 'europe-west12'
                ? item.torinoSlaPercent
                : regionScope === 'europe-west8'
                  ? item.milanoSlaPercent
                  : item.combinedSlaPercent;
            return sum + val;
          }, 0) / total
        : 100;

    const maxDowntime = report.items.reduce((max, item) => {
      const val =
        regionScope === 'europe-west12'
          ? item.torinoDowntimeMinutes
          : regionScope === 'europe-west8'
            ? item.milanoDowntimeMinutes
            : item.combinedDowntimeMinutes;
      return Math.max(max, val);
    }, 0);

    return {
      total,
      compliantCount,
      breachedCount: total - compliantCount,
      avgSla: avgSla.toFixed(3),
      maxDowntime,
    };
  }, [report.items, regionScope]);

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs font-mono text-slate-500">
              {report.monthLabel} <span aria-hidden="true">·</span>{' '}
              {report.isCurrentMonth
                ? `Mese in corso (${formatMinutes(report.elapsedMinutes)} trascorsi)`
                : `Mese completato (${formatMinutes(report.fullMonthMinutes)})`}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              Livello di SLA raggiunto nel mese per servizio
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label
                htmlFor="sla-month-select"
                className="text-xs text-slate-500 whitespace-nowrap"
              >
                Mese:
              </label>
              <select
                id="sla-month-select"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
              >
                {monthOptions.map((opt) => (
                  <option key={opt.monthKey} value={opt.monthKey}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              role="group"
              aria-label="Ambito region SLA"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  {id: 'combined', label: 'Torino + Milano'},
                  {id: 'europe-west12', label: 'europe-west12'},
                  {id: 'europe-west8', label: 'europe-west8'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRegionScope(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    regionScope === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary KPIs */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          <div>
            <dt className="text-xs text-slate-500">Servizi conformi SLA</dt>
            <dd className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {summary.compliantCount}/{summary.total}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">SLA medio raggiunto</dt>
            <dd className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {summary.avgSla}%
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Servizi sotto target SLA</dt>
            <dd
              className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
                summary.breachedCount > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {summary.breachedCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Picco downtime servizio</dt>
            <dd className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatMinutes(summary.maxDowntime)}
            </dd>
          </div>
        </dl>
      </section>

      {simulationEnabled && (
        <div
          role="status"
          className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Simulazione di test attiva: i valori mensili di SLA includono
            l&apos;incidente simulato di 42 minuti su Cloud Run, Cloud SQL e
            Cloud Networking.
          </span>
        </div>
      )}

      {/* Detailed SLA Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900">
            Dettaglio conformità mensile per servizio
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            Calcolo: (Minuti osservati − Downtime) / Minuti osservati
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({length: 6}).map((_, idx) => (
              <div
                key={idx}
                className="px-6 py-3.5 flex items-center justify-between gap-4 animate-pulse"
              >
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-4 bg-slate-100 rounded w-1/4" />
                <div className="h-4 bg-slate-100 rounded w-20" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/40">
                  <th className="py-2.5 pl-6 pr-3">Servizio Google Cloud</th>
                  <th className="py-2.5 px-3 text-right">Target SLA</th>
                  <th className="py-2.5 px-3 text-right">
                    SLA europe-west12
                  </th>
                  <th className="py-2.5 px-3 text-right">SLA europe-west8</th>
                  <th className="py-2.5 px-3 text-right">Downtime mese</th>
                  <th className="py-2.5 px-3 text-right">
                    Budget residuo ({report.monthLabel.split(' ')[0]})
                  </th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Esito SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {report.items.map((item) => {
                  const activeCompliant =
                    regionScope === 'europe-west12'
                      ? item.compliantTorino
                      : regionScope === 'europe-west8'
                        ? item.compliantMilano
                        : item.compliantCombined;

                  const activeDowntime =
                    regionScope === 'europe-west12'
                      ? item.torinoDowntimeMinutes
                      : regionScope === 'europe-west8'
                        ? item.milanoDowntimeMinutes
                        : item.combinedDowntimeMinutes;

                  const remainingBudget =
                    item.allowedDowntimeMinutes - activeDowntime;

                  const budgetUsedPct =
                    item.allowedDowntimeMinutes > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (activeDowntime / item.allowedDowntimeMinutes) *
                              100,
                          ),
                        )
                      : activeDowntime > 0
                        ? 100
                        : 0;

                  return (
                    <tr key={item.serviceName} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-6 pr-3">
                        <div className="font-medium text-slate-900">
                          {item.serviceName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.slaTierNote}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        ≥ {item.slaTargetPercent.toFixed(2)}%
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          item.compliantTorino
                            ? 'text-slate-900'
                            : 'text-red-700 font-semibold'
                        }`}
                      >
                        {item.torinoSlaPercent.toFixed(3)}%
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          item.compliantMilano
                            ? 'text-slate-900'
                            : 'text-red-700 font-semibold'
                        }`}
                      >
                        {item.milanoSlaPercent.toFixed(3)}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatMinutes(activeDowntime)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span
                            className={`font-mono tabular-nums ${
                              remainingBudget < 0
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {formatMinutes(remainingBudget)} /{' '}
                            {formatMinutes(item.allowedDowntimeMinutes)}
                          </span>
                          <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                remainingBudget < 0
                                  ? 'bg-red-600'
                                  : budgetUsedPct > 50
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{width: `${budgetUsedPct}%`}}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                        {activeCompliant ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            Conforme
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                            <XCircle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            Sotto SLA
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
          Nota metodologica: i target SLA mostrati corrispondono alle soglie
          ufficiali Google Cloud per configurazioni regionali standard/HA. La
          connettività Inter-Zone (99,99%) e Inter-Region Torino ↔ Milano
          (99,95%) è tracciata attraverso gli incidenti ufficiali Google Cloud
          su VPC, Cloud Networking, Cloud Interconnect, Cloud VPN e Network
          Connectivity Center. Lo SLA effettivo contrattuale dipende dal livello
          di configurazione adottato e dai termini ufficiali Google Cloud SLA.
        </div>
      </section>
    </div>
  );
}
