import { MapPin, Calendar, TrendingUp } from "lucide-react";

interface TrackCardProps {
  name: string;
  date: string;
  distance: string;
  duration: string;
  elevation: string;
}

export function TrackCard({
  name,
  date,
  distance,
  duration,
  elevation,
}: TrackCardProps) {
  return (
    <div className="bg-white rounded-lg p-5 shadow-sm border border-gray-200 hover:shadow-md transition-all cursor-pointer hover:border-blue-300">
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-semibold text-gray-900">{name}</h3>
        <span className="text-xs text-gray-500 flex items-center gap-1">
          <Calendar className="size-3" />
          {date}
        </span>
      </div>
      <div className="flex gap-4 text-sm">
        <div className="flex items-center gap-1 text-gray-600">
          <MapPin className="size-4" />
          <span>{distance}</span>
        </div>
        <div className="flex items-center gap-1 text-gray-600">
          <TrendingUp className="size-4" />
          <span>{elevation}</span>
        </div>
        <div className="text-gray-600">
          <span>{duration}</span>
        </div>
      </div>
    </div>
  );
}
