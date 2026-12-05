import {useState} from 'react';
import {AlertTriangle, CheckCircle2, XCircle} from 'lucide-react';
import type {DailyTimelineBucket, ProbeResult, RegionSummary} from '../types';

interface RegionStatusPanelProps {
  summary: RegionSummary;
  windowDays: number;
  probes: ProbeResult[];
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 min';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function RegionStatusPanel({
  summary,
  windowDays,
  probes,
}: RegionStatusPanelProps) {
  const [hoveredBucket, setHoveredBucket] = useState<DailyTimelineBucket | null>(
    null,
  );

  const statusConfig = {
    operational: {
      label: 'Operativo',
      textColor: 'text-emerald-700',
      Icon: CheckCircle2,
    },
    disruption: {
      label: 'Degradato',
      textColor: 'text-amber-700',
      Icon: AlertTriangle,
    },
    outage: {
      label: 'Disservizio attivo',
      textColor: 'text-red-700',
      Icon: XCircle,
    },
  }[summary.currentStatus];

  const StatusIcon = statusConfig.Icon;

  const avgLatency =
    probes.length > 0
      ? Math.round(
          probes.reduce((sum, p) => sum + p.latencyMs, 0) / probes.length,
        )
      : null;

  const downProbesCount = probes.filter((p) => p.status !== 'up').length;

  return (
    <section
      aria-labelledby={`region-heading-${summary.region}`}
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {summary.region} <span aria-hidden="true">·</span> {summary.label}
            </p>
            <h2
              id={`region-heading-${summary.region}`}
              className="mt-1 text-xl font-semibold text-slate-900 tracking-tight"
            >
              {summary.region === 'europe-west12'
                ? 'Google Cloud Torino'
                : 'Google Cloud Milano'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-1">
            <StatusIcon
              className={`w-4 h-4 ${statusConfig.textColor}`}
              aria-hidden="true"
            />
            <span className={`text-sm font-semibold ${statusConfig.textColor}`}>
              {statusConfig.label}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 py-5 border-b border-slate-100">
          <div>
            <dt className="text-xs text-slate-500">Disponibilità ({windowDays}g)</dt>
            <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {summary.uptimePercent.toFixed(2)}%
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Disservizi rilevati</dt>
            <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {summary.totalIncidentsInWindow}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Durata cumulata</dt>
            <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {formatDuration(summary.totalDowntimeMinutes)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">MTTR medio</dt>
            <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {summary.mttrMinutes > 0
                ? formatDuration(summary.mttrMinutes)
                : '—'}
            </dd>
          </div>
        </dl>

        <div className="pt-5">
          <div className="flex items-center justify-between gap-4 mb-2.5 text-xs text-slate-500">
            <span>
              Storico giornaliero ({summary.dailyTimeline.length} giorni)
            </span>
            <span className="font-mono tabular-nums text-slate-700">
              {hoveredBucket
                ? `${hoveredBucket.date} · ${
                    hoveredBucket.incidentCount === 0
                      ? 'Nessun disservizio'
                      : `${hoveredBucket.incidentCount} ${
                          hoveredBucket.incidentCount === 1
                            ? 'incidente'
                            : 'incidenti'
                        }`
                  }`
                : summary.activeCount > 0
                  ? `${summary.activeCount} incidenti attivi ora`
                  : '100% operativo nelle ultime rilevazioni'}
            </span>
          </div>

          <div
            className="flex items-stretch gap-[2px] h-7 w-full"
            role="img"
            aria-label={`Cronologia disponibilità ${summary.region} negli ultimi ${summary.dailyTimeline.length} giorni`}
          >
            {summary.dailyTimeline.map((bucket) => {
              const barColor =
                bucket.status === 'operational'
                  ? 'bg-emerald-500/85 hover:bg-emerald-600'
                  : bucket.status === 'disruption'
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-red-600 hover:bg-red-700';
              return (
                <button
                  key={bucket.date}
                  type="button"
                  onMouseEnter={() => setHoveredBucket(bucket)}
                  onMouseLeave={() => setHoveredBucket(null)}
                  onFocus={() => setHoveredBucket(bucket)}
                  onBlur={() => setHoveredBucket(null)}
                  aria-label={`${bucket.date}: ${bucket.incidentCount} incidenti`}
                  className={`flex-1 min-w-[2px] rounded-[2px] transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${barColor}`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5 font-mono tabular-nums">
            <span>{summary.dailyTimeline[0]?.date}</span>
            <span>Oggi</span>
          </div>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          {avgLatency !== null ? (
            <>
              Latenza browser: <strong className="text-slate-900">{avgLatency} ms</strong>
              <span aria-hidden="true"> · </span>
              {downProbesCount === 0
                ? `${probes.length}/${probes.length} endpoint attivi`
                : `${downProbesCount} endpoint anomali`}
            </>
          ) : (
            <span>Sonde HTTP pronte per la verifica</span>
          )}
        </div>

        <a
          href="#sonde"
          className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
        >
          Dettagli sonde
        </a>
      </div>
    </section>
  );
}
