/**
 * 实时数据 Tab - Real-time sensor data display
 * Auto-starts sensors and WebSocket connection on mount
 */
import { AccelerationChart } from '@/components/acceleration-chart';
import { SensorCard } from '@/components/sensor-card';
import { StatusIndicator } from '@/components/status-indicator';
import { Colors } from '@/constants/theme';
import { useMicrophone } from '@/hooks/use-microphone';
import { useSensor } from '@/hooks/use-sensor';
import { useWebSocket } from '@/hooks/use-websocket';
import { wsService } from '@/services/websocket-service';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function RealtimeScreen() {
    const {
        isActive,
        drivingData,
        accelerationHistory,
        startSensors,
        stopSensors,
        resetData,
    } = useSensor();

    const {
        connect,
        disconnect,
        status: wsStatus,
    } = useWebSocket();

    const {
        isRecording,
        hasPermission,
        toggleRecording,
    } = useMicrophone();

    // Auto-start sensors and connect WebSocket on mount
    useEffect(() => {
        // Start sensors automatically
        if (!isActive) {
            startSensors();
        }

        // Connect WebSocket automatically
        if (wsStatus === 'disconnected') {
            connect();
        }
    }, []); // Run only once on mount

    const getSensorStatus = (value: number, threshold: number) => {
        const ratio = Math.abs(value) / threshold;
        if (ratio > 1) return 'alert';
        if (ratio > 0.7) return 'warning';
        return 'normal';
    };

    const getConnectionStatusText = () => {
        const isConnected = wsService.isConnected;
        if (isActive && isConnected) {
            return '传感器已激活，已连接服务器';
        } else if (isActive) {
            return '传感器已激活，正在连接服务器...';
        } else if (isConnected) {
            return '已连接服务器，传感器未激活';
        }
        return '传感器未激活，未连接服务器';
    };

    const getOverallStatus = () => {
        const isConnected = wsService.isConnected;
        if (isActive && isConnected) return 'connected';
        if (isActive || wsStatus === 'connecting') return 'connecting';
        return 'inactive';
    };

    return (
        <View style={styles.container}>
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>实时传感器数据</Text>
                    <Text style={styles.subtitle}>通过手机传感器监测驾驶行为</Text>
                </View>

                {/* Sensor Data Grid */}
                <View style={styles.sensorGrid}>
                    <SensorCard
                        label="当前速度"
                        value={drivingData.speed.toFixed(1)}
                        unit="km/h"
                        status={getSensorStatus(drivingData.speed, 80)}
                    />
                    <SensorCard
                        label="加速度"
                        value={drivingData.acceleration.toFixed(2)}
                        unit="m/s²"
                        status={getSensorStatus(drivingData.acceleration, 3.5)}
                    />
                    <SensorCard
                        label="横向G值"
                        value={drivingData.lateralG.toFixed(2)}
                        unit="G"
                        status={getSensorStatus(drivingData.lateralG, 0.35)}
                    />
                    <SensorCard
                        label="行驶距离"
                        value={drivingData.distance.toFixed(2)}
                        unit="km"
                    />
                    <SensorCard
                        label="最高速度"
                        value={drivingData.maxSpeed.toFixed(1)}
                        unit="km/h"
                    />
                    <SensorCard
                        label="最大加速度"
                        value={drivingData.maxAcceleration.toFixed(2)}
                        unit="m/s²"
                    />
                </View>

                {/* Acceleration Chart */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>加速度变化趋势</Text>
                    <AccelerationChart data={accelerationHistory} />
                </View>

                {/* Controls */}
                <View style={styles.controls}>
                    <TouchableOpacity
                        style={[styles.button, styles.primaryButton, isActive && styles.disabledButton]}
                        onPress={startSensors}
                        disabled={isActive}
                    >
                        <MaterialIcons name="play-circle-outline" size={22} color="#fff" />
                        <Text style={styles.buttonText}>启动传感器</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.button, styles.dangerButton, !isActive && styles.disabledButton]}
                        onPress={stopSensors}
                        disabled={!isActive}
                    >
                        <MaterialIcons name="stop" size={22} color="#fff" />
                        <Text style={styles.buttonText}>停止传感器</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.button, styles.secondaryButton]}
                        onPress={resetData}
                    >
                        <MaterialIcons name="refresh" size={22} color="#fff" />
                        <Text style={styles.buttonText}>重置数据</Text>
                    </TouchableOpacity>
                </View>

                {/* Microphone Control */}
                <View style={styles.controls}>
                    <TouchableOpacity
                        style={[
                            styles.button,
                            isRecording ? styles.dangerButton : styles.micButton,
                            !hasPermission && styles.disabledButton
                        ]}
                        onPress={toggleRecording}
                        disabled={!hasPermission}
                    >
                        <MaterialIcons
                            name={isRecording ? "mic-off" : "mic"}
                            size={24}
                            color="#fff"
                        />
                        <Text style={styles.buttonText}>
                            {isRecording ? '关闭麦克风' : '开启麦克风'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Status Indicator */}
                <StatusIndicator
                    status={getOverallStatus()}
                    message={getConnectionStatusText()}
                />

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
    sensorGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginTop: 16,
    },
    section: {
        marginTop: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: Colors.dark.text,
        marginBottom: 12,
    },
    controls: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginTop: 20,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        paddingHorizontal: 20,
        borderRadius: 12,
        flex: 1,
        minWidth: '45%',
    },
    primaryButton: {
        backgroundColor: Colors.dark.primary,
    },
    dangerButton: {
        backgroundColor: Colors.dark.danger,
    },
    secondaryButton: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    micButton: {
        backgroundColor: '#4CAF50',
    },
    disabledButton: {
        opacity: 0.5,
    },
    buttonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
        marginLeft: 8,
    },
    bottomPadding: {
        height: 40,
    },
});
