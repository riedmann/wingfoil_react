import { useState, useEffect, useRef, useMemo } from "react";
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
  BarChart3,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Button } from "../components/ui/button";
import { uploadAndAnalyzeGPX } from "../../services/gpxUpload";

function getLocation(session: Session): string {
  const parts = [
    session.metadata.city,
    session.metadata.state,
    session.metadata.country,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "n.a.";
}

export function Overview() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(
    null,
  );
  const [sortBy, setSortBy] = useState<
    | "date"
    | "distance"
    | "duration"
    | "maxSpeed"
    | "avgSpeed"
    | "flyingPercentage"
    | "name"
  >("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadSessions() {
      // Only load sessions if user is authenticated and not in loading state
      if (!user || authLoading) {
        return;
      }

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
  }, [user, authLoading]);

  // Calculate summary stats (must be before early returns to satisfy Rules of Hooks)
  const totalTracks = sessions.length;
  const totalDistance = sessions.reduce((sum, session) => {
    return sum + (session.statistics?.distance?.total || 0);
  }, 0);

  const thisMonthTracks = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return sessions.filter((session) => {
      const dateStr = session.statistics?.general?.date;
      if (!dateStr) return false;
      const date = new Date(dateStr);
      return (
        date.getFullYear() === currentYear && date.getMonth() === currentMonth
      );
    }).length;
  }, [sessions]);

  // Filter sessions based on search
  const filteredSessions = useMemo(() => {
    const query = searchQuery.toLowerCase();
    const filtered = sessions.filter((session) => {
      const location = getLocation(session);
      const village = session.metadata.village?.toLowerCase() || "";
      const city = session.metadata.city?.toLowerCase() || "";
      const county = session.metadata.county?.toLowerCase() || "";
      const road = session.metadata.road?.toLowerCase() || "";
      const district = session.metadata.district?.toLowerCase() || "";
      const state = session.metadata.state?.toLowerCase() || "";
      const country = session.metadata.country?.toLowerCase() || "";
      const name = session.metadata.name.toLowerCase();

      return (
        name.includes(query) ||
        location.toLowerCase().includes(query) ||
        village.includes(query) ||
        city.includes(query) ||
        county.includes(query) ||
        road.includes(query) ||
        district.includes(query) ||
        state.includes(query) ||
        country.includes(query)
      );
    });

    const directionMultiplier = sortDirection === "asc" ? 1 : -1;

    return filtered.sort((a, b) => {
      if (sortBy === "name") {
        return (
          a.metadata.name.localeCompare(b.metadata.name) * directionMultiplier
        );
      }

      if (sortBy === "date") {
        const aTime = new Date(a.statistics?.general?.date || 0).getTime();
        const bTime = new Date(b.statistics?.general?.date || 0).getTime();
        return (aTime - bTime) * directionMultiplier;
      }

      const valueMap: Record<
        "distance" | "duration" | "maxSpeed" | "avgSpeed" | "flyingPercentage",
        (session: Session) => number
      > = {
        distance: (session) => session.statistics?.distance?.total || 0,
        duration: (session) => session.statistics?.general?.totalTime || 0,
        maxSpeed: (session) => session.statistics?.speed?.max || 0,
        avgSpeed: (session) => session.statistics?.speed?.avg || 0,
        flyingPercentage: (session) =>
          session.statistics?.flying?.percentage || 0,
      };

      const numericSortBy = sortBy as keyof typeof valueMap;
      const aValue = valueMap[numericSortBy](a);
      const bValue = valueMap[numericSortBy](b);
      return (aValue - bValue) * directionMultiplier;
    });
  }, [sessions, searchQuery, sortBy, sortDirection]);

  // Handler functions (defined after all hooks)
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) {
      const hasInvalidFile = files.some((file) => !file.name.endsWith(".gpx"));
      if (hasInvalidFile) {
        setUploadError("Please select only valid GPX files");
        return;
      }
      setSelectedFiles(files);
      setUploadError(null);
    }
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    setUploading(true);
    setUploadError(null);

    try {
      const results = [];

      for (const file of selectedFiles) {
        const result = await uploadAndAnalyzeGPX(file);
        results.push({ fileName: file.name, ...result });
      }

      const successCount = results.filter((result) => result.success).length;
      const failed = results.filter((result) => !result.success);

      // Close dialog and refresh sessions
      setUploadDialogOpen(false);
      setSelectedFiles([]);

      // Reload sessions
      const data = await getAllSessions();
      setSessions(data);

      if (failed.length > 0) {
        const failedSummary = failed
          .slice(0, 3)
          .map((item) => `${item.fileName}: ${item.error || "Upload failed"}`)
          .join(" | ");
        setUploadError(
          `${successCount}/${results.length} imported. Failed: ${failedSummary}`,
        );
      } else {
        setUploadError(null);

        // Keep existing behavior for single upload: navigate to new session
        if (results.length === 1 && results[0].sessionId) {
          navigate(`/track/${results[0].sessionId}`);
        }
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
      setSelectedFiles([]);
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

  // Check authentication (after all hooks to satisfy Rules of Hooks)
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
                <div className="text-xs text-gray-600">{user.email}</div>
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
                  {thisMonthTracks}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <button
            onClick={() => navigate("/statistics")}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 border border-gray-200 rounded-lg bg-white hover:bg-gray-50 transition-colors"
          >
            <BarChart3 className="size-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">
              Open Detailed Statistics
            </span>
          </button>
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
            <select
              value={sortBy}
              onChange={(event) =>
                setSortBy(event.target.value as typeof sortBy)
              }
              className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="date">Sort: Date</option>
              <option value="name">Sort: Name</option>
              <option value="distance">Sort: Distance</option>
              <option value="duration">Sort: Duration</option>
              <option value="maxSpeed">Sort: Max Speed</option>
              <option value="avgSpeed">Sort: Avg Speed</option>
              <option value="flyingPercentage">Sort: Flying %</option>
            </select>
            <select
              value={sortDirection}
              onChange={(event) =>
                setSortDirection(event.target.value as "asc" | "desc")
              }
              className="px-3 py-2 border border-gray-200 rounded-lg bg-white text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="desc">Order: Desc</option>
              <option value="asc">Order: Asc</option>
            </select>
            <button className="flex items-center justify-center gap-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <Filter className="size-5 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">Filters</span>
            </button>
          </div>
        </div>

        {/* Tracks List */}
        <div className="grid gap-3">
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
                session={session}
                sortedBy={sortBy}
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
                    {selectedFiles.length > 0
                      ? `${selectedFiles.length} file(s) selected`
                      : "Click to select GPX file(s)"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">GPX files only</p>
                </div>
                <input
                  ref={fileInputRef}
                  id="gpx-file"
                  type="file"
                  accept=".gpx"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={uploading}
                />
              </label>

              {selectedFiles.length > 0 && (
                <div className="max-h-24 overflow-y-auto rounded border border-gray-200 p-2 bg-gray-50">
                  {selectedFiles.map((file) => (
                    <p
                      key={file.name}
                      className="text-xs text-gray-600 truncate"
                    >
                      {file.name}
                    </p>
                  ))}
                </div>
              )}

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
              disabled={selectedFiles.length === 0 || uploading}
            >
              {uploading ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="size-4 mr-2" />
                  Import
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
