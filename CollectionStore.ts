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
    emoji: '🔶',
    name: 'Morning Amber',
  },
  afternoon: {
    primary: '#06b6d4',
    gradient: ['#22d3ee', '#06b6d4', '#0891b2'],
    emoji: '💎',
    name: 'Afternoon Crystal',
  },
  evening: {
    primary: '#a855f7',
    gradient: ['#c084fc', '#a855f7', '#9333ea'],
    emoji: '💜',
    name: 'Evening Amethyst',
  },
  night: {
    primary: '#6366f1',
    gradient: ['#818cf8', '#6366f1', '#4f46e5'],
    emoji: '🔮',
    name: 'Night Sapphire',
  },
};

