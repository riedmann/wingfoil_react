import { MapPin, Calendar, Navigation, Trash2 } from "lucide-react";

interface TrackListItemProps {
  name: string;
  location: string;
  date: string;
  distance: string;
  duration: string;
  onClick?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}

export function TrackListItem({
  name,
  location,
  date,
  distance,
  duration,
  onClick,
  onDelete,
  deleting = false,
}: TrackListItemProps) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-lg p-4 shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
            {location}
          </h3>
          <div className="flex flex-col gap-1 mt-2">
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <MapPin className="size-4 flex-shrink-0" />
              <span className="truncate">{location}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <Calendar className="size-4 flex-shrink-0" />
              <span>{date}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 text-right">
          <div className="bg-blue-50 px-3 py-1 rounded-full">
            <span className="text-sm font-semibold text-blue-600">
              {distance}
            </span>
          </div>
          <span className="text-xs text-gray-500">{duration}</span>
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
