import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import {
  Activity,
  ArrowLeft,
  Calendar,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { getAllSessions, Session } from "../../services/firebase";
import { useAuth } from "../context/AuthContext";

function getLocation(session: Session): string {
  const parts = [
    session.metadata.city,
    session.metadata.state,
    session.metadata.country,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "n.a.";
}

export function Statistics() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSessions() {
      try {
        setLoading(true);
        const data = await getAllSessions();
        setSessions(data);
      } catch (error) {
        console.error("Error loading sessions:", error);
      } finally {
        setLoading(false);
      }
    }

    loadSessions();
  }, []);

  const stats = useMemo(() => {
    const byMonth: Record<string, { tracks: number; distance: number }> = {};
    const byYear: Record<string, { tracks: number; distance: number }> = {};
    const byLocation: Record<string, { tracks: number; distance: number }> = {};

    sessions.forEach((session) => {
      const dateStr = session.statistics?.general?.date;
      if (!dateStr) return;

      const date = new Date(dateStr);
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const year = date.getFullYear().toString();
      const location = getLocation(session);
      const distance = session.statistics?.distance?.total || 0;

      if (!byMonth[month]) {
        byMonth[month] = { tracks: 0, distance: 0 };
      }
      byMonth[month].tracks++;
      byMonth[month].distance += distance;

      if (!byYear[year]) {
        byYear[year] = { tracks: 0, distance: 0 };
      }
      byYear[year].tracks++;
      byYear[year].distance += distance;

      if (!byLocation[location]) {
        byLocation[location] = { tracks: 0, distance: 0 };
      }
      byLocation[location].tracks++;
      byLocation[location].distance += distance;
    });

    return {
      byMonth,
      byYear,
      byLocation,
      monthKeys: Object.keys(byMonth).sort().reverse(),
      yearKeys: Object.keys(byYear).sort().reverse(),
      locationKeys: Object.keys(byLocation).sort(
        (a, b) => byLocation[b].tracks - byLocation[a].tracks,
      ),
    };
  }, [sessions]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="size-5 text-gray-600" />
            </button>
            <div className="bg-blue-600 p-2 rounded-lg">
              <Activity className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                Detailed Statistics
              </h1>
              <p className="text-xs text-gray-500">
                Monthly, yearly and location breakdown
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-500">Loading statistics...</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Calendar className="size-4 text-gray-600" />
                  Monthly Breakdown
                </h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {stats.monthKeys.length === 0 ? (
                    <p className="text-sm text-gray-500">No data available</p>
                  ) : (
                    stats.monthKeys.map((month) => {
                      const data = stats.byMonth[month];
                      const date = new Date(month + "-01");
                      const monthName = date.toLocaleDateString("en-US", {
                        month: "long",
                        year: "numeric",
                      });
                      return (
                        <div
                          key={month}
                          className="flex items-center justify-between p-3 rounded-lg bg-gray-50"
                        >
                          <span className="text-sm font-medium text-gray-900">
                            {monthName}
                          </span>
                          <div className="flex items-center gap-4 text-xs text-gray-600">
                            <span>{data.tracks} tracks</span>
                            <span className="font-medium">
                              {data.distance.toFixed(1)} km
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <TrendingUp className="size-4 text-gray-600" />
                  Yearly Summary
                </h4>
                <div className="space-y-2">
                  {stats.yearKeys.length === 0 ? (
                    <p className="text-sm text-gray-500">No data available</p>
                  ) : (
                    stats.yearKeys.map((year) => {
                      const data = stats.byYear[year];
                      return (
                        <div
                          key={year}
                          className="flex items-center justify-between p-3 rounded-lg bg-gray-50"
                        >
                          <span className="text-sm font-medium text-gray-900">
                            {year}
                          </span>
                          <div className="flex items-center gap-4 text-xs text-gray-600">
                            <span>{data.tracks} tracks</span>
                            <span className="font-medium">
                              {data.distance.toFixed(1)} km
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-2">
                <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <MapPin className="size-4 text-gray-600" />
                  Top Locations
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {stats.locationKeys.length === 0 ? (
                    <p className="text-sm text-gray-500">No data available</p>
                  ) : (
                    stats.locationKeys.slice(0, 10).map((location) => {
                      const data = stats.byLocation[location];
                      return (
                        <div
                          key={location}
                          className="flex items-center justify-between p-3 rounded-lg bg-gray-50"
                        >
                          <span className="text-sm font-medium text-gray-900 truncate">
                            {location}
                          </span>
                          <div className="flex items-center gap-4 text-xs text-gray-600">
                            <span>{data.tracks} tracks</span>
                            <span className="font-medium">
                              {data.distance.toFixed(1)} km
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
