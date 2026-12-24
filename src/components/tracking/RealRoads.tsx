import { useEffect } from 'react';
import type maplibregl from 'maplibre-gl';
import { useMap } from '@/components/ui/map';
import { pixelsPerMetre } from './scale';

/** Road widths in metres, by how the map style names its layers. */
const WIDTHS: [RegExp, number][] = [
  [/_(motorway|trunk_primary)(_casing)?$/, 9],
  [/_secondary_tertiary(_casing)?$/, 8],
  [/_(minor|street|link|motorway_link)(_casing)?$/, 6.5],
  [/_service_track(_casing)?$/, 4],
];
/** The edge line, on both sides together. */
const EDGE = 0.8;

function clearRoads(map: maplibregl.Map) {
  for (const layer of map.getStyle()?.layers ?? []) {
    // See-through, so a building in front does not hide the road under the truck.
    if (layer.type === 'fill-extrusion') map.setPaintProperty(layer.id, 'fill-extrusion-opacity', 0.35);
    // Road names and numbers further apart; up close they repeat every few metres.
    if (layer.type === 'symbol' && layer['source-layer'] === 'transportation_name') map.setLayoutProperty(layer.id, 'symbol-spacing', 700);
    if (layer.type !== 'line' || layer['source-layer'] !== 'transportation') continue;
    const metres = WIDTHS.find(([name]) => name.test(layer.id))?.[1];
    if (!metres) continue;
    const width = metres + (layer.id.endsWith('_casing') ? EDGE : 0);
    // Doubling with each zoom level keeps the width true to the ground.
    const expression: maplibregl.ExpressionSpecification = ['interpolate', ['exponential', 2], ['zoom'],
      8, 0.5, 15, width * pixelsPerMetre(15), 22, width * pixelsPerMetre(22)];
    if (JSON.stringify(layer.paint?.['line-width']) !== JSON.stringify(expression)) {
      map.setPaintProperty(layer.id, 'line-width', expression);
    }
  }
}

/** Draws roads as wide as they are, so a truck fits on them. The map's own are about a metre wide up close. */
export function RealRoads() {
  const { map, isLoaded } = useMap();

  useEffect(() => {
    if (map && isLoaded) clearRoads(map);
  }, [map, isLoaded]);

  return null;
}
