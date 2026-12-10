import { SHOW_COMPANION_ANIMAL } from "../config/screenFeatures";

export interface NavItem {
  readonly key: string;
  readonly label: string;
}

export interface MetricItem {
  readonly label: string;
  readonly value: string;
  readonly desc?: string;
}

export interface ChartItem {
  readonly name: string;
  readonly value: string;
  readonly percent: number;
  readonly segments?: readonly ChartSegment[];
}

export interface ChartSegment {
  readonly name: string;
  readonly value: number;
}

export interface ModuleChart {
  readonly title: string;
  readonly total: string;
  readonly items: readonly ChartItem[];
}

export interface ModuleVisualizationChart {
  readonly title: string;
  readonly subtitle?: string;
  readonly mode: "bar" | "stacked-bar" | "simple-bar" | "bar-line" | "line" | "pie";
  readonly xLabel: string;
  readonly yLabel: string;
  readonly total?: string;
  readonly items: readonly ChartItem[];
  readonly bands?: readonly string[];
  readonly pieStyle?: "solid" | "donut";
  readonly legendPosition?: "left" | "right";
  readonly showLegend?: boolean;
  readonly showLabel?: boolean;
  readonly colors?: readonly string[];
  readonly barMaxWidth?: number;
  readonly fontSize?: number;
  readonly lineSeriesName?: string;
}

export type PreEntryChart = ModuleVisualizationChart;

export interface DashboardModule {
  readonly id: string;
  readonly icon: string;
  readonly title: string;
  readonly tabs: readonly string[];
  readonly metrics: readonly MetricItem[];
  readonly chart?: ModuleChart;
  readonly charts?: readonly ModuleVisualizationChart[];
  readonly panels?: readonly DataPanelList[];
}

export interface DataPanelCard {
  readonly label: string;
  readonly value: string;
  readonly desc?: string;
  readonly title?: string;
  readonly name?: string;
  readonly icon?: string;
  readonly accent?: "cyan" | "green" | "blue" | "yellow";
}

export interface DataPanelList {
  readonly title: string;
  readonly layout: "cards" | "rows";
  readonly items: readonly DataPanelCard[];
}

export interface DynamicEvent {
  readonly id: string;
  /** 申请单号 / 许可证号（china_map.licenseId） */
  readonly applicationNo: string;
  /** 业务类别或受理海关（china_map.remark） */
  readonly category: string;
  /** 状态（china_map 当前均为已签发） */
  readonly status: string;
  /** 申请/签发时间（china_map.month） */
  readonly applyTime: string;
}

export interface MapPoint {
  readonly name: string;
  readonly left: string;
  readonly top: string;
}

export interface SummaryStat {
  readonly label: string;
  readonly value: string;
  readonly change: string;
}

export const navItems = [
  { key: "home", label: "首页" },
  { key: "yiku", label: "一库" },
  { key: "jinjingqian", label: "进境前" },
  { key: "jinjingshi", label: "进境时" },
  { key: "jinjinghou", label: "进境后" },
  { key: "yinao", label: "一脑" },
  { key: "chujing", label: "出境" },
  { key: "zonghe", label: "综合" }
] as const satisfies readonly NavItem[];

export const queryInfo = {
  timeRange: "2026-01-01 至 2026-03-05",
  region: "总署"
} as const;

