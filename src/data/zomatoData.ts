export type CityFilter = "All" | "Koramangala" | "Indiranagar" | "BTM" | "Whitefield";
export type DiningTypeFilter = "All" | "Delivery" | "Dine-out";

export interface PipelineStage {
  id: number;
  stageNumber: string;
  title: string;
  subtitle: string;
  plainEnglishSummary: string;
  businessValue: string;
  technicalSpecs: string[];
  rawSample: string;
  transformedSample: string;
  hiveCommand: string;
}

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 1,
    stageNumber: "Stage 01",
    title: "Raw Ingestion (HDFS)",
    subtitle: "/data/raw/zomato/*.csv",
    plainEnglishSummary:
      "Raw Zomato restaurant data exports arrive as large, unformatted CSV files containing embedded commas inside quoted cuisine strings, currency formatting ('1,200'), and inconsistent ratings ('4.1/5', 'NEW', '-'). Files are landed directly into Hadoop Distributed File System (HDFS) staging directories.",
    businessValue:
      "Preserves an immutable, fault-tolerant copy of original source exports before any transformations occur, allowing full historical replay at any time.",
    technicalSpecs: [
      "HDFS Staging Path: /data/raw/zomato/",
      "Replication Factor: dfs.replication = 3 (128 MB HDFS block size)",
      "Source Volume: 54,190 raw rows (~1.42 GB uncompressed CSV)",
      "Dirty Patterns: Embedded commas, multi-line fields, 'NEW' / '-' ratings"
    ],
    rawSample: `18429101,"Toit Brewpub","Indiranagar","No","Yes","4.8/5","14920","2,000","Italian, American, Pizza","Dine-out"`,
    transformedSample: `hdfs://namenode:8020/data/raw/zomato/zomato_dataset_raw.csv (Block replicated 3x)`,
    hiveCommand: `hdfs dfs -mkdir -p /data/raw/zomato/\nhdfs dfs -put -f zomato_dataset_raw.csv /data/raw/zomato/`
  },
  {
    id: 2,
    stageNumber: "Stage 02",
    title: "Schema-on-Read (zomato_raw)",
    subtitle: "External Table + OpenCSVSerde",
    plainEnglishSummary:
      "Standard CSV parsers break whenever a field like \"North Indian, Chinese, Biryani\" contains commas, shifting all subsequent columns out of alignment. By configuring a Hive External Table with OpenCSVSerde, Hive accurately respects quotation marks and escape characters on read.",
    businessValue:
      "Prevents silent data corruption and column-shifting across 51,717+ restaurants without modifying the underlying raw files in HDFS.",
    technicalSpecs: [
      "Table Type: EXTERNAL TABLE zomato_analytics.zomato_raw",
      "SerDe Class: org.apache.hadoop.hive.serde2.OpenCSVSerde",
      "SerDe Properties: separatorChar=',', quoteChar='\"', escapeChar='\\\\'",
      "Header Handling: skip.header.line.count = 1"
    ],
    rawSample: `"18429102","Truffles","Koramangala","Yes","No","4.7/5","16840","900","Cafe, American, Burger","Delivery"`,
    transformedSample: `col1: "18429102" | col8: "900" | col9: "Cafe, American, Burger" (Zero column shift)`,
    hiveCommand: `CREATE EXTERNAL TABLE zomato_raw (...) ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde' LOCATION '/data/raw/zomato/';`
  },
  {
    id: 3,
    stageNumber: "Stage 03",
    title: "ETL & Cleansing (HiveQL)",
    subtitle: "Deduplication, Type Casting & Array Splitting",
    plainEnglishSummary:
      "An idempotent HiveQL transformation script cleanses every dirty attribute: strips '/5' from ratings and converts 'NEW' or '-' to NULL floats, removes commas from 'approx_cost_two' to cast into integers, maps 'Yes'/'No' into booleans, splits cuisines into ARRAY<STRING>, and deduplicates outlets using ROW_NUMBER().",
    businessValue:
      "Turns fragile text columns into reliable numeric and array types so analysts can compute averages, percentiles, and per-cuisine rankings without runtime errors.",
    technicalSpecs: [
      "Deduplication: ROW_NUMBER() OVER (PARTITION BY restaurant_id ORDER BY votes DESC) = 1",
      "Rating Sanitization: CAST(REGEXP_REPLACE(rating, '\\\\s*/\\\\s*5$', '') AS FLOAT)",
      "Cost Cleansing: CAST(REGEXP_REPLACE(approx_cost_two, ',', '') AS INT)",
      "Array Normalization: SPLIT(REGEXP_REPLACE(cuisines, '\\\\s*,\\\\s*', ','), ',')"
    ],
    rawSample: `rating: "4.8/5" | rating2: "NEW" | cost: "2,000" | cuisines: "North Indian, Chinese"`,
    transformedSample: `rating: 4.8 (FLOAT) | rating2: NULL | cost: 2000 (INT) | cuisines: ["North Indian","Chinese"]`,
    hiveCommand: `INSERT OVERWRITE TABLE zomato_curated PARTITION (city) SELECT ... FROM deduplicated_raw WHERE rn = 1;`
  },
  {
    id: 4,
    stageNumber: "Stage 04",
    title: "Curated Warehouse (zomato_curated)",
    subtitle: "Managed ORC + Partitioned by City + 16 Buckets",
    plainEnglishSummary:
      "Cleaned data is written into a Managed ORC table compressed with Snappy. Partitioning by city allows queries to scan only relevant locality directories, while clustering into 16 hash buckets by restaurant_id accelerates joins and aggregations on the Apache Tez engine.",
    businessValue:
      "Reduces storage footprint by 68% and cuts average analytical query time from 45+ seconds (MapReduce on CSV) down to under 4.2 seconds (Tez on ORC).",
    technicalSpecs: [
      "Storage Format: STORED AS ORC with TBLPROPERTIES ('orc.compress'='SNAPPY')",
      "Partitioning: PARTITIONED BY (city STRING) — Dynamic Nonstrict Mode",
      "Bucketing: CLUSTERED BY (restaurant_id) SORTED BY (restaurant_id) INTO 16 BUCKETS",
      "Execution Engine: Apache Tez + Vectorized Query Execution + Cost-Based Optimizer (CBO)"
    ],
    rawSample: `Full Table Scan on 1.42 GB CSV via MapReduce: ~48.5 seconds`,
    transformedSample: `Partition-Pruned ORC Scan on 448 MB Snappy ORC via Apache Tez: ~3.8 seconds`,
    hiveCommand: `SET hive.execution.engine=tez;\nSET hive.vectorized.execution.enabled=true;`
  }
];

