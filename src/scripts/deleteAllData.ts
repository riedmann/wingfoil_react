import { initializeApp } from "firebase/app";
import {
  getDocs,
  deleteDoc,
  doc,
  collection,
  getFirestore,
} from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import * as readline from "readline";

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

// Helper function to prompt for input
function promptInput(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

// Helper function to prompt for password (hidden input)
function promptPassword(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  // Hide input
  (process.stdin as any).setRawMode?.(true);
  process.stdin.resume();

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      // Reset terminal
      (process.stdin as any).setRawMode?.(false);
      rl.close();
      console.log(); // New line after password input
      resolve(answer);
    });
  });
}

async function deleteAllData() {
  console.log("\n🗑️  DELETE ALL DATA SCRIPT");
  console.log("========================\n");
  console.log(
    "⚠️  WARNING: This will permanently delete ALL sessions and session points!\n",
  );

  try {
    // Get credentials interactively
    const email = await promptInput("📧 Enter your email: ");
    const password = await promptPassword("🔐 Enter your password: ");

    if (!email || !password) {
      console.error("❌ Email and password are required!");
      process.exit(1);
    }

    // Confirm deletion
    const confirm = await promptInput(
      "\n⚠️  Type 'DELETE' to confirm deletion of all data: ",
    );

    if (confirm !== "DELETE") {
      console.log("❌ Deletion cancelled.");
      process.exit(0);
    }

    console.log("\nStarting deletion process...\n");

    // Sign in
    console.log(`🔓 Signing in as ${email}...`);
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );
    const userId = userCredential.user.uid;
    console.log(`✓ Signed in with userId: ${userId}\n`);

    // Delete all sessions
    console.log("Deleting sessions...");
    const sessionsCollection = collection(db, "sessions");
    const sessionsSnapshot = await getDocs(sessionsCollection);
    console.log(`Found ${sessionsSnapshot.size} sessions`);

    let deletedSessions = 0;
    for (const sessionDoc of sessionsSnapshot.docs) {
      await deleteDoc(doc(db, "sessions", sessionDoc.id));
      deletedSessions++;
      if (deletedSessions % 10 === 0) {
        console.log(`  Deleted ${deletedSessions} sessions...`);
      }
    }
    console.log(`✓ Deleted ${deletedSessions} sessions\n`);

    // Delete all session points
    console.log("Deleting session points...");
    const sessionPointsCollection = collection(db, "sessionPoints");
    const sessionPointsSnapshot = await getDocs(sessionPointsCollection);
    console.log(`Found ${sessionPointsSnapshot.size} session points`);

    let deletedPoints = 0;
    for (const pointDoc of sessionPointsSnapshot.docs) {
      await deleteDoc(doc(db, "sessionPoints", pointDoc.id));
      deletedPoints++;
      if (deletedPoints % 10 === 0) {
        console.log(`  Deleted ${deletedPoints} session points...`);
      }
    }
    console.log(`✓ Deleted ${deletedPoints} session points\n`);

    console.log("✅ Deletion complete!");
    console.log(`Summary:`);
    console.log(`  - Sessions deleted: ${deletedSessions}`);
    console.log(`  - Session points deleted: ${deletedPoints}`);

    process.exit(0);
  } catch (error: any) {
    console.error("\n❌ Error:", error.message || error);
    process.exit(1);
  }
}

// Run the deletion
deleteAllData();
