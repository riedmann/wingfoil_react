import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, Navigate } from "react-router";
import {
  Activity,
  Clock,
  TrendingUp,
  Zap,
  MapPin,
  Timer,
  Upload,
  Search,
  Filter,
  ArrowLeft,
  LogOut,
  FileUp,
  Loader2,
} from "lucide-react";
import { StatCard } from "../components/StatCard";
import { TrackCard } from "../components/TrackCard";
import { MapView } from "../components/MapView";
import { ElevationChart } from "../components/ElevationChart";
import {
  getSessionWithPoints,
  Session,
  SessionPoint,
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

// Helper functions
function formatDistance(km: number | undefined): string {
  if (!km) return "0";
  return km.toFixed(1);
}

function formatDuration(seconds: number | undefined): string {
  if (!seconds) return "0:00";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}:${minutes.toString().padStart(2, "0")}`;
}

function formatSpeed(speedKmh: number | undefined): string {
  if (!speedKmh) return "0";
  return speedKmh.toFixed(1);
}

function formatDate(isoString: string | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getLocation(session: Session): string {
  const parts = [
    session.metadata.city,
    session.metadata.state,
    session.metadata.country,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "n.a.";
}

function isAvailableLocationValue(value: string | undefined): value is string {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized.length > 0 && normalized !== "n.a." && normalized !== "n.a";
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

function formatTimestamp(timestamp: any): string {
  if (!timestamp) return "";
  const date = timestamp.toDate();
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function TrackDetail() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [points, setPoints] = useState<SessionPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadSession() {
      if (!id) return;

      try {
        setLoading(true);
        const { session: sessionData, points: pointsData } =
          await getSessionWithPoints(id);
        console.log(sessionData, pointsData);
        setSession(sessionData);
        setPoints(pointsData);
      } catch (error) {
        console.error("Error loading session:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSession();
  }, [id]);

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

      if (result.success && result.sessionId) {
        // Close dialog and navigate to the new session
        setUploadDialogOpen(false);
        setSelectedFile(null);
        navigate(`/track/${result.sessionId}`);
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

  const handleDeleteTrack = async () => {
    if (!session?.id || deleting) return;

    const confirmed = window.confirm(
      "Delete this track permanently? This action cannot be undone.",
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteSession(session.id);
      navigate("/");
    } catch (error) {
      console.error("Error deleting session:", error);
      setUploadError(
        error instanceof Error ? error.message : "Failed to delete track",
      );
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Loading session...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Session not found</p>
          <button
            onClick={() => navigate("/")}
            className="text-blue-600 hover:underline"
          >
            Return to overview
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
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
        {/* Current Track Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-2xl font-semibold text-gray-900">
              {getPrimaryPlace(session)}
            </h2>
            <div className="flex gap-2">
              <button
                onClick={handleDeleteTrack}
                disabled={deleting}
                className="px-3 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
              <button className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                <Search className="size-5 text-gray-600" />
              </button>
              <button className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                <Filter className="size-5 text-gray-600" />
              </button>
            </div>
          </div>
          <p className="text-sm text-gray-600">
            {formatDate(session.statistics?.general?.date)}
          </p>
        </div>

        {/* Statistics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            icon={MapPin}
            label="Distance"
            value={formatDistance(session.statistics?.distance?.total)}
            unit="km"
          />
          <StatCard
            icon={Clock}
            label="Duration"
            value={formatDuration(session.statistics?.general?.totalTime)}
            unit="hrs"
          />
          <StatCard
            icon={Zap}
            label="Max Speed"
            value={formatSpeed(session.statistics?.speed?.max)}
            unit="km/h"
          />
          <StatCard
            icon={TrendingUp}
            label="Flying Time"
            value={formatDuration(session.statistics?.flying?.time)}
            unit="hrs"
          />
        </div>

        {/* Additional Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            icon={Activity}
            label="Avg Speed"
            value={formatSpeed(session.statistics?.speed?.avg)}
            unit="km/h"
          />
          <StatCard
            icon={TrendingUp}
            label="Flying %"
            value={session.statistics?.flying?.percentage?.toFixed(1) || "0"}
            unit="%"
          />
          <StatCard
            icon={Activity}
            label="Jibes"
            value={(session.statistics?.maneuvers?.jibes || 0).toString()}
            unit=""
          />
          <StatCard
            icon={Activity}
            label="Data Points"
            value={points.length.toString()}
            unit="pts"
          />
        </div>

        {/* Map and Elevation */}
        <div className="">
          {/* Map View */}
          <div className="lg:col-span-2 h-[400px]">
            <MapView
              points={points}
              jibes={session.statistics?.maneuvers?.jibesList}
            />
          </div>
        </div>

        {/* Session Info */}
        <div className="bg-white rounded-lg p-6 border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Session Information
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Session ID:</span>
              <span className="font-mono text-gray-900">{session.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Total Points:</span>
              <span className="text-gray-900">{points.length}</span>
            </div>
            {session.createdAt && (
              <div className="flex justify-between">
                <span className="text-gray-600">Created:</span>
                <span className="text-gray-900">
                  {formatTimestamp(session.createdAt)}
                </span>
              </div>
            )}
          </div>
        </div>
      </main>
      {/* Upload Dialog */}{" "}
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
                htmlFor="gpx-file-detail"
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
                  id="gpx-file-detail"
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
