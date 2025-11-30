import React, { useEffect, useState } from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withDelay,
  withSequence,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { getCollection, GemItem } from './CollectionStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface GemCounts {
  morning: number;   // サンストーン
  afternoon: number; // クリスタル
  evening: number;   // アメジスト
  night: number;     // ムーンストーン
}

interface HomeBackgroundProps {
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
}

export function HomeBackground({ timeOfDay }: HomeBackgroundProps) {
  const [gemCounts, setGemCounts] = useState<GemCounts>({
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  });

  // 宝石の数を読み込み
  useEffect(() => {
    loadGemCounts();
  }, []);

  const loadGemCounts = async () => {
    const collection = await getCollection();
    const counts: GemCounts = {
      morning: 0,
      afternoon: 0,
      evening: 0,
      night: 0,
    };
    collection.forEach((gem: GemItem) => {
      counts[gem.timeOfDay]++;
    });
    setGemCounts(counts);
  };

  // 合計宝石数
  const totalGems = gemCounts.morning + gemCounts.afternoon + gemCounts.evening + gemCounts.night;

  return (
    <View style={styles.container}>
      {/* ベース背景グラデーション */}
      <View style={[styles.gradient, getGradientStyle(timeOfDay, totalGems)]} />

      {/* サンストーン効果（朝の宝石）→ 光の粒子 */}
      {gemCounts.morning > 0 && (
        <SunstoneEffect count={gemCounts.morning} />
      )}

      {/* クリスタル効果（昼の宝石）→ 泡 */}
      {gemCounts.afternoon > 0 && (
        <CrystalEffect count={gemCounts.afternoon} />
      )}

      {/* アメジスト効果（夕の宝石）→ オーロラ */}
      {gemCounts.evening > 0 && (
        <AmethystEffect count={gemCounts.evening} />
      )}

      {/* ムーンストーン効果（夜の宝石）→ 星 */}
      {gemCounts.night > 0 && (
        <MoonstoneEffect count={gemCounts.night} />
      )}

      {/* 水槽の底（宝石が増えると装飾が追加） */}
      {totalGems > 0 && (
        <BottomDecoration totalGems={totalGems} />
      )}
    </View>
  );
}

// 背景グラデーションスタイル
function getGradientStyle(timeOfDay: string, totalGems: number) {
  // 宝石が増えるほど背景が豊かに
  const richness = Math.min(totalGems * 0.05, 0.3);
  
  const colors: Record<string, string> = {
    morning: `rgba(255, ${180 + totalGems * 2}, ${150 + totalGems * 3}, ${0.1 + richness})`,
    afternoon: `rgba(${100 + totalGems * 2}, ${200 + totalGems}, 255, ${0.1 + richness})`,
    evening: `rgba(${150 + totalGems * 2}, ${100 + totalGems}, ${180 + totalGems * 2}, ${0.1 + richness})`,
    night: `rgba(${50 + totalGems}, ${50 + totalGems}, ${100 + totalGems * 2}, ${0.1 + richness})`,
  };

  return {
    backgroundColor: colors[timeOfDay] || colors.night,
  };
}

// サンストーン効果：光の粒子
function SunstoneEffect({ count }: { count: number }) {
  const particles = Math.min(count * 3, 15);
  
  return (
    <>
      {Array.from({ length: particles }).map((_, i) => (
        <LightParticle key={`sun-${i}`} index={i} />
      ))}
    </>
  );
}

function LightParticle({ index }: { index: number }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(
      index * 200,
      withRepeat(
        withSequence(
          withTiming(0.8, { duration: 2000 }),
          withTiming(0.2, { duration: 2000 })
        ),
        -1,
        true
      )
    );
    translateY.value = withDelay(
      index * 200,
      withRepeat(
        withTiming(-30, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        -1,
        true
      )
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const left = (index * 47) % 90 + 5;
  const top = (index * 31) % 60 + 10;

  return (
    <Animated.View
      style={[
        styles.lightParticle,
        { left: `${left}%`, top: `${top}%` },
        style,
      ]}
    />
  );
}

// クリスタル効果：泡
function CrystalEffect({ count }: { count: number }) {
  const bubbles = Math.min(count * 2, 12);
  
  return (
    <>
      {Array.from({ length: bubbles }).map((_, i) => (
        <Bubble key={`bubble-${i}`} index={i} />
      ))}
    </>
  );
}

function Bubble({ index }: { index: number }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    translateY.value = withDelay(
      index * 500,
      withRepeat(
        withTiming(-SCREEN_HEIGHT, { duration: 8000 + index * 500, easing: Easing.linear }),
        -1
      )
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: interpolate(translateY.value, [0, -SCREEN_HEIGHT * 0.7, -SCREEN_HEIGHT], [0.6, 0.4, 0]),
  }));

  const left = (index * 23 + 10) % 85;
  const size = 8 + (index % 4) * 4;

  return (
    <Animated.View
      style={[
        styles.bubble,
        { left: `${left}%`, bottom: -20, width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    />
  );
}

// アメジスト効果：オーロラ
function AmethystEffect({ count }: { count: number }) {
  const intensity = Math.min(count * 0.1, 0.5);
  const waveY = useSharedValue(0);

  useEffect(() => {
    waveY.value = withRepeat(
      withTiming(20, { duration: 5000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: waveY.value }],
  }));

  return (
    <Animated.View style={[styles.aurora, { opacity: intensity }, style]}>
      <View style={[styles.auroraLayer, { backgroundColor: 'rgba(168, 85, 247, 0.2)' }]} />
      <View style={[styles.auroraLayer, { backgroundColor: 'rgba(236, 72, 153, 0.15)', top: 30 }]} />
      <View style={[styles.auroraLayer, { backgroundColor: 'rgba(59, 130, 246, 0.1)', top: 60 }]} />
    </Animated.View>
  );
}

// ムーンストーン効果：星
function MoonstoneEffect({ count }: { count: number }) {
  const stars = Math.min(count * 5, 30);
  
  return (
    <>
      {Array.from({ length: stars }).map((_, i) => (
        <Star key={`star-${i}`} index={i} />
      ))}
      {count >= 3 && <Moon />}
    </>
  );
}

function Star({ index }: { index: number }) {
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    opacity.value = withDelay(
      index * 100,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1000 + index * 50 }),
          withTiming(0.3, { duration: 1000 + index * 50 })
        ),
        -1,
        true
      )
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const left = (index * 17 + 5) % 95;
  const top = (index * 13 + 3) % 50;
  const size = 2 + (index % 3);

  return (
    <Animated.View
      style={[
        styles.star,
        { left: `${left}%`, top: `${top}%`, width: size, height: size },
        style,
      ]}
    />
  );
}

