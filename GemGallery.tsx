import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDelay,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { getCollection, getStats, GemItem, GEM_COLORS } from './CollectionStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface GemGalleryProps {
  visible: boolean;
  onClose: () => void;
  theme: {
    primary: string;
  };
}

export function GemGallery({ visible, onClose, theme }: GemGalleryProps) {
  const [gems, setGems] = useState<GemItem[]>([]);
  const [stats, setStats] = useState({
    totalGems: 0,
    totalBreaths: 0,
    totalMinutes: 0,
    streakDays: 0,
  });
  const shareCardRef = useRef<ViewShot>(null);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    const [gemData, statsData] = await Promise.all([
      getCollection(),
      getStats(),
    ]);
    setGems(gemData);
    setStats(statsData);
  };

  const handleShare = async () => {
    try {
      if (shareCardRef.current?.capture) {
        const uri = await shareCardRef.current.capture();
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'image/png',
            dialogTitle: 'Share your gem collection',
          });
        }
      }
    } catch (error) {
      console.log('Error sharing:', error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View 
          style={styles.container}
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(200)}
        >
          {/* ヘッダー */}
          <View style={styles.header}>
            <Text style={styles.title}>💎 Gem Collection</Text>
            <View style={styles.headerButtons}>
              <TouchableOpacity onPress={handleShare} style={styles.shareButton}>
                <Text style={styles.shareText}>📤</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Text style={styles.closeText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 統計 */}
          <View style={styles.statsContainer}>
            <StatBox value={stats.totalGems} label="Gems" emoji="💎" />
            <StatBox value={stats.totalBreaths} label="Breaths" emoji="🌬️" />
            <StatBox value={stats.totalMinutes} label="Minutes" emoji="⏱️" />
            <StatBox value={stats.streakDays} label="Streak" emoji="🔥" />
          </View>

          {/* 宝石グリッド */}
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {gems.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>🌱</Text>
                <Text style={styles.emptyTitle}>No gems yet</Text>
                <Text style={styles.emptyText}>
                  Complete a breathing session{'\n'}to collect your first gem!
                </Text>
              </View>
            ) : (
              <View style={styles.gemGrid}>
                {gems.map((gem, index) => (
                  <GemCard key={gem.id} gem={gem} index={index} />
                ))}
              </View>
            )}
          </ScrollView>
          
          {/* シェア用カード（非表示） */}
          <ViewShot
            ref={shareCardRef}
            options={{ format: 'png', quality: 1 }}
            style={styles.hiddenCard}
          >
            <View style={[styles.shareCard, { backgroundColor: theme.primary }]}>
              <Text style={styles.shareCardTitle}>💎 My Gem Collection</Text>
              <View style={styles.shareStatsRow}>
                <View style={styles.shareStatItem}>
                  <Text style={styles.shareStatValue}>{stats.totalGems}</Text>
                  <Text style={styles.shareStatLabel}>Gems</Text>
                </View>
                <View style={styles.shareStatItem}>
                  <Text style={styles.shareStatValue}>{stats.totalBreaths}</Text>
                  <Text style={styles.shareStatLabel}>Breaths</Text>
                </View>
                <View style={styles.shareStatItem}>
                  <Text style={styles.shareStatValue}>{stats.streakDays}</Text>
                  <Text style={styles.shareStatLabel}>Day Streak</Text>
                </View>
              </View>
              <View style={styles.shareGemRow}>
                {Object.values(GEM_COLORS).map((gem, i) => (
                  <Text key={i} style={styles.shareGemEmoji}>{gem.emoji}</Text>
                ))}
              </View>
              <Text style={styles.shareHashtag}>#JellyBreath 🍮</Text>
            </View>
          </ViewShot>
        </Animated.View>
      </View>
    </Modal>
  );
}

// 統計ボックス
function StatBox({ value, label, emoji }: { value: number; label: string; emoji: string }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statEmoji}>{emoji}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// 宝石カード
function GemCard({ gem, index }: { gem: GemItem; index: number }) {
  const gemColor = GEM_COLORS[gem.timeOfDay];
  const scale = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(
      index * 50,
      withSpring(1, { damping: 12, stiffness: 150 })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const date = new Date(gem.completedAt);
  const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;
  const timeStr = `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;

  return (
    <Animated.View style={[styles.gemCard, animatedStyle]}>
      <View style={[styles.gemInner, { backgroundColor: `${gemColor.primary}20` }]}>
        <Text style={styles.gemEmoji}>{gemColor.emoji}</Text>
        <Text style={[styles.gemName, { color: gemColor.primary }]}>{gemColor.name}</Text>
        <Text style={styles.gemDate}>{dateStr}</Text>
        <Text style={styles.gemTime}>{timeStr}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '85%',
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  shareButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareText: {
    fontSize: 18,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 18,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  statEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  statLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyEmoji: {
    fontSize: 60,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
    lineHeight: 22,
  },
  gemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 40,
  },
  gemCard: {
    width: (SCREEN_WIDTH - 32 - 24) / 3,
    aspectRatio: 1,
  },
  gemInner: {
    flex: 1,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  gemEmoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  gemName: {
    fontSize: 8,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 2,
  },
  gemDate: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  gemTime: {
    fontSize: 8,
    color: 'rgba(255, 255, 255, 0.4)',
  },
  // シェアカード
  hiddenCard: {
    position: 'absolute',
    left: -1000,
    top: -1000,
  },
  shareCard: {
    width: 350,
    height: 250,
    borderRadius: 24,
    padding: 24,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shareCardTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  shareStatsRow: {
    flexDirection: 'row',
    gap: 24,
  },
  shareStatItem: {
    alignItems: 'center',
  },
  shareStatValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#fff',
  },
  shareStatLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  shareGemRow: {
    flexDirection: 'row',
    gap: 12,
  },
  shareGemEmoji: {
    fontSize: 32,
  },
  shareHashtag: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});

