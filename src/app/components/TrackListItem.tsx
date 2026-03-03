import { MapPin, Calendar, Navigation, Trash2 } from "lucide-react";
import { Session } from "../../services/firebase";

interface TrackListItemProps {
  session: Session;
  sortedBy?:
    | "date"
    | "distance"
    | "duration"
    | "maxSpeed"
    | "avgSpeed"
    | "flyingPercentage"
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

function formatDistance(km: number | undefined): string {
  if (!km) return "0 km";
  return `${km.toFixed(1)} km`;
}

function formatDuration(seconds: number | undefined): string {
  if (!seconds) return "0m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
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
  const date = formatDate(session.statistics?.general?.date);
  const distance = formatDistance(session.statistics?.distance?.total);
  const duration = formatDuration(session.statistics?.general?.totalTime);
  const maxSpeed = `${(session.statistics?.speed?.max || 0).toFixed(1)} km/h`;
  const avgSpeed = `${(session.statistics?.speed?.avg || 0).toFixed(1)} km/h`;
  const flyingPercentage = `${(session.statistics?.flying?.percentage || 0).toFixed(1)}%`;
  const chipClass = (
    field:
      | "distance"
      | "duration"
      | "maxSpeed"
      | "avgSpeed"
      | "flyingPercentage",
  ) =>
    sortedBy === field
      ? "text-xs text-blue-700 bg-blue-100 px-2 py-1 rounded-md border border-blue-200"
      : "text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded-md";

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg p-4 shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
            <span className={sortedBy === "name" ? "text-blue-700" : undefined}>
              {primaryPlace}
            </span>
          </h3>
          <div className="flex flex-col gap-1 mt-2">
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <MapPin className="size-4 flex-shrink-0" />
              <span className="truncate">{location}</span>
            </div>
            <div
              className={`flex items-center gap-1.5 text-sm ${
                sortedBy === "date"
                  ? "text-blue-700 font-medium"
                  : "text-gray-600"
              }`}
            >
              <Calendar className="size-4 flex-shrink-0" />
              <span>{date}</span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className={chipClass("distance")}>
                Distance:{" "}
                <span className="font-semibold text-gray-800">{distance}</span>
              </span>
              <span className={chipClass("duration")}>
                Duration:{" "}
                <span className="font-semibold text-gray-800">{duration}</span>
              </span>
              <span className={chipClass("maxSpeed")}>
                Max:{" "}
                <span className="font-semibold text-gray-800">{maxSpeed}</span>
              </span>
              <span className={chipClass("avgSpeed")}>
                Avg:{" "}
                <span className="font-semibold text-gray-800">{avgSpeed}</span>
              </span>
              <span className={chipClass("flyingPercentage")}>
                Flying:{" "}
                <span className="font-semibold text-gray-800">
                  {flyingPercentage}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 text-right">
          <div className="mt-1 flex items-center gap-2">
            {onDelete && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete();
                }}
                disabled={deleting}
                className="p-1 rounded border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Delete track"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <Navigation className="size-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
}