export const leftModules: readonly DashboardModule[] = [
  {
    id: "library",
    icon: "📚",
    title: "一库",
    tabs: ["参数库", "知识库"],
    metrics: [],
    panels: [
      {
        title: "参数库",
        layout: "cards",
        items: [
          { label: "参数表单数量", value: "156", icon: "▤", accent: "cyan" },
          { label: "参数总量", value: "1,200,000", icon: "⛁", accent: "green" }
        ]
      },
      {
        title: "知识库",
        layout: "cards",
        items: [
          { label: "知识总量", value: "860,000", icon: "▤", accent: "cyan" },
          { label: "新增数量", value: "12,500", icon: "+", accent: "green" }
        ]
      }
    ]
  },
  {
    id: "pre-entry",
    icon: "🌍",
    title: "进境前",
    tabs: ["风险评估和准入", "境外企业", "境外预检", "检疫审批"],
    // 这里是进境前模块顶部摘要，后续可按原稿替换为更真实的指标。
    metrics: [
      { label: "风险分析任务", value: "1,245", desc: "同比 +8.2%" },
      { label: "境外企业", value: "876", desc: "覆盖 42 个国家和地区" }
    ],
    // 四个切换图表与标题右侧文字一一对应。
    charts: [
      // 风险评估和准入：4 类风险分析类型的柱状图。
      {
        title: "风险评估和准入",
        subtitle: "横坐标：风险分析类型；纵坐标：风险分析任务数量",
        mode: "bar",
        xLabel: "风险分析类型",
        yLabel: "风险分析任务数量",
        items: [
          { name: "制度风险", value: "286", percent: 73 },
          { name: "企业风险", value: "318", percent: 82 },
          { name: "产品风险", value: "251", percent: 64 },
          { name: "通关风险", value: "390", percent: 100 }
        ]
      },
      // 境外企业：各国品名不同；子项为前几名，柱高按总数（含其他）。
      {
        title: "境外企业",
        subtitle: "国家前5；企业数量按中方注册号计数，仅正常和暂停状态",
        mode: "stacked-bar",
        showLegend: false,
        xLabel: "国家前5",
        yLabel: "企业数量",
        total: "1094",
        bands: [
          "榴莲",
          "芒果",
          "山竹",
          "火龙果",
          "咖啡",
          "腰果",
          "牛肉",
          "大豆",
          "橙汁",
          "车厘子",
          "葡萄酒",
          "三文鱼",
          "牛奶",
          "羊肉",
          "猕猴桃"
        ],
        items: [
          {
            name: "泰国",
            value: "240",
            percent: 96,
            segments: [
              { name: "榴莲", value: 82 },
              { name: "芒果", value: 64 },
              { name: "山竹", value: 40 }
            ]
          },
          {
            name: "越南",
            value: "210",
            percent: 84,
            segments: [
              { name: "火龙果", value: 70 },
              { name: "咖啡", value: 58 },
              { name: "腰果", value: 40 }
            ]
          },
          {
            name: "巴西",
            value: "174",
            percent: 70,
            segments: [
              { name: "牛肉", value: 92 },
              { name: "大豆", value: 52 },
              { name: "橙汁", value: 30 }
            ]
          },
          {
            name: "智利",
            value: "220",
            percent: 88,
            segments: [
              { name: "车厘子", value: 96 },
              { name: "葡萄酒", value: 40 },
              { name: "三文鱼", value: 26 }
            ]
          },
          {
            name: "新西兰",
            value: "250",
            percent: 100,
            segments: [
              { name: "牛奶", value: 78 },
              { name: "羊肉", value: 72 },
              { name: "猕猴桃", value: 36 }
            ]
          }
        ]
      },
      // 境外预检：待下任务书。
      {
        title: "境外预检",
        subtitle: "待下任务书",
        mode: "simple-bar",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        total: "567",
        items: [
          { name: "水果", value: "198", percent: 82 },
          { name: "肉类", value: "124", percent: 60 },
          { name: "水产", value: "98", percent: 48 },
          { name: "种苗", value: "147", percent: 68 }
        ]
      },
      // 检疫审批：最近 6 个月，状态为已签发的数据量。
      {
        title: "检疫审批",
        subtitle: "最近6个月，状态等于已签发的数据量",
        mode: "bar",
        xLabel: "最近6个月",
        yLabel: "已签发数量",
        total: "350",
        items: [
          { name: "02月", value: "42", percent: 58 },
          { name: "03月", value: "56", percent: 77 },
          { name: "04月", value: "49", percent: 67 },
          { name: "05月", value: "67", percent: 92 },
          { name: "06月", value: "73", percent: 100 },
          { name: "07月", value: "63", percent: 86 }
        ]
      }
    ]
  },
  {
    id: "entry",
    icon: "🛃",
    title: "进境时",
    tabs: ["初筛鉴定", "疫情截获", "除害处理"],
    metrics: [],
    charts: [
      {
        title: "初筛鉴定",
        subtitle: "横坐标：直属关（前五）；纵坐标：鉴定室数量",
        mode: "line",
        xLabel: "直属关（前五）",
        yLabel: "鉴定室数量",
        items: [
          { name: "上海", value: "18", percent: 70 },
          { name: "深圳", value: "22", percent: 86 },
          { name: "广州", value: "17", percent: 66 },
          { name: "宁波", value: "15", percent: 58 },
          { name: "青岛", value: "19", percent: 74 }
        ]
      },
      {
        title: "疫情截获",
        subtitle: "待下任务书",
        mode: "line",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "水果", value: "36", percent: 72 },
          { name: "肉类", value: "28", percent: 56 },
          { name: "水产", value: "24", percent: 48 },
          { name: "种苗", value: "18", percent: 36 }
        ]
      },
      {
        title: "除害处理",
        subtitle: "待下任务书",
        mode: "line",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "熏蒸", value: "12", percent: 24 },
          { name: "辐照", value: "16", percent: 32 },
          { name: "药剂", value: "10", percent: 20 },
          { name: "检后处理", value: "14", percent: 28 }
        ]
      }
    ]
  },
  {
    id: "post-entry",
    icon: "🏠",
    title: "进境后",
    tabs: ["粮食", "进口农产品", "种苗", "隔离检疫"],
    metrics: [],
    charts: [
      {
        title: "粮食",
        subtitle: "横坐标：当年；纵坐标：粮食重量（千克）",
        mode: "bar",
        xLabel: "当年",
        yLabel: "粮食重量（千克）",
        items: [
          { name: "1月", value: "180000", percent: 36 },
          { name: "2月", value: "220000", percent: 44 },
          { name: "3月", value: "260000", percent: 52 },
          { name: "4月", value: "240000", percent: 48 },
          { name: "5月", value: "300000", percent: 60 },
          { name: "6月", value: "320000", percent: 64 }
        ]
      },
      {
        title: "进口农产品",
        subtitle: "待下任务书",
        mode: "bar",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "水果", value: "128", percent: 64 },
          { name: "肉类", value: "96", percent: 48 },
          { name: "水产", value: "84", percent: 42 },
          { name: "植物种苗", value: "72", percent: 36 }
        ]
      },
      {
        title: "种苗",
        subtitle: "横坐标：当年；纵坐标：种苗重量（千克）",
        mode: "bar",
        xLabel: "当年",
        yLabel: "种苗重量（千克）",
        items: [
          { name: "1月", value: "42000", percent: 42 },
          { name: "2月", value: "46000", percent: 46 },
          { name: "3月", value: "51000", percent: 51 },
          { name: "4月", value: "58000", percent: 58 },
          { name: "5月", value: "62000", percent: 62 },
          { name: "6月", value: "70000", percent: 70 }
        ]
      },
      {
        title: "隔离检疫",
        subtitle: "待下任务书",
        mode: "bar",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "入境后检查", value: "132", percent: 66 },
          { name: "监测点", value: "98", percent: 49 },
          { name: "异常处置", value: "76", percent: 38 },
          { name: "复核", value: "68", percent: 34 }
        ]
      }
    ]
  }
] as const;

