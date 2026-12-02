import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  Filter,
  HardDrive,
  Info,
  Layers,
  Search,
  Sparkles,
  Table2,
  Terminal,
  Zap
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  CityFilter,
  CURATED_SCHEMA_DICTIONARY,
  DiningTypeFilter,
  getAnalyticsSlice,
  HIVE_CODE_TABS,
  HiveCodeTab,
  PIPELINE_STAGES
} from "./data/zomatoData";

const CITY_OPTIONS: CityFilter[] = ["All", "Koramangala", "Indiranagar", "BTM", "Whitefield"];
const DINING_OPTIONS: DiningTypeFilter[] = ["All", "Delivery", "Dine-out"];

export default function App() {
  // Interactive Pipeline Stage state
  const [selectedStageId, setSelectedStageId] = useState<number>(3);
  const [showTechDrawer, setShowTechDrawer] = useState<boolean>(false);

  // Interactive Analytics Dashboard Filters
  const [selectedCity, setSelectedCity] = useState<CityFilter>("All");
  const [selectedDiningType, setSelectedDiningType] = useState<DiningTypeFilter>("All");

  // Data Dictionary & Schema Explorer Search & Filter
  const [schemaSearch, setSchemaSearch] = useState<string>("");
  const [schemaRoleFilter, setSchemaRoleFilter] = useState<string>("All");

  // HiveQL Code Explorer Tab & Copy Feedback
  const [activeCodeTab, setActiveCodeTab] = useState<HiveCodeTab["id"]>("ddl");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeStage = useMemo(
    () => PIPELINE_STAGES.find((s) => s.id === selectedStageId) || PIPELINE_STAGES[0],
    [selectedStageId]
  );

  const analyticsData = useMemo(
    () => getAnalyticsSlice(selectedCity, selectedDiningType),
    [selectedCity, selectedDiningType]
  );

  const filteredSchema = useMemo(() => {
    return CURATED_SCHEMA_DICTIONARY.filter((col) => {
      if (schemaRoleFilter !== "All") {
        if (schemaRoleFilter === "Key" && !col.keyRole.includes("Key")) return false;
        if (schemaRoleFilter === "Metric" && col.keyRole !== "Metric") return false;
        if (schemaRoleFilter === "Complex" && !col.keyRole.includes("Array")) return false;
      }
      if (!schemaSearch.trim()) return true;
      const q = schemaSearch.toLowerCase();
      return (
        col.columnName.toLowerCase().includes(q) ||
        col.hiveDataType.toLowerCase().includes(q) ||
        col.cleansingRule.toLowerCase().includes(q) ||
        col.keyRole.toLowerCase().includes(q)
      );
    });
  }, [schemaSearch, schemaRoleFilter]);

  const currentCodeTabObj = useMemo(
    () => HIVE_CODE_TABS.find((t) => t.id === activeCodeTab) || HIVE_CODE_TABS[0],
    [activeCodeTab]
  );

  const handleCopySql = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExportAllHql = () => {
    const bundle = HIVE_CODE_TABS.map(
      (tab) =>
        `-- ============================================================================\n-- FILE: ${tab.filename}\n-- SECTION: ${tab.label}\n-- SUMMARY: ${tab.plainEnglishTitle}\n-- ============================================================================\n\n${tab.sql}\n`
    ).join("\n\n");

    const blob = new Blob([bundle], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "zomato_hive_analytics_pipeline.hql";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0F172A]/95 backdrop-blur border-b border-[#334155] px-6 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#overview"
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Zomato Hive Analytics
        </a>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a
            href="#pipeline"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Pipeline Architecture
          </a>
          <a
            href="#dashboard"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Analytics Dashboard
          </a>
          <a
            href="#schema"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Schema Explorer
          </a>
          <a
            href="#hiveql"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            HiveQL Explorer
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleExportAllHql}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#E23744] rounded-lg hover:bg-[#c92d39] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download HiveQL Suite
          </button>
        </div>
      </header>

      {/* Main Content Container (1440px baseline) */}
      <main className="flex-1 max-w-[1340px] w-full mx-auto px-6 py-8 space-y-12">
        {/* ===================================================================
            SECTION A: HERO & EXECUTIVE OVERVIEW + 4-COLUMN KPI SUMMARY CARDS
           =================================================================== */}
        <section id="overview" className="space-y-6">
          <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-6 md:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#334155]">
              <div className="space-y-3 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
                  <span>Hadoop HDFS</span>
                  <span aria-hidden="true">·</span>
                  <span>Apache Hive 3.1 (OpenCSVSerde)</span>
                  <span aria-hidden="true">·</span>
                  <span>Managed ORC + Snappy</span>
                  <span aria-hidden="true">·</span>
                  <span>Apache Tez Execution Engine</span>
                </div>
                <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-white">
                  Zomato Restaurant Data Analytics Pipeline
                </h1>
                <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                  Transforming messy, multi-value restaurant CSV exports into a high-speed
                  columnar data warehouse using{" "}
                  <span className="text-white font-medium">
                    HDFS + Apache Hive (ORC/Snappy + Tez)
                  </span>{" "}
                  to uncover cuisine demand, pricing sweet spots, and digital ordering lift.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="#dashboard"
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#E23744] rounded-lg hover:bg-[#c92d39] transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Live Insights
                </a>
                <a
                  href="#hiveql"
                  className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-[#0F172A] border border-[#334155] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect HiveQL Code
                </a>
              </div>
            </div>

            {/* 4-Column KPI Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* KPI 1 */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-400">
                  Total Curated Outlets
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-white">
                  51,717
                </div>
                <div className="text-xs text-emerald-400">
                  Deduplicated records via ROW_NUMBER()
                </div>
              </div>

              {/* KPI 2 */}
              <div className="space-y-1.5 sm:border-l sm:border-[#334155] sm:pl-6">
                <div className="text-xs font-medium text-slate-400">
                  Storage Optimization
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-cyan-400">
                  68% Reduction
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  Raw CSV (1.42 GB) to Snappy ORC (448 MB)
                </div>
              </div>

              {/* KPI 3 */}
              <div className="space-y-1.5 lg:border-l lg:border-[#334155] lg:pl-6">
                <div className="text-xs font-medium text-slate-400">
                  Query Speedup
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
                  &lt; 4.2s Avg
                </div>
                <div className="text-xs text-slate-400">
                  City Partitioned + 16 Buckets + Tez Engine
                </div>
              </div>

              {/* KPI 4 */}
              <div className="space-y-1.5 sm:border-l sm:border-[#334155] sm:pl-6">
                <div className="text-xs font-medium text-slate-400">
                  Data Completeness
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-white">
                  99.4%
                </div>
                <div className="text-xs text-slate-400">
                  Cleanly parsed via OpenCSVSerde
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION B: VISUAL DATA PIPELINE ARCHITECTURE (4-STAGE FLOW)
           =================================================================== */}
        <section id="pipeline" className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#E23744]">
                01. End-to-End Big Data Architecture
              </div>
              <h2 className="text-2xl font-bold text-white">
                Interactive 4-Stage Hive Data Pipeline
              </h2>
              <p className="text-sm text-slate-400">
                Click any pipeline stage below to inspect plain-English explanations, before/after
                record transformations, and Hadoop/Hive technical configurations.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-400">
              Click stage cards (1–4) to inspect
            </div>
          </div>

          {/* 4-Stage Horizontal Selector Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {PIPELINE_STAGES.map((stage) => {
              const isSelected = stage.id === selectedStageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`text-left p-5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                    isSelected
                      ? "bg-[#1E293B] border-[#E23744] ring-1 ring-[#E23744]/50"
                      : "bg-[#1E293B]/60 border-[#334155] hover:border-slate-500 hover:bg-[#1E293B]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className={isSelected ? "text-[#E23744] font-semibold" : "text-slate-400"}>
                        {stage.stageNumber}
                      </span>
                      <span className="text-slate-400">
                        {isSelected ? "Active Stage" : "Inspect →"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{stage.title}</h3>
                    <div className="text-xs font-mono text-cyan-400">{stage.subtitle}</div>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {stage.plainEnglishSummary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected Stage Detail Panel */}
          <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-[#334155]">
              <div className="space-y-2 max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-mono text-[#E23744]">
                  <span>{activeStage.stageNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-400">{activeStage.subtitle}</span>
                </div>
                <h3 className="text-xl font-bold text-white">{activeStage.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {activeStage.plainEnglishSummary}
                </p>
              </div>

              <div className="bg-[#0F172A] border border-[#334155] rounded-lg p-4 lg:max-w-sm shrink-0 space-y-1">
                <div className="text-xs font-semibold text-emerald-400">
                  Why This Matters (Business Impact)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {activeStage.businessValue}
                </p>
              </div>
            </div>

            {/* Data Transformation Before & After Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#0F172A] border border-[#334155] rounded-lg p-4 space-y-2">
                <div className="text-xs font-mono text-slate-400">
                  Input / Before Stage ({activeStage.stageNumber})
                </div>
                <code className="block text-xs font-mono text-amber-300 break-all leading-relaxed">
                  {activeStage.rawSample}
                </code>
              </div>

              <div className="bg-[#0F172A] border border-[#334155] rounded-lg p-4 space-y-2">
                <div className="text-xs font-mono text-emerald-400">
                  Output / After Stage ({activeStage.stageNumber})
                </div>
                <code className="block text-xs font-mono text-emerald-300 break-all leading-relaxed">
                  {activeStage.transformedSample}
                </code>
              </div>
            </div>

            {/* Expandable Drawer for Deep Technical Specs */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowTechDrawer((prev) => !prev)}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 cursor-pointer"
              >
                {showTechDrawer ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    Hide Technical Hive &amp; HDFS Specifications
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    View Technical Hive &amp; HDFS Specifications ({activeStage.technicalSpecs.length}{" "}
                    parameters)
                  </>
                )}
              </button>

              {showTechDrawer && (
                <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t border-[#334155]">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">
                      Engineering Specifications
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300 font-mono">
                      {activeStage.technicalSpecs.map((spec) => (
                        <li key={spec} className="flex items-start gap-2">
                          <span className="text-[#E23744]">·</span>
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">
                      Stage Execution Command
                    </div>
                    <pre className="p-3.5 rounded-lg bg-[#0F172A] border border-[#334155] text-xs font-mono text-slate-200 overflow-x-auto">
                      <code>{activeStage.hiveCommand}</code>
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION C: INTERACTIVE ANALYTICS DASHBOARD (SIMULATED LIVE RESULTS)
           =================================================================== */}
        <section id="dashboard" className="space-y-6">
          {/* Header & Interactive Filter Controls */}
          <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#334155]">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#E23744]">
                  02. Simulated HiveServer2 Analytical Results
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Interactive Zomato Market Intelligence Dashboard
                </h2>
                <p className="text-sm text-slate-400">
                  Filter by <code className="font-mono text-xs text-cyan-400">City Locality</code>{" "}
                  partition and{" "}
                  <code className="font-mono text-xs text-cyan-400">Dining Type</code> to see live
                  aggregations from <code className="font-mono text-xs">zomato_curated</code>.
                </p>
              </div>

              {/* Filter Bar: City Dropdown + Dining Type Segmented Control */}
              <div className="flex flex-wrap items-center gap-4 shrink-0">
                {/* City Dropdown */}
                <div className="flex items-center gap-2.5 bg-[#0F172A] border border-[#334155] px-3.5 py-2 rounded-lg">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <label
                    htmlFor="city-filter"
                    className="text-xs font-medium text-slate-400 whitespace-nowrap"
                  >
                    City / Locality:
                  </label>
                  <select
                    id="city-filter"
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value as CityFilter)}
                    className="text-xs font-semibold text-white bg-[#0F172A] focus:outline-none cursor-pointer"
                  >
                    {CITY_OPTIONS.map((city) => (
                      <option key={city} value={city}>
                        {city === "All" ? "All Locations (51,717)" : city}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dining Type Toggle */}
                <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-[#334155] rounded-lg">
                  {DINING_OPTIONS.map((dtype) => (
                    <button
                      key={dtype}
                      type="button"
                      onClick={() => setSelectedDiningType(dtype)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedDiningType === dtype
                          ? "bg-[#E23744] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {dtype}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Active Filter Context Summary Bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-[#0F172A] border border-[#334155] rounded-lg p-4">
              <div>
                <div className="text-xs text-slate-400">Filtered Outlets</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white">
                  {analyticsData.totalOutlets.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Weighted Avg Rating</div>
                <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                  {analyticsData.avgRating.toFixed(2)} / 5.0
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Avg Cost for Two</div>
                <div className="text-lg font-bold font-mono tabular-nums text-cyan-400">
                  ₹{analyticsData.avgCostTwo.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Online Delivery Adoption</div>
                <div className="text-lg font-bold font-mono tabular-nums text-white">
                  {analyticsData.onlineAdoptionPct}%
                </div>
              </div>
            </div>

            {/* Charts Grid: 2 Top Charts + 1 Full-Width Bottom Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* CHART 1: Top Cuisines Breakdown (Horizontal Bar Chart) */}
              <div className="bg-[#0F172A] border border-[#334155] rounded-xl p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>LATERAL VIEW explode(cuisines)</span>
                    <span className="text-cyan-400">
                      {selectedCity} · {selectedDiningType}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    1. Top Cuisines Breakdown (Outlet Count &amp; Avg Rating)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Unnesting <code className="font-mono">ARRAY&lt;STRING&gt;</code> reveals North
                    Indian &amp; Chinese dominate volume, while Cafes lead in average customer
                    ratings.
                  </p>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analyticsData.cuisines}
                      layout="vertical"
                      margin={{ top: 8, right: 24, left: 24, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" horizontal={false} />
                      <XAxis
                        type="number"
                        stroke="#94A3B8"
                        fontSize={11}
                        tickFormatter={(val) => `${Number(val).toLocaleString()}`}
                      />
                      <YAxis
                        type="category"
                        dataKey="cuisine"
                        stroke="#F8FAFC"
                        fontSize={12}
                        width={120}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1E293B",
                          borderColor: "#334155",
                          borderRadius: "8px",
                          color: "#F8FAFC",
                          fontSize: "12px"
                        }}
                        formatter={(value: unknown, name: unknown) => {
                          if (name === "outlets") {
                            return [`${Number(value).toLocaleString()} outlets`, "Restaurant Count"];
                          }
                          return [String(value), String(name)];
                        }}
                      />
                      <Bar dataKey="outlets" radius={[0, 6, 6, 0]} barSize={24}>
                        {analyticsData.cuisines.map((entry, index) => (
                          <Cell
                            key={entry.cuisine}
                            fill={index === 0 ? "#E23744" : index === 1 ? "#F43F5E" : "#38BDF8"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Tabular Mini Footer for Exact Rating Comparison */}
                <div className="grid grid-cols-5 gap-2 pt-3 border-t border-[#1E293B] text-center">
                  {analyticsData.cuisines.map((c) => (
                    <div key={c.cuisine} className="space-y-0.5">
                      <div className="text-[11px] text-slate-400 truncate">{c.cuisine}</div>
                      <div className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                        ★ {c.avgRating.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* CHART 2: Online Order & Table Booking Impact (Grouped Comparison Chart) */}
              <div className="bg-[#0F172A] border border-[#334155] rounded-xl p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>GROUP BY online_order, book_table</span>
                    <span className="text-emerald-400">+3.2x Vote Engagement Lift</span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    2. Online Order &amp; Table Booking Impact
                  </h3>
                  <p className="text-xs text-slate-400">
                    Comparing Average Customer Votes (bars) and Average Rating (emerald line)
                    across the 4 digital adoption segments.
                  </p>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={analyticsData.adoptionSegments}
                      margin={{ top: 12, right: 20, left: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                      <XAxis dataKey="segment" stroke="#F8FAFC" fontSize={11} />
                      <YAxis
                        yAxisId="left"
                        stroke="#38BDF8"
                        fontSize={11}
                        tickFormatter={(v) => `${v}`}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[3.2, 4.8]}
                        stroke="#10B981"
                        fontSize={11}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}★`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1E293B",
                          borderColor: "#334155",
                          borderRadius: "8px",
                          color: "#F8FAFC",
                          fontSize: "12px"
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        yAxisId="left"
                        dataKey="avgVotes"
                        name="Avg Votes / Outlet"
                        fill="#38BDF8"
                        radius={[6, 6, 0, 0]}
                        barSize={36}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="avgRating"
                        name="Avg Rating (0–5)"
                        stroke="#10B981"
                        strokeWidth={3}
                        dot={{ r: 5, fill: "#10B981" }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#1E293B] text-center">
                  {analyticsData.adoptionSegments.map((seg) => (
                    <div key={seg.segment} className="space-y-0.5">
                      <div className="text-[11px] text-slate-400 truncate">{seg.segment}</div>
                      <div className="text-xs font-mono text-slate-200 tabular-nums">
                        {seg.avgVotes.toLocaleString()} votes · ★{seg.avgRating}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* CHART 3: Cost-for-Two vs. Rating Distribution (Pricing Tier Analysis) */}
            <div className="bg-[#0F172A] border border-[#334155] rounded-xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-400">
                    Cost-for-Two Tier Bucketing · approx_cost_two (INT)
                  </div>
                  <h3 className="text-base font-bold text-white">
                    3. Cost-for-Two vs. Rating Distribution (&lt; ₹400 to &gt; ₹1,500)
                  </h3>
                  <p className="text-xs text-slate-400">
                    The <span className="text-white font-medium">₹400–₹800</span> tier represents
                    the high-volume sweet spot (41% of outlets with a strong 4.12★ average rating),
                    while premium dining (&gt; ₹1,500) achieves the highest rating ceiling (4.46★).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={analyticsData.costTiers}
                      margin={{ top: 12, right: 20, left: 10, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                      <XAxis dataKey="tier" stroke="#F8FAFC" fontSize={12} />
                      <YAxis
                        yAxisId="left"
                        stroke="#E23744"
                        fontSize={11}
                        tickFormatter={(v) => `${Number(v).toLocaleString()}`}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[3.4, 4.8]}
                        stroke="#10B981"
                        fontSize={11}
                        tickFormatter={(v) => `${Number(v).toFixed(1)}★`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1E293B",
                          borderColor: "#334155",
                          borderRadius: "8px",
                          color: "#F8FAFC",
                          fontSize: "12px"
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar
                        yAxisId="left"
                        dataKey="outlets"
                        name="Restaurant Count"
                        fill="#E23744"
                        radius={[6, 6, 0, 0]}
                        barSize={42}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="avgRating"
                        name="Avg Tier Rating"
                        stroke="#10B981"
                        strokeWidth={3}
                        dot={{ r: 5, fill: "#10B981" }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {analyticsData.costTiers.map((tier) => (
                    <div
                      key={tier.tier}
                      className="p-3.5 rounded-lg bg-[#1E293B] border border-[#334155] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold font-mono text-white">{tier.tier}</span>
                        <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                          ★ {tier.avgRating.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">{tier.rangeLabel}</div>
                      <div className="pt-1 flex items-center justify-between text-xs font-mono text-slate-300 tabular-nums">
                        <span>{tier.outlets.toLocaleString()} outlets</span>
                        <span>~{tier.avgVotes} votes</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION D: DATA DICTIONARY & SCHEMA EXPLORER (zomato_curated)
           =================================================================== */}
        <section id="schema" className="space-y-5">
          <div className="bg-[#1E293B] border border-[#334155] rounded-xl p-6 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#334155]">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#E23744]">
                  03. Curated Warehouse Metadata
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Data Dictionary &amp; Schema Explorer (<code className="font-mono text-xl text-cyan-400">zomato_curated</code>)
                </h2>
                <p className="text-sm text-slate-400">
                  Search columns, data types, partition/bucket keys, and plain-English HiveQL
                  cleansing rules.
                </p>
              </div>

              {/* Search Input & Role Filter */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={schemaSearch}
                    onChange={(e) => setSchemaSearch(e.target.value)}
                    placeholder="Search column, type, rule..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#0F172A] border border-[#334155] rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#0F172A] border border-[#334155] rounded-lg">
                  {["All", "Key", "Metric", "Complex"].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSchemaRoleFilter(role)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        schemaRoleFilter === role
                          ? "bg-[#1E293B] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Schema Table */}
            <div className="overflow-x-auto border border-[#334155] rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0F172A] border-b border-[#334155] text-slate-400">
                    <th className="py-3 px-4 font-semibold">Column Name</th>
                    <th className="py-3 px-4 font-semibold">Hive Data Type</th>
                    <th className="py-3 px-4 font-semibold">Storage / Key Role</th>
                    <th className="py-3 px-4 font-semibold">Plain-English Cleansing Rule</th>
                    <th className="py-3 px-4 font-semibold">Raw → Curated Example</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#334155]">
                  {filteredSchema.map((field) => (
                    <tr key={field.columnName} className="hover:bg-[#0F172A]/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-white whitespace-nowrap">
                        {field.columnName}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-cyan-400 whitespace-nowrap">
                        {field.hiveDataType}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                        {field.keyRole.includes("Partition") ? (
                          <span className="text-[#E23744] font-semibold">{field.keyRole}</span>
                        ) : field.keyRole.includes("Bucket") ? (
                          <span className="text-emerald-400 font-semibold">{field.keyRole}</span>
                        ) : field.keyRole.includes("Array") ? (
                          <span className="text-amber-300 font-semibold">{field.keyRole}</span>
                        ) : (
                          <span className="text-slate-400">{field.keyRole}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300 leading-relaxed max-w-md">
                        <div>{field.cleansingRule}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1">
                          Expr: {field.hiveExpression}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                        <span className="text-amber-300">{field.exampleBefore}</span>
                        <span className="text-slate-500 mx-1.5">→</span>
                        <span className="text-emerald-400">{field.exampleAfter}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION E: INTERACTIVE HIVEQL CODE & QUERY EXPLORER (4 TABS)
           =================================================================== */}
        <section id="hiveql" className="space-y-5">
          <div className="bg-[#1E293B] border border-[#334155] rounded-xl overflow-hidden">
            {/* Code Explorer Header & 4 Tabs */}
            <div className="p-6 border-b border-[#334155] space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#E23744]">
                    04. Production HiveQL Implementation
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    Interactive HiveQL Code &amp; Query Explorer
                  </h2>
                  <p className="text-sm text-slate-400">
                    Review the exact DDL, ETL cleansing script,{" "}
                    <code className="font-mono text-xs text-cyan-400">
                      LATERAL VIEW explode()
                    </code>{" "}
                    analytical queries, and Tez performance tuning parameters.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopySql(currentCodeTabObj.id, currentCodeTabObj.sql)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E23744] rounded-lg hover:bg-[#c92d39] transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 self-start md:self-center cursor-pointer"
                >
                  {copiedId === currentCodeTabObj.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied SQL to Clipboard
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy SQL ({currentCodeTabObj.filename})
                    </>
                  )}
                </button>
              </div>

              {/* 4 Tab Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {HIVE_CODE_TABS.map((tab) => {
                  const isActive = tab.id === activeCodeTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveCodeTab(tab.id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? "bg-[#0F172A] text-white border border-[#E23744]"
                          : "bg-[#0F172A]/50 text-slate-400 border border-[#334155] hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plain-English Explanation Box Above Code Block */}
            <div className="p-6 bg-[#0F172A]/60 border-b border-[#334155] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="space-y-2 max-w-3xl">
                  <div className="text-xs font-mono text-cyan-400">
                    Plain-English Architecture Breakdown · {currentCodeTabObj.filename}
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {currentCodeTabObj.plainEnglishTitle}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {currentCodeTabObj.plainEnglishExplanation}
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-[#334155] rounded-lg p-4 lg:w-96 shrink-0 space-y-2">
                  <div className="text-xs font-semibold text-emerald-400">
                    Key Engineering Takeaways
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {currentCodeTabObj.keyTakeaways.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold">·</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Monospace HiveQL Code Block */}
            <pre className="p-6 bg-[#090E1A] text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{currentCodeTabObj.sql}</code>
            </pre>
          </div>
        </section>
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#334155] bg-[#0F172A] px-6 py-5 mt-12">
        <div className="max-w-[1340px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            Zomato Restaurant Data Analytics Pipeline · Apache Hive 3.1 · HDFS · ORC Snappy · Tez
          </div>
          <div className="flex items-center gap-4">
            <a href="#overview" className="hover:text-white transition-colors">
              Back to Top
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleExportAllHql}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Export Complete .HQL Bundle
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
