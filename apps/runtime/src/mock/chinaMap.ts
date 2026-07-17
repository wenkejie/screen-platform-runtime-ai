export interface MapRegionValue {
  readonly name: string;
  readonly value: number;
}

export interface MapMarkPoint {
  readonly name: string;
  readonly value: number;
  readonly coord: readonly [number, number];
}

export const chinaMapRegions = [
  { name: "北京市", value: 300 },
  { name: "上海市", value: 800 },
  { name: "广东省", value: 950 },
  { name: "浙江省", value: 600 },
  { name: "江苏省", value: 700 },
  { name: "山东省", value: 500 },
  { name: "福建省", value: 450 },
  { name: "辽宁省", value: 350 },
  { name: "天津市", value: 250 },
  { name: "河北省", value: 200 },
  { name: "四川省", value: 420 },
  { name: "湖北省", value: 360 },
  { name: "湖南省", value: 320 },
  { name: "河南省", value: 340 },
  { name: "陕西省", value: 280 },
  { name: "新疆维吾尔自治区", value: 180 },
  { name: "西藏自治区", value: 90 },
  { name: "云南省", value: 210 },
  { name: "黑龙江省", value: 230 },
  { name: "海南省", value: 160 },
  { name: "内蒙古自治区", value: 150 },
  { name: "广西壮族自治区", value: 220 },
  { name: "重庆市", value: 260 },
  { name: "贵州省", value: 170 },
  { name: "甘肃省", value: 130 },
  { name: "宁夏回族自治区", value: 80 },
  { name: "青海省", value: 70 },
  { name: "吉林省", value: 190 },
  { name: "江西省", value: 240 },
  { name: "安徽省", value: 290 },
  { name: "山西省", value: 210 },
  { name: "香港特别行政区", value: 120 },
  { name: "澳门特别行政区", value: 60 },
  { name: "台湾省", value: 110 }
] as const satisfies readonly MapRegionValue[];

export const chinaMapMarkPoints = [
  { name: "上海", value: 800, coord: [121.47, 31.23] },
  { name: "广州", value: 950, coord: [113.26, 23.13] },
  { name: "北京", value: 300, coord: [116.4, 39.9] },
  { name: "深圳", value: 720, coord: [114.06, 22.54] },
  { name: "宁波", value: 560, coord: [121.55, 29.87] }
] as const satisfies readonly MapMarkPoint[];