export interface CuisineMetric {
  cuisine: string;
  outlets: number;
  avgRating: number;
  avgCost: number;
  totalVotes: number;
}

export interface AdoptionMetric {
  segment: string;
  avgRating: number;
  avgVotes: number;
  outletSharePct: number;
  avgCost: number;
}

export interface CostTierMetric {
  tier: string;
  rangeLabel: string;
  outlets: number;
  avgRating: number;
  avgVotes: number;
  conversionRatePct: number;
}

export interface DashboardSliceData {
  totalOutlets: number;
  avgRating: number;
  avgCostTwo: number;
  onlineAdoptionPct: number;
  cuisines: CuisineMetric[];
  adoptionSegments: AdoptionMetric[];
  costTiers: CostTierMetric[];
}

// Comprehensive pre-aggregated analytical matrix across City/Locality & Dining Type filters
const BASE_CUISINES: Record<CityFilter, CuisineMetric[]> = {
  All: [
    { cuisine: "North Indian", outlets: 21085, avgRating: 3.92, avgCost: 650, totalVotes: 4820100 },
    { cuisine: "Chinese", outlets: 15540, avgRating: 3.84, avgCost: 580, totalVotes: 3190400 },
    { cuisine: "South Indian", outlets: 8640, avgRating: 4.12, avgCost: 340, totalVotes: 2410800 },
    { cuisine: "Biryani", outlets: 6490, avgRating: 4.05, avgCost: 520, totalVotes: 2895000 },
    { cuisine: "Cafe & Continental", outlets: 5320, avgRating: 4.28, avgCost: 950, totalVotes: 2640200 }
  ],
  Koramangala: [
    { cuisine: "North Indian", outlets: 4820, avgRating: 4.14, avgCost: 750, totalVotes: 1420500 },
    { cuisine: "Cafe & Continental", outlets: 3180, avgRating: 4.39, avgCost: 1050, totalVotes: 1290400 },
    { cuisine: "Chinese", outlets: 2940, avgRating: 4.02, avgCost: 680, totalVotes: 890200 },
    { cuisine: "Biryani", outlets: 2150, avgRating: 4.26, avgCost: 620, totalVotes: 1105000 },
    { cuisine: "South Indian", outlets: 1620, avgRating: 4.21, avgCost: 380, totalVotes: 640100 }
  ],
  Indiranagar: [
    { cuisine: "Cafe & Continental", outlets: 2690, avgRating: 4.44, avgCost: 1280, totalVotes: 1380900 },
    { cuisine: "North Indian", outlets: 2410, avgRating: 4.18, avgCost: 920, totalVotes: 980400 },
    { cuisine: "Chinese", outlets: 1780, avgRating: 4.08, avgCost: 840, totalVotes: 670200 },
    { cuisine: "South Indian", outlets: 1190, avgRating: 4.31, avgCost: 450, totalVotes: 520800 },
    { cuisine: "Biryani", outlets: 980, avgRating: 4.19, avgCost: 710, totalVotes: 495000 }
  ],
  BTM: [
    { cuisine: "North Indian", outlets: 5410, avgRating: 3.81, avgCost: 480, totalVotes: 940200 },
    { cuisine: "Chinese", outlets: 4120, avgRating: 3.75, avgCost: 440, totalVotes: 720100 },
    { cuisine: "Biryani", outlets: 2890, avgRating: 3.98, avgCost: 460, totalVotes: 860500 },
    { cuisine: "South Indian", outlets: 2340, avgRating: 4.04, avgCost: 260, totalVotes: 530400 },
    { cuisine: "Cafe & Continental", outlets: 940, avgRating: 4.09, avgCost: 650, totalVotes: 310200 }
  ],
  Whitefield: [
    { cuisine: "North Indian", outlets: 3890, avgRating: 3.96, avgCost: 780, totalVotes: 760300 },
    { cuisine: "Chinese", outlets: 2640, avgRating: 3.88, avgCost: 690, totalVotes: 510900 },
    { cuisine: "South Indian", outlets: 1850, avgRating: 4.15, avgCost: 390, totalVotes: 440200 },
    { cuisine: "Cafe & Continental", outlets: 1420, avgRating: 4.24, avgCost: 1120, totalVotes: 485000 },
    { cuisine: "Biryani", outlets: 1310, avgRating: 4.02, avgCost: 590, totalVotes: 462000 }
  ]
};

