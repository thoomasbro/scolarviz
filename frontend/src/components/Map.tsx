import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { SchoolType, type School, type MapItem, isCluster } from '../types';

interface MapProps {
  center: [number, number];
  zoom: number;
  items: MapItem[];
  selectedSchools: School[];
  onSelectSchool: (school: School) => void;
  onBoundsChange?: (bounds: { north: number, south: number, east: number, west: number, zoom: number }) => void;
}

// Component to handle map movement events
const MapEventHandler: React.FC<{ onBoundsChange?: (bounds: { north: number, south: number, east: number, west: number, zoom: number }) => void }> = ({ onBoundsChange }) => {
  const map = useMapEvents({
    moveend: () => {
      if (onBoundsChange) {
        const bounds = map.getBounds();
        onBoundsChange({
          north: bounds.getNorth(),
          south: bounds.getSouth(),
          east: bounds.getEast(),
          west: bounds.getWest(),
          zoom: map.getZoom(),
        });
      }
    },
  });
  return null;
};

// Component to programmatically update view
const MapController: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  // We use a ref to prevent infinite loops if center/zoom changes rapidly, 
  // but here we trust the parent to pass stable props or we want strict control.
  // Using setView only when significantly different could be an optimization.
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
};

// SVG String generator
const getPinSvg = (color: string, size: number) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
  <circle cx="12" cy="10" r="3"/>
</svg>
`;

const createCustomIcon = (type: SchoolType, isSelected: boolean) => {
  let color = '#64748b'; // default slate
  if (type === SchoolType.PRIMAIRE) color = '#ca8a04'; // yellow-600
  if (type === SchoolType.COLLEGE) color = '#2563eb'; // blue-600
  if (type === SchoolType.LYCEE) color = '#9333ea'; // purple-600

  // If selected, override color
  if (isSelected) {
    color = '#dc2626'; // red-600
  }

  const size = isSelected ? 40 : 30;
  
  const iconHtml = `
    <div style="
      display: flex;
      justify-content: center;
      align-items: center;
      filter: ${isSelected ? 'drop-shadow(0 0 4px rgba(0,0,0,0.5))' : 'none'};
      transform: ${isSelected ? 'scale(1.1)' : 'scale(1)'};
      transition: all 0.2s ease;
    ">
      ${getPinSvg(color, size)}
    </div>
  `;

  return L.divIcon({
    html: iconHtml,
    className: 'custom-leaflet-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
};

const createClusterIcon = (count: number) => {
  const size = 40;
  const iconHtml = `
    <div style="
      width: ${size}px;
      height: ${size}px;
      background-color: rgba(51, 65, 85, 0.8);
      border-radius: 50%;
      color: white;
      display: flex;
      justify-content: center;
      align-items: center;
      font-weight: bold;
      font-size: 14px;
      border: 2px solid white;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    ">
      ${count}
    </div>
  `;

  return L.divIcon({
    html: iconHtml,
    className: 'custom-cluster-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

export const SchoolMap: React.FC<MapProps> = ({ center, zoom, items, selectedSchools, onSelectSchool, onBoundsChange }) => {
  return (
    <MapContainer 
      center={center} 
      zoom={zoom} 
      className="w-full h-full z-0 outline-none" 
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      />
      <MapController center={center} zoom={zoom} />
      <MapEventHandler onBoundsChange={onBoundsChange} />
      
      {items.map((item) => {
        if (isCluster(item)) {
          return (
            <Marker
              key={item.id}
              position={[item.lat, item.lng]}
              icon={createClusterIcon(item.count)}
            />
          );
        } else {
          const school = item as School;
          const isSelected = selectedSchools.some(s => s.id === school.id);
          return (
            <Marker 
              key={school.id} 
              position={[school.lat, school.lng]}
              icon={createCustomIcon(school.type, isSelected)}
              eventHandlers={{
                click: () => onSelectSchool(school)
              }}
            />
          );
        }
      })}
    </MapContainer>
  );
};
