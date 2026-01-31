// Firebase Configuration
// This file configures Firebase using the compat SDK (v10.7.1)

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB4RhbaBKQ21mINTg18FWKpU8v3_cCM0ec",
  authDomain: "hostel-management-4d2ad.firebaseapp.com",
  databaseURL: "https://hostel-management-4d2ad-default-rtdb.firebaseio.com",
  projectId: "hostel-management-4d2ad",
  storageBucket: "hostel-management-4d2ad.firebasestorage.app",
  messagingSenderId: "907157777827",
  appId: "1:907157777827:web:f664e1d4dca06cd28c7e16"
};

// Initialize Firebase (using compat SDK)
firebase.initializeApp(firebaseConfig);

// Get references to Firebase services
const auth = firebase.auth();
const database = firebase.database();

// Export for use in other files
window.firebaseAuth = auth;
window.firebaseDB = database;

console.log('✅ Firebase initialized successfully!');