export function getAnalyticsSlice(
  city: CityFilter,
  diningType: DiningTypeFilter
): DashboardSliceData {
  const diningMultiplier =
    diningType === "All" ? 1 : diningType === "Delivery" ? 0.62 : 0.38;
  const ratingDelta =
    diningType === "All" ? 0 : diningType === "Delivery" ? -0.06 : 0.14;
  const costMultiplier =
    diningType === "All" ? 1 : diningType === "Delivery" ? 0.78 : 1.32;

  const baseCuisines = BASE_CUISINES[city];

  const cuisines: CuisineMetric[] = baseCuisines
    .map((c) => ({
      cuisine: c.cuisine,
      outlets: Math.round(c.outlets * diningMultiplier),
      avgRating: Number(Math.min(4.9, Math.max(3.4, c.avgRating + ratingDelta)).toFixed(2)),
      avgCost: Math.round(c.avgCost * costMultiplier),
      totalVotes: Math.round(c.totalVotes * diningMultiplier)
    }))
    .sort((a, b) => b.outlets - a.outlets);

  const cityTotalMap: Record<CityFilter, number> = {
    All: 51717,
    Koramangala: 12480,
    Indiranagar: 7840,
    BTM: 14290,
    Whitefield: 8920
  };

  const totalOutlets = Math.round(cityTotalMap[city] * diningMultiplier);

  const adoptionSegments: AdoptionMetric[] = [
    {
      segment: "Online + Booking",
      avgRating: Number((4.34 + ratingDelta * 0.5).toFixed(2)),
      avgVotes: Math.round(
        (city === "Indiranagar" ? 1480 : city === "Koramangala" ? 1360 : 1140) *
          (diningType === "Dine-out" ? 1.18 : 1)
      ),
      outletSharePct: 12.4,
      avgCost: Math.round(1350 * costMultiplier)
    },
    {
      segment: "Booking Only",
      avgRating: Number((4.26 + ratingDelta * 0.5).toFixed(2)),
      avgVotes: Math.round(
        (city === "Indiranagar" ? 1190 : 940) * (diningType === "Dine-out" ? 1.22 : 0.95)
      ),
      outletSharePct: 4.8,
      avgCost: Math.round(1680 * costMultiplier)
    },
    {
      segment: "Online Only",
      avgRating: Number((3.94 + ratingDelta * 0.4).toFixed(2)),
      avgVotes: Math.round(
        (city === "Koramangala" ? 680 : 520) * (diningType === "Delivery" ? 1.15 : 0.9)
      ),
      outletSharePct: 51.6,
      avgCost: Math.round(540 * costMultiplier)
    },
    {
      segment: "Neither",
      avgRating: Number((3.62 + ratingDelta * 0.3).toFixed(2)),
      avgVotes: Math.round(210 * (diningType === "Delivery" ? 0.85 : 1.05)),
      outletSharePct: 31.2,
      avgCost: Math.round(380 * costMultiplier)
    }
  ];

  const costTiers: CostTierMetric[] = [
    {
      tier: "< ₹400",
      rangeLabel: "Budget & Quick Bites (< ₹400)",
      outlets: Math.round(totalOutlets * (diningType === "Delivery" ? 0.42 : 0.34)),
      avgRating: Number((3.74 + ratingDelta * 0.4).toFixed(2)),
      avgVotes: 245,
      conversionRatePct: 68
    },
    {
      tier: "₹400–₹800",
      rangeLabel: "Mid-Tier Sweet Spot (₹400–₹800)",
      outlets: Math.round(totalOutlets * 0.41),
      avgRating: Number((4.12 + ratingDelta * 0.5).toFixed(2)),
      avgVotes: 790,
      conversionRatePct: 86
    },
    {
      tier: "₹800–₹1,500",
      rangeLabel: "Casual Dining & Cafes (₹800–₹1,500)",
      outlets: Math.round(totalOutlets * (diningType === "Dine-out" ? 0.24 : 0.17)),
      avgRating: Number((4.31 + ratingDelta * 0.5).toFixed(2)),
      avgVotes: 1340,
      conversionRatePct: 79
    },
    {
      tier: "> ₹1,500",
      rangeLabel: "Fine Dining & Brewpubs (> ₹1,500)",
      outlets: Math.round(totalOutlets * (diningType === "Dine-out" ? 0.14 : 0.08)),
      avgRating: Number((4.46 + ratingDelta * 0.4).toFixed(2)),
      avgVotes: 1620,
      conversionRatePct: 74
    }
  ];

  const avgRating = Number(
    (
      cuisines.reduce((sum, c) => sum + c.avgRating * c.outlets, 0) /
      Math.max(
        cuisines.reduce((sum, c) => sum + c.outlets, 0),
        1
      )
    ).toFixed(2)
  );

  const avgCostTwo = Math.round(
    cuisines.reduce((sum, c) => sum + c.avgCost * c.outlets, 0) /
      Math.max(
        cuisines.reduce((sum, c) => sum + c.outlets, 0),
        1
      )
  );

  const onlineAdoptionPct =
    diningType === "Delivery"
      ? 94.2
      : diningType === "Dine-out"
      ? 48.6
      : city === "Koramangala"
      ? 72.4
      : city === "Indiranagar"
      ? 69.8
      : 64.0;

  return {
    totalOutlets,
    avgRating,
    avgCostTwo,
    onlineAdoptionPct,
    cuisines,
    adoptionSegments,
    costTiers
  };
}

