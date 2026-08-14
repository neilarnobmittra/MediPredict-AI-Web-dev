// Firebase Compat SDK init (works without bundler)
const firebaseConfig = {
  apiKey: "AIzaSyCPYdkr1GVWZEmLqZaDXcX5tA1pLEQjDQo",
  authDomain: "medipredict-ai-fb04d.firebaseapp.com",
  projectId: "medipredict-ai-fb04d",
  storageBucket: "medipredict-ai-fb04d.firebasestorage.app",
  messagingSenderId: "561001663037",
  appId: "1:561001663037:web:3868a5a872d354d1783854",
  measurementId: "G-1VPRT2CJ9D"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Helpers
function requireAuth() {
  return new Promise((resolve, reject) => {
    const unsub = auth.onAuthStateChanged(user => {
      unsub();
      if (user) resolve(user);
      else {
        window.location.href = "login.html";
        reject(new Error("Not logged in"));
      }
    });
  });
}

function getCurrentUserData() {
  const u = auth.currentUser;
  if (!u) return null;
  return {
    uid: u.uid,
    name: u.displayName || u.email.split("@")[0],
    email: u.email
  };
}

window.fbAuth = auth;
window.fbDb = db;
window.requireAuth = requireAuth;
window.getCurrentUserData = getCurrentUserData;