function Moon() {
  const glow = useSharedValue(0.5);

  useEffect(() => {
    glow.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 3000 }),
        withTiming(0.5, { duration: 3000 })
      ),
      -1,
      true
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    shadowOpacity: glow.value,
  }));

  return (
    <Animated.View style={[styles.moon, style]}>
      <View style={styles.moonInner} />
    </Animated.View>
  );
}

// 底の装飾
function BottomDecoration({ totalGems }: { totalGems: number }) {
  const decorationLevel = Math.min(Math.floor(totalGems / 5), 5);
  
  return (
    <View style={styles.bottomDecoration}>
      {/* 砂 */}
      <View style={[styles.sand, { height: 20 + decorationLevel * 5 }]} />
      
      {/* 小石 */}
      {decorationLevel >= 1 && (
        <View style={styles.pebbles}>
          {Array.from({ length: decorationLevel * 2 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.pebble,
                { left: `${(i * 20 + 5) % 90}%`, backgroundColor: getPebbleColor(i) },
              ]}
            />
          ))}
        </View>
      )}
      
      {/* 海藻 */}
      {decorationLevel >= 2 && (
        <Seaweed count={decorationLevel} />
      )}
    </View>
  );
}

function getPebbleColor(index: number) {
  const colors = ['#a855f7', '#06b6d4', '#f97316', '#6366f1', '#ec4899'];
  return colors[index % colors.length] + '60';
}

function Seaweed({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <SeaweedStrand key={i} index={i} />
      ))}
    </>
  );
}

function SeaweedStrand({ index }: { index: number }) {
  const sway = useSharedValue(0);

  useEffect(() => {
    sway.value = withRepeat(
      withSequence(
        withTiming(10, { duration: 2000 + index * 200, easing: Easing.inOut(Easing.sin) }),
        withTiming(-10, { duration: 2000 + index * 200, easing: Easing.inOut(Easing.sin) })
      ),
      -1
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sway.value}deg` }],
  }));

  const left = 10 + index * 25;

  return (
    <Animated.View style={[styles.seaweed, { left: `${left}%` }, style]}>
      <View style={styles.seaweedLeaf} />
      <View style={[styles.seaweedLeaf, { height: 30, left: -5 }]} />
      <View style={[styles.seaweedLeaf, { height: 25, left: 5 }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  gradient: {
    ...StyleSheet.absoluteFillObject,
  },
  lightParticle: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fbbf24',
    shadowColor: '#fbbf24',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  bubble: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  aurora: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  auroraLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 100,
    borderRadius: 50,
  },
  star: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 10,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 3,
  },
  moon: {
    position: 'absolute',
    top: 60,
    right: 40,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fef3c7',
    shadowColor: '#fef3c7',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 20,
  },
  moonInner: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 15,
    height: 15,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  bottomDecoration: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  sand: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(194, 178, 158, 0.3)',
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
  },
  pebbles: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    height: 20,
  },
  pebble: {
    position: 'absolute',
    width: 12,
    height: 8,
    borderRadius: 4,
    bottom: 0,
  },
  seaweed: {
    position: 'absolute',
    bottom: 20,
    width: 10,
    height: 50,
    transformOrigin: 'bottom',
  },
  seaweedLeaf: {
    position: 'absolute',
    bottom: 0,
    width: 8,
    height: 40,
    backgroundColor: 'rgba(34, 197, 94, 0.4)',
    borderRadius: 4,
  },
});

