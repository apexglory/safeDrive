/**
 * AI分析和日志 Tab - Logs and Analysis
 */
import { LogViewer } from '@/components/log-viewer';
import { Colors } from '@/constants/theme';
import { useAPIStore } from '@/stores/api-store';
import { useSensorStore } from '@/stores/sensor-store';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

export default function AnalysisScreen() {
    const { state: sensorState } = useSensorStore();
    const { state: apiState } = useAPIStore();

    const sensorLogs = sensorState.logs.length > 0
        ? sensorState.logs
        : [{ id: '0', timestamp: new Date(), message: '传感器系统已初始化，请启动传感器开始监测。', type: 'info' as const }];

    const apiLogs = apiState.logs.length > 0
        ? apiState.logs
        : [{ id: '0', timestamp: new Date(), message: 'API系统已初始化，请连接服务器。', type: 'info' as const }];

    return (
        <View style={styles.container}>
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>AI分析和日志</Text>
                    <Text style={styles.subtitle}>查看系统运行日志和分析记录</Text>
                </View>

                {/* Sensor Logs */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>📡 传感器日志</Text>
                    <LogViewer logs={sensorLogs} maxHeight={250} />
                </View>

                {/* API Logs */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>🔌 API日志</Text>
                    <LogViewer logs={apiLogs} maxHeight={250} />
                </View>

                {/* Statistics Summary */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>📊 统计摘要</Text>
                    <View style={styles.summaryCard}>
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>传感器日志总数</Text>
                            <Text style={styles.summaryValue}>{sensorState.logs.length}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>API日志总数</Text>
                            <Text style={styles.summaryValue}>{apiState.logs.length}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>对话消息数</Text>
                            <Text style={styles.summaryValue}>{apiState.messages.length}</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>加速度采样点</Text>
                            <Text style={styles.summaryValue}>{sensorState.accelerationHistory.length}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.bottomPadding} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.dark.background,
    },
    scrollView: {
        flex: 1,
        padding: 16,
    },
    header: {
        paddingTop: 50,
        paddingBottom: 20,
        alignItems: 'center',
    },
    title: {
        fontSize: 26,
        fontWeight: '700',
        color: Colors.dark.primary,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: Colors.dark.textSecondary,
    },
    section: {
        marginTop: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: Colors.dark.text,
        marginBottom: 12,
    },
    summaryCard: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
    },
    summaryLabel: {
        fontSize: 15,
        color: Colors.dark.textSecondary,
    },
    summaryValue: {
        fontSize: 18,
        fontWeight: '600',
        color: Colors.dark.accent,
        fontFamily: 'monospace',
    },
    divider: {
        height: 1,
        backgroundColor: Colors.dark.border,
    },
    bottomPadding: {
        height: 40,
    },
});
