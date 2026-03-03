/// <reference types="vite/client" />

import { createSession, db, auth } from "./firebase";
import type { Session, SessionPoint } from "./firebase";
import { addDoc, collection } from "firebase/firestore";

const API_ENDPOINT =
  (import.meta.env?.VITE_API_ENDPOINT as string | undefined) ||
  "http://localhost:8000/analyze?algorithm=KI";

export interface UploadResult {
  success: boolean;
  sessionId?: string;
  error?: string;
}

/**
 * Uploads a GPX file to the analysis API and stores the result in Firebase
 */
export async function uploadAndAnalyzeGPX(file: File): Promise<UploadResult> {
  try {
    const user = auth.currentUser;
    if (!user) {
      throw new Error("Must be authenticated to upload files");
    }

    // Read file content
    const fileContent = await file.text();

    // Send to API for analysis
    const response = await fetch(API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/gpx+xml",
      },
      body: fileContent,
    });

    if (!response.ok) {
      throw new Error(
        `API returned ${response.status}: ${response.statusText}`,
      );
    }

    const analysisData = await response.json();
    console.log("Analysis data received:", analysisData);

    // Store session data in Firebase
    const sessionId = await storeAnalysisData(analysisData, user.uid);

    return {
      success: true,
      sessionId,
    };
  } catch (error) {
    console.error("Error uploading GPX:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Stores the analyzed data in Firebase collections
 */
async function storeAnalysisData(data: any, userId: string): Promise<string> {
  // Create a document to store session points
  const pointsDocRef = await addDoc(collection(db, "sessionPoints"), {
    points: data.points || [],
    userId,
    createdAt: new Date(),
  });

  // Create session document
  const session: Omit<Session, "id" | "userId" | "createdAt" | "updatedAt"> = {
    metadata: {
      name: data.metadata?.name || "Untitled Session",
      village: data.metadata?.village,
      country: data.metadata?.country,
      state: data.metadata?.state,
      county: data.metadata?.county,
      road: data.metadata?.road,
      city: data.metadata?.city,
      district: data.metadata?.district,
      country_code: data.metadata?.country_code,
    },
    pointsRef: `sessionPoints/${pointsDocRef.id}`,
    statistics: {
      general: {
        date: data.statistics?.general?.date || new Date().toISOString(),
        totalTime: data.statistics?.general?.totalTime || 0,
        endTime: data.statistics?.general?.endTime || Date.now(),
        startTime: data.statistics?.general?.startTime || Date.now(),
      },
      speed: {
        max: data.statistics?.speed?.max || 0,
        avg: data.statistics?.speed?.avg || 0,
      },
      flying: data.statistics?.flying
        ? {
            time: data.statistics.flying.time || 0,
            percentage: data.statistics.flying.percentage || 0,
            longestSequence: data.statistics.flying.longestSequence || 0,
          }
        : undefined,
      distance: {
        maxFromStart: data.statistics?.distance?.maxFromStart || 0,
        total: data.statistics?.distance?.total || 0,
      },
      maneuvers: data.statistics?.maneuvers
        ? {
            flyingJibes: data.statistics.maneuvers.flyingJibes,
            tacks: data.statistics.maneuvers.tacks,
            flyingJibePercentage:
              data.statistics.maneuvers.flyingJibePercentage,
            jibes: data.statistics.maneuvers.jibes,
            jibesList: data.statistics.maneuvers.jibesList,
            tacksList: data.statistics.maneuvers.tacksList,
          }
        : undefined,
    },
    config: {
      type: data.config?.type || "wingfoil",
    },
  };

  const sessionId = await createSession(session);
  return sessionId;
}
