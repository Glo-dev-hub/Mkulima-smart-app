import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { CheckCircle2, Clock3, LineChart, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { listMarketPrices } from '../services/firestoreService';
import { KENYA_COUNTIES, MARKET_PRICE_CATEGORIES, MarketPrice } from '../types';
import { formatKsh } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

export const MarketPricesPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countyFilter, setCountyFilter] = useState('all');
  const [selectedCommodity, setSelectedCommodity] = useState('all');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    listMarketPrices()
      .then((records) => {
        if (!mounted) return;
        setPrices(records);
      })
      .catch(() => {
        if (!mounted) return;
        setPrices([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const commodities = useMemo(
    () => Array.from(new Set(prices.map((p) => p.commodity))).sort(),
    [prices]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return prices.filter((p) => {
      if (
        q &&
        !p.commodity.toLowerCase().includes(q) &&
        !p.marketLocation.toLowerCase().includes(q) &&
        !p.county.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (countyFilter !== 'all' && p.county !== countyFilter) return false;
      if (selectedCommodity !== 'all' && p.commodity !== selectedCommodity) return false;
      return true;
    });
  }, [prices, searchTerm, categoryFilter, countyFilter, selectedCommodity]);

  const comparisonChartData = useMemo(() => {
    const sample = filtered.slice(0, 8);
    return {
      labels: sample.map((p) => `${p.commodity} (${p.county})`),
      datasets: [
        {
          label: 'Current Price (KSh)',
          data: sample.map((p) => p.priceKsh),
          backgroundColor: '#1A6B3C',
          borderRadius: 6,
        },
        {
          label: 'Previous Recorded (KSh)',
          data: sample.map((p) => p.previousPriceKsh ?? p.priceKsh),
          backgroundColor: '#84CC16',
          borderRadius: 6,
        },
      ],
    };
  }, [filtered]);

  const trendChartData = useMemo(() => {
    const byDate = [...filtered].sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));
    return {
      labels: byDate.map((p) => `${p.recordedDate} · ${p.commodity}`),
      datasets: [
        {
          label: 'Price Trajectory (KSh)',
          data: byDate.map((p) => p.priceKsh),
          borderColor: '#0E3A26',
          backgroundColor: 'rgba(26, 107, 60, 0.15)',
          tension: 0.25,
        },
      ],
    };
  }, [filtered]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#dce4de]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
            Agricultural Market Price Intelligence
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
            Kenyan Agricultural Commodity Prices &amp; Trends
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Compare wholesale and farm-gate commodity prices across Kenyan counties recorded by
            Mkulima Smart administrators.
          </p>
        </div>

        {isAdmin && (
          <Link
            to="/dashboard/admin"
            className="inline-flex items-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] whitespace-nowrap"
          >
            Manage Prices in Admin Panel
          </Link>
        )}
      </div>

      {/* Filter Controls */}
      <div className="mt-6 rounded-xl bg-white border border-[#dce4de] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search commodity or market..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {MARKET_PRICE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by commodity"
          value={selectedCommodity}
          onChange={(e) => setSelectedCommodity(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Commodities</option>
          {commodities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by county"
          value={countyFilter}
          onChange={(e) => setCountyFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Counties</option>
          {KENYA_COUNTIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="mt-6 space-y-4">
          <div className="h-64 rounded-xl bg-white border border-[#dce4de] animate-pulse" />
          <div className="h-48 rounded-xl bg-white border border-[#dce4de] animate-pulse" />
        </div>
      ) : prices.length === 0 ? (
        <div className="mt-8 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <LineChart className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-[#17201b]">No Market Price Records Published Yet</h2>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            Live county wholesale and farm-gate price benchmarks entered by administrators will
            appear here with comparison charts.
          </p>
          {isAdmin && (
            <Link
              to="/dashboard/admin"
              className="mt-4 inline-flex items-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
            >
              Add Market Prices in Admin Panel
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Charts */}
          {filtered.length > 0 && (
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-white border border-[#dce4de] p-5">
                <h2 className="text-base font-bold text-[#17201b] mb-3">
                  County &amp; Market Price Comparison
                </h2>
                <div className="h-72">
                  <Bar
                    data={comparisonChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom' } },
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-white border border-[#dce4de] p-5">
                <h2 className="text-base font-bold text-[#17201b] mb-3">
                  Historical Price Sequence
                </h2>
                <div className="h-72">
                  <Line
                    data={trendChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { position: 'bottom' } },
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Price Records Table */}
          <div className="mt-6 overflow-x-auto rounded-xl bg-white border border-[#dce4de]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">Commodity</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Market &amp; County</th>
                  <th className="py-3.5 px-4 text-right">Price (KSh)</th>
                  <th className="py-3.5 px-4 text-right">Change</th>
                  <th className="py-3.5 px-4">Date Recorded</th>
                  <th className="py-3.5 px-4">Source / Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const prev = row.previousPriceKsh ?? row.priceKsh;
                  const diff = row.priceKsh - prev;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-semibold text-[#17201b]">
                        {row.commodity}
                        <span className="block text-xs font-normal text-slate-500">
                          per {row.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{row.category}</td>
                      <td className="py-3.5 px-4 text-slate-700">
                        {row.marketLocation}
                        <span className="block text-xs text-slate-500">{row.county}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#0E3A26]">
                        {formatKsh(row.priceKsh)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-xs">
                        {diff > 0 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <TrendingUp className="w-3.5 h-3.5" />+{formatKsh(diff)}
                          </span>
                        ) : diff < 0 ? (
                          <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                            <TrendingDown className="w-3.5 h-3.5" />
                            {formatKsh(diff)}
                          </span>
                        ) : (
                          <span className="text-slate-400">No change</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-600">
                        {row.recordedDate}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="flex items-center gap-1.5">
                          {row.verified ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Clock3 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span
                            className={
                              row.verified
                                ? 'font-semibold text-emerald-900'
                                : 'font-medium text-slate-700'
                            }
                          >
                            {row.verified ? 'Verified' : 'Admin Recorded'}
                          </span>
                        </div>
                        <span className="block text-[11px] text-slate-500 mt-0.5">{row.source}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-600">
                No market price records match your selected filters.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
