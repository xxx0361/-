import React, { useEffect, useRef, useCallback, useState } from 'react';
import { StyleSheet, View, Dimensions, Text, TouchableOpacity, Modal, ScrollView } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDecay,
  withSequence,
  withTiming,
  withRepeat,
  withDelay,
  interpolateColor,
  interpolate,
  runOnJS,
  Easing,
  SharedValue,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import {
  generatePurunSound,
  generateInhaleSound,
  generateExhaleSound,
  generateSoftBell,
} from './SoundGenerator';
import { addGem, getStats, getPurunState, recordSession, PurunState } from './CollectionStore';
import { GemGallery } from './GemGallery';
import { ShareCard, ShareCardRef } from './ShareCard';
import { HomeBackground } from './HomeBackground';
import { 
  requestNotificationPermission, 
  scheduleDehydrationNotifications,
  sendStreakNotification,
} from './NotificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// 時間帯に応じた色テーマ
type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

interface ColorTheme {
  primary: string;
  secondary: string;
  glow: string;
  background: string[];
  cardBg: string;
  emoji: string;
  label: string;
}

const TIME_THEMES: Record<TimeOfDay, ColorTheme> = {
  // 朝 (5-11時): 暖かいオレンジ〜ピンク
  morning: {
    primary: '#f97316',      // オレンジ
    secondary: '#fb923c',
    glow: 'rgba(249, 115, 22, 0.4)',
    background: ['#1a0a00', '#2d1810', '#1a0f0a'],
    cardBg: 'rgba(255, 250, 245, 0.95)',
    emoji: '🌅',
    label: 'Good Morning',
  },
  // 昼 (11-17時): 明るいブルー〜シアン
  afternoon: {
    primary: '#06b6d4',      // シアン
    secondary: '#22d3ee',
    glow: 'rgba(6, 182, 212, 0.4)',
    background: ['#001a1a', '#0a2020', '#001515'],
    cardBg: 'rgba(245, 255, 255, 0.95)',
    emoji: '☀️',
    label: 'Good Afternoon',
  },
  // 夕方 (17-20時): パープル〜オレンジ
  evening: {
    primary: '#a855f7',      // パープル
    secondary: '#f97316',
    glow: 'rgba(168, 85, 247, 0.4)',
    background: ['#1a0a1a', '#201020', '#150a15'],
    cardBg: 'rgba(255, 248, 255, 0.95)',
    emoji: '🌆',
    label: 'Good Evening',
  },
  // 夜 (20-5時): ディープブルー〜紫
  night: {
    primary: '#6366f1',      // インディゴ
    secondary: '#8b5cf6',
    glow: 'rgba(99, 102, 241, 0.4)',
    background: ['#0a0a1a', '#10102a', '#050515'],
    cardBg: 'rgba(248, 248, 255, 0.95)',
    emoji: '🌙',
    label: 'Good Night',
  },
};

// 現在の時間帯を取得
function getTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

// 呼吸プリセット
const BREATH_PRESETS = {
  relax: { 
    name: 'リラックス', 
    emoji: '😌',
    inhale: 4, hold: 4, exhale: 6,
    description: '4-4-6',
  },
  sleep: { 
    name: '睡眠', 
    emoji: '😴',
    inhale: 4, hold: 7, exhale: 8,
    description: '4-7-8',
  },
  focus: { 
    name: '集中', 
    emoji: '🎯',
    inhale: 4, hold: 4, exhale: 4,
    description: '4-4-4',
  },
  energy: { 
    name: 'エネルギー', 
    emoji: '⚡',
    inhale: 2, hold: 0, exhale: 2,
    description: '2-0-2',
  },
  custom: {
    name: 'カスタム',
    emoji: '⚙️',
    inhale: 4, hold: 4, exhale: 4,
    description: 'お好みで',
  },
};

type PresetKey = keyof typeof BREATH_PRESETS;

// 複数の層を使ってゼリーのような動きを実現
const LAYERS = [
  { damping: 20, stiffness: 200, mass: 0.8 },
  { damping: 15, stiffness: 150, mass: 1.0 },
  { damping: 10, stiffness: 100, mass: 1.2 },
];