export interface SchemaFieldRecord {
  columnName: string;
  hiveDataType: string;
  rawDataType: string;
  keyRole: string;
  cleansingRule: string;
  hiveExpression: string;
  exampleBefore: string;
  exampleAfter: string;
}

export const CURATED_SCHEMA_DICTIONARY: SchemaFieldRecord[] = [
  {
    columnName: "restaurant_id",
    hiveDataType: "BIGINT",
    rawDataType: "STRING",
    keyRole: "Bucket Key (16 Buckets)",
    cleansingRule:
      "Primary restaurant identifier. Drop corrupt rows where ID is NULL or non-numeric; deduplicate multiple snapshots keeping highest vote count.",
    hiveExpression: "CAST(TRIM(restaurant_id) AS BIGINT)",
    exampleBefore: '"18429101"',
    exampleAfter: "18429101"
  },
  {
    columnName: "restaurant_name",
    hiveDataType: "STRING",
    rawDataType: "STRING",
    keyRole: "Attribute",
    cleansingRule:
      "Trim leading/trailing whitespace and standardize UTF-8 character encoding across regional franchise names.",
    hiveExpression: "TRIM(restaurant_name)",
    exampleBefore: '"  Toit Brewpub  "',
    exampleAfter: '"Toit Brewpub"'
  },
  {
    columnName: "city",
    hiveDataType: "STRING",
    rawDataType: "STRING",
    keyRole: "Partition Key (Dynamic)",
    cleansingRule:
      "Physical directory partition key in HDFS. Standardized to lowercase snake_case for instant partition pruning.",
    hiveExpression: "LOWER(REGEXP_REPLACE(TRIM(city), '\\\\s+', '_'))",
    exampleBefore: '"Koramangala 5th Block"',
    exampleAfter: 'city=koramangala'
  },
  {
    columnName: "location",
    hiveDataType: "STRING",
    rawDataType: "STRING",
    keyRole: "Attribute",
    cleansingRule:
      "Granular sub-locality or neighborhood name used for regional market saturation queries.",
    hiveExpression: "TRIM(location)",
    exampleBefore: '"Indiranagar 100 Feet Rd"',
    exampleAfter: '"Indiranagar"'
  },
  {
    columnName: "online_order",
    hiveDataType: "BOOLEAN",
    rawDataType: "STRING",
    keyRole: "Attribute",
    cleansingRule:
      "Convert string literals 'Yes' and 'No' into native BOOLEAN TRUE/FALSE for fast predicate filtering.",
    hiveExpression: "CASE WHEN UPPER(TRIM(online_order)) = 'YES' THEN TRUE ELSE FALSE END",
    exampleBefore: '"Yes"',
    exampleAfter: "true"
  },
  {
    columnName: "book_table",
    hiveDataType: "BOOLEAN",
    rawDataType: "STRING",
    keyRole: "Attribute",
    cleansingRule:
      "Convert table reservation availability strings ('Yes'/'No') into native Hive BOOLEAN values.",
    hiveExpression: "CASE WHEN UPPER(TRIM(book_table)) = 'YES' THEN TRUE ELSE FALSE END",
    exampleBefore: '"No"',
    exampleAfter: "false"
  },
  {
    columnName: "rating",
    hiveDataType: "FLOAT",
    rawDataType: "STRING",
    keyRole: "Metric",
    cleansingRule:
      "Strip '/5' denominator suffix and cast to FLOAT. Map unrated markers ('NEW', '-', '') safely to SQL NULL so AVG(rating) isn't skewed downward.",
    hiveExpression:
      "CASE WHEN UPPER(TRIM(rating)) IN ('NEW','-','') THEN NULL ELSE CAST(REGEXP_REPLACE(TRIM(rating),'\\\\s*/\\\\s*5$','') AS FLOAT) END",
    exampleBefore: '"4.8/5" or "NEW"',
    exampleAfter: "4.8 or NULL"
  },
  {
    columnName: "votes",
    hiveDataType: "INT",
    rawDataType: "STRING",
    keyRole: "Metric",
    cleansingRule:
      "Cast vote counts to INT. Sanitize missing, NULL, or negative anomaly values to 0.",
    hiveExpression:
      "CASE WHEN CAST(TRIM(votes) AS INT) > 0 THEN CAST(TRIM(votes) AS INT) ELSE 0 END",
    exampleBefore: '"14920" or "-5"',
    exampleAfter: "14920 or 0"
  },
  {
    columnName: "approx_cost_two",
    hiveDataType: "INT",
    rawDataType: "STRING",
    keyRole: "Metric",
    cleansingRule:
      "Strip thousands-separator commas from currency strings (e.g., '1,200' -> 1200) and cast to INT.",
    hiveExpression: "CAST(REGEXP_REPLACE(TRIM(approx_cost_two), ',', '') AS INT)",
    exampleBefore: '"1,600"',
    exampleAfter: "1600"
  },
  {
    columnName: "cuisines",
    hiveDataType: "ARRAY<STRING>",
    rawDataType: "STRING",
    keyRole: "Complex Array",
    cleansingRule:
      "Split comma-separated string parsed via OpenCSVSerde into a normalized ARRAY<STRING> for LATERAL VIEW explode() analysis.",
    hiveExpression: "SPLIT(REGEXP_REPLACE(TRIM(cuisines), '\\\\s*,\\\\s*', ','), ',')",
    exampleBefore: '"North Indian, Chinese, Biryani"',
    exampleAfter: '["North Indian", "Chinese", "Biryani"]'
  },
  {
    columnName: "listed_in_type",
    hiveDataType: "STRING",
    rawDataType: "STRING",
    keyRole: "Attribute",
    cleansingRule:
      "Standardize primary dining category (Delivery, Dine-out, Cafes, Pubs and Bars, Desserts).",
    hiveExpression: "COALESCE(NULLIF(TRIM(listed_in_type), ''), 'Dine-out')",
    exampleBefore: '"Delivery"',
    exampleAfter: '"Delivery"'
  }
];

