import { Colors, StatusColors } from '@/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface ScoreCircleProps {
    score: number;
    size?: number;
}

export function ScoreCircle({ score, size = 140 }: ScoreCircleProps) {
    // Determine color based on score
    const getColor = () => {
        if (score >= 80) return StatusColors.good;
        if (score >= 60) return StatusColors.warning;
        return StatusColors.alert;
    };

    const color = getColor();
    const innerSize = size * 0.75;
    const degrees = (score / 100) * 360;

    return (
        <View style={styles.container}>
            <View
                style={[
                    styles.circle,
                    {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        // Using border approach for gradient effect
                        borderWidth: size * 0.12,
                        borderColor: color,
                        opacity: 0.3,
                    },
                ]}
            />
            {/* Filled arc overlay */}
            <View
                style={[
                    styles.circleOverlay,
                    {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        borderWidth: size * 0.12,
                        borderTopColor: color,
                        borderRightColor: degrees > 90 ? color : 'transparent',
                        borderBottomColor: degrees > 180 ? color : 'transparent',
                        borderLeftColor: degrees > 270 ? color : 'transparent',
                    },
                ]}
            />
            <View
                style={[
                    styles.innerCircle,
                    {
                        width: innerSize,
                        height: innerSize,
                        borderRadius: innerSize / 2,
                    },
                ]}
            >
                <Text style={[styles.scoreText, { color }]}>{score}</Text>
            </View>
            <Text style={styles.label}>驾驶评分</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        padding: 20,
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    circle: {
        position: 'absolute',
        top: 20,
    },
    circleOverlay: {
        position: 'absolute',
        top: 20,
        transform: [{ rotate: '-90deg' }],
    },
    innerCircle: {
        backgroundColor: Colors.dark.backgroundGradientMiddle,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
    },
    scoreText: {
        fontSize: 42,
        fontWeight: '700',
        fontFamily: 'monospace',
    },
    label: {
        marginTop: 16,
        fontSize: 14,
        color: Colors.dark.textSecondary,
    },
});
