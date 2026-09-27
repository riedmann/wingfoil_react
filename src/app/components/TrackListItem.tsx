import {
  MapPin,
  Calendar,
  Clock,
  Navigation,
  Trash2,
  Activity,
  TrendingUp,
  Ruler,
} from "lucide-react";
import { Session } from "../../services/firebase";
import { millisecondsToSeconds } from "../../services/time";

interface TrackListItemProps {
  session: Session;
  sortedBy?:
    | "date"
    | "distance"
    | "duration"
    | "maxSpeed"
    | "avgSpeed"
    | "name";
  onClick?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}

function isAvailableLocationValue(value: string | undefined): value is string {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 && normalized !== "n.a." && normalized !== "n.a";
}

function formatDuration(milliseconds: number | undefined): string {
  const seconds = millisecondsToSeconds(milliseconds);
  if (!seconds) return "0m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatDistance(kilometers: number | undefined): string {
  return `${(kilometers || 0).toFixed(1)} km`;
}

function formatSpeed(speed: number | undefined): string {
  return `${(speed || 0).toFixed(1)} km/h`;
}

function formatDate(isoString: string | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getLocation(session: Session): string {
  const parts = [
    session.metadata.city,
    session.metadata.state,
    session.metadata.country,
  ].filter(isAvailableLocationValue);
  return parts.length > 0 ? parts.join(", ") : "n.a.";
}

function getPrimaryPlace(session: Session): string {
  const candidates = [
    session.metadata.village,
    session.metadata.city,
    session.metadata.county,
    session.metadata.road,
    session.metadata.country,
  ];

  const firstAvailable = candidates.find(isAvailableLocationValue);
  return firstAvailable ?? "n.a.";
}

export function TrackListItem({
  session,
  sortedBy,
  onClick,
  onDelete,
  deleting = false,
}: TrackListItemProps) {
  const location = getLocation(session);
  const primaryPlace = getPrimaryPlace(session);
  const displayLocation = location === "n.a." ? primaryPlace : location;
  const date = formatDate(session.statistics?.general?.date);
  const duration = formatDuration(session.statistics?.general?.totalTime);
  const averageSpeed = formatSpeed(session.statistics?.speed?.avg);
  const maxSpeed = formatSpeed(session.statistics?.speed?.max);
  const distance = formatDistance(session.statistics?.distance?.total);

  return (
    <div
      onClick={onClick}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-gray-200 bg-white px-3 py-2 hover:border-blue-300 hover:bg-blue-50/30 transition-colors cursor-pointer group"
    >
      <MapPin className="size-4 shrink-0 text-gray-400" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate text-sm font-medium text-gray-900 group-hover:text-blue-600">
          {displayLocation}
        </p>
        <p className="flex items-center gap-1 text-xs text-gray-500">
          <Calendar className="size-3.5" />
          {date}
        </p>
      </div>
      <div className="grid min-w-[min(100%,22rem)] flex-[2] grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        <span className="flex items-center gap-1.5 text-xs text-gray-600">
          <Clock className="size-3.5 shrink-0" />
          <span className="text-gray-500">Time</span>
          <strong className="font-medium text-gray-800">{duration}</strong>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-600">
          <Activity className="size-3.5 shrink-0" />
          <span className="text-gray-500">Avg</span>
          <strong className="font-medium text-gray-800">{averageSpeed}</strong>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-600">
          <TrendingUp className="size-3.5 shrink-0" />
          <span className="text-gray-500">Max</span>
          <strong className="font-medium text-gray-800">{maxSpeed}</strong>
        </span>
        <span className="flex items-center gap-1.5 text-xs text-gray-600">
          <Ruler className="size-3.5 shrink-0" />
          <span className="text-gray-500">Distance</span>
          <strong className="font-medium text-gray-800">{distance}</strong>
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onDelete && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            disabled={deleting}
            className="p-1 rounded text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Delete track"
          >
            <Trash2 className="size-4" />
          </button>
        )}
        <Navigation className="size-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
      </div>
    </div>
  );
}
