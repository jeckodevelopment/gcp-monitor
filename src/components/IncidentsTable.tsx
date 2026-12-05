import {Fragment, useMemo, useState} from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
} from 'lucide-react';
import {exportIncidentsCsv} from '../lib/gcpStatus';
import type {NormalizedIncident} from '../types';

interface IncidentsTableProps {
  regionalIncidents: NormalizedIncident[];
  globalIncidents: NormalizedIncident[];
  loading: boolean;
  onEnableSimulation: () => void;
  simulationEnabled: boolean;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'In corso';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function translateSeverity(severity: string): {
  label: string;
  className: string;
} {
  switch (severity.toLowerCase()) {
    case 'high':
      return {label: 'Alta', className: 'text-red-700 font-semibold'};
    case 'medium':
      return {label: 'Media', className: 'text-amber-700 font-medium'};
    default:
      return {label: 'Bassa', className: 'text-slate-600 font-medium'};
  }
}

export function IncidentsTable({
  regionalIncidents,
  globalIncidents,
  loading,
  onEnableSimulation,
  simulationEnabled,
}: IncidentsTableProps) {
  const [scope, setScope] = useState<'regional' | 'global'>('regional');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const sourceList = scope === 'regional' ? regionalIncidents : globalIncidents;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceList.filter((inc) => {
      if (
        severityFilter !== 'all' &&
        inc.severity.toLowerCase() !== severityFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        inc.serviceName.toLowerCase().includes(q) ||
        inc.externalDesc.toLowerCase().includes(q) ||
        inc.allLocations.some(
          (l) =>
            l.id.toLowerCase().includes(q) ||
            l.title.toLowerCase().includes(q),
        )
      );
    });
  }, [sourceList, search, severityFilter]);

  return (
    <section
      id="incidenti"
      aria-labelledby="incidents-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2
            id="incidents-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Registro incidenti Google Cloud
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Dati pubblici aggregati direttamente dal browser dal feed Google
            Cloud Service Health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Filtro ambito incidenti"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'regional'}
              onClick={() => setScope('regional')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'regional'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Torino e Milano ({regionalIncidents.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'global'}
              onClick={() => setScope('global')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === 'global'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Feed globale ({globalIncidents.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportIncidentsCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Esporta CSV
          </button>
        </div>
      </div>

      <div className="px-6 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca servizio, descrizione o region..."
            aria-label="Cerca tra gli incidenti"
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="severity-select"
            className="text-xs text-slate-500 whitespace-nowrap"
          >
            Severità:
          </label>
          <select
            id="severity-select"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
          >
            <option value="all">Tutte</option>
            <option value="high">Alta</option>
            <option value="medium">Media</option>
            <option value="low">Bassa</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="divide-y divide-slate-100">
          {Array.from({length: 4}).map((_, idx) => (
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
      ) : filtered.length === 0 ? (
        <div className="px-6 py-12 text-center max-w-lg mx-auto">
          <h3 className="text-sm font-semibold text-slate-900">
            {scope === 'regional'
              ? 'Nessun disservizio registrato per europe-west12 ed europe-west8'
              : 'Nessun incidente trovato con i filtri attuali'}
          </h3>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            {scope === 'regional'
              ? 'Il feed pubblico Google Cloud Service Health non riporta interruzioni attive o recenti nelle region di Torino e Milano. Puoi consultare gli incidenti globali o attivare la simulazione di test.'
              : 'Prova a modificare la ricerca testuale o il filtro di severità.'}
          </p>
          {scope === 'regional' && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setScope('global')}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Vedi feed globale ({globalIncidents.length})
              </button>
              {!simulationEnabled && (
                <button
                  type="button"
                  onClick={onEnableSimulation}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  Simula disservizio di test
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50/40">
                <th className="py-2.5 pl-6 pr-3 w-8" aria-label="Espandi" />
                <th className="py-2.5 px-3">Servizio e descrizione</th>
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3">Severità</th>
                <th className="py-2.5 px-3">Inizio</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Durata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((inc) => {
                const isExpanded = expandedId === inc.id;
                const sev = translateSeverity(inc.severity);
                const locationText =
                  inc.affectedRegions.length > 0
                    ? inc.affectedRegions.join(', ')
                    : inc.allLocations
                        .slice(0, 2)
                        .map((l) => l.id)
                        .join(', ') || 'Globale';
                const extraCount =
                  inc.affectedRegions.length === 0 &&
                  inc.allLocations.length > 2
                    ? ` +${inc.allLocations.length - 2}`
                    : '';

                return (
                  <Fragment key={inc.id}>
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 pl-6 pr-2 align-middle">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : inc.id)
                          }
                          aria-expanded={isExpanded}
                          aria-label={`Mostra dettagli per ${inc.serviceName}`}
                          className="p-1 text-slate-400 hover:text-slate-700 rounded"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 max-w-md">
                        <div className="font-medium text-slate-900 truncate">
                          {inc.serviceName}
                          {inc.isSimulated && (
                            <span className="ml-2 text-[11px] font-mono text-amber-700">
                              [TEST SIMULATO]
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 truncate mt-0.5">
                          {inc.externalDesc}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {locationText}
                        {extraCount}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={sev.className}>{sev.label}</span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={
                            inc.isActive
                              ? 'text-red-700 font-medium'
                              : 'text-slate-500'
                          }
                        >
                          {inc.isActive ? 'Attivo' : 'Risolto'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTime(inc.begin)}
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatMinutes(inc.durationMinutes)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="pl-6 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                              <span>
                                Fine:{' '}
                                <strong className="font-mono text-slate-900">
                                  {formatDateTime(inc.end)}
                                </strong>
                                <span className="mx-2" aria-hidden="true">
                                  ·
                                </span>
                                Impatto:{' '}
                                <span className="font-mono">
                                  {inc.statusImpact}
                                </span>
                              </span>
                              {!inc.isSimulated && (
                                <a
                                  href={inc.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                                >
                                  Scheda ufficiale Google Cloud
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>

                            {inc.updates.length > 0 && (
                              <div className="space-y-2 border-t border-slate-200 pt-3">
                                <p className="text-[11px] font-semibold text-slate-500">
                                  Ultimi aggiornamenti operativi
                                </p>
                                {inc.updates.slice(0, 3).map((u, idx) => (
                                  <div
                                    key={idx}
                                    className="text-xs text-slate-700 leading-relaxed"
                                  >
                                    <span className="font-mono text-[11px] text-slate-500 mr-2">
                                      {formatDateTime(u.when)}
                                    </span>
                                    <span className="whitespace-pre-line line-clamp-4">
                                      {u.text}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
