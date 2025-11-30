import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIFICATION_SCHEDULED_KEY = 'jelly_notifications_scheduled';

// 通知の設定
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// 通知メッセージのバリエーション
const DEHYDRATION_MESSAGES = [
  { title: '💧 ぷるんが乾燥中...', body: 'お水をあげに来て！' },
  { title: '🥺 ぷるんが寂しがってる', body: '一緒に深呼吸しよう？' },
  { title: '😢 ぷるんがしぼんできた', body: 'タップして元気にしてあげて！' },
  { title: '🍮💧 カラカラ...', body: 'ぷるんに潤いを！' },
];

const REMINDER_MESSAGES = [
  { title: '🌬️ 深呼吸の時間', body: 'ぷるんと一緒にリラックスしよう' },
  { title: '✨ 今日も頑張ったね', body: '3回の呼吸で心を落ち着けよう' },
  { title: '🍮 ぷるんが待ってるよ', body: '30秒だけ、一緒に呼吸しない？' },
];

// 通知の許可をリクエスト
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      console.log('Notification permission not granted');
      return false;
    }
    
    // Android用のチャンネル設定
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('purun', {
        name: 'ぷるん通知',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#a855f7',
      });
    }
    
    return true;
  } catch (error) {
    console.log('Error requesting notification permission:', error);
    return false;
  }
}

// 乾燥通知をスケジュール（24時間後、48時間後）
export async function scheduleDehydrationNotifications(): Promise<void> {
  try {
    // 既存の通知をキャンセル
    await cancelAllNotifications();
    
    // 24時間後の通知
    const message24h = DEHYDRATION_MESSAGES[Math.floor(Math.random() * DEHYDRATION_MESSAGES.length)];
    await Notifications.scheduleNotificationAsync({
      content: {
        title: message24h.title,
        body: message24h.body,
        data: { type: 'dehydration' },
        sound: true,
      },
      trigger: {
        seconds: 24 * 60 * 60, // 24時間
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      },
    });

    // 48時間後の通知（より緊急）
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🆘 ぷるんがピンチ！',
        body: '今すぐ助けに来て...！',
        data: { type: 'critical_dehydration' },
        sound: true,
      },
      trigger: {
        seconds: 48 * 60 * 60, // 48時間
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      },
    });

    // 毎日のリマインダー（朝9時）
    await scheduleDailyReminder();

    await AsyncStorage.setItem(NOTIFICATION_SCHEDULED_KEY, new Date().toISOString());
    console.log('Notifications scheduled');
  } catch (error) {
    console.log('Error scheduling notifications:', error);
  }
}

// 毎日のリマインダー
async function scheduleDailyReminder(): Promise<void> {
  try {
    const message = REMINDER_MESSAGES[Math.floor(Math.random() * REMINDER_MESSAGES.length)];
    
    // 翌日の朝9時
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    
    await Notifications.scheduleNotificationAsync({
      content: {
        title: message.title,
        body: message.body,
        data: { type: 'daily_reminder' },
        sound: true,
      },
      trigger: {
        date: tomorrow,
        type: Notifications.SchedulableTriggerInputTypes.DATE,
      },
    });
  } catch (error) {
    console.log('Error scheduling daily reminder:', error);
  }
}

// 連続日数達成の通知
export async function sendStreakNotification(days: number): Promise<void> {
  try {
    let title = '';
    let body = '';
    
    if (days === 3) {
      title = '🔥 3日連続達成！';
      body = 'ぷるんがとっても喜んでるよ！';
    } else if (days === 7) {
      title = '🎉 1週間連続！すごい！';
      body = 'ぷるんがキラキラしてる✨';
    } else if (days === 30) {
      title = '🏆 1ヶ月達成！';
      body = 'あなたは呼吸マスター！';
    } else {
      return;
    }
    
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { type: 'streak' } },
      trigger: null, // 即座に送信
    });
  } catch (error) {
    console.log('Error sending streak notification:', error);
  }
}

// すべての通知をキャンセル
export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.log('Error canceling notifications:', error);
  }
}

// スケジュールされた通知を確認
export async function getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
  return await Notifications.getAllScheduledNotificationsAsync();
}

