import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId); 
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const loginWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result;
  } catch (error: any) {
    if (error?.message?.includes("network-request-failed") || error?.message?.includes("auth/popup-blocked") || error?.message?.includes("auth/unauthorized-domain")) {
      alert("Google Sign-In failed due to browser/iframe restrictions in this preview environment. Please open the app in a new tab/window by clicking the 'Open in New Tab' icon at the top right of this panel, or disable popup blockers, and try again.");
    } else {
      alert("Login failed: " + error.message);
    }
    console.error("Login failed", error);
    // throw error; // Don't throw unhandled rejections
  }
};

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout failed", error);
  }
};

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

testConnection();
