import { Colors, StatusColors } from '@/constants/theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface SensorCardProps {
    label: string;
    value: string | number;
    unit: string;
    status?: 'normal' | 'warning' | 'alert';
}

export function SensorCard({ label, value, unit, status = 'normal' }: SensorCardProps) {
    const valueColor = status === 'alert'
        ? StatusColors.alert
        : status === 'warning'
            ? StatusColors.warning
            : StatusColors.accent;

    return (
        <View style={styles.card}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.valueContainer}>
                <Text style={[styles.value, { color: valueColor }]}>
                    {typeof value === 'number' ? value.toFixed(value % 1 === 0 ? 0 : 2) : value}
                </Text>
                <Text style={styles.unit}>{unit}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        alignItems: 'center',
        minWidth: '45%',
        marginBottom: 12,
    },
    label: {
        fontSize: 13,
        color: Colors.dark.textSecondary,
        marginBottom: 8,
    },
    valueContainer: {
        flexDirection: 'row',
        alignItems: 'baseline',
    },
    value: {
        fontSize: 28,
        fontWeight: '700',
        fontFamily: 'monospace',
    },
    unit: {
        fontSize: 14,
        color: Colors.dark.primary,
        marginLeft: 4,
    },
});
