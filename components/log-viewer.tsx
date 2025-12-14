import { Colors, StatusColors } from '@/constants/theme';
import { LogEntry } from '@/types/sensor';
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

interface LogViewerProps {
    logs: LogEntry[];
    maxHeight?: number;
}

export function LogViewer({ logs, maxHeight = 200 }: LogViewerProps) {
    const scrollViewRef = useRef<ScrollView>(null);

    useEffect(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
    }, [logs]);

    const getTypeColor = (type: LogEntry['type']) => {
        switch (type) {
            case 'success':
                return StatusColors.good;
            case 'warning':
                return StatusColors.warning;
            case 'error':
                return StatusColors.alert;
            default:
                return StatusColors.info;
        }
    };

    const formatTime = (date: Date) => {
        return date.toTimeString().split(' ')[0];
    };

    return (
        <View style={[styles.container, { maxHeight }]}>
            <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={true}>
                {logs.length === 0 ? (
                    <Text style={styles.emptyText}>暂无日志</Text>
                ) : (
                    logs.map((log,index) => (
                        <View key={index} style={styles.logEntry}>
                            <Text style={styles.time}>[{formatTime(log.timestamp)}]</Text>
                            <Text style={[styles.message, { color: getTypeColor(log.type) }]}>
                                {log.message}
                            </Text>
                        </View>
                    ))
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    emptyText: {
        color: Colors.dark.textSecondary,
        fontStyle: 'italic',
        textAlign: 'center',
        padding: 20,
    },
    logEntry: {
        flexDirection: 'row',
        marginBottom: 6,
        flexWrap: 'wrap',
    },
    time: {
        color: '#6a9955',
        fontFamily: 'monospace',
        fontSize: 13,
        marginRight: 8,
    },
    message: {
        fontFamily: 'monospace',
        fontSize: 13,
        flex: 1,
    },
});
