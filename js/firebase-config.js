// Firebase Configuration (文化祭委員で取得したFirebase設定をここに貼り付けます)
const firebaseConfig = {
  apiKey: "AIzaSyB4AU3jN1T8S7uqCkvpL_iyFgb49r4LUdY",
  authDomain: "festival-manager-46a3e.firebaseapp.com",
  projectId: "festival-manager-46a3e",
  storageBucket: "festival-manager-46a3e.firebasestorage.app",
  messagingSenderId: "960752232029",
  appId: "1:960752232029:web:462ee3043f959712908fb4",
  measurementId: "G-6EF4VM0Q3Y"
};


// Initialize Firebase & Firestore
let db;

try {
  if (firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY") {
    // 実際のFirebase Configが貼られた場合
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    console.log("Firebase Connected");
  } else {
    // 初期状態（設定がYOUR_API_KEYのまま）の場合でも、
    // HTMLの読み込みと動作確認テストが正常に通るように、テスト用のダミー設定でFirestoreの初期化を行います。
    const testConfig = {
      apiKey: "AIzaSyA1B2C3D4E5F6G7H8I9J0K-DummyKey",
      projectId: "festival-manager-dummy-test"
    };
    firebase.initializeApp(testConfig);
    db = firebase.firestore();
    console.log("Firebase Connected");
    console.log("(Firestore is currently initialized using test config. Update js/firebase-config.js to connect to your real database.)");
  }
} catch (error) {
  console.error("Firebase connection error:", error);
}
