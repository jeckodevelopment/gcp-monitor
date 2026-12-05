import {useMemo, useState} from 'react';
import {Activity, RefreshCw} from 'lucide-react';
import type {MonitoredRegion, ProbeResult} from '../types';

interface ProbesSectionProps {
  probes: ProbeResult[];
  probing: boolean;
  customEndpoints: Partial<Record<MonitoredRegion, string>>;
  onChangeCustomEndpoint: (region: MonitoredRegion, url: string) => void;
  onRunProbes: () => void;
  probeError: string | null;
}

export function ProbesSection({
  probes,
  probing,
  customEndpoints,
  onChangeCustomEndpoint,
  onRunProbes,
  probeError,
}: ProbesSectionProps) {
  const [showCustomInputs, setShowCustomInputs] = useState(false);
  const [regionFilter, setRegionFilter] = useState<'all' | MonitoredRegion>(
    'all',
  );

  const visibleProbes = useMemo(() => {
    if (regionFilter === 'all') return probes;
    return probes.filter((p) => p.region === regionFilter);
  }, [probes, regionFilter]);

  return (
    <section
      id="sonde"
      aria-labelledby="probes-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2
            id="probes-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Sonde HTTP live dal browser
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Verifica diretta di Cloud Run, BigQuery, Pub/Sub, Vertex AI e
            Artifact Registry su Torino (europe-west12) e Milano (europe-west8).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Filtra sonde per region"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                {id: 'all', label: 'Tutte'},
                {id: 'europe-west12', label: 'europe-west12'},
                {id: 'europe-west8', label: 'europe-west8'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegionFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  regionFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomInputs((v) => !v)}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {showCustomInputs
              ? 'Nascondi endpoint personalizzati'
              : 'Endpoint personalizzati'}
          </button>
          <button
            type="button"
            onClick={onRunProbes}
            disabled={probing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {probing ? 'Misurazione...' : 'Esegui test sonde'}
          </button>
        </div>
      </div>

      {showCustomInputs && (
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="custom-ew12"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              URL personalizzato europe-west12 (Torino)
            </label>
            <input
              id="custom-ew12"
              type="url"
              value={customEndpoints['europe-west12'] ?? ''}
              onChange={(e) =>
                onChangeCustomEndpoint('europe-west12', e.target.value)
              }
              placeholder="https://tuo-servizio-torino.run.app/health"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>
          <div>
            <label
              htmlFor="custom-ew8"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              URL personalizzato europe-west8 (Milano)
            </label>
            <input
              id="custom-ew8"
              type="url"
              value={customEndpoints['europe-west8'] ?? ''}
              onChange={(e) =>
                onChangeCustomEndpoint('europe-west8', e.target.value)
              }
              placeholder="https://tuo-servizio-milano.run.app/health"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>
        </div>
      )}

      {probeError && (
        <div className="px-6 py-3 bg-red-50 border-b border-red-200 text-xs text-red-700">
          {probeError}
        </div>
      )}

      {visibleProbes.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Activity
            className="w-5 h-5 text-slate-400 mx-auto mb-2"
            aria-hidden="true"
          />
          <p className="text-xs text-slate-500">
            Avvia una verifica per misurare latenza e stato HTTP degli endpoint
            regionali.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/40">
                <th className="py-2.5 pl-6 pr-3">Servizio monitorato</th>
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3">Stato</th>
                <th className="py-2.5 px-3 text-right">Codice HTTP</th>
                <th className="py-2.5 px-3 text-right">Latenza</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Ultima verifica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleProbes.map((probe) => {
                const statusText =
                  probe.status === 'up'
                    ? probe.opaqueResponse
                      ? 'Raggiungibile (no-CORS)'
                      : 'Operativo'
                    : probe.status === 'degraded'
                      ? 'Degradato'
                      : 'Irraggiungibile';
                const statusColor =
                  probe.status === 'up'
                    ? 'text-emerald-700 font-medium'
                    : probe.status === 'degraded'
                      ? 'text-amber-700 font-medium'
                      : 'text-red-700 font-semibold';

                return (
                  <tr key={probe.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pl-6 pr-3">
                      <div className="font-medium text-slate-900">
                        {probe.serviceLabel}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate max-w-md">
                        {probe.url}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {probe.region}
                    </td>
                    <td className={`py-2.5 px-3 whitespace-nowrap ${statusColor}`}>
                      {statusText}
                      {probe.error && (
                        <span className="text-slate-500 font-normal ml-1.5">
                          ({probe.error})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {probe.httpStatus ?? '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {probe.latencyMs} ms
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(probe.checkedAt).toLocaleTimeString('it-IT')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
