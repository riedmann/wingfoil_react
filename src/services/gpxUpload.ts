/// <reference types="vite/client" />

import { createSession, db, auth } from "./firebase";
import type { Session, SessionPoint } from "./firebase";
import { addDoc, collection } from "firebase/firestore";

const API_ENDPOINT =
  (import.meta.env?.VITE_API_ENDPOINT as string | undefined) ||
  "https://wingfoil-api-deno.riedmann.deno.net/analyze";
const GPXDATA_NAMESPACE = "https://wingfoil-api-deno.riedmann.deno.net/gpxdata";
const XMLNS_NAMESPACE = "http://www.w3.org/2000/xmlns/";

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

    const fileContent = normalizeGpxForAnalysis(await file.text(), file.name);

    console.log("analyzing URL", API_ENDPOINT);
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

function normalizeGpxForAnalysis(
  fileContent: string,
  fileName: string,
): string {
  const document = new DOMParser().parseFromString(
    fileContent,
    "application/xml",
  );
  if (document.querySelector("parsererror")) {
    throw new Error("The selected file is not valid GPX XML.");
  }

  const root = document.documentElement;
  if (root.localName !== "gpx") {
    throw new Error("The selected XML file does not contain a GPX document.");
  }

  root.setAttribute("version", "1.1");
  root.setAttributeNS(XMLNS_NAMESPACE, "xmlns:gpxdata", GPXDATA_NAMESPACE);

  const trackPoints = Array.from(root.getElementsByTagNameNS("*", "trkpt"));
  if (trackPoints.length === 0) {
    throw new Error("The GPX file does not contain any track points.");
  }

  let cumulativeDistanceMeters = 0;
  let previousPoint: Element | undefined;

  for (const point of trackPoints) {
    let extensions = Array.from(point.children).find(
      (child) => child.localName === "extensions",
    );
    if (!extensions) {
      extensions = document.createElementNS(root.namespaceURI, "extensions");
      point.appendChild(extensions);
    }

    const latitude = Number(point.getAttribute("lat"));
    const longitude = Number(point.getAttribute("lon"));
    const timestamp = getPointTimestamp(point);
    const distanceFromPrevious = previousPoint
      ? getDistanceMeters(previousPoint, point)
      : 0;
    cumulativeDistanceMeters += distanceFromPrevious;

    const existingDistance = getExtensionValue(extensions, "distance");
    const existingSpeed = getExtensionValue(extensions, "speed");
    const existingHeartRate =
      getExtensionValue(extensions, "hr") ??
      getExtensionValue(extensions, "heartrate");
    const previousTimestamp = previousPoint
      ? getPointTimestamp(previousPoint)
      : undefined;
    const elapsedSeconds =
      timestamp !== undefined && previousTimestamp !== undefined
        ? (timestamp - previousTimestamp) / 1000
        : 0;
    const calculatedSpeed =
      elapsedSeconds > 0 ? distanceFromPrevious / elapsedSeconds : 0;

    setGpxDataExtension(document, extensions, "hr", existingHeartRate ?? "0");
    setGpxDataExtension(
      document,
      extensions,
      "distance",
      existingDistance ?? cumulativeDistanceMeters.toFixed(2),
    );
    setGpxDataExtension(
      document,
      extensions,
      "speed",
      existingSpeed ?? calculatedSpeed.toFixed(2),
    );

    previousPoint = point;
  }

  let metadata = Array.from(root.children).find(
    (child) => child.localName === "metadata",
  );
  if (!metadata) {
    metadata = document.createElementNS(root.namespaceURI, "metadata");
    root.insertBefore(metadata, root.firstChild);
  }
  if (
    !Array.from(metadata.children).some((child) => child.localName === "time")
  ) {
    const firstPointTime = getPointTimestamp(trackPoints[0]);
    if (firstPointTime !== undefined) {
      const timeElement = document.createElementNS(root.namespaceURI, "time");
      timeElement.textContent = new Date(firstPointTime).toISOString();
      metadata.appendChild(timeElement);
    }
  }

  const track = Array.from(root.getElementsByTagNameNS("*", "trk"))[0];
  if (track) {
    if (
      !Array.from(track.children).some((child) => child.localName === "name")
    ) {
      const nameElement = document.createElementNS(root.namespaceURI, "name");
      nameElement.textContent =
        fileName.replace(/\.gpx$/i, "") || "Wingfoil Session";
      track.insertBefore(nameElement, track.firstChild);
    }
    if (
      !Array.from(track.children).some((child) => child.localName === "type")
    ) {
      const typeElement = document.createElementNS(root.namespaceURI, "type");
      typeElement.textContent = "Wingfoil";
      track.appendChild(typeElement);
    }
  }

  return new XMLSerializer().serializeToString(document);
}

function getExtensionValue(
  extensions: Element,
  localName: string,
): string | undefined {
  const descendants = Array.from(extensions.getElementsByTagNameNS("*", "*"));
  return (
    descendants
      .find((child) => child.localName.toLowerCase() === localName)
      ?.textContent?.trim() || undefined
  );
}

function setGpxDataExtension(
  document: Document,
  extensions: Element,
  localName: string,
  value: string,
): void {
  let element = Array.from(extensions.children).find(
    (child) =>
      child.localName === localName && child.namespaceURI === GPXDATA_NAMESPACE,
  );
  if (!element) {
    element = document.createElementNS(
      GPXDATA_NAMESPACE,
      `gpxdata:${localName}`,
    );
    extensions.appendChild(element);
  }
  element.textContent = value;
}

function getPointTimestamp(point: Element): number | undefined {
  const timeElement = Array.from(point.children).find(
    (child) => child.localName === "time",
  );
  if (!timeElement?.textContent) return undefined;
  const timestamp = Date.parse(timeElement.textContent);
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function getDistanceMeters(firstPoint: Element, secondPoint: Element): number {
  const firstLatitude = Number(firstPoint.getAttribute("lat"));
  const firstLongitude = Number(firstPoint.getAttribute("lon"));
  const secondLatitude = Number(secondPoint.getAttribute("lat"));
  const secondLongitude = Number(secondPoint.getAttribute("lon"));
  if (
    ![firstLatitude, firstLongitude, secondLatitude, secondLongitude].every(
      Number.isFinite,
    )
  ) {
    return 0;
  }

  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(secondLatitude - firstLatitude);
  const longitudeDelta = radians(secondLongitude - firstLongitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(firstLatitude)) *
      Math.cos(radians(secondLatitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return (
    6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

/**
 * Stores the analyzed data in Firebase collections
 */
async function storeAnalysisData(data: any, userId: string): Promise<string> {
  const points = removeUndefined(data.points || []);
  const general = data.statistics?.general || {};
  const startTime = general.startTime ?? Date.now();
  const endTime = general.endTime ?? Date.now();

  // Create a document to store session points
  const pointsDocRef = await addDoc(collection(db, "sessionPoints"), {
    points,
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
        date: general.date || new Date().toISOString(),
        totalTime: general.totalTime || 0,
        endTime,
        startTime,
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

  const sessionId = await createSession(removeUndefined(session));
  return sessionId;
}

function removeUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => removeUndefined(item)) as T;
  }

  if (value === null || typeof value !== "object" || value instanceof Date) {
    return value;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    return value;
  }

  const cleanObject: Record<string, unknown> = {};
  for (const [key, nestedValue] of Object.entries(value)) {
    if (nestedValue !== undefined) {
      cleanObject[key] = removeUndefined(nestedValue);
    }
  }
  return cleanObject as T;
}
