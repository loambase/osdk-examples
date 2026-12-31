/**
 * 离线中国 GeoJSON 加载器：从随包分发的 ./assets/china-map.geojson 动态加载轮廓、水系与台风锚点。
 * 遵循 connect-src 'none' 约束，零外网瓦片、零 TS 硬编码坐标数组。
 */

export type LngLat = [number, number];

export interface GeoPolyline {
  id: string;
  name: string;
  points: LngLat[];
  closed?: boolean;
}

export interface ChinaMapDataset {
  mainland: LngLat[];
  islands: LngLat[][];
  provinces: GeoPolyline[];
  yangtze: LngLat[];
  yellow: LngLat[];
  typhoonEye: LngLat | null;
  regionLabels: Array<{ name: string; pos: LngLat }>;
}

interface GeoJsonFeature {
  type: 'Feature';
  properties?: { kind?: string; id?: string; name?: string };
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface GeoJsonCollection {
  type: 'FeatureCollection';
  features?: GeoJsonFeature[];
}

export async function loadChinaMapGeoJson(url = './assets/china-map.geojson'): Promise<ChinaMapDataset> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to load GeoJSON asset (${resp.status}): ${url}`);
  }
  const json = (await resp.json()) as GeoJsonCollection;
  const dataset: ChinaMapDataset = {
    mainland: [],
    islands: [],
    provinces: [],
    yangtze: [],
    yellow: [],
    typhoonEye: null,
    regionLabels: [],
  };
  for (const feat of json.features ?? []) {
    const kind = feat.properties?.kind;
    const geom = feat.geometry;
    if (!geom) continue;
    if (kind === 'mainland' && geom.type === 'Polygon') {
      const rings = geom.coordinates as LngLat[][];
      if (Array.isArray(rings?.[0])) dataset.mainland = rings[0];
    } else if (kind === 'island' && geom.type === 'Polygon') {
      const rings = geom.coordinates as LngLat[][];
      if (Array.isArray(rings?.[0])) dataset.islands.push(rings[0]);
    } else if (kind === 'province-border' && geom.type === 'LineString') {
      dataset.provinces.push({
        id: String(feat.properties?.id ?? ''),
        name: String(feat.properties?.name ?? ''),
        points: (geom.coordinates as LngLat[]) ?? [],
      });
    } else if (kind === 'river' && geom.type === 'LineString') {
      const pts = (geom.coordinates as LngLat[]) ?? [];
      if (feat.properties?.id === 'yangtze') dataset.yangtze = pts;
      else if (feat.properties?.id === 'yellow') dataset.yellow = pts;
    } else if (kind === 'typhoon' && geom.type === 'Point') {
      dataset.typhoonEye = geom.coordinates as LngLat;
    } else if (kind === 'region-label' && geom.type === 'Point') {
      dataset.regionLabels.push({
        name: String(feat.properties?.name ?? ''),
        pos: geom.coordinates as LngLat,
      });
    }
  }
  return dataset;
}