export interface HiveCodeTab {
  id: "ddl" | "etl" | "analytics" | "tuning";
  label: string;
  filename: string;
  plainEnglishTitle: string;
  plainEnglishExplanation: string;
  keyTakeaways: string[];
  sql: string;
}

export const HIVE_CODE_TABS: HiveCodeTab[] = [
  {
    id: "ddl",
    label: "1. DDL (Raw & Curated ORC Tables)",
    filename: "01_schema_ddl_raw_and_curated.hql",
    plainEnglishTitle: "Defining Schema-on-Read Staging & Managed ORC Warehouse Tables",
    plainEnglishExplanation:
      "This script defines two tables: first, an External Staging Table (zomato_raw) using OpenCSVSerde so embedded commas inside quoted cuisine strings don't break columns; second, the Curated Managed Warehouse Table (zomato_curated) stored in columnar ORC format with Snappy compression, partitioned by city and bucketed into 16 hash buckets.",
    keyTakeaways: [
      "OpenCSVSerde prevents column shifting on multi-value quoted CSV strings",
      "PARTITIONED BY (city) enables directory-level partition pruning",
      "CLUSTERED BY (restaurant_id) INTO 16 BUCKETS optimizes joins and sampling",
      "ORC + Snappy shrinks storage by 68% compared to raw text CSV"
    ],
    sql: `-- ============================================================================
-- 1. STAGING LAYER: External Table on HDFS with OpenCSVSerde
-- ============================================================================
CREATE DATABASE IF NOT EXISTS zomato_analytics;
USE zomato_analytics;

CREATE EXTERNAL TABLE IF NOT EXISTS zomato_raw (
  restaurant_id     STRING,
  restaurant_name   STRING,
  city              STRING,
  location          STRING,
  online_order      STRING,
  book_table        STRING,
  rating            STRING,
  votes             STRING,
  approx_cost_two   STRING,
  cuisines          STRING,
  listed_in_type    STRING
)
ROW FORMAT SERDE 'org.apache.hadoop.hive.serde2.OpenCSVSerde'
WITH SERDEPROPERTIES (
  "separatorChar" = ",",
  "quoteChar"     = "\\"",
  "escapeChar"    = "\\\\"
)
STORED AS TEXTFILE
LOCATION '/data/raw/zomato/'
TBLPROPERTIES (
  "skip.header.line.count" = "1",
  "serialization.null.format" = ""
);

-- ============================================================================
-- 2. CURATED WAREHOUSE LAYER: Managed ORC Table (Partitioned & Bucketed)
-- ============================================================================
CREATE TABLE IF NOT EXISTS zomato_curated (
  restaurant_id     BIGINT        COMMENT 'Deduplicated primary restaurant ID',
  restaurant_name   STRING        COMMENT 'Trimmed UTF-8 restaurant name',
  location          STRING        COMMENT 'Neighborhood / sub-locality',
  online_order      BOOLEAN       COMMENT 'TRUE if online delivery enabled',
  book_table        BOOLEAN       COMMENT 'TRUE if table booking enabled',
  rating            FLOAT         COMMENT 'Cleaned 0.0-5.0 score; NEW/- mapped to NULL',
  votes             INT           COMMENT 'Customer vote count; defaults to 0',
  approx_cost_two   INT           COMMENT 'Cost for two stripped of currency commas',
  cuisines          ARRAY<STRING> COMMENT 'Normalized array of cuisines',
  listed_in_type    STRING        COMMENT 'Primary dining mode (Delivery, Dine-out, etc.)'
)
PARTITIONED BY (city STRING)
CLUSTERED BY (restaurant_id) SORTED BY (restaurant_id ASC) INTO 16 BUCKETS
STORED AS ORC
TBLPROPERTIES (
  "orc.compress"      = "SNAPPY",
  "orc.stripe.size"   = "67108864",
  "orc.create.index"  = "true",
  "orc.bloom.filter.columns" = "restaurant_id,location"
);`
  },
  {
    id: "etl",
    label: "2. ETL Cleansing & Deduplication Script",
    filename: "02_etl_cleansing_insert_overwrite.hql",
    plainEnglishTitle: "Idempotent Staging-to-Curated Transformation Pipeline",
    plainEnglishExplanation:
      "Uses a Common Table Expression (CTE) with ROW_NUMBER() windowing to remove duplicate restaurant snapshots, sanitizes dirty text ratings ('4.1/5', 'NEW') into clean floats, strips commas from currency strings ('1,200' -> 1200), splits cuisines into native Hive arrays, and writes idempotently via INSERT OVERWRITE.",
    keyTakeaways: [
      "Idempotent INSERT OVERWRITE ensures pipeline re-runs never duplicate rows",
      "ROW_NUMBER() window function keeps the most authoritative snapshot per restaurant_id",
      "Safe NULL handling prevents 'NEW' or unrated outlets from dragging down average ratings"
    ],
    sql: `-- ============================================================================
-- IDEMPOTENT ETL TRANSFORMATION: zomato_raw -> zomato_curated
-- ============================================================================
USE zomato_analytics;

SET hive.execution.engine=tez;
SET hive.exec.dynamic.partition=true;
SET hive.exec.dynamic.partition.mode=nonstrict;
SET hive.enforce.bucketing=true;

WITH deduplicated_raw AS (
  SELECT
    CAST(TRIM(restaurant_id) AS BIGINT) AS restaurant_id,
    TRIM(restaurant_name) AS restaurant_name,
    LOWER(REGEXP_REPLACE(TRIM(city), '\\\\s+', '_')) AS city_partition,
    TRIM(location) AS location,
    online_order,
    book_table,
    rating,
    votes,
    approx_cost_two,
    cuisines,
    TRIM(listed_in_type) AS listed_in_type,
    ROW_NUMBER() OVER (
      PARTITION BY CAST(TRIM(restaurant_id) AS BIGINT)
      ORDER BY CAST(REGEXP_REPLACE(TRIM(votes), '[^0-9-]', '') AS INT) DESC
    ) AS row_num
  FROM zomato_raw
  WHERE TRIM(restaurant_id) RLIKE '^[0-9]+$'
)
INSERT OVERWRITE TABLE zomato_curated PARTITION (city)
SELECT
  restaurant_id,
  restaurant_name,
  location,
  CASE WHEN UPPER(TRIM(online_order)) = 'YES' THEN TRUE ELSE FALSE END AS online_order,
  CASE WHEN UPPER(TRIM(book_table)) = 'YES' THEN TRUE ELSE FALSE END AS book_table,
  CASE
    WHEN UPPER(TRIM(rating)) IN ('NEW', '-', '', 'NULL') THEN NULL
    ELSE CAST(REGEXP_REPLACE(TRIM(rating), '\\\\s*/\\\\s*5$', '') AS FLOAT)
  END AS rating,
  CASE
    WHEN CAST(REGEXP_REPLACE(TRIM(votes), '[^0-9-]', '') AS INT) > 0
    THEN CAST(REGEXP_REPLACE(TRIM(votes), '[^0-9-]', '') AS INT)
    ELSE 0
  END AS votes,
  COALESCE(CAST(REGEXP_REPLACE(TRIM(approx_cost_two), ',', '') AS INT), 0) AS approx_cost_two,
  SPLIT(REGEXP_REPLACE(TRIM(cuisines), '\\\\s*,\\\\s*', ','), ',') AS cuisines,
  COALESCE(NULLIF(listed_in_type, ''), 'Dine-out') AS listed_in_type,
  city_partition AS city
FROM deduplicated_raw
WHERE row_num = 1;`
  },
  {
    id: "analytics",
    label: "3. Analytical Queries (Cuisine Explosion & Ranking)",
    filename: "03_analytical_queries_explode_and_kpis.hql",
    plainEnglishTitle: "LATERAL VIEW Explode, Digital Adoption & Pricing Tier Queries",
    plainEnglishExplanation:
      "Because a single restaurant often serves 3–5 cuisines (stored as ARRAY<STRING>), standard GROUP BY queries cannot measure individual cuisine performance. Hive's LATERAL VIEW explode(cuisines) unnests each array element into a virtual row, enabling accurate per-cuisine restaurant counts, vote totals, and ratings.",
    keyTakeaways: [
      "LATERAL VIEW explode(cuisines) unnests multi-value arrays on the fly",
      "Minimum vote threshold (votes >= 500) filters out low-sample rating noise",
      "Segmented aggregations reveal the +3.2x vote lift from Online Order + Table Booking"
    ],
    sql: `-- ============================================================================
-- QUERY 1: Multi-Value Cuisine Breakdown via LATERAL VIEW explode(cuisines)
-- ============================================================================
SELECT
  TRIM(exploded_cuisine) AS cuisine_name,
  COUNT(DISTINCT restaurant_id) AS total_outlets,
  ROUND(AVG(rating), 2) AS avg_rating,
  SUM(votes) AS cumulative_votes,
  ROUND(AVG(approx_cost_two), 0) AS avg_cost_for_two
FROM zomato_analytics.zomato_curated
LATERAL VIEW explode(cuisines) cuisine_table AS exploded_cuisine
WHERE rating IS NOT NULL
GROUP BY TRIM(exploded_cuisine)
HAVING COUNT(DISTINCT restaurant_id) >= 100
ORDER BY total_outlets DESC
LIMIT 10;

-- ============================================================================
-- QUERY 2: Online Ordering & Table Booking Impact on Ratings & Votes
-- ============================================================================
SELECT
  CASE
    WHEN online_order = TRUE  AND book_table = TRUE  THEN 'Online + Booking'
    WHEN online_order = TRUE  AND book_table = FALSE THEN 'Online Only'
    WHEN online_order = FALSE AND book_table = TRUE  THEN 'Booking Only'
    ELSE 'Neither (Walk-in Only)'
  END AS digital_adoption_segment,
  COUNT(*) AS total_outlets,
  ROUND(AVG(rating), 2) AS avg_rating,
  ROUND(AVG(votes), 0) AS avg_votes_per_outlet,
  ROUND(AVG(approx_cost_two), 0) AS avg_cost_two
FROM zomato_analytics.zomato_curated
WHERE rating IS NOT NULL
GROUP BY
  CASE
    WHEN online_order = TRUE  AND book_table = TRUE  THEN 'Online + Booking'
    WHEN online_order = TRUE  AND book_table = FALSE THEN 'Online Only'
    WHEN online_order = FALSE AND book_table = TRUE  THEN 'Booking Only'
    ELSE 'Neither (Walk-in Only)'
  END
ORDER BY avg_votes_per_outlet DESC;

-- ============================================================================
-- QUERY 3: Cost-for-Two Pricing Tiers vs. Customer Rating Distribution
-- ============================================================================
SELECT
  CASE
    WHEN approx_cost_two < 400 THEN '< ₹400 (Budget)'
    WHEN approx_cost_two BETWEEN 400 AND 800 THEN '₹400–₹800 (Sweet Spot)'
    WHEN approx_cost_two BETWEEN 801 AND 1500 THEN '₹800–₹1,500 (Casual Dining)'
    ELSE '> ₹1,500 (Fine Dining)'
  END AS price_tier,
  COUNT(*) AS outlet_count,
  ROUND(AVG(rating), 2) AS avg_tier_rating,
  ROUND(AVG(votes), 0) AS avg_tier_votes
FROM zomato_analytics.zomato_curated
WHERE rating IS NOT NULL AND approx_cost_two > 0
GROUP BY
  CASE
    WHEN approx_cost_two < 400 THEN '< ₹400 (Budget)'
    WHEN approx_cost_two BETWEEN 400 AND 800 THEN '₹400–₹800 (Sweet Spot)'
    WHEN approx_cost_two BETWEEN 801 AND 1500 THEN '₹800–₹1,500 (Casual Dining)'
    ELSE '> ₹1,500 (Fine Dining)'
  END;`
  },
  {
    id: "tuning",
    label: "4. Performance Tuning (Vectorization & CBO)",
    filename: "04_tez_vectorization_cbo_tuning.hql",
    plainEnglishTitle: "Apache Tez Execution, Vectorized Processing & Cost-Based Optimizer",
    plainEnglishExplanation:
      "Instead of processing one row at a time via legacy MapReduce, configuring Apache Tez with Vectorized Query Execution allows Hive to process blocks of 1,024 rows in a single CPU cycle using ORC column stripe indexes. Collecting table and column statistics empowers the Cost-Based Optimizer (CBO) to generate optimal join and aggregation plans.",
    keyTakeaways: [
      "Vectorization processes batches of 1,024 ORC rows simultaneously in CPU cache",
      "ORC Predicate Pushdown skips entire 64MB stripes that don't match WHERE filters",
      "ANALYZE TABLE computes column histograms for the Calcite Cost-Based Optimizer (CBO)"
    ],
    sql: `-- ============================================================================
-- PERFORMANCE TUNING: Apache Tez + Vectorization + ORC Pushdown + CBO
-- ============================================================================
USE zomato_analytics;

-- 1. Switch Execution Engine from MapReduce to Apache Tez DAGs
SET hive.execution.engine=tez;
SET tez.queue.name=analytics_high_priority;

-- 2. Enable Vectorized Query Execution (processes 1,024 rows per batch)
SET hive.vectorized.execution.enabled=true;
SET hive.vectorized.execution.reduce.enabled=true;

-- 3. Enable ORC Stripe Index & Bloom Filter Predicate Pushdown
SET hive.optimize.index.filter=true;
SET hive.optimize.ppd=true;
SET hive.optimize.ppd.storage=true;

-- 4. Enable Bucket Map Joins for 16-Bucket Clustered Tables
SET hive.auto.convert.join=true;
SET hive.optimize.bucketmapjoin=true;
SET hive.optimize.bucketmapjoin.sortedmerge=true;

-- 5. Enable Cost-Based Optimizer (CBO) & Gather Table/Column Statistics
SET hive.cbo.enable=true;
SET hive.compute.query.using.stats=true;
SET hive.stats.fetch.column.stats=true;

ANALYZE TABLE zomato_curated PARTITION(city) COMPUTE STATISTICS;
ANALYZE TABLE zomato_curated PARTITION(city) COMPUTE STATISTICS FOR COLUMNS
  restaurant_id, online_order, book_table, rating, votes, approx_cost_two, listed_in_type;`
  }
];
