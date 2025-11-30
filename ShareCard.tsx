import React, { useRef, forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { GEM_COLORS } from './CollectionStore';

interface ShareCardProps {
  stats: {
    totalGems: number;
    totalBreaths: number;
    totalMinutes: number;
    streakDays: number;
  };
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  latestGemCount?: number;
}

export interface ShareCardRef {
  capture: () => Promise<void>;
}

export const ShareCard = forwardRef<ShareCardRef, ShareCardProps>(
  ({ stats, timeOfDay, latestGemCount = 1 }, ref) => {
    const viewShotRef = useRef<ViewShot>(null);
    const gemColor = GEM_COLORS[timeOfDay];

    const captureAndShare = async () => {
      try {
        if (viewShotRef.current?.capture) {
          const uri = await viewShotRef.current.capture();
          
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(uri, {
              mimeType: 'image/png',
              dialogTitle: 'Share your breathing journey',
            });
          }
        }
      } catch (error) {
        console.log('Error sharing:', error);
      }
    };

    useImperativeHandle(ref, () => ({
      capture: captureAndShare,
    }));

    const today = new Date();
    const dateStr = `${today.getFullYear()}.${(today.getMonth() + 1).toString().padStart(2, '0')}.${today.getDate().toString().padStart(2, '0')}`;

    return (
      <ViewShot
        ref={viewShotRef}
        options={{ format: 'png', quality: 1 }}
        style={styles.hidden}
      >
        <View style={[styles.card, { backgroundColor: gemColor.gradient[1] }]}>
          {/* 背景装飾 */}
          <View style={styles.bgPattern}>
            {Array.from({ length: 20 }).map((_, i) => (
              <Text key={i} style={[styles.bgEmoji, { opacity: 0.1 }]}>
                {gemColor.emoji}
              </Text>
            ))}
          </View>

          {/* メインコンテンツ */}
          <View style={styles.content}>
            {/* ヘッダー */}
            <View style={styles.header}>
              <Text style={styles.appName}>🍮 Jelly Breath</Text>
              <Text style={styles.date}>{dateStr}</Text>
            </View>

            {/* メインメッセージ */}
            <View style={styles.main}>
              <Text style={styles.gemEmoji}>{gemColor.emoji}</Text>
              <Text style={styles.title}>
                +{latestGemCount} Gem{latestGemCount > 1 ? 's' : ''}!
              </Text>
              <Text style={styles.subtitle}>{gemColor.name}</Text>
            </View>

            {/* 統計 */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.totalGems}</Text>
                <Text style={styles.statLabel}>Gems</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.totalBreaths}</Text>
                <Text style={styles.statLabel}>Breaths</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{stats.streakDays}</Text>
                <Text style={styles.statLabel}>Day Streak</Text>
              </View>
            </View>

            {/* フッター */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Take a breath with me 🌬️</Text>
              <Text style={styles.hashtag}>#JellyBreath</Text>
            </View>
          </View>
        </View>
      </ViewShot>
    );
  }
);

// シンプルなシェアカード（完了時用）
export const SimpleShareCard = forwardRef<ShareCardRef, { 
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
  breathCount: number;
}>(({ timeOfDay, breathCount }, ref) => {
  const viewShotRef = useRef<ViewShot>(null);
  const gemColor = GEM_COLORS[timeOfDay];

  const captureAndShare = async () => {
    try {
      if (viewShotRef.current?.capture) {
        const uri = await viewShotRef.current.capture();
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Share your breathing moment',
          });
        }
      }
    } catch (error) {
      console.log('Error sharing:', error);
    }
  };

  useImperativeHandle(ref, () => ({
    capture: captureAndShare,
  }));

  const now = new Date();
  const timeStr = `${now.getHours()}:${now.getMinutes().toString().padStart(2, '0')}`;

  return (
    <ViewShot
      ref={viewShotRef}
      options={{ format: 'png', quality: 1 }}
      style={styles.hidden}
    >
      <View style={[styles.simpleCard, { backgroundColor: gemColor.gradient[1] }]}>
        <View style={styles.simpleContent}>
          <Text style={styles.simpleEmoji}>🍮</Text>
          <Text style={styles.simpleTitle}>Just breathed</Text>
          <View style={styles.breathBadge}>
            <Text style={styles.breathCount}>{breathCount}</Text>
            <Text style={styles.breathLabel}>breaths</Text>
          </View>
          <View style={styles.gemBadge}>
            <Text style={styles.gemBadgeEmoji}>{gemColor.emoji}</Text>
            <Text style={styles.gemBadgeName}>{gemColor.name}</Text>
          </View>
          <Text style={styles.simpleTime}>{timeStr}</Text>
          <Text style={styles.simpleHashtag}>#JellyBreath</Text>
        </View>
      </View>
    </ViewShot>
  );
});

const styles = StyleSheet.create({
  hidden: {
    position: 'absolute',
    left: -1000,
    top: -1000,
  },
  card: {
    width: 350,
    height: 450,
    borderRadius: 24,
    overflow: 'hidden',
  },
  bgPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    padding: 20,
  },
  bgEmoji: {
    fontSize: 40,
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appName: {
    fontSize: 16,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  date: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  main: {
    alignItems: 'center',
  },
  gemEmoji: {
    fontSize: 80,
    marginBottom: 12,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    padding: 16,
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 2,
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
  },
  hashtag: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  // シンプルカード用
  simpleCard: {
    width: 300,
    height: 400,
    borderRadius: 24,
  },
  simpleContent: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simpleEmoji: {
    fontSize: 60,
    marginBottom: 16,
  },
  simpleTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 20,
  },
  breathBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 16,
  },
  breathCount: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
  },
  breathLabel: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  gemBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  gemBadgeEmoji: {
    fontSize: 24,
  },
  gemBadgeName: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },
  simpleTime: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 8,
  },
  simpleHashtag: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});

