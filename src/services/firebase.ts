// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  DocumentData,
  QueryDocumentSnapshot,
} from "firebase/firestore";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAYqnlswcL9x3xM5_7ZLw8PHZi5cZuw8G0",
  authDomain: "wingfoil-51035.firebaseapp.com",
  projectId: "wingfoil-51035",
  storageBucket: "wingfoil-51035.firebasestorage.app",
  messagingSenderId: "536941468090",
  appId: "1:536941468090:web:3da3838488c792444fe583",
  measurementId: "G-PSM016D0DH",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;
const db = getFirestore(app);
const auth = getAuth(app);

// TypeScript Interfaces
export interface Session {
  id?: string;
  metadata: {
    village?: string;
    country?: string;
    state?: string;
    county?: string;
    road?: string;
    city?: string;
    district?: string;
    country_code?: string;
    name: string;
  };
  pointsRef: string;
  statistics: {
    general: {
      date: string; // ISO date string
      totalTime: number; // in milliseconds
      endTime: number; // Unix timestamp in milliseconds
      startTime: number; // Unix timestamp in milliseconds
    };
    speed: {
      max: number; // in km/h
      avg: number; // in km/h
    };
    flying?: {
      time: number; // in milliseconds
      percentage: number;
      longestSequence: number;
    };
    distance: {
      maxFromStart: number; // in km
      total: number; // in km
    };
    maneuvers?: {
      flyingJibes?: number;
      tacks?: number;
      flyingJibePercentage?: number;
      jibes?: number;
      jibesList?: Array<{
        type: string;
        startIndex: number;
        endIndex: number;
        startTime: string;
        endTime: string;
        durationSeconds: number;
        angleChange: number;
        minSpeed: number;
        maxSpeed: number;
        avgSpeed: number;
      }>;
      tacksList?: Array<{
        type: string;
        startIndex: number;
        endIndex: number;
        startTime: string;
        endTime: string;
        durationSeconds: number;
        angleChange: number;
        minSpeed: number;
        maxSpeed: number;
        avgSpeed: number;
      }>;
    };
  };
  config: {
    type: string;
  };
  userId?: string; // Optional for migration
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SessionPoint {
  id?: string;
  sessionId?: string;
  userId?: string;
  lat: number;
  lon: number;
  elevation?: number; // in meters
  time: number; // Unix timestamp in milliseconds
  speed?: number; // in km/h
  accuracy?: number; // in meters
  index?: number; // order of the point in the track
}

// Collection references
const sessionsCollection = collection(db, "sessions");
const sessionPointsCollection = collection(db, "sessionPoints");

// Helper function to convert Firestore document to typed object
function docToData<T>(doc: QueryDocumentSnapshot<DocumentData>): T {
  return { id: doc.id, ...doc.data() } as T;
}

// Session Functions
export async function getAllSessions(): Promise<Session[]> {
  const user = auth.currentUser;
  if (!user) {
    return [];
  }

  try {
    const sessionsQuery = query(
      sessionsCollection,
      where("userId", "==", user.uid),
    );
    const sessionsSnapshot = await getDocs(sessionsQuery);

    const sessions = sessionsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Session[];

    return sessions;
  } catch (error) {
    console.error("Failed to read sessions:", error);
    throw error;
  }
}

export async function getSessionById(
  sessionId: string,
): Promise<Session | null> {
  const user = auth.currentUser;
  if (!user) {
    return null;
  }

  const docRef = doc(db, "sessions", sessionId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    const session = { id: docSnap.id, ...docSnap.data() } as Session;
    if (session.userId !== user.uid) {
      return null;
    }
    return session;
  }
  return null;
}

export async function createSession(
  session: Omit<Session, "id" | "userId" | "createdAt" | "updatedAt">,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Must be authenticated to create a session");
  }

  const now = Timestamp.now();
  const docRef = await addDoc(sessionsCollection, {
    ...session,
    userId: user.uid,
    createdAt: now,
    updatedAt: now,
  });
  return docRef.id;
}

export async function updateSession(
  sessionId: string,
  updates: Partial<Session>,
): Promise<void> {
  const session = await getSessionById(sessionId);
  if (!session) {
    throw new Error("Session not found or access denied");
  }

  const docRef = doc(db, "sessions", sessionId);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: Timestamp.now(),
  });
}

export async function deleteSession(sessionId: string): Promise<void> {
  const session = await getSessionById(sessionId);
  if (!session) {
    throw new Error("Session not found or access denied");
  }

  if (session?.pointsRef) {
    const pointsDocRef = doc(db, session.pointsRef);
    await deleteDoc(pointsDocRef);
  }

  const sessionDocRef = doc(db, "sessions", sessionId);
  await deleteDoc(sessionDocRef);
}

// SessionPoint Functions
export async function getSessionPoints(
  sessionId: string,
): Promise<SessionPoint[]> {
  const session = await getSessionById(sessionId);
  if (!session || !session.pointsRef) {
    return [];
  }

  const pointsDocRef = doc(db, session.pointsRef);
  const pointsDocSnap = await getDoc(pointsDocRef);

  if (!pointsDocSnap.exists()) {
    return [];
  }

  const pointsData = pointsDocSnap.data();
  const points = pointsData?.points || [];

  // Log first point to verify structure
  if (points.length > 0) {
    console.log("First point structure:", points[0]);
  }

  return points as SessionPoint[];
}

export async function addSessionPoint(
  point: Omit<SessionPoint, "id" | "userId">,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Must be authenticated to add a session point");
  }

  const docRef = await addDoc(sessionPointsCollection, {
    ...point,
    userId: user.uid,
  });
  return docRef.id;
}

export async function addSessionPoints(
  points: Omit<SessionPoint, "id" | "userId">[],
): Promise<string[]> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Must be authenticated to add session points");
  }

  const addPromises = points.map((point) =>
    addDoc(sessionPointsCollection, {
      ...point,
      userId: user.uid,
    }),
  );
  const docRefs = await Promise.all(addPromises);
  return docRefs.map((ref) => ref.id);
}

export async function deleteSessionPoint(pointId: string): Promise<void> {
  const docRef = doc(db, "sessionPoints", pointId);
  await deleteDoc(docRef);
}

// Combined function to get session with all its points
export async function getSessionWithPoints(
  sessionId: string,
): Promise<{ session: Session | null; points: SessionPoint[] }> {
  const [session, points] = await Promise.all([
    getSessionById(sessionId),
    getSessionPoints(sessionId),
  ]);

  return { session, points };
}

// Authentication Functions
export async function loginWithEmail(
  email: string,
  password: string,
): Promise<User> {
  const userCredential = await signInWithEmailAndPassword(
    auth,
    email,
    password,
  );
  return userCredential.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
): Promise<User> {
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password,
  );
  return userCredential.user;
}

export async function logout(): Promise<void> {
  await signOut(auth);
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

// Export Firebase instances
export { app, analytics, db, auth };