export const rightModules: readonly DashboardModule[] = [
  {
    id: "brain",
    icon: "🧠",
    title: "一脑",
    tabs: ["智能模型", "智能装备"],
    metrics: [],
    panels: [
      {
        title: "智能模型",
        layout: "cards",
        items: [
          { label: "已部署模型", value: "24", desc: "个", icon: "▣", accent: "cyan" },
          { label: "建设中模型", value: "12", desc: "个", icon: "⚙", accent: "green" }
        ]
      },
      {
        title: "智能装备",
        layout: "cards",
        items: [
          { label: "粮食抽采样设备", value: "72", desc: "台", accent: "cyan" },
          { label: "应用口岸数量", value: "20", desc: "个", accent: "green" },
          { label: "智能识别设备", value: "400", desc: "台", accent: "cyan" },
          { label: "应用口岸数量", value: "30", desc: "个", accent: "green" },
          { label: "智能查验设备", value: "16", desc: "台", accent: "cyan" },
          { label: "应用口岸数量", value: "11", desc: "个", accent: "green" },
          { label: "智能监测设备", value: "100", desc: "台", accent: "cyan" },
          { label: "应用口岸数量", value: "10", desc: "个", accent: "green" }
        ]
      }
    ]
  },
  {
    id: "export",
    icon: "🚢",
    title: "出境",
    tabs: [
      "农产品",
      "木质包装",
      /* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature toggle */
      ...(SHOW_COMPANION_ANIMAL ? (["伴侣动物"] as const) : []),
      "不合格"
    ],
    metrics: [],
    charts: [
      {
        title: "出口农产品",
        subtitle: "待下任务书",
        mode: "pie",
        xLabel: "农产品类型",
        yLabel: "数量",
        items: [
          { name: "水果", value: "120", percent: 32 },
          { name: "肉类", value: "88", percent: 24 },
          { name: "水产", value: "96", percent: 26 },
          { name: "植物", value: "70", percent: 18 }
        ]
      },
      {
        title: "木质包装",
        subtitle: "横坐标：直属关；纵坐标：企业数量（前10）",
        mode: "bar",
        xLabel: "直属关",
        yLabel: "企业数量",
        items: [
          { name: "上海海关", value: "350", percent: 100 },
          { name: "深圳海关", value: "280", percent: 80 },
          { name: "广州海关", value: "250", percent: 71 },
          { name: "青岛海关", value: "220", percent: 63 },
          { name: "宁波海关", value: "200", percent: 57 },
          { name: "天津海关", value: "180", percent: 51 },
          { name: "大连海关", value: "160", percent: 46 },
          { name: "厦门海关", value: "150", percent: 43 },
          { name: "拱北海关", value: "140", percent: 40 },
          { name: "黄埔海关", value: "130", percent: 37 }
        ]
      },
      /* eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- feature toggle */
      ...(SHOW_COMPANION_ANIMAL
        ? [
            {
              title: "伴侣动物",
              subtitle: "待下任务书",
              mode: "pie" as const,
              xLabel: "任务类型",
              yLabel: "数量",
              items: [
                { name: "犬", value: "42", percent: 42 },
                { name: "猫", value: "30", percent: 30 },
                { name: "鸟类", value: "18", percent: 18 },
                { name: "其他", value: "10", percent: 10 }
              ]
            }
          ]
        : []),
      {
        title: "不合格通报",
        subtitle: "横坐标：不合格、退运；纵坐标：记录数量",
        mode: "pie",
        xLabel: "类别",
        yLabel: "记录数量",
        items: [
          { name: "不合格", value: "36", percent: 55 },
          { name: "退运", value: "30", percent: 45 }
        ]
      }
    ]
  },
  {
    id: "comprehensive",
    icon: "📊",
    title: "综合",
    tabs: ["人员资质", "境内企业", "隔离场", "有害生物"],
    metrics: [],
    charts: [
      {
        title: "人员资质",
        subtitle: "横坐标：资质类型（6类型）",
        mode: "pie",
        xLabel: "资质类型",
        yLabel: "数量",
        showLegend: false,
        items: [
          { name: "现场查验岗", value: "320", percent: 32 },
          { name: "证书签证岗", value: "280", percent: 28 },
          { name: "风险分析岗", value: "180", percent: 18 },
          { name: "监测岗", value: "140", percent: 14 },
          { name: "审批岗", value: "60", percent: 6 },
          { name: "其他", value: "20", percent: 2 }
        ]
      },
      {
        title: "境内企业",
        subtitle: "横坐标：直属关（前5）；纵坐标：企业数量",
        mode: "pie",
        xLabel: "直属关",
        yLabel: "企业数量",
        showLegend: false,
        items: [
          { name: "上海", value: "1200", percent: 24 },
          { name: "深圳", value: "980", percent: 20 },
          { name: "广州", value: "860", percent: 17 },
          { name: "宁波", value: "740", percent: 15 },
          { name: "青岛", value: "650", percent: 13 }
        ]
      },
      {
        title: "隔离场",
        subtitle: "待下任务书",
        mode: "line",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "A类", value: "18", percent: 36 },
          { name: "B类", value: "14", percent: 28 },
          { name: "C类", value: "12", percent: 24 },
          { name: "D类", value: "10", percent: 20 }
        ]
      },
      {
        title: "有害生物",
        subtitle: "待下任务书",
        mode: "line",
        xLabel: "任务类型",
        yLabel: "待下任务书",
        items: [
          { name: "监测", value: "22", percent: 44 },
          { name: "预警", value: "16", percent: 32 },
          { name: "处置", value: "12", percent: 24 },
          { name: "复核", value: "8", percent: 16 }
        ]
      }
    ]
  }
] as const;

