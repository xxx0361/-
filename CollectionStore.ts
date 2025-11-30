import AsyncStorage from '@react-native-async-storage/async-storage';

// 宝石コレクションの型
export interface GemItem {
  id: string;
  completedAt: string;       // ISO日時
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  breathCount: number;       // 呼吸回数
  duration: number;          // セッション時間（秒）
}

const COLLECTION_KEY = 'jelly_gem_collection';
const LAST_SESSION_KEY = 'jelly_last_session';
const PURUN_STATE_KEY = 'jelly_purun_state';

// ぷるんの状態
export interface PurunState {
  lastSessionAt: string;  // 最後のセッション日時
  hydration: number;      // 潤い度 0-100
  consecutiveDays: number; // 連続日数
}

// 最後のセッションを記録
export async function recordSession(): Promise<void> {
  try {
    const now = new Date().toISOString();
    await AsyncStorage.setItem(LAST_SESSION_KEY, now);
    
    // 潤い度を回復
    const state = await getPurunState();
    state.hydration = 100;
    state.lastSessionAt = now;
    
    // 連続日数を計算
    const lastDate = new Date(state.lastSessionAt);
    const today = new Date();
    const diffDays = Math.floor((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 1) {
      state.consecutiveDays++;
    } else {
      state.consecutiveDays = 1;
    }
    
    await AsyncStorage.setItem(PURUN_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.log('Error recording session:', error);
  }
}

// ぷるんの状態を取得
export async function getPurunState(): Promise<PurunState> {
  try {
    const json = await AsyncStorage.getItem(PURUN_STATE_KEY);
    if (json) {
      const state: PurunState = JSON.parse(json);
      
      // 時間経過による潤い度の減少を計算
      const lastSession = new Date(state.lastSessionAt);
      const now = new Date();
      const hoursAgo = (now.getTime() - lastSession.getTime()) / (1000 * 60 * 60);
      
      // 1時間ごとに2%減少、最低10%
      const hydrationLoss = Math.floor(hoursAgo * 2);
      state.hydration = Math.max(10, 100 - hydrationLoss);
      
      return state;
    }
    
    // 初回：元気な状態
    return {
      lastSessionAt: new Date().toISOString(),
      hydration: 100,
      consecutiveDays: 0,
    };
  } catch (error) {
    console.log('Error getting purun state:', error);
    return {
      lastSessionAt: new Date().toISOString(),
      hydration: 100,
      consecutiveDays: 0,
    };
  }
}

// 何日放置されているか
export async function getDaysAbandoned(): Promise<number> {
  try {
    const lastSession = await AsyncStorage.getItem(LAST_SESSION_KEY);
    if (!lastSession) return 0;
    
    const lastDate = new Date(lastSession);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays;
  } catch (error) {
    return 0;
  }
}

// コレクションを取得
export async function getCollection(): Promise<GemItem[]> {
  try {
    const json = await AsyncStorage.getItem(COLLECTION_KEY);
    if (json) {
      return JSON.parse(json);
    }
    return [];
  } catch (error) {
    console.log('Error loading collection:', error);
    return [];
  }
}

// 新しい宝石を追加
export async function addGem(gem: Omit<GemItem, 'id'>): Promise<GemItem> {
  try {
    const collection = await getCollection();
    const newGem: GemItem = {
      ...gem,
      id: `gem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
    collection.unshift(newGem); // 最新を先頭に
    await AsyncStorage.setItem(COLLECTION_KEY, JSON.stringify(collection));
    return newGem;
  } catch (error) {
    console.log('Error saving gem:', error);
    throw error;
  }
}

// コレクションをクリア（開発用）
export async function clearCollection(): Promise<void> {
  try {
    await AsyncStorage.removeItem(COLLECTION_KEY);
  } catch (error) {
    console.log('Error clearing collection:', error);
  }
}

// 統計情報を取得
export async function getStats(): Promise<{
  totalGems: number;
  totalBreaths: number;
  totalMinutes: number;
  streakDays: number;
}> {
  const collection = await getCollection();
  
  const totalGems = collection.length;
  const totalBreaths = collection.reduce((sum, gem) => sum + gem.breathCount, 0);
  const totalMinutes = Math.round(collection.reduce((sum, gem) => sum + gem.duration, 0) / 60);
  
  // 連続日数を計算
  const dates = collection.map(gem => 
    new Date(gem.completedAt).toDateString()
  );
  const uniqueDates = [...new Set(dates)];
  
  let streakDays = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const checkDate = new Date(today);
    checkDate.setDate(today.getDate() - i);
    if (uniqueDates.includes(checkDate.toDateString())) {
      streakDays++;
    } else if (i > 0) {
      break;
    }
  }
  
  return { totalGems, totalBreaths, totalMinutes, streakDays };
}

// 時間帯ごとの宝石の色
export const GEM_COLORS = {
  morning: {
    primary: '#f97316',
    gradient: ['#fbbf24', '#f97316', '#ea580c'],
    emoji: '🌟',
    name: 'Sunstone',
    effect: '光の粒子が増える',
  },
  afternoon: {
    primary: '#06b6d4',
    gradient: ['#22d3ee', '#06b6d4', '#0891b2'],
    emoji: '💎',
    name: 'Crystal',
    effect: '泡が浮かぶ',
  },
  evening: {
    primary: '#a855f7',
    gradient: ['#c084fc', '#a855f7', '#9333ea'],
    emoji: '💜',
    name: 'Amethyst',
    effect: 'オーロラが現れる',
  },
  night: {
    primary: '#6366f1',
    gradient: ['#818cf8', '#6366f1', '#4f46e5'],
    emoji: '🌙',
    name: 'Moonstone',
    effect: '星空が輝く',
  },
};

