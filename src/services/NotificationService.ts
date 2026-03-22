import { getToken, onMessage } from 'firebase/messaging';
import { messaging } from '../firebase';

export const requestNotificationPermission = async (userId: string, token: string) => {
  if (!messaging) return;

  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      const fcmToken = await getToken(messaging, {
        vapidKey: 'BOfO-X-TODO-YOUR-VAPID-KEY' // I'll need to ask the user for this or use a default if possible
      });

      if (fcmToken) {
        console.log('FCM Token:', fcmToken);
        // Send token to backend
        await fetch('/api/notifications/fcm-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ userId, fcmToken })
        });
      }
    }
  } catch (error) {
    console.error('Notification permission error:', error);
  }
};

export const onMessageListener = () =>
  new Promise((resolve) => {
    if (!messaging) return;
    onMessage(messaging, (payload) => {
      console.log('Foreground message received:', payload);
      resolve(payload);
    });
  });
