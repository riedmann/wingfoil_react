import { useState, useEffect } from "react";
import { useNavigate, Navigate } from "react-router";
import {
  Activity,
  Upload,
  Search,
  Filter,
  Calendar,
  MapPin,
  TrendingUp,
  LogOut,
} from "lucide-react";
import { TrackListItem } from "../components/TrackListItem";
import { getAllSessions, Session, logout } from "../../services/firebase";
import { useAuth } from "../context/AuthContext";

// Helper functions to format data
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
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Unknown location";
}

export function Overview() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSessions() {
      console.log("Overview: Starting to load sessions...");
      try {
        setLoading(true);
        const data = await getAllSessions();
        console.log("Overview: Received sessions:", data);
        setSessions(data);
      } catch (error) {
        console.error("Error loading sessions:", error);
      } finally {
        setLoading(false);
        console.log("Overview: Loading complete");
      }
    }
    loadSessions();
  }, []);

  // Check authentication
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

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  // Calculate summary stats
  const totalTracks = sessions.length;
  const totalDistance = sessions.reduce((sum, session) => {
    return sum + (session.statistics?.distance?.total || 0);
  }, 0);

  // Filter sessions based on search
  const filteredSessions = sessions.filter((session) => {
    const query = searchQuery.toLowerCase();
    const location = getLocation(session);
    return (
      session.metadata.name.toLowerCase().includes(query) ||
      location.toLowerCase().includes(query)
    );
  });

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Debug Info */}
      <div className="bg-yellow-100 border-b border-yellow-300 p-2 text-xs">
        <strong>Debug:</strong> Loading: {loading.toString()} | Sessions count:{" "}
        {sessions.length} | Filtered: {filteredSessions.length}
      </div>

      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Activity className="size-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  GPX Tracker
                </h1>
                <p className="text-xs text-gray-500">
                  Track & Analyze Your Activities
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                <Upload className="size-4" />
                Upload Track
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <LogOut className="size-4 text-gray-600" />
                <span className="text-sm text-gray-700">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* Page Header */}
        <div className="mb-6">
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            All Tracks
          </h2>
          <p className="text-sm text-gray-600">
            Browse and manage your recorded activities
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg p-5 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 p-3 rounded-lg">
                <MapPin className="size-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Tracks</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {totalTracks}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-5 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="bg-green-50 p-3 rounded-lg">
                <TrendingUp className="size-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Distance</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {totalDistance.toFixed(1)} km
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-5 shadow-sm border border-gray-200">
            <div className="flex items-center gap-3">
              <div className="bg-purple-50 p-3 rounded-lg">
                <Calendar className="size-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">This Month</p>
                <p className="text-2xl font-semibold text-gray-900">12</p>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search tracks by name or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <button className="flex items-center justify-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <Filter className="size-5 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Filters</span>
            </button>
          </div>
        </div>

        {/* Tracks List */}
        <div className="space-y-3">
          {loading ? (
            <div className="text-center py-12">
              <p className="text-gray-500">Loading sessions...</p>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">
                No sessions found{searchQuery && " matching your search"}.
              </p>
            </div>
          ) : (
            filteredSessions.map((session) => (
              <TrackListItem
                key={session.id}
                name={session.metadata.name}
                location={getLocation(session)}
                date={formatDate(session.statistics?.general?.date)}
                distance={formatDistance(session.statistics?.distance?.total)}
                duration={formatDuration(
                  session.statistics?.general?.totalTime,
                )}
                onClick={() => navigate("/track/" + session.id)}
              />
            ))
          )}
        </div>
      </main>
    </div>
  );
}
