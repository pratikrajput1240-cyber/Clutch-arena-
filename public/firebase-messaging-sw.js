importScripts('https://www.gstatic.com/firebasejs/10.11.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.11.0/firebase-messaging-compat.js');

// This is a placeholder. The real config will be injected or hardcoded.
// Since we are in a dynamic environment, we'll try to fetch it or use the one from the app.
firebase.initializeApp({
  apiKey: "AIzaSyAegNjQ0V2ciVGnQzeEo0IwnIQQgOC5pJM",
  authDomain: "gen-lang-client-0955141385.firebaseapp.com",
  projectId: "gen-lang-client-0955141385",
  storageBucket: "gen-lang-client-0955141385.firebasestorage.app",
  messagingSenderId: "911557682051",
  appId: "1:911557682051:web:2c87edb59d671799924cb6"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo192.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