export default function AdvancedJellyCard() {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  // 各層の変形値
  const layer1SkewX = useSharedValue(0);
  const layer1SkewY = useSharedValue(0);
  const layer2SkewX = useSharedValue(0);
  const layer2SkewY = useSharedValue(0);
  const layer3SkewX = useSharedValue(0);
  const layer3SkewY = useSharedValue(0);

  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);
  
  // 発光エフェクト用
  const glowIntensity = useSharedValue(0);
  const colorShift = useSharedValue(0);
  const isPressed = useSharedValue(0);

  // 呼吸アニメーション用
  // 0 = 縮んだ状態, 1 = 膨らんだ状態
  const breathProgress = useSharedValue(0);
  const breathPhase = useSharedValue(0); // 0=吸う, 1=止める, 2=吐く

  // 3呼吸モード用の状態
  const [mode, setMode] = useState<'infinite' | 'count'>('count'); // デフォルトはカウントモード
  const [currentBreath, setCurrentBreath] = useState(0); // 現在の呼吸回数
  const [isCompleted, setIsCompleted] = useState(false); // 完了したか
  const [isActive, setIsActive] = useState(false); // セッション中か
  
  // 設定
  const [showSettings, setShowSettings] = useState(false);
  const [preset, setPreset] = useState<PresetKey>('relax');
  const [breathCount, setBreathCount] = useState(3); // 呼吸回数
  const [customInhale, setCustomInhale] = useState(4);
  const [customHold, setCustomHold] = useState(4);
  const [customExhale, setCustomExhale] = useState(6);
  
  // 現在の呼吸設定を取得
  const currentBreathConfig = preset === 'custom' 
    ? { inhale: customInhale, hold: customHold, exhale: customExhale }
    : BREATH_PRESETS[preset];
  
  // 時間帯テーマ
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(getTimeOfDay());
  const theme = TIME_THEMES[timeOfDay];
  
  // 完了アニメーション用
  const celebrationScale = useSharedValue(0);
  const celebrationOpacity = useSharedValue(0);
  
  // ギャラリー表示
  const [showGallery, setShowGallery] = useState(false);
  
  // セッション開始時間
  const sessionStartRef = useRef<Date | null>(null);
  
  // シェアカード
  const shareCardRef = useRef<ShareCardRef>(null);
  const [shareStats, setShareStats] = useState({
    totalGems: 0,
    totalBreaths: 0,
    totalMinutes: 0,
    streakDays: 0,
  });

  // ぷるんの状態（放置ペナルティ）
  const [purunState, setPurunState] = useState<PurunState>({
    lastSessionAt: new Date().toISOString(),
    hydration: 100,
    consecutiveDays: 0,
  });
  const [isDehydrated, setIsDehydrated] = useState(false); // 乾燥状態
  const [isReviving, setIsReviving] = useState(false); // 復活中
  const reviveScale = useSharedValue(1);
  const reviveOpacity = useSharedValue(1);
  
  // 時間帯を定期的にチェック（1分ごと）
  useEffect(() => {
    const checkTime = () => {
      const newTimeOfDay = getTimeOfDay();
      if (newTimeOfDay !== timeOfDay) {
        setTimeOfDay(newTimeOfDay);
      }
    };
    
    const interval = setInterval(checkTime, 60000); // 1分ごと
    return () => clearInterval(interval);
  }, [timeOfDay]);

  // ぷるんの状態を読み込み & 通知セットアップ
  useEffect(() => {
    const initialize = async () => {
      // ぷるんの状態を読み込み
      const state = await getPurunState();
      setPurunState(state);
      
      // 潤い度が50%以下なら乾燥状態
      if (state.hydration < 50) {
        setIsDehydrated(true);
        reviveScale.value = 0.85;
        reviveOpacity.value = 0.6;
      }
      
      // 通知の許可をリクエスト
      await requestNotificationPermission();
    };
    initialize();
  }, []);

  // 音声プレイヤー
  const soundsRef = useRef<{
    purun: Audio.Sound | null;
    inhale: Audio.Sound | null;
    exhale: Audio.Sound | null;
    bell: Audio.Sound | null;
  }>({
    purun: null,
    inhale: null,
    exhale: null,
    bell: null,
  });

  // 音声を初期化
  useEffect(() => {
    const initSounds = async () => {
      try {
        // オーディオモードを設定
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        // 合成音を生成してロード
        const { sound: purunSound } = await Audio.Sound.createAsync(
          { uri: generatePurunSound() },
          { shouldPlay: false }
        );
        soundsRef.current.purun = purunSound;

        const { sound: inhaleSound } = await Audio.Sound.createAsync(
          { uri: generateInhaleSound() },
          { shouldPlay: false }
        );
        soundsRef.current.inhale = inhaleSound;

        const { sound: exhaleSound } = await Audio.Sound.createAsync(
          { uri: generateExhaleSound() },
          { shouldPlay: false }
        );
        soundsRef.current.exhale = exhaleSound;

        const { sound: bellSound } = await Audio.Sound.createAsync(
          { uri: generateSoftBell(528) }, // 528Hz = ソルフェジオ周波数
          { shouldPlay: false }
        );
        soundsRef.current.bell = bellSound;

        console.log('Sounds loaded successfully');
      } catch (error) {
        console.log('Sound init error:', error);
      }
    };

    initSounds();

    return () => {
      Object.values(soundsRef.current).forEach(sound => {
        if (sound) sound.unloadAsync();
      });
    };
  }, []);

  // 音を再生する関数
  const playSound = useCallback(async (type: 'purun' | 'inhale' | 'exhale' | 'bell') => {
    try {
      const sound = soundsRef.current[type];
      if (sound) {
        await sound.setPositionAsync(0);
        await sound.playAsync();
      }
    } catch (error) {
      console.log('Play sound error:', error);
    }
  }, []);

  // 呼吸サイクルを実行
  const runBreathCycle = useCallback((breathNumber: number) => {
    const inhale = currentBreathConfig.inhale * 1000;
    const hold = currentBreathConfig.hold * 1000;
    const exhale = currentBreathConfig.exhale * 1000;
    const totalDuration = inhale + hold + exhale;

    // 吸う: 0 → 1
    breathPhase.value = 0;
    breathProgress.value = withTiming(1, {
      duration: inhale,
      easing: Easing.inOut(Easing.sin),
    });
    playSound('inhale');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // 止める
    setTimeout(() => {
      breathPhase.value = 1;
      playSound('bell');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, inhale);

    // 吐く: 1 → 0
    setTimeout(() => {
      breathPhase.value = 2;
      breathProgress.value = withTiming(0, {
        duration: exhale,
        easing: Easing.inOut(Easing.sin),
      });
      playSound('exhale');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, inhale + hold);

    // サイクル完了後
    setTimeout(() => {
      if (mode === 'count') {
        const nextBreath = breathNumber + 1;
        if (nextBreath >= breathCount) {
          // 完了！
          triggerCelebration();
        } else {
          // 次の呼吸へ
          setCurrentBreath(nextBreath);
          runBreathCycle(nextBreath);
        }
      } else {
        // 無限モード
        runBreathCycle(0);
      }
    }, totalDuration);
  }, [mode, breathCount, currentBreathConfig, playSound, breathPhase, breathProgress]);

  // お祝いアニメーション + 宝石保存
  const triggerCelebration = useCallback(async () => {
    setIsCompleted(true);
    setIsActive(false);
    
    // 宝石を保存
    const sessionEnd = new Date();
    const duration = sessionStartRef.current 
      ? Math.round((sessionEnd.getTime() - sessionStartRef.current.getTime()) / 1000)
      : 30;
    
    try {
      await addGem({
        completedAt: sessionEnd.toISOString(),
        timeOfDay: timeOfDay,
        breathCount: breathCount,
        duration: duration,
      });
      // シェア用の統計を更新
      const stats = await getStats();
      setShareStats(stats);
      // 背景を更新
      setBgKey(prev => prev + 1);
      // セッションを記録（潤い度回復）
      await recordSession();
      const newState = await getPurunState();
      setPurunState(newState);
      
      // 次回の乾燥通知をスケジュール
      await scheduleDehydrationNotifications();
      
      // 連続日数達成の通知
      if (newState.consecutiveDays === 3 || newState.consecutiveDays === 7 || newState.consecutiveDays === 30) {
        await sendStreakNotification(newState.consecutiveDays);
      }
      
      console.log('Gem saved!');
    } catch (error) {
      console.log('Error saving gem:', error);
    }
    
    // お祝いのアニメーション
    celebrationScale.value = withSequence(
      withTiming(1.2, { duration: 300 }),
      withSpring(1, { damping: 10, stiffness: 100 })
    );
    celebrationOpacity.value = withTiming(1, { duration: 300 });
    
    // 振動パターン
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 100);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 200);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 300);
    
    // ぷるん音
    playSound('purun');
  }, [celebrationScale, celebrationOpacity, playSound, timeOfDay]);

  // セッション開始
  const startSession = useCallback(async () => {
    // 乾燥状態からの復活演出
    if (isDehydrated) {
      setIsReviving(true);
      
      // パンッ！と復活
      reviveScale.value = withSequence(
        withTiming(1.3, { duration: 200 }),
        withSpring(1, { damping: 8, stiffness: 150 })
      );
      reviveOpacity.value = withTiming(1, { duration: 300 });
      
      // 振動
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSound('purun');
      
      // 状態更新
      setIsDehydrated(false);
      await recordSession();
      const newState = await getPurunState();
      setPurunState(newState);
      
      // 少し待ってから開始
      setTimeout(() => {
        setIsReviving(false);
        startBreathingSession();
      }, 800);
    } else {
      startBreathingSession();
    }
  }, [isDehydrated, playSound, reviveScale, reviveOpacity]);

  // 呼吸セッション開始
  const startBreathingSession = useCallback(() => {
    setIsActive(true);
    setIsCompleted(false);
    setCurrentBreath(0);
    celebrationOpacity.value = 0;
    sessionStartRef.current = new Date();
    
    setTimeout(() => {
      runBreathCycle(0);
    }, 500);
  }, [runBreathCycle, celebrationOpacity]);

  // リセット
  const resetSession = useCallback(() => {
    setIsActive(false);
    setIsCompleted(false);
    setCurrentBreath(0);
    breathProgress.value = 0;
    celebrationOpacity.value = 0;
  }, [breathProgress, celebrationOpacity]);

  // 自動開始（初回のみ）
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!isActive && !isCompleted) {
        startSession();
      }
    }, 1500);
    return () => clearTimeout(timeout);
  }, []);

  // ぷるん音を再生（合成音）
  const playJellySound = useCallback(async () => {
    try {
      await playSound('purun');
    } catch (error) {
      console.log('Sound error:', error);
    }
  }, [playSound]);

  // 触った時の振動
  const triggerTouchHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  // 動いている時の軽い振動
  const triggerMoveHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // 離した時の振動 + ぷるん音
  const triggerReleaseHaptic = async () => {
    // 連続した振動でぷるん感を演出
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 50);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 100);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 150);
    
    playJellySound();
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
      isPressed.value = withTiming(1, { duration: 100 });
      glowIntensity.value = withTiming(1, { duration: 200 });
      
      // 触った瞬間の振動
      runOnJS(triggerTouchHaptic)();
    })
    .onUpdate((event) => {
      translateX.value = startX.value + event.translationX;
      translateY.value = startY.value + event.translationY;

      const velocityMagnitude = Math.sqrt(
        event.velocityX ** 2 + event.velocityY ** 2
      );

      rotation.value = event.velocityX * 0.0001;
      scale.value = 1 - Math.min(velocityMagnitude * 0.00002, 0.05);
      
      // 速度に応じて色をシフト
      colorShift.value = Math.min(velocityMagnitude * 0.0005, 1);

      const factor1 = 0.0004;
      const factor2 = 0.0006;
      const factor3 = 0.0008;

      layer1SkewX.value = -event.velocityY * factor1;
      layer1SkewY.value = event.velocityX * factor1;
      layer2SkewX.value = -event.velocityY * factor2;
      layer2SkewY.value = event.velocityX * factor2;
      layer3SkewX.value = -event.velocityY * factor3;
      layer3SkewY.value = event.velocityX * factor3;

      // 動いている時の軽い振動（速度が高い時のみ）
      if (velocityMagnitude > 1000) {
        runOnJS(triggerMoveHaptic)();
      }
    })
    .onEnd((event) => {
      isPressed.value = withTiming(0, { duration: 300 });
      
      // 発光を波打たせる（ぷるん効果）
      glowIntensity.value = withSequence(
        withTiming(1.5, { duration: 100 }),
        withSpring(0, { damping: 8, stiffness: 100 })
      );
      
      colorShift.value = withSpring(0, { damping: 15, stiffness: 100 });

      const shouldDecay = Math.abs(event.velocityX) > 500 || Math.abs(event.velocityY) > 500;

      if (shouldDecay) {
        translateX.value = withDecay({
          velocity: event.velocityX,
          clamp: [-SCREEN_WIDTH / 2, SCREEN_WIDTH / 2],
          deceleration: 0.997,
        }, () => {
          translateX.value = withSpring(0, { damping: 15, stiffness: 150 });
        });

        translateY.value = withDecay({
          velocity: event.velocityY,
          clamp: [-400, 400],
          deceleration: 0.997,
        }, () => {
          translateY.value = withSpring(0, { damping: 15, stiffness: 150 });
        });
      } else {
        translateX.value = withSpring(0, {
          damping: 15,
          stiffness: 150,
          velocity: event.velocityX * 0.001,
        });
        translateY.value = withSpring(0, {
          damping: 15,
          stiffness: 150,
          velocity: event.velocityY * 0.001,
        });
      }

      rotation.value = withSpring(0, LAYERS[0]);
      scale.value = withSpring(1, LAYERS[0]);

      layer1SkewX.value = withSpring(0, LAYERS[0]);
      layer1SkewY.value = withSpring(0, LAYERS[0]);
      layer2SkewX.value = withSpring(0, LAYERS[1]);
      layer2SkewY.value = withSpring(0, LAYERS[1]);
      layer3SkewX.value = withSpring(0, LAYERS[2]);
      layer3SkewY.value = withSpring(0, LAYERS[2]);

      // 離した時の振動
      runOnJS(triggerReleaseHaptic)();
    });

  // メインカードのスタイル（呼吸アニメーション込み）
  const cardStyle = useAnimatedStyle(() => {
    // 呼吸による膨張（吸う=膨らむ、吐く=縮む）
    // 横に膨らむ（最大12%）
    const breathScaleX = interpolate(breathProgress.value, [0, 1], [0.92, 1.04]);
    // 縦にも膨らむ（最大15%）- ゼリーらしく縦に伸びる
    const breathScaleY = interpolate(breathProgress.value, [0, 1], [0.88, 1.03]);
    
    // ドラッグ中のスケールと合成
    const finalScaleX = scale.value * breathScaleX;
    const finalScaleY = scale.value * breathScaleY;
    
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotation.value}rad` },
        { scaleX: finalScaleX },
        { scaleY: finalScaleY },
      ],
    };
  });

  // 発光グロー効果（呼吸で明滅 + 時間帯テーマ）
  const glowStyle = useAnimatedStyle(() => {
    // 呼吸に合わせてグローも変化
    const breathGlow = interpolate(breathProgress.value, [0, 1], [0.3, 0.7]);
    
    return {
      shadowColor: theme.glow,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: breathGlow + glowIntensity.value * 0.5,
      shadowRadius: 20 + breathProgress.value * 15 + glowIntensity.value * 30,
    };
  });

  // 各層のスタイル（時間帯テーマ適用）
  const layer1Style = useAnimatedStyle(() => {
    return {
      backgroundColor: theme.cardBg,
      transform: [
        { skewX: `${layer1SkewX.value}rad` },
        { skewY: `${layer1SkewY.value}rad` },
      ],
    };
  });

  const layer2Style = useAnimatedStyle(() => {
    return {
      opacity: 0.3 + glowIntensity.value * 0.3,
      transform: [
        { skewX: `${layer2SkewX.value}rad` },
        { skewY: `${layer2SkewY.value}rad` },
      ],
    };
  });

  const layer3Style = useAnimatedStyle(() => {
    return {
      opacity: 0.2 + glowIntensity.value * 0.4,
      transform: [
        { skewX: `${layer3SkewX.value}rad` },
        { skewY: `${layer3SkewY.value}rad` },
      ],
    };
  });

  // 光沢ハイライト
  const highlightStyle = useAnimatedStyle(() => {
    return {
      opacity: 0.6 + isPressed.value * 0.2,
    };
  });

  // 背景を更新するためのキー（宝石取得時に再レンダリング）
  const [bgKey, setBgKey] = useState(0);

  return (
    <View style={[styles.container, { backgroundColor: theme.background[0] }]}>
      {/* ぷるんの住処（背景） */}
      <HomeBackground key={bgKey} timeOfDay={timeOfDay} />
      
      {/* ミニマルなトップバー */}
      <View style={styles.topBar}>
        <TouchableOpacity 
          style={styles.topButton}
          onPress={() => setShowSettings(true)}
        >
          <Text style={styles.topButtonText}>⚙️</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.topButton}
          onPress={() => setShowGallery(true)}
        >
          <Text style={styles.topButtonText}>💎</Text>
        </TouchableOpacity>
      </View>
      
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.cardContainer, cardStyle, glowStyle]}>
          {/* 外側のグロー層 */}
          <Animated.View style={[styles.layer, { backgroundColor: theme.glow, transform: [{ scale: 1.05 }] }, layer3Style]} />
          
          {/* 中間のグロー層 */}
          <Animated.View style={[styles.layer, { backgroundColor: `${theme.secondary}33`, transform: [{ scale: 1.02 }] }, layer2Style]} />
          
          {/* メインカード */}
          <Animated.View style={[styles.layer, styles.mainCard, { shadowColor: theme.primary }, layer1Style]}>
            {/* 光沢ハイライト */}
            <Animated.View style={[styles.highlight, highlightStyle]} />
            
            {/* テーマカラーの縁取り */}
            <View style={[styles.rainbowBorder, { borderColor: `${theme.primary}80` }]} />
            
            <TouchableOpacity 
              style={styles.cardContent}
              onPress={() => {
                if (!isActive && !isCompleted) {
                  startSession();
                }
              }}
              activeOpacity={0.9}
            >
              {/* かわいいゼリーの顔 */}
              <JellyFace 
                breathProgress={breathProgress} 
                breathPhase={breathPhase}
                theme={theme}
                isActive={isActive}
                isCompleted={isCompleted}
                isDehydrated={isDehydrated}
                isReviving={isReviving}
                hydration={purunState.hydration}
              />
              
              {isCompleted && (
                <CelebrationView 
                  onRestart={startSession} 
                  onViewGems={() => setShowGallery(true)}
                  onShare={() => shareCardRef.current?.capture()}
                  celebrationOpacity={celebrationOpacity} 
                  theme={theme} 
                />
              )}
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      
      {/* 進捗表示（アクティブ時のみ） */}
      {mode === 'count' && isActive && (
        <View style={styles.progressBar}>
          {Array.from({ length: breathCount }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                { backgroundColor: i <= currentBreath ? theme.primary : 'rgba(255,255,255,0.2)' },
              ]}
            />
          ))}
        </View>
      )}
      
      {/* 宝石ギャラリー */}
      <GemGallery 
        visible={showGallery} 
        onClose={() => setShowGallery(false)}
        theme={theme}
      />
      
      {/* シェアカード（非表示だがキャプチャ用） */}
      <ShareCard 
        ref={shareCardRef}
        stats={shareStats}
        timeOfDay={timeOfDay}
        latestGemCount={1}
      />
      
      {/* 設定モーダル */}
      <SettingsModal
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        preset={preset}
        setPreset={setPreset}
        breathCount={breathCount}
        setBreathCount={setBreathCount}
        customInhale={customInhale}
        setCustomInhale={setCustomInhale}
        customHold={customHold}
        setCustomHold={setCustomHold}
        customExhale={customExhale}
        setCustomExhale={setCustomExhale}
        theme={theme}
      />
    </View>
  );
}

// 設定モーダル
function SettingsModal({
  visible,
  onClose,
  preset,
  setPreset,
  breathCount,
  setBreathCount,
  customInhale,
  setCustomInhale,
  customHold,
  setCustomHold,
  customExhale,
  setCustomExhale,
  theme,
}: {
  visible: boolean;
  onClose: () => void;
  preset: PresetKey;
  setPreset: (p: PresetKey) => void;
  breathCount: number;
  setBreathCount: (n: number) => void;
  customInhale: number;
  setCustomInhale: (n: number) => void;
  customHold: number;
  setCustomHold: (n: number) => void;
  customExhale: number;
  setCustomExhale: (n: number) => void;
  theme: ColorTheme;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={settingsStyles.overlay}>
        <View style={settingsStyles.container}>
          {/* ヘッダー */}
          <View style={settingsStyles.header}>
            <Text style={settingsStyles.title}>⚙️ 設定</Text>
            <TouchableOpacity onPress={onClose} style={settingsStyles.closeBtn}>
              <Text style={settingsStyles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={settingsStyles.scroll} showsVerticalScrollIndicator={false}>
            {/* 呼吸回数 */}
            <View style={settingsStyles.section}>
              <Text style={settingsStyles.sectionTitle}>🔢 呼吸回数</Text>
              <View style={settingsStyles.countRow}>
                {[1, 3, 5, 10].map((n) => (
                  <TouchableOpacity
                    key={n}
                    style={[
                      settingsStyles.countBtn,
                      breathCount === n && { backgroundColor: theme.primary },
                    ]}
                    onPress={() => setBreathCount(n)}
                  >
                    <Text style={[
                      settingsStyles.countText,
                      breathCount === n && { color: '#fff' },
                    ]}>
                      {n}回
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* プリセット */}
            <View style={settingsStyles.section}>
              <Text style={settingsStyles.sectionTitle}>🎯 呼吸パターン</Text>
              <View style={settingsStyles.presetGrid}>
                {(Object.keys(BREATH_PRESETS) as PresetKey[]).map((key) => {
                  const p = BREATH_PRESETS[key];
                  const isActive = preset === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        settingsStyles.presetBtn,
                        isActive && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                      onPress={() => setPreset(key)}
                    >
                      <Text style={settingsStyles.presetEmoji}>{p.emoji}</Text>
                      <Text style={[settingsStyles.presetName, isActive && { color: '#fff' }]}>
                        {p.name}
                      </Text>
                      <Text style={[settingsStyles.presetDesc, isActive && { color: 'rgba(255,255,255,0.7)' }]}>
                        {p.description}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* カスタム設定 */}
            {preset === 'custom' && (
              <View style={settingsStyles.section}>
                <Text style={settingsStyles.sectionTitle}>⏱️ カスタム秒数</Text>
                <View style={settingsStyles.customRow}>
                  <NumberInput label="吸う" value={customInhale} onChange={setCustomInhale} theme={theme} />
                  <NumberInput label="止める" value={customHold} onChange={setCustomHold} theme={theme} />
                  <NumberInput label="吐く" value={customExhale} onChange={setCustomExhale} theme={theme} />
                </View>
              </View>
            )}

            {/* 現在の設定表示 */}
            <View style={settingsStyles.summary}>
              <Text style={settingsStyles.summaryTitle}>📋 現在の設定</Text>
              <Text style={settingsStyles.summaryText}>
                {breathCount}回 × ({preset === 'custom' 
                  ? `${customInhale}-${customHold}-${customExhale}` 
                  : BREATH_PRESETS[preset].description}秒)
              </Text>
              <Text style={settingsStyles.summaryTotal}>
                ≈ {Math.round(breathCount * (
                  preset === 'custom' 
                    ? customInhale + customHold + customExhale 
                    : BREATH_PRESETS[preset].inhale + BREATH_PRESETS[preset].hold + BREATH_PRESETS[preset].exhale
                ))}秒
              </Text>
            </View>
          </ScrollView>

          {/* 完了ボタン */}
          <TouchableOpacity 
            style={[settingsStyles.doneBtn, { backgroundColor: theme.primary }]}
            onPress={onClose}
          >
            <Text style={settingsStyles.doneBtnText}>OK 👍</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// 数値入力
function NumberInput({ 
  label, 
  value, 
  onChange, 
  theme 
}: { 
  label: string; 
  value: number; 
  onChange: (n: number) => void;
  theme: ColorTheme;
}) {
  return (
    <View style={settingsStyles.numberInput}>
      <Text style={settingsStyles.numberLabel}>{label}</Text>
      <View style={settingsStyles.numberRow}>
        <TouchableOpacity 
          style={settingsStyles.numberBtn}
          onPress={() => onChange(Math.max(0, value - 1))}
        >
          <Text style={settingsStyles.numberBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={[settingsStyles.numberValue, { color: theme.primary }]}>{value}</Text>
        <TouchableOpacity 
          style={settingsStyles.numberBtn}
          onPress={() => onChange(Math.min(30, value + 1))}
        >
          <Text style={settingsStyles.numberBtnText}>+</Text>
        </TouchableOpacity>
      </View>
      <Text style={settingsStyles.numberUnit}>秒</Text>
    </View>
  );
}

const settingsStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 16,
  },
  scroll: {
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 12,
  },
  countRow: {
    flexDirection: 'row',
    gap: 12,
  },
  countBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  countText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  presetBtn: {
    width: '47%',
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  presetEmoji: {
    fontSize: 28,
    marginBottom: 8,
  },
  presetName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  presetDesc: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
  customRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  numberInput: {
    alignItems: 'center',
    flex: 1,
  },
  numberLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 8,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  numberBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  numberBtnText: {
    fontSize: 20,
    color: '#fff',
  },
  numberValue: {
    fontSize: 24,
    fontWeight: '800',
    minWidth: 30,
    textAlign: 'center',
  },
  numberUnit: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 4,
  },
  summary: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  summaryTotal: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
  doneBtn: {
    marginHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
});

// かわいいゼリーの顔
function JellyFace({ breathProgress, theme, isActive, isCompleted, isDehydrated, isReviving, hydration, breathPhase }: { 
  breathProgress: SharedValue<number>; 
  theme: ColorTheme;
  isActive: boolean;
  isCompleted: boolean;
  isDehydrated: boolean;
  isReviving: boolean;
  hydration: number;
  breathPhase: SharedValue<number>; // 0=吸う, 1=止める, 2=吐く
}) {
  // 起きる演出用
  const wakeUpScale = useSharedValue(1);
  const surpriseY = useSharedValue(0);

  // isActiveが変わったら起きる演出
  React.useEffect(() => {
    if (isActive) {
      // 驚いてジャンプ！
      surpriseY.value = withSequence(
        withTiming(-20, { duration: 150 }),
        withSpring(0, { damping: 8, stiffness: 200 })
      );
      // 少し膨らむ
      wakeUpScale.value = withSequence(
        withTiming(1.1, { duration: 100 }),
        withSpring(1, { damping: 12 })
      );
    }
  }, [isActive]);

  // 驚きジャンプ
  const jumpStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateY: surpriseY.value },
        { scale: wakeUpScale.value },
      ],
    };
  });

  // 乾燥状態の見た目
  const dehydratedStyle = useAnimatedStyle(() => {
    if (isDehydrated && !isReviving) {
      return {
        opacity: 0.6,
        transform: [{ scale: 0.9 }],
      };
    }
    if (isReviving) {
      return {
        opacity: 1,
        transform: [{ scale: 1.1 }],
      };
    }
    return {
      opacity: 1,
      transform: [{ scale: 1 }],
    };
  });

  // オノマトペのアニメーション
  const onomatopoeiaStyle = useAnimatedStyle(() => {
    const opacity = interpolate(breathProgress.value, [0, 0.3, 0.7, 1], [0, 1, 1, 0]);
    const scale = interpolate(breathProgress.value, [0, 0.5, 1], [0.8, 1.1, 0.9]);
    return {
      opacity: isActive ? opacity : 0,
      transform: [{ scale }],
    };
  });

  // 現在の表情を決定
  const getExpression = () => {
    if (isDehydrated && !isReviving) return { emoji: '😢', text: '' };
    if (isReviving) return { emoji: '😲', text: '!' };
    if (isCompleted) return { emoji: '😌', text: '♪' };
    if (!isActive) return { emoji: '😪', text: 'zZ...' };
    
    // 呼吸中の表情
    const phase = breathPhase.value;
    if (phase === 0) return { emoji: '😮', text: '' }; // 吸う
    if (phase === 1) return { emoji: '😌', text: '' }; // 止める
    return { emoji: '☺️', text: '' }; // 吐く
  };

  // 現在のオノマトペを決定
  const getOnomatopoeia = () => {
    const phase = breathPhase.value;
    if (phase === 0) return 'Suuuu...';
    if (phase === 1) return '...';
    return 'Haaaa...';
  };

  return (
    <Animated.View style={[jellyFaceStyles.container, jumpStyle, dehydratedStyle]}>
      {/* オノマトペ */}
      {isActive && (
        <Animated.Text style={[jellyFaceStyles.onomatopoeia, { color: theme.primary }, onomatopoeiaStyle]}>
          {getOnomatopoeia()}
        </Animated.Text>
      )}
      
      {/* 絵文字の顔 */}
      <ExpressionFace 
        isActive={isActive}
        isCompleted={isCompleted}
        isDehydrated={isDehydrated}
        isReviving={isReviving}
        breathPhase={breathPhase}
        breathProgress={breathProgress}
        theme={theme}
      />

      {/* 名前 */}
      <Text style={[
        jellyFaceStyles.name, 
        { color: isDehydrated ? '#9ca3af' : theme.primary }
      ]}>
        ぷるん
      </Text>
      
      {/* 状態メッセージ */}
      {isDehydrated && !isReviving && (
        <View style={jellyFaceStyles.dehydratedMessage}>
          <Text style={jellyFaceStyles.dehydratedEmoji}>💧</Text>
          <Text style={jellyFaceStyles.dehydratedText}>
            乾いちゃった...
          </Text>
          <Text style={jellyFaceStyles.tapToRevive}>
            タップして潤してね
          </Text>
        </View>
      )}
      
      {isReviving && (
        <Text style={jellyFaceStyles.revivingText}>
          ✨ ぷるん！ ✨
        </Text>
      )}
      
      {!isActive && !isCompleted && !isDehydrated && (
        <Text style={jellyFaceStyles.tapHint}>tap to wake up</Text>
      )}
      
      {/* 潤いバー（乾燥時のみ表示） */}
      {isDehydrated && (
        <View style={jellyFaceStyles.hydrationBar}>
          <View style={[
            jellyFaceStyles.hydrationFill, 
            { width: `${hydration}%`, backgroundColor: hydration < 30 ? '#ef4444' : '#3b82f6' }
          ]} />
        </View>
      )}
    </Animated.View>
  );
}

// 絵文字表情コンポーネント
function ExpressionFace({
  isActive,
  isCompleted,
  isDehydrated,
  isReviving,
  breathPhase,
  breathProgress,
  theme,
}: {
  isActive: boolean;
  isCompleted: boolean;
  isDehydrated: boolean;
  isReviving: boolean;
  breathPhase: SharedValue<number>;
  breathProgress: SharedValue<number>;
  theme: ColorTheme;
}) {
  // 表情アニメーション
  const faceScale = useAnimatedStyle(() => {
    const scale = interpolate(breathProgress.value, [0, 0.5, 1], [1, 1.15, 1.05]);
    return {
      transform: [{ scale: isActive ? scale : 1 }],
    };
  });

  // 表情を決定
  const getEmoji = () => {
    if (isDehydrated && !isReviving) return '😢';
    if (isReviving) return '😲';
    if (isCompleted) return '😌';
    if (!isActive) return '😪';
    return '😮'; // デフォルト（吸う時）
  };

  return (
    <Animated.View style={[expressionStyles.container, faceScale]}>
      <Text style={expressionStyles.emoji}>{getEmoji()}</Text>
      
      {/* 寝てる時のzzz */}
      {!isActive && !isCompleted && !isDehydrated && (
        <Text style={expressionStyles.sleepText}>zZ...</Text>
      )}
    </Animated.View>
  );
}

const expressionStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 80,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 8,
  },
  sleepText: {
    position: 'absolute',
    top: -10,
    right: -30,
    fontSize: 20,
    color: 'rgba(255, 255, 255, 0.6)',
  },
});

const jellyFaceStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 16,
  },
  onomatopoeia: {
    fontSize: 24,
    fontWeight: '300',
    fontStyle: 'italic',
    letterSpacing: 2,
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  name: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 12,
  },
  tapHint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
  },
  dehydratedMessage: {
    alignItems: 'center',
    marginTop: 8,
  },
  dehydratedEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  dehydratedText: {
    fontSize: 14,
    color: '#9ca3af',
    fontWeight: '600',
  },
  tapToRevive: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  revivingText: {
    fontSize: 18,
    color: '#22c55e',
    fontWeight: '800',
    marginTop: 8,
  },
  hydrationBar: {
    width: 80,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
    marginTop: 8,
    overflow: 'hidden',
  },
  hydrationFill: {
    height: '100%',
    borderRadius: 3,
  },
});

// 進捗ドット表示
function ProgressDots({ current, total, theme }: { current: number; total: number; theme: ColorTheme }) {
  return (
    <View style={progressStyles.container}>
      <Text style={progressStyles.label}>呼吸</Text>
      <View style={progressStyles.dots}>
        {Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            style={[
              progressStyles.dot,
              { borderColor: `${theme.primary}50` },
              i < current && { backgroundColor: theme.primary, borderColor: theme.primary },
              i === current && { 
                backgroundColor: `${theme.primary}80`, 
                borderColor: theme.primary,
                transform: [{ scale: 1.2 }],
              },
            ]}
          />
        ))}
      </View>
      <Text style={progressStyles.count}>{current + 1} / {total}</Text>
    </View>
  );
}

const progressStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 12,
  },
  label: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 8,
  },
  dots: {
    flexDirection: 'row',
    gap: 12,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
  },
  count: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
    fontWeight: '600',
  },
});

// 完了お祝い画面
function CelebrationView({ 
  onRestart, 
  onViewGems,
  onShare,
  celebrationOpacity,
  theme,
}: { 
  onRestart: () => void;
  onViewGems: () => void;
  onShare: () => void;
  celebrationOpacity: SharedValue<number>;
  theme: ColorTheme;
}) {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: celebrationOpacity.value,
    transform: [{ scale: 0.9 + celebrationOpacity.value * 0.1 }],
  }));

  return (
    <Animated.View style={[celebrationStyles.container, animatedStyle]}>
      <Text style={celebrationStyles.emoji}>🎉</Text>
      <Text style={celebrationStyles.title}>お疲れさま！</Text>
      <Text style={celebrationStyles.message}>💎 +1 Gem collected!</Text>
      <Text style={celebrationStyles.subMessage}>心が少し落ち着きましたか？</Text>
      
      <View style={celebrationStyles.buttons}>
        <TouchableOpacity 
          style={[celebrationStyles.button, { backgroundColor: theme.primary, shadowColor: theme.primary }]} 
          onPress={onRestart}
        >
          <Text style={celebrationStyles.buttonText}>もう一度 🔄</Text>
        </TouchableOpacity>
        
        <View style={celebrationStyles.buttonRow}>
          <TouchableOpacity 
            style={[celebrationStyles.secondaryButton, { borderColor: theme.primary }]} 
            onPress={onViewGems}
          >
            <Text style={[celebrationStyles.secondaryButtonText, { color: theme.primary }]}>💎 Collection</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[celebrationStyles.secondaryButton, { borderColor: theme.primary }]} 
            onPress={onShare}
          >
            <Text style={[celebrationStyles.secondaryButtonText, { color: theme.primary }]}>📤 Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

const celebrationStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emoji: {
    fontSize: 50,
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  message: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 4,
  },
  subMessage: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 20,
  },
  buttons: {
    gap: 12,
    alignItems: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

// 呼吸フェーズ表示コンポーネント
function BreathIndicator({ breathPhase, breathProgress }: { 
  breathPhase: SharedValue<number>;
  breathProgress: SharedValue<number>;
}) {
  // 呼吸インジケーターのアニメーション
  const indicatorStyle = useAnimatedStyle(() => {
    const size = interpolate(breathProgress.value, [0, 1], [50, 80]);
    const opacity = interpolate(breathProgress.value, [0, 0.5, 1], [0.3, 0.6, 0.9]);
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      opacity: opacity,
    };
  });

  // 内側のリング
  const innerRingStyle = useAnimatedStyle(() => {
    const size = interpolate(breathProgress.value, [0, 1], [30, 55]);
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
    };
  });

  // テキストのアニメーション
  const textStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(breathProgress.value, [0, 0.5, 1], [0.6, 0.9, 1]),
      transform: [{ scale: interpolate(breathProgress.value, [0, 1], [0.95, 1.05]) }],
    };
  });

  return (
    <View style={breathStyles.container}>
      <View style={breathStyles.indicatorContainer}>
        <Animated.View style={[breathStyles.outerRing, indicatorStyle]} />
        <Animated.View style={[breathStyles.innerRing, innerRingStyle]} />
        <Animated.Text style={[breathStyles.breathEmoji, textStyle]}>
          🌬️
        </Animated.Text>
      </View>
      <View style={breathStyles.phases}>
        <View style={breathStyles.phaseItem}>
          <Text style={breathStyles.phaseEmoji}>😮‍💨</Text>
          <Text style={breathStyles.phaseText}>吸う</Text>
        </View>
        <View style={breathStyles.phaseItem}>
          <Text style={breathStyles.phaseEmoji}>😌</Text>
          <Text style={breathStyles.phaseText}>止める</Text>
        </View>
        <View style={breathStyles.phaseItem}>
          <Text style={breathStyles.phaseEmoji}>😮</Text>
          <Text style={breathStyles.phaseText}>吐く</Text>
        </View>
      </View>
    </View>
  );
}

const breathStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginTop: 12,
  },
  indicatorContainer: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  outerRing: {
    position: 'absolute',
    backgroundColor: 'rgba(168, 85, 247, 0.3)',
  },
  innerRing: {
    position: 'absolute',
    backgroundColor: 'rgba(168, 85, 247, 0.5)',
  },
  breathEmoji: {
    fontSize: 28,
  },
  phases: {
    flexDirection: 'row',
    gap: 16,
  },
  phaseItem: {
    alignItems: 'center',
    gap: 2,
  },
  phaseEmoji: {
    fontSize: 16,
  },
  phaseText: {
    fontSize: 10,
    color: '#9ca3af',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBar: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topButtonText: {
    fontSize: 20,
  },
  cardContainer: {
    width: 280,
    height: 340,
  },
  layer: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    borderRadius: 60, // もっと丸く！
  },
  glowLayer: {
    backgroundColor: 'rgba(168, 85, 247, 0.3)',
    transform: [{ scale: 1.05 }],
  },
  middleGlow: {
    backgroundColor: 'rgba(236, 72, 153, 0.2)',
    transform: [{ scale: 1.02 }],
  },
  mainCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    overflow: 'hidden',
    // iOS shadow
    shadowColor: '#a855f7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    // Android elevation
    elevation: 20,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
    borderTopLeftRadius: 60,
    borderTopRightRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    // 光沢感
    borderTopWidth: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  rainbowBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: 'rgba(168, 85, 247, 0.3)',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emoji: {
    fontSize: 80,
    marginBottom: 16,
    textShadowColor: 'rgba(168, 85, 247, 0.5)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1a1a2e',
    marginBottom: 8,
    textShadowColor: 'rgba(168, 85, 247, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
  progressBar: {
    position: 'absolute',
    bottom: 80,
    flexDirection: 'row',
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
