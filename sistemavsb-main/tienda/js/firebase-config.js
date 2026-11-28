const firebaseConfig = {
  apiKey: "AIzaSyBakQa9cYhWsaL1ozkpNS9K1CXRR2dYbI8",
  authDomain: "basededatos-b8f89.firebaseapp.com",
  databaseURL: "https://basededatos-b8f89-default-rtdb.firebaseio.com",
  projectId: "basededatos-b8f89",
  storageBucket: "basededatos-b8f89.firebasestorage.app",
  messagingSenderId: "1026805766467",
  appId: "1:1026805766467:web:16c5b1c8e8c4d42b4e37f6"
};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const db = firebase.database();