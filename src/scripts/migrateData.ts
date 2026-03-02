import { initializeApp } from "firebase/app";
import {
  getDocs,
  updateDoc,
  doc,
  collection,
  getFirestore,
} from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAYqnlswcL9x3xM5_7ZLw8PHZi5cZuw8G0",
  authDomain: "wingfoil-51035.firebaseapp.com",
  projectId: "wingfoil-51035",
  storageBucket: "wingfoil-51035.firebasestorage.app",
  messagingSenderId: "536941468090",
  appId: "1:536941468090:web:3da3838488c792444fe583",
  measurementId: "G-PSM016D0DH",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

async function migrateData() {
  console.log("Starting data migration...");

  // Get user credentials from command line or use default
  const email = process.argv[2] || "test@example.com";
  const password = process.argv[3] || "password123";

  try {
    // Sign in
    console.log(`Signing in as ${email}...`);
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );
    const userId = userCredential.user.uid;
    console.log(`Signed in with userId: ${userId}`);

    // Get all sessions
    const sessionsCollection = collection(db, "sessions");
    const sessionsSnapshot = await getDocs(sessionsCollection);
    console.log(`Found ${sessionsSnapshot.size} sessions`);

    let updatedCount = 0;
    let skippedCount = 0;

    // Update each session
    for (const sessionDoc of sessionsSnapshot.docs) {
      const data = sessionDoc.data();

      if (data.userId) {
        console.log(`Session ${sessionDoc.id} already has userId, skipping`);
        skippedCount++;
        continue;
      }

      console.log(`Updating session ${sessionDoc.id} with userId ${userId}`);
      await updateDoc(doc(db, "sessions", sessionDoc.id), {
        userId: userId,
      });
      updatedCount++;
    }

    // Get all session points
    const pointsCollection = collection(db, "sessionPoints");
    const pointsSnapshot = await getDocs(pointsCollection);
    console.log(`Found ${pointsSnapshot.size} session points`);

    // Update each point
    for (const pointDoc of pointsSnapshot.docs) {
      const data = pointDoc.data();

      if (data.userId) {
        console.log(`Point ${pointDoc.id} already has userId, skipping`);
        skippedCount++;
        continue;
      }

      console.log(`Updating point ${pointDoc.id} with userId ${userId}`);
      await updateDoc(doc(db, "sessionPoints", pointDoc.id), {
        userId: userId,
      });
      updatedCount++;
    }

    console.log("\nMigration complete!");
    console.log(`Updated: ${updatedCount} documents`);
    console.log(`Skipped: ${skippedCount} documents (already had userId)`);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }

  process.exit(0);
}

async function readAllSessions() {
  console.log("Reading all sessions...");

  try {
    // Get all sessions
    const sessionsCollection = collection(db, "sessions");
    const sessionsSnapshot = await getDocs(sessionsCollection);
    console.log(`Found ${sessionsSnapshot.size} sessions\n`);

    const sessions = sessionsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // Log each session
    sessions.forEach((session, index) => {
      console.log(`Session ${index + 1}:`, JSON.stringify(session, null, 2));
    });

    return sessions;
  } catch (error) {
    console.error("Failed to read sessions:", error);
    throw error;
  }
}

//migrateData();
readAllSessions();
