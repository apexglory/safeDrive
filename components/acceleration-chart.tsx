import { Colors, StatusColors } from '@/constants/theme';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface AccelerationChartProps {
    data: number[];
    hardAccelThreshold?: number;
    hardBrakeThreshold?: number;
}

export function AccelerationChart({
    data,
    hardAccelThreshold = 3.5,
    hardBrakeThreshold = -4.5,
}: AccelerationChartProps) {
    const maxBars = 20;
    const displayData = data.slice(-maxBars);
    const maxValue = Math.max(...displayData.map(Math.abs), 5);

    const getBarColor = (value: number) => {
        if (value > hardAccelThreshold || value < hardBrakeThreshold) {
            return StatusColors.alert;
        }
        if (Math.abs(value) > 2) {
            return StatusColors.warning;
        }
        return Colors.dark.accent;
    };

    return (
        <View style={styles.container}>
            <View style={styles.chart}>
                {Array.from({ length: maxBars }).map((_, index) => {
                    const value = displayData[index] ?? 0;
                    const height = (Math.abs(value) / maxValue) * 100;
                    const color = getBarColor(value);

                    return (
                        <View
                            key={index}
                            style={[
                                styles.bar,
                                {
                                    height: `${Math.max(height, 5)}%`,
                                    backgroundColor: color,
                                },
                            ]}
                        />
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        height: 160,
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        marginVertical: 12,
    },
    chart: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        paddingHorizontal: 4,
    },
    bar: {
        width: 10,
        borderRadius: 4,
        minHeight: 4,
    },
});
