import { useState, useEffect, useRef } from "react";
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
  ChevronDown,
  ChevronUp,
  BarChart3,
  X,
  FileUp,
  Loader2,
} from "lucide-react";
import { TrackListItem } from "../components/TrackListItem";
import {
  getAllSessions,
  Session,
  logout,
  deleteSession,
} from "../../services/firebase";
import { useAuth } from "../context/AuthContext";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Button } from "../components/ui/button";
import { uploadAndAnalyzeGPX } from "../../services/gpxUpload";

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
  const [statsOpen, setStatsOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.name.endsWith(".gpx")) {
        setUploadError("Please select a valid GPX file");
        return;
      }
      setSelectedFile(file);
      setUploadError(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setUploadError(null);

    try {
      const result = await uploadAndAnalyzeGPX(selectedFile);

      if (result.success) {
        // Close dialog and refresh sessions
        setUploadDialogOpen(false);
        setSelectedFile(null);

        // Reload sessions
        const data = await getAllSessions();
        setSessions(data);

        // Navigate to the new session if we have the ID
        if (result.sessionId) {
          navigate(`/track/${result.sessionId}`);
        }
      } else {
        setUploadError(result.error || "Upload failed");
      }
    } catch (error) {
      console.error("Upload error:", error);
      setUploadError(
        error instanceof Error ? error.message : "An error occurred",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDialogClose = () => {
    if (!uploading) {
      setUploadDialogOpen(false);
      setSelectedFile(null);
      setUploadError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (deletingSessionId) return;

    const confirmed = window.confirm(
      "Delete this track permanently? This action cannot be undone.",
    );

    if (!confirmed) return;

    try {
      setDeletingSessionId(sessionId);
      await deleteSession(sessionId);
      setSessions((prev) => prev.filter((session) => session.id !== sessionId));
    } catch (error) {
      console.error("Error deleting session:", error);
      setUploadError(
        error instanceof Error ? error.message : "Failed to delete track",
      );
    } finally {
      setDeletingSessionId(null);
    }
  };

  // Calculate summary stats
  const totalTracks = sessions.length;
  const totalDistance = sessions.reduce((sum, session) => {
    return sum + (session.statistics?.distance?.total || 0);
  }, 0);

  // Calculate detailed statistics
  const stats = (() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Group by month and year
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

      // By month
      if (!byMonth[month]) {
        byMonth[month] = { tracks: 0, distance: 0 };
      }
      byMonth[month].tracks++;
      byMonth[month].distance += distance;

      // By year
      if (!byYear[year]) {
        byYear[year] = { tracks: 0, distance: 0 };
      }
      byYear[year].tracks++;
      byYear[year].distance += distance;

      // By location
      if (!byLocation[location]) {
        byLocation[location] = { tracks: 0, distance: 0 };
      }
      byLocation[location].tracks++;
      byLocation[location].distance += distance;
    });

    // Sort months descending
    const monthKeys = Object.keys(byMonth).sort().reverse();
    const yearKeys = Object.keys(byYear).sort().reverse();
    const locationKeys = Object.keys(byLocation).sort(
      (a, b) => byLocation[b].tracks - byLocation[a].tracks,
    );

    // Current month/year stats
    const currentMonthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
    const thisMonthTracks = byMonth[currentMonthKey]?.tracks || 0;

    return {
      byMonth,
      byYear,
      byLocation,
      monthKeys,
      yearKeys,
      locationKeys,
      thisMonthTracks,
    };
  })();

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
              <button
                onClick={() => setUploadDialogOpen(true)}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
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
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">
            All Tracks
          </h1>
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
                <p className="text-2xl font-semibold text-gray-900">
                  {stats.thisMonthTracks}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Statistics Section (Expandable) */}
        <Collapsible
          open={statsOpen}
          onOpenChange={setStatsOpen}
          className="mb-6"
        >
          <CollapsibleTrigger asChild>
            <button className="w-full bg-white rounded-lg p-4 border border-gray-200 hover:bg-gray-50 transition-colors flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-50 p-2 rounded-lg">
                  <BarChart3 className="size-5 text-indigo-600" />
                </div>
                <div className="text-left">
                  <h3 className="text-base font-semibold text-gray-900">
                    Detailed Statistics
                  </h3>
                  <p className="text-xs text-gray-600">
                    View monthly, yearly, and location breakdowns
                  </p>
                </div>
              </div>
              {statsOpen ? (
                <ChevronUp className="size-5 text-gray-400" />
              ) : (
                <ChevronDown className="size-5 text-gray-400" />
              )}
            </button>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <div className="mt-3 bg-white rounded-lg border border-gray-200 p-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Monthly Breakdown */}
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
                            className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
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

                {/* Yearly Summary */}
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
                            className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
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

                {/* Top Locations */}
                <div className="lg:col-span-2">
                  <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <MapPin className="size-4 text-gray-600" />
                    Top Locations
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {stats.locationKeys.length === 0 ? (
                      <p className="text-sm text-gray-500">No data available</p>
                    ) : (
                      stats.locationKeys.slice(0, 6).map((location) => {
                        const data = stats.byLocation[location];
                        return (
                          <div
                            key={location}
                            className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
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
          </CollapsibleContent>
        </Collapsible>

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
                onDelete={() => session.id && handleDeleteSession(session.id)}
                deleting={deletingSessionId === session.id}
              />
            ))
          )}
        </div>
      </main>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload GPX Track</DialogTitle>
            <DialogDescription>
              Select a GPX file to upload and analyze. The file will be
              processed and added to your tracks.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* File Input */}
            <div className="flex flex-col gap-3">
              <label
                htmlFor="gpx-file"
                className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors"
              >
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <FileUp className="size-10 text-gray-400 mb-2" />
                  <p className="text-sm text-gray-600">
                    {selectedFile
                      ? selectedFile.name
                      : "Click to select GPX file"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">GPX files only</p>
                </div>
                <input
                  ref={fileInputRef}
                  id="gpx-file"
                  type="file"
                  accept=".gpx"
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={uploading}
                />
              </label>

              {uploadError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-600">{uploadError}</p>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleDialogClose}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
            >
              {uploading ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="size-4 mr-2" />
                  Upload
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
