import React, { useRef } from 'react';
import { StyleSheet, View, Text, Animated, PanResponder, Dimensions } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function NativeJellyCard() {
  // アニメーション値
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // 3層の歪み用アニメーション値
  const layer1SkewX = useRef(new Animated.Value(0)).current;
  const layer1SkewY = useRef(new Animated.Value(0)).current;
  const layer2SkewX = useRef(new Animated.Value(0)).current;
  const layer2SkewY = useRef(new Animated.Value(0)).current;
  const layer3SkewX = useRef(new Animated.Value(0)).current;
  const layer3SkewY = useRef(new Animated.Value(0)).current;

  const rotation = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  // PanResponderの設定
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,

      onPanResponderGrant: () => {
        // タッチ開始時の現在値を設定
        translateX.setOffset(translateX._value);
        translateY.setOffset(translateY._value);
        translateX.setValue(0);
        translateY.setValue(0);
      },

      onPanResponderMove: (_, gesture) => {
        // 位置を更新
        translateX.setValue(gesture.dx);
        translateY.setValue(gesture.dy);

        // 速度に基づいて歪みを計算
        const velocityMagnitude = Math.sqrt(
          gesture.vx ** 2 + gesture.vy ** 2
        );

        // 回転：スワイプの方向に応じて
        const rotationValue = gesture.vx * 0.0001;
        rotation.setValue(rotationValue);

        // スケール：動いている時は少し縮む
        const scaleValue = 1 - Math.min(velocityMagnitude * 0.00002, 0.05);
        scale.setValue(scaleValue);

        // 各層に異なる歪みを適用
        const factor1 = 0.0004;
        const factor2 = 0.0006;
        const factor3 = 0.0008;

        layer1SkewX.setValue(-gesture.vy * factor1);
        layer1SkewY.setValue(gesture.vx * factor1);

        layer2SkewX.setValue(-gesture.vy * factor2);
        layer2SkewY.setValue(gesture.vx * factor2);

        layer3SkewX.setValue(-gesture.vy * factor3);
        layer3SkewY.setValue(gesture.vx * factor3);
      },

      onPanResponderRelease: (_, gesture) => {
        // オフセットをクリア
        translateX.flattenOffset();
        translateY.flattenOffset();

        // スプリングアニメーションで元に戻す
        const springConfig = {
          tension: 50,
          friction: 7,
          useNativeDriver: false,
        };

        // メインの位置
        Animated.spring(translateX, {
          toValue: 0,
          ...springConfig,
        }).start();

        Animated.spring(translateY, {
          toValue: 0,
          ...springConfig,
        }).start();

        // 回転とスケール
        Animated.spring(rotation, {
          toValue: 0,
          tension: 60,
          friction: 8,
          useNativeDriver: false,
        }).start();

        Animated.spring(scale, {
          toValue: 1,
          tension: 60,
          friction: 8,
          useNativeDriver: false,
        }).start();

        // 各層を異なるタイミングで元に戻す（ゼリー効果）
        Animated.spring(layer1SkewX, {
          toValue: 0,
          tension: 60,
          friction: 8,
          useNativeDriver: false,
        }).start();

        Animated.spring(layer1SkewY, {
          toValue: 0,
          tension: 60,
          friction: 8,
          useNativeDriver: false,
        }).start();

        Animated.spring(layer2SkewX, {
          toValue: 0,
          tension: 50,
          friction: 7,
          useNativeDriver: false,
        }).start();

        Animated.spring(layer2SkewY, {
          toValue: 0,
          tension: 50,
          friction: 7,
          useNativeDriver: false,
        }).start();

        Animated.spring(layer3SkewX, {
          toValue: 0,
          tension: 40,
          friction: 6,
          useNativeDriver: false,
        }).start();

        Animated.spring(layer3SkewY, {
          toValue: 0,
          tension: 40,
          friction: 6,
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  // スタイル計算
  const cardStyle = {
    transform: [
      { translateX },
      { translateY },
      {
        rotate: rotation.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
      { scale },
    ],
  };

  const layer1Style = {
    transform: [
      {
        skewX: layer1SkewX.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
      {
        skewY: layer1SkewY.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
    ],
  };

  const layer2Style = {
    transform: [
      {
        skewX: layer2SkewX.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
      {
        skewY: layer2SkewY.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
    ],
  };

  const layer3Style = {
    transform: [
      {
        skewX: layer3SkewX.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
      {
        skewY: layer3SkewY.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-1rad', '1rad'],
        }),
      },
    ],
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[styles.cardContainer, cardStyle]}
        {...panResponder.panHandlers}
      >
        {/* 3層構造でゼリーのような効果 */}
        <Animated.View style={[styles.layer, styles.layer3, layer3Style]}>
          <Animated.View style={[styles.layer, styles.layer2, layer2Style]}>
            <Animated.View style={[styles.layer, styles.layer1, layer1Style]}>
              <View style={styles.cardContent}>
                <Text style={styles.emoji}>🍮</Text>
                <Text style={styles.title}>Jelly Card</Text>
                <Text style={styles.subtitle}>Swipe me!</Text>
                <Text style={styles.info}>Built-in Animated API</Text>
              </View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  cardContainer: {
    width: 300,
    height: 400,
  },
  layer: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    borderRadius: 20,
  },
  layer1: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  layer2: {
    backgroundColor: 'transparent',
  },
  layer3: {
    backgroundColor: 'transparent',
  },
  cardContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 80,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 12,
  },
  info: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
});