/** 对齐 china_map 接口 ChinaMapResult：licenseId / remark(海关) / 已签发 / month */
export const dynamicEvents = [
  {
    id: "evt-001",
    applicationNo: "310000202603130001",
    category: "上海海关",
    status: "已签发",
    applyTime: "2026-03-13"
  },
  {
    id: "evt-002",
    applicationNo: "440300202603120014",
    category: "深圳海关",
    status: "已签发",
    applyTime: "2026-03-12"
  },
  {
    id: "evt-003",
    applicationNo: "440100202603120015",
    category: "广州海关",
    status: "已签发",
    applyTime: "2026-03-12"
  },
  {
    id: "evt-004",
    applicationNo: "370200202603110008",
    category: "青岛海关",
    status: "已签发",
    applyTime: "2026-03-11"
  },
  {
    id: "evt-005",
    applicationNo: "330200202603100021",
    category: "宁波海关",
    status: "已签发",
    applyTime: "2026-03-10"
  },
  {
    id: "evt-006",
    applicationNo: "120000202603090007",
    category: "天津海关",
    status: "已签发",
    applyTime: "2026-03-09"
  },
  {
    id: "evt-007",
    applicationNo: "210200202603080016",
    category: "大连海关",
    status: "已签发",
    applyTime: "2026-03-08"
  },
  {
    id: "evt-008",
    applicationNo: "350200202603070003",
    category: "厦门海关",
    status: "已签发",
    applyTime: "2026-03-07"
  }
] as const satisfies readonly DynamicEvent[];

export const centerStats = {
  total: "36,812",
  points: [
    { name: "北京", left: "55%", top: "34%" },
    { name: "上海", left: "68%", top: "51%" },
    { name: "广州", left: "58%", top: "72%" },
    { name: "深圳", left: "61%", top: "78%" },
    { name: "青岛", left: "66%", top: "40%" },
    { name: "宁波", left: "70%", top: "58%" },
    { name: "成都", left: "42%", top: "56%" }
  ] as const satisfies readonly MapPoint[],
  summary: [
    { label: "今日放行", value: "2,846", change: "+12.8%" },
    { label: "查验中", value: "518", change: "+4.1%" },
    { label: "风险预警", value: "76", change: "-3.6%" }
  ] as const satisfies readonly SummaryStat[]
} as const;
