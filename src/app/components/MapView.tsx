import { useState, useMemo, useEffect, useRef, Fragment } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
} from "react-leaflet";
import L from "leaflet";
import { SessionPoint } from "../../services/firebase";
import { Slider } from "../components/ui/slider";

interface Jibe {
  type: string;
  startIndex: number;
  endIndex: number;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  angleChange: number;
  minSpeed: number;
  maxSpeed: number;
  avgSpeed: number;
}

interface MapViewProps {
  points: SessionPoint[];
  jibes?: Jibe[];
  durationSeconds?: number;
}

// Fix for default marker icons in React Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Custom marker icons
const createCustomIcon = (color: string) => {
  return L.divIcon({
    className: "custom-marker",
    html: `<div style="background-color: ${color}; width: 16px; height: 16px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
};

const startIcon = createCustomIcon("#10b981");
const endIcon = createCustomIcon("#ef4444");
const currentIcon = createCustomIcon("#f59e0b");
const jibeIcon = createCustomIcon("#8b5cf6"); // Purple for jibes
const flyingJibeIcon = createCustomIcon("#ec4899"); // Pink for flying jibes

export function MapView({
  points: rawPoints,
  jibes = [],
  durationSeconds,
}: MapViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const mapRef = useRef<L.Map | null>(null);

  // Normalize speeds by detecting and fixing outliers
  const points = useMemo(() => {
    if (!rawPoints || rawPoints.length === 0) return rawPoints;

    // Maximum allowed speed change between consecutive points (in km/h)
    const MAX_SPEED_CHANGE_KMH = 8;
    const MAX_SPEED_KMH = 50;

    // Calculate median speed for fallback
    const validSpeeds = rawPoints
      .map((p) => p.speed)
      .filter((s): s is number => typeof s === "number" && !isNaN(s) && s >= 0)
      .sort((a, b) => a - b);

    if (validSpeeds.length === 0) return rawPoints;

    const median =
      validSpeeds.length % 2 === 0
        ? (validSpeeds[validSpeeds.length / 2 - 1] +
            validSpeeds[validSpeeds.length / 2]) /
          2
        : validSpeeds[Math.floor(validSpeeds.length / 2)];

    // Build cleaned points array iteratively to properly reference previous cleaned speeds
    const cleanedPoints: SessionPoint[] = [];

    for (let index = 0; index < rawPoints.length; index++) {
      const point = rawPoints[index];
      let cleanedSpeed = point.speed;

      // Use median for invalid speeds
      if (
        typeof cleanedSpeed !== "number" ||
        isNaN(cleanedSpeed) ||
        cleanedSpeed < 0
      ) {
        cleanedSpeed = median;
      }

      // First point - cap at max speed
      if (index === 0) {
        cleanedSpeed = Math.min(cleanedSpeed, MAX_SPEED_KMH);
      } else {
        // Check against CLEANED previous point's speed
        const prevCleanedSpeed = cleanedPoints[index - 1].speed ?? median;
        const speedChange = Math.abs(cleanedSpeed - prevCleanedSpeed);

        // If speed change is too large, limit it
        if (speedChange > MAX_SPEED_CHANGE_KMH) {
          const direction = cleanedSpeed > prevCleanedSpeed ? 1 : -1;
          cleanedSpeed = prevCleanedSpeed + direction * MAX_SPEED_CHANGE_KMH;
        }

        // Cap at max speed
        cleanedSpeed = Math.min(cleanedSpeed, MAX_SPEED_KMH);
      }

      cleanedPoints.push({ ...point, speed: Math.max(0, cleanedSpeed) });
    }

    return cleanedPoints;
  }, [rawPoints]);

  const { center, pathCoordinates, hasValidData } = useMemo(() => {
    if (!points || points.length === 0) {
      return {
        center: [51.505, -0.09] as [number, number], // Default to London
        pathCoordinates: [],
        hasValidData: false,
      };
    }

    // Filter out points with invalid coordinates
    const validPoints = points.filter(
      (p) =>
        p &&
        typeof p.lat === "number" &&
        typeof p.lon === "number" &&
        !isNaN(p.lat) &&
        !isNaN(p.lon) &&
        p.lat >= -90 &&
        p.lat <= 90 &&
        p.lon >= -180 &&
        p.lon <= 180,
    );

    if (validPoints.length === 0) {
      console.warn("No valid points found with lat/lng coordinates");
      return {
        center: [51.505, -0.09] as [number, number],
        pathCoordinates: [],
        hasValidData: false,
      };
    }

    // Convert points to Leaflet format
    const pathCoordinates: [number, number][] = validPoints.map((p) => [
      p.lat,
      p.lon,
    ]);

    // Calculate center
    const lats = validPoints.map((p) => p.lat);
    const lngs = validPoints.map((p) => p.lon);
    const center: [number, number] = [
      (Math.min(...lats) + Math.max(...lats)) / 2,
      (Math.min(...lngs) + Math.max(...lngs)) / 2,
    ];

    return { center, pathCoordinates, hasValidData: true };
  }, [points]);

  // Fit bounds when points change
  useEffect(() => {
    if (mapRef.current && pathCoordinates.length > 0) {
      const bounds = L.latLngBounds(pathCoordinates);
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [pathCoordinates]);

  const currentPoint = points[currentIndex];
  const currentCoords: [number, number] | null = currentPoint
    ? [currentPoint.lat, currentPoint.lon]
    : null;

  const formatSpeed = (speedKmh: number | undefined): string => {
    if (!speedKmh) return "0";
    return speedKmh.toFixed(1);
  };

  const formatDuration = (currentTime: unknown): string => {
    if (currentTime === undefined || points.length === 0) return "0s";

    const toSeconds = (time: unknown): number => {
      if (typeof time === "number") return time / 1000;
      if (
        typeof time === "object" &&
        time !== null &&
        "toDate" in time &&
        typeof time.toDate === "function"
      ) {
        return time.toDate().getTime() / 1000;
      }
      const parsedTime = Date.parse(String(time));
      return Number.isFinite(parsedTime) ? parsedTime / 1000 : 0;
    };

    const firstPointSeconds = toSeconds(points[0].time);
    const lastPointSeconds = toSeconds(points[points.length - 1].time);
    const pointTimeSpan = lastPointSeconds - firstPointSeconds;
    const timeProgress =
      pointTimeSpan > 0
        ? Math.min(
            1,
            Math.max(
              0,
              (toSeconds(currentTime) - firstPointSeconds) / pointTimeSpan,
            ),
          )
        : points.length > 1
          ? currentIndex / (points.length - 1)
          : 0;
    const totalSeconds = Math.floor(
      durationSeconds !== undefined
        ? durationSeconds * timeProgress
        : toSeconds(currentTime) - firstPointSeconds,
    );

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  if (!points || points.length === 0) {
    return (
      <div className="relative w-full h-full bg-gradient-to-br from-blue-50 to-green-50 rounded-lg overflow-hidden border border-gray-200 flex items-center justify-center">
        <p className="text-gray-500">No track data available</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full rounded-lg overflow-hidden border border-gray-200 flex flex-col">
      {/* Map Container */}
      <div className="flex-1 relative">
        <MapContainer
          center={center}
          zoom={15}
          className="w-full h-full"
          ref={mapRef}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Track path */}
          {pathCoordinates.length > 0 && (
            <Polyline
              positions={pathCoordinates}
              pathOptions={{
                color: "#3b82f6",
                weight: 3,
                opacity: 0.8,
              }}
            />
          )}

          {/* Start marker */}
          {pathCoordinates.length > 0 && (
            <Marker position={pathCoordinates[0]} icon={startIcon}>
              <Popup>Start</Popup>
            </Marker>
          )}

          {/* End marker */}
          {pathCoordinates.length > 1 && (
            <Marker
              position={pathCoordinates[pathCoordinates.length - 1]}
              icon={endIcon}
            >
              <Popup>End</Popup>
            </Marker>
          )}

          {/* Jibe paths and markers */}
          {jibes.map((jibe, idx) => {
            const jibePoints = points.slice(jibe.startIndex, jibe.endIndex + 1);
            if (jibePoints.length === 0) return null;

            const jibePathCoordinates: [number, number][] = jibePoints.map(
              (point) => [point.lat, point.lon],
            );

            const jibeColor = jibe.type === "flying" ? "#ec4899" : "#8b5cf6"; // Pink for flying, purple for regular
            const jibeStartPoint = points[jibe.startIndex];

            if (!jibeStartPoint) return null;

            const icon = jibe.type === "flying" ? flyingJibeIcon : jibeIcon;
            const jibePosition: [number, number] = [
              jibeStartPoint.lat,
              jibeStartPoint.lon,
            ];

            return (
              <Fragment key={`jibe-${idx}`}>
                {/* Jibe path */}
                <Polyline
                  positions={jibePathCoordinates}
                  pathOptions={{
                    color: jibeColor,
                    weight: 5,
                    opacity: 0.7,
                  }}
                />
                {/* Jibe marker at start */}
                <Marker position={jibePosition} icon={icon}>
                  <Popup>
                    <div className="text-xs">
                      <div>
                        <strong>
                          {jibe.type === "flying" ? "Flying Jibe" : "Jibe"}
                        </strong>
                      </div>
                      <div>
                        <strong>Duration:</strong> {jibe.durationSeconds}s
                      </div>
                      <div>
                        <strong>Angle:</strong> {jibe.angleChange.toFixed(1)}°
                      </div>
                      <div>
                        <strong>Speed:</strong> {jibe.minSpeed.toFixed(1)} -{" "}
                        {jibe.maxSpeed.toFixed(1)} km/h
                      </div>
                      <div>
                        <strong>Avg Speed:</strong> {jibe.avgSpeed.toFixed(1)}{" "}
                        km/h
                      </div>
                    </div>
                  </Popup>
                </Marker>
              </Fragment>
            );
          })}

          {/* Current position marker */}
          {currentCoords && (
            <Marker position={currentCoords} icon={currentIcon}>
              <Popup>
                <div className="text-xs">
                  <div>
                    <strong>Point:</strong> {currentIndex + 1} / {points.length}
                  </div>
                  <div>
                    <strong>Speed:</strong>{" "}
                    {formatSpeed(Number(currentPoint.speed) * 3.6)} km/h
                  </div>
                  {currentPoint.elevation !== undefined && (
                    <div>
                      <strong>Elevation:</strong>{" "}
                      {currentPoint.elevation.toFixed(1)} m
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>

        {/* Legend */}
        <div className="absolute bottom-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-md z-[1000]">
          <div className="flex gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="size-3 rounded-full bg-green-500"></div>
              <span className="text-gray-700">Start</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="size-3 rounded-full bg-amber-500"></div>
              <span className="text-gray-700">Current</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="size-3 rounded-full bg-red-500"></div>
              <span className="text-gray-700">End</span>
            </div>
            {jibes.length > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <div className="size-3 rounded-full bg-purple-500"></div>
                  <span className="text-gray-700">Jibe</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="size-3 rounded-full bg-pink-500"></div>
                  <span className="text-gray-700">Flying</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Current Point Info */}
        {currentPoint && (
          <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-md max-w-xs z-[1000]">
            <div className="text-xs space-y-1">
              <div className="flex justify-between gap-4">
                <span className="text-gray-600">Point:</span>
                <span className="font-semibold text-gray-900">
                  {currentIndex + 1} / {points.length}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-600">Speed:</span>
                <span className="font-semibold text-gray-900">
                  {formatSpeed(Number(currentPoint.speed) * 3.6)} km/h
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-600">Duration:</span>
                <span className="font-semibold text-gray-900">
                  {formatDuration(currentPoint.time)}
                </span>
              </div>
              {currentPoint.elevation !== undefined && (
                <div className="flex justify-between gap-4">
                  <span className="text-gray-600">Elevation:</span>
                  <span className="font-semibold text-gray-900">
                    {currentPoint.elevation.toFixed(1)} m
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Slider Control */}
      <div className="bg-white/95 backdrop-blur-sm border-t border-gray-200 p-4">
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-gray-600">
            <span>Track Progress</span>
            <span>
              {currentIndex + 1} / {points.length}
            </span>
          </div>
          <Slider
            value={[currentIndex]}
            onValueChange={(value) => setCurrentIndex(value[0])}
            max={points.length - 1}
            step={1}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}
