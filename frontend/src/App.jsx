import React, { useState, useMemo, useEffect } from 'react';
import {
  Cloud,
  DollarSign,
  AlertTriangle,
  TrendingDown,
  Server,
  Database,
  HardDrive,
  Cpu,
  Plus,
  RotateCcw,
  CheckCircle2,
  Trash2,
  SlidersHorizontal,
  Search,
  Sparkles,
  Layers,
  Activity,
  ShieldCheck,
  Sun,
  Moon,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Zap,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

const PROVIDER_META = {
  AWS: {
    label: 'AWS',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
  },
  Azure: {
    label: 'Azure',
    badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
    badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    bar: 'bg-sky-500',
    dot: 'bg-sky-500',
  },
  GCP: {
    label: 'GCP',
    badgeLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
};

const RESOURCE_TYPES = ['Virtual Machine', 'Database', 'Kubernetes', 'Storage'];

function roundCurrency(val) {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

function formatCurrency(val) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundCurrency(val));
}

function deriveStatus(cpu) {
  if (cpu === '' || cpu === null || cpu === undefined) return 'Idle';
  const n = Number(cpu);
  if (Number.isNaN(n) || n === 0) return 'Idle';
  if (n < 15) return 'Underutilized';
  return 'Optimal';
}

function isResourceWasted(resource) {
  return (
    Number(resource.cpuUtilization) < 15 ||
    resource.status === 'Idle' ||
    resource.status === 'Underutilized'
  );
}

function ResourceTypeIcon({ type, className = 'w-4 h-4' }) {
  switch (type) {
    case 'Virtual Machine':
      return <Server className={className} />;
    case 'Database':
      return <Database className={className} />;
    case 'Kubernetes':
      return <Layers className={className} />;
    case 'Storage':
      return <HardDrive className={className} />;
    default:
      return <Cpu className={className} />;
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [resources, setResources] = useState([]);
  const [realizedSavings, setRealizedSavings] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'id', direction: 'asc' });
  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState(null);
  const [formError, setFormError] = useState('');

  const [newResource, setNewResource] = useState({
    name: '',
    type: 'Virtual Machine',
    provider: 'AWS',
    cpuUtilization: 8,
    monthlyCost: 150,
  });

  const fetchResources = async () => {
    setLoading(true);
    setApiError('');
    try {
      const data = await apiRequest('/api/resources');
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? 0));
    } catch (err) {
      setApiError(
        err.message || 'Unable to reach FinOps API server. Start backend on port 5000.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!showAddModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAddModal(false);
        setFormError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddModal]);

  const triggerToast = (message, tone = 'success') => {
    setToast({ message, tone });
  };

  const metrics = useMemo(() => {
    const totalSpend = roundCurrency(
      resources.reduce((sum, item) => sum + Number(item.monthlyCost || 0), 0)
    );
    const wastedItems = resources.filter(isResourceWasted);
    const wastedSpend = roundCurrency(
      wastedItems.reduce((sum, item) => sum + Number(item.monthlyCost || 0), 0)
    );
    const potentialSavings = roundCurrency(wastedSpend * 0.7);
    const optimalSpend = roundCurrency(Math.max(0, totalSpend - wastedSpend));
    const efficiencyScore =
      totalSpend > 0 ? Math.round((optimalSpend / totalSpend) * 100) : 100;

    return {
      totalResources: resources.length,
      totalSpend,
      wastedCount: wastedItems.length,
      wastedSpend,
      potentialSavings,
      optimalSpend,
      efficiencyScore,
    };
  }, [resources]);

  const providerBreakdown = useMemo(() => {
    const providers = ['AWS', 'Azure', 'GCP'];
    return providers.map((prov) => {
      const items = resources.filter((r) => r.provider === prov);
      const spend = roundCurrency(
        items.reduce((s, r) => s + Number(r.monthlyCost || 0), 0)
      );
      const wasted = roundCurrency(
        items
          .filter(isResourceWasted)
          .reduce((s, r) => s + Number(r.monthlyCost || 0), 0)
      );
      const share =
        metrics.totalSpend > 0 ? Math.round((spend / metrics.totalSpend) * 100) : 0;
      return {
        provider: prov,
        count: items.length,
        spend,
        wasted,
        share,
      };
    });
  }, [resources, metrics.totalSpend]);

  const filteredResources = useMemo(() => {
    const filtered = resources.filter((item) => {
      const matchesProvider =
        providerFilter === 'ALL' || item.provider === providerFilter;
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'WASTED'
          ? isResourceWasted(item)
          : item.status === statusFilter);
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        item.provider.toLowerCase().includes(query) ||
        item.status.toLowerCase().includes(query);
      return matchesProvider && matchesStatus && matchesSearch;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      const { key, direction } = sortConfig;
      let comparison = 0;
      if (key === 'cpuUtilization' || key === 'monthlyCost' || key === 'id') {
        comparison = Number(a[key]) - Number(b[key]);
      } else {
        comparison = String(a[key]).localeCompare(String(b[key]));
      }
      return direction === 'asc' ? comparison : -comparison;
    });

    return sorted;
  }, [resources, providerFilter, statusFilter, searchQuery, sortConfig]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />;
    }
    return sortConfig.direction === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-indigo-500" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-indigo-500" />
    );
  };

  const handleRightsize = async (id) => {
    const target = resources.find((r) => r.id === id);
    if (!target || !isResourceWasted(target) || isMutating) return;

    setIsMutating(true);
    try {
      const data = await apiRequest(`/api/resources/${id}/rightsize`, {
        method: 'PATCH',
      });
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? 0));
      triggerToast(
        `Rightsized ${target.name} — saved ${formatCurrency(data.savedAmount ?? 0)}/mo (70% reduction).`
      );
    } catch (err) {
      triggerToast(err.message || 'Failed to rightsize resource.', 'error');
    } finally {
      setIsMutating(false);
    }
  };

  const handleOptimizeAll = async () => {
    const wastedItems = resources.filter(isResourceWasted);
    if (wastedItems.length === 0 || isMutating) return;

    setIsMutating(true);
    try {
      const data = await apiRequest('/api/resources/optimize-all', {
        method: 'POST',
      });
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? 0));
      triggerToast(
        `Rightsized ${data.optimizedCount} resource(s) — saved ${formatCurrency(data.savedAmount ?? 0)}/mo.`
      );
    } catch (err) {
      triggerToast(err.message || 'Failed to optimize resources.', 'error');
    } finally {
      setIsMutating(false);
    }
  };

  const handleTerminate = async (id) => {
    const target = resources.find((r) => r.id === id);
    if (!target || isMutating) return;

    setIsMutating(true);
    try {
      const data = await apiRequest(`/api/resources/${id}`, {
        method: 'DELETE',
      });
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? 0));
      triggerToast(
        `Decommissioned ${target.name} — freed ${formatCurrency(target.monthlyCost)}/mo.`,
        'info'
      );
    } catch (err) {
      triggerToast(err.message || 'Failed to terminate resource.', 'error');
    } finally {
      setIsMutating(false);
    }
  };

  const handleResetDemo = async () => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const data = await apiRequest('/api/resources/reset', {
        method: 'POST',
      });
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? 0));
      setProviderFilter('ALL');
      setStatusFilter('ALL');
      setSearchQuery('');
      setSortConfig({ key: 'id', direction: 'asc' });
      setApiError('');
      const baseline = formatCurrency(data.summary?.totalSpend ?? 0);
      triggerToast(`Reset cloud inventory to default dataset (${baseline} baseline).`, 'info');
    } catch (err) {
      triggerToast(err.message || 'Failed to reset dataset.', 'error');
    } finally {
      setIsMutating(false);
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (isMutating) return;

    const trimmedName = newResource.name.trim();
    if (!trimmedName) {
      setFormError('Please provide a valid resource identifier.');
      return;
    }

    const parsedCpu = Number(newResource.cpuUtilization);
    if (
      newResource.cpuUtilization === '' ||
      Number.isNaN(parsedCpu) ||
      parsedCpu < 0 ||
      parsedCpu > 100
    ) {
      setFormError('CPU utilization must be between 0% and 100%.');
      return;
    }

    const cost = Number(newResource.monthlyCost);
    if (Number.isNaN(cost) || cost <= 0) {
      setFormError('Monthly cost must be greater than $0.');
      return;
    }

    setIsMutating(true);
    try {
      const data = await apiRequest('/api/resources', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          type: newResource.type,
          provider: newResource.provider,
          cpuUtilization: parsedCpu,
          monthlyCost: roundCurrency(cost),
        }),
      });
      setResources(Array.isArray(data.resources) ? data.resources : []);
      setRealizedSavings(roundCurrency(data.summary?.realizedSavings ?? realizedSavings));
      setFormError('');
      setNewResource({
        name: '',
        type: 'Virtual Machine',
        provider: 'AWS',
        cpuUtilization: 8,
        monthlyCost: 150,
      });
      setShowAddModal(false);
      triggerToast(
        `Provisioned ${data.resource.name} (${data.resource.provider}) into FinOps inventory.`
      );
    } catch (err) {
      setFormError(err.message || 'Failed to add cloud resource.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Resource Name',
      'Service Type',
      'Provider',
      'CPU Utilization (%)',
      'Monthly Cost (USD)',
      'FinOps Status',
      'Est. 70% Savings (USD)',
    ];
    const rows = filteredResources.map((r) => [
      r.id,
      `"${r.name.replace(/"/g, '""')}"`,
      `"${r.type}"`,
      r.provider,
      r.cpuUtilization,
      roundCurrency(r.monthlyCost).toFixed(2),
      r.status,
      isResourceWasted(r) ? roundCurrency(r.monthlyCost * 0.7).toFixed(2) : '0.00',
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'finops-cloud-inventory.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast(`Exported ${filteredResources.length} cloud resource(s) to CSV.`, 'info');
  };

  const cardSurface = darkMode
    ? 'bg-slate-900/90 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-sm';

  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';
  const subtleBg = darkMode ? 'bg-slate-800/60' : 'bg-slate-50';

  const circleRadius = 40;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const optimalDashOffset =
    circleCircumference * (1 - Math.min(100, Math.max(0, metrics.efficiencyScore)) / 100);

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Navigation Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          darkMode
            ? 'bg-slate-950/85 border-slate-800'
            : 'bg-white/90 border-slate-200'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Cloud Cost Optimization (FinOps)
                </h1>
                <span
                  className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    darkMode
                      ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}
                >
                  Enterprise FinOps
                </span>
              </div>
              <p className={`text-xs truncate ${mutedText}`}>
                Multi-Cloud Spend Governance & Idle Resource Telemetry • AWS • Azure • GCP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {metrics.wastedCount > 0 && (
              <button
                type="button"
                onClick={handleOptimizeAll}
                disabled={isMutating}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-sm transition cursor-pointer"
                title="Rightsize all idle & underutilized resources"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Optimize All</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setFormError('');
                setShowAddModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Cloud Resource</span>
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              disabled={isMutating}
              title="Reset Dataset"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle Theme"
              className={`p-2 rounded-lg border transition cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-amber-400 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-fade-in">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              toast.tone === 'error'
                ? 'bg-rose-950 border-rose-700 text-rose-100'
                : toast.tone === 'info'
                ? darkMode
                  ? 'bg-slate-900 border-slate-700 text-slate-100'
                  : 'bg-slate-900 border-slate-800 text-white'
                : 'bg-emerald-950 border-emerald-700 text-emerald-100'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="ml-auto text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {apiError && (
          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              darkMode
                ? 'bg-rose-950/50 border-rose-800 text-rose-200'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{apiError}</span>
            </div>
            <button
              type="button"
              onClick={fetchResources}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer self-start sm:self-auto"
            >
              Retry Connection
            </button>
          </div>
        )}
        {/* Core FinOps KPI Metric Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Monthly Spend */}
          <div className={`rounded-2xl border p-5 transition ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Total Monthly Spend
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  darkMode
                    ? 'bg-indigo-500/15 text-indigo-400'
                    : 'bg-indigo-50 text-indigo-600'
                }`}
              >
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight">
                {formatCurrency(metrics.totalSpend)}
              </span>
              <span className={`text-xs ${mutedText}`}>/ mo</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className={mutedText}>
                Across <strong className="font-semibold">{metrics.totalResources}</strong> cloud assets
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-medium ${
                  darkMode
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {formatCurrency(roundCurrency(metrics.totalSpend * 12))}/yr
              </span>
            </div>
          </div>

          {/* Wasted / Idle Resources */}
          <div className={`rounded-2xl border p-5 transition ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Wasted Resources
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  metrics.wastedCount > 0
                    ? darkMode
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-rose-50 text-rose-600'
                    : darkMode
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {metrics.wastedCount > 0 ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <ShieldCheck className="w-5 h-5" />
                )}
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight">
                {metrics.wastedCount}
              </span>
              <span
                className={`text-xs font-medium ${
                  metrics.wastedCount > 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {metrics.wastedCount === 1 ? 'asset flagged' : 'assets flagged'}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className={mutedText}>Idle / Underutilized (&lt;15% CPU)</span>
              <span className="font-semibold text-rose-500">
                {formatCurrency(metrics.wastedSpend)}/mo
              </span>
            </div>
          </div>

          {/* Potential Savings (70% Rule) */}
          <div className={`rounded-2xl border p-5 transition ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Potential Savings
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  darkMode
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                <TrendingDown className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-500">
                {formatCurrency(metrics.potentialSavings)}
              </span>
              <span className={`text-xs ${mutedText}`}>/ mo</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className={mutedText}>70% recovery projection</span>
              <span className="font-semibold text-emerald-500">
                {formatCurrency(roundCurrency(metrics.potentialSavings * 12))}/yr
              </span>
            </div>
          </div>

          {/* FinOps Efficiency & Realized Savings */}
          <div className={`rounded-2xl border p-5 transition ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                Cloud Efficiency Score
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  darkMode
                    ? 'bg-sky-500/15 text-sky-400'
                    : 'bg-sky-50 text-sky-600'
                }`}
              >
                <Activity className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight">
                {metrics.efficiencyScore}%
              </span>
              <span className={`text-xs ${mutedText}`}>optimal spend ratio</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className={mutedText}>Realized Action Savings</span>
              <span
                className={`font-semibold ${
                  realizedSavings > 0 ? 'text-emerald-500' : mutedText
                }`}
              >
                {formatCurrency(realizedSavings)}/mo
              </span>
            </div>
          </div>
        </section>

        {/* Visual Analytics Row: Multi-Cloud Spend Breakdown + Waste Allocation */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Provider Distribution */}
          <div className={`lg:col-span-2 rounded-2xl border p-5 ${cardSurface}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold tracking-tight">
                  Multi-Cloud Spend & Waste Distribution
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  Provider-agnostic cost telemetry across AWS, Microsoft Azure, and Google Cloud
                </p>
              </div>
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-lg self-start ${subtleBg} ${mutedText}`}
              >
                Click a provider bar to filter table
              </span>
            </div>

            <div className="space-y-4">
              {providerBreakdown.map((item) => {
                const meta = PROVIDER_META[item.provider];
                const isSelected = providerFilter === item.provider;
                return (
                  <button
                    key={item.provider}
                    type="button"
                    onClick={() =>
                      setProviderFilter((prev) =>
                        prev === item.provider ? 'ALL' : item.provider
                      )
                    }
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? darkMode
                          ? 'border-indigo-500 bg-indigo-500/10'
                          : 'border-indigo-500 bg-indigo-50/50'
                        : darkMode
                        ? 'border-slate-800 hover:border-slate-700 bg-slate-800/30'
                        : 'border-slate-200/80 hover:border-slate-300 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                        <span className="font-bold text-sm">{meta.label}</span>
                        <span className={mutedText}>
                          ({item.count} {item.count === 1 ? 'resource' : 'resources'})
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {item.wasted > 0 && (
                          <span className="text-rose-500 font-medium">
                            Wasted: {formatCurrency(item.wasted)}
                          </span>
                        )}
                        <span className="font-bold text-sm">
                          {formatCurrency(item.spend)}
                        </span>
                        <span className={`w-9 text-right ${mutedText}`}>{item.share}%</span>
                      </div>
                    </div>
                    <div
                      className={`w-full h-2.5 rounded-full overflow-hidden ${
                        darkMode ? 'bg-slate-800' : 'bg-slate-200'
                      }`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${meta.bar}`}
                        style={{ width: `${item.share}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spend Health & Optimization Ratio */}
          <div
            className={`rounded-2xl border p-5 flex flex-col justify-between ${cardSurface}`}
          >
            <div>
              <h2 className="text-sm font-bold tracking-tight">
                Spend Efficiency & Recovery Model
              </h2>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Optimal workload spend vs. idle/underutilized waste
              </p>
            </div>

            <div className="my-5 flex items-center justify-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={circleRadius}
                    fill="transparent"
                    stroke={darkMode ? '#1e293b' : '#e2e8f0'}
                    strokeWidth="12"
                  />
                  {metrics.totalSpend > 0 && (
                    <circle
                      cx="50"
                      cy="50"
                      r={circleRadius}
                      fill="transparent"
                      stroke="#10b981"
                      strokeWidth="12"
                      strokeDasharray={circleCircumference}
                      strokeDashoffset={optimalDashOffset}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold">{metrics.efficiencyScore}%</span>
                  <span className={`text-[10px] uppercase tracking-wider ${mutedText}`}>
                    Optimal
                  </span>
                </div>
              </div>
            </div>

            <div className={`space-y-2 text-xs p-3 rounded-xl ${subtleBg}`}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Optimal Workloads
                </span>
                <span className="font-semibold">{formatCurrency(metrics.optimalSpend)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Idle / Underutilized
                </span>
                <span className="font-semibold text-rose-500">
                  {formatCurrency(metrics.wastedSpend)}
                </span>
              </div>
              <div
                className={`pt-2 border-t flex items-center justify-between ${
                  darkMode ? 'border-slate-700' : 'border-slate-200'
                }`}
              >
                <span className="font-medium text-emerald-500">
                  Est. 70% Rightsizing Savings
                </span>
                <span className="font-bold text-emerald-500">
                  {formatCurrency(metrics.potentialSavings)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Cloud Resource Inventory Table */}
        <section className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          {/* Filter & Search Toolbar */}
          <div
            className={`p-4 sm:p-5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Cloud Resource Inventory & Rightsizing Actions
              </h2>
              <p className={`text-xs mt-0.5 ${mutedText}`}>
                Resources with CPU &lt; 15% or Idle/Underutilized status qualify for 70% cost optimization
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search Box */}
              <div className="relative flex-1 sm:flex-initial">
                <Search
                  className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedText}`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search resource, type, status..."
                  className={`w-full sm:w-56 pl-8 pr-7 py-1.5 rounded-lg text-xs border outline-none transition ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-indigo-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className={`absolute right-2 top-1/2 -translate-y-1/2 ${mutedText} hover:text-indigo-500 cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Provider Filter */}
              <select
                aria-label="Filter by provider"
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border outline-none cursor-pointer ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <option value="ALL">All Providers</option>
                <option value="AWS">AWS</option>
                <option value="Azure">Azure</option>
                <option value="GCP">GCP</option>
              </select>

              {/* Status Filter */}
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border outline-none cursor-pointer ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <option value="ALL">All Statuses</option>
                <option value="WASTED">Wasted (Idle + Underutilized)</option>
                <option value="Idle">Idle</option>
                <option value="Underutilized">Underutilized</option>
                <option value="Optimal">Optimal</option>
              </select>

              {/* CSV Export */}
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredResources.length === 0}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Responsive Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`text-[11px] font-semibold uppercase tracking-wider border-b ${
                    darkMode
                      ? 'bg-slate-900/60 border-slate-800 text-slate-400'
                      : 'bg-slate-50/90 border-slate-200 text-slate-500'
                  }`}
                >
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('id')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>ID</span>
                      {renderSortIcon('id')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>Resource Name</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('type')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>Type</span>
                      {renderSortIcon('type')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('provider')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>Provider</span>
                      {renderSortIcon('provider')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('cpuUtilization')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>CPU Utilization</span>
                      {renderSortIcon('cpuUtilization')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('monthlyCost')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>Monthly Cost</span>
                      {renderSortIcon('monthlyCost')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-indigo-500 cursor-pointer"
                    >
                      <span>FinOps Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-right">Optimization Actions</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y text-sm ${
                  darkMode ? 'divide-slate-800/80' : 'divide-slate-100'
                }`}
              >
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center">
                      <p className={`text-sm font-medium ${mutedText}`}>
                        Loading cloud resource telemetry...
                      </p>
                    </td>
                  </tr>
                ) : filteredResources.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center">
                      <p className={`text-sm font-medium ${mutedText}`}>
                        No cloud resources match your active filters.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setProviderFilter('ALL');
                          setStatusFilter('ALL');
                          setSearchQuery('');
                        }}
                        className="mt-2 text-xs font-semibold text-indigo-500 hover:underline cursor-pointer"
                      >
                        Clear all filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredResources.map((resource) => {
                    const wasted = isResourceWasted(resource);
                    const estSavings = wasted
                      ? roundCurrency(resource.monthlyCost * 0.7)
                      : 0;
                    const provMeta = PROVIDER_META[resource.provider] || PROVIDER_META.AWS;

                    return (
                      <tr
                        key={resource.id}
                        className={`transition ${
                          darkMode ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <td className={`py-3.5 px-4 font-mono text-xs ${mutedText}`}>
                          #{String(resource.id).padStart(2, '0')}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold">{resource.name}</div>
                          {wasted && (
                            <div className="text-[11px] text-emerald-500 font-medium mt-0.5">
                              Est. 70% savings: {formatCurrency(estSavings)}/mo
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-2 text-xs font-medium">
                            <span
                              className={`p-1.5 rounded-lg ${
                                darkMode
                                  ? 'bg-slate-800 text-slate-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              <ResourceTypeIcon type={resource.type} />
                            </span>
                            <span>{resource.type}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              darkMode ? provMeta.badgeDark : provMeta.badgeLight
                            }`}
                          >
                            {resource.provider}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="w-32">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span
                                className={`font-semibold ${
                                  resource.cpuUtilization < 15
                                    ? 'text-rose-500'
                                    : 'text-emerald-500'
                                }`}
                              >
                                {resource.cpuUtilization}%
                              </span>
                              <span className={`text-[10px] ${mutedText}`}>
                                {resource.cpuUtilization < 15 ? '<15% threshold' : 'Healthy'}
                              </span>
                            </div>
                            <div
                              className={`w-full h-1.5 rounded-full overflow-hidden ${
                                darkMode ? 'bg-slate-800' : 'bg-slate-200'
                              }`}
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  resource.cpuUtilization === 0
                                    ? 'bg-slate-400'
                                    : resource.cpuUtilization < 15
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                                style={{
                                  width: `${Math.max(4, resource.cpuUtilization)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-bold">
                          {formatCurrency(resource.monthlyCost)}
                          <span className={`text-xs font-normal ${mutedText}`}>/mo</span>
                        </td>

                        <td className="py-3.5 px-4">
                          {resource.status === 'Optimal' && (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                darkMode
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Optimal
                            </span>
                          )}
                          {resource.status === 'Underutilized' && (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                darkMode
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              Underutilized
                            </span>
                          )}
                          {resource.status === 'Idle' && (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                darkMode
                                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Idle
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {wasted ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleRightsize(resource.id)}
                                  disabled={isMutating}
                                  title="Rightsize instance (-70% monthly cost)"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer"
                                >
                                  <SlidersHorizontal className="w-3 h-3" />
                                  Rightsize
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTerminate(resource.id)}
                                  disabled={isMutating}
                                  title="Terminate idle resource"
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                    darkMode
                                      ? 'border-rose-500/40 text-rose-300 hover:bg-rose-500/15'
                                      : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  }`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Terminate
                                </button>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500 px-2 py-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Rightsized
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Add Cloud Resource Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => {
            setShowAddModal(false);
            setFormError('');
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold">Simulate Cloud Asset</h3>
                <p className={`text-xs ${mutedText}`}>
                  Add a new AWS, Azure, or GCP resource to test FinOps rules
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setFormError('');
                }}
                aria-label="Close modal"
                className={`p-1.5 rounded-lg cursor-pointer ${
                  darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 px-3 py-2 rounded-lg text-xs font-medium bg-rose-500/15 border border-rose-500/30 text-rose-500">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddResource} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Resource Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Batch-Worker-Node-02"
                  value={newResource.name}
                  onChange={(e) => {
                    setFormError('');
                    setNewResource((prev) => ({ ...prev, name: e.target.value }));
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-sm border outline-none ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-100 focus:border-indigo-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500 focus:bg-white'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Cloud Provider</label>
                  <select
                    value={newResource.provider}
                    onChange={(e) =>
                      setNewResource((prev) => ({ ...prev, provider: e.target.value }))
                    }
                    className={`w-full px-3 py-2 rounded-lg text-sm border outline-none ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="AWS">AWS</option>
                    <option value="Azure">Azure</option>
                    <option value="GCP">GCP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Service Type</label>
                  <select
                    value={newResource.type}
                    onChange={(e) =>
                      setNewResource((prev) => ({ ...prev, type: e.target.value }))
                    }
                    className={`w-full px-3 py-2 rounded-lg text-sm border outline-none ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {RESOURCE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    CPU Utilization (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={newResource.cpuUtilization}
                    onChange={(e) =>
                      setNewResource((prev) => ({
                        ...prev,
                        cpuUtilization: e.target.value,
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-lg text-sm border outline-none ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Monthly Cost ($ USD)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={newResource.monthlyCost}
                    onChange={(e) => {
                      setFormError('');
                      setNewResource((prev) => ({
                        ...prev,
                        monthlyCost: e.target.value,
                      }));
                    }}
                    className={`w-full px-3 py-2 rounded-lg text-sm border outline-none ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div className={`p-3 rounded-xl text-xs ${subtleBg}`}>
                <span className={mutedText}>Auto-classified FinOps Status: </span>
                <strong
                  className={
                    Number(newResource.cpuUtilization) < 15
                      ? 'text-rose-500'
                      : 'text-emerald-500'
                  }
                >
                  {deriveStatus(newResource.cpuUtilization)}
                </strong>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setFormError('');
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white cursor-pointer"
                >
                  {isMutating ? 'Saving...' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
