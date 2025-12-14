/**
 * 教练反馈 Tab - AI Coach Feedback
 */
import { ChatBubble } from '@/components/chat-bubble';
import { ScoreCircle } from '@/components/score-circle';
import { SensorCard } from '@/components/sensor-card';
import { StatusIndicator } from '@/components/status-indicator';
import { Colors } from '@/constants/theme';
import { useDrivingAnalysis } from '@/hooks/use-driving-analysis';
import { useMicrophone } from '@/hooks/use-microphone';
import { useWebSocket } from '@/hooks/use-websocket';
import { wsService } from '@/services/websocket-service';
import { useAPIStore } from '@/stores/api-store';
import { useSensorStore } from '@/stores/sensor-store';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function FeedbackScreen() {
    const { state: sensorState, dispatch: sensorDispatch } = useSensorStore();
    const { state: apiState, addMessage } = useAPIStore();
    const { sendTextMessage, connect, status } = useWebSocket();
    const { isRecording, toggleRecording, hasPermission } = useMicrophone();
    const { isAnalyzing, lastFeedback, requestScoring } = useDrivingAnalysis();
    const scrollViewRef = useRef<ScrollView>(null);

    const { stats, drivingData } = sensorState;
    const { messages } = apiState;

    useEffect(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
    }, [messages]);

    const sendSensorData = () => {
        const sensorText = `当前驾驶数据：
速度: ${drivingData.speed.toFixed(1)} km/h
加速度: ${drivingData.acceleration.toFixed(2)} m/s²
横向G值: ${drivingData.lateralG.toFixed(2)} G
急加速次数: ${stats.hardAccelCount}
急刹车次数: ${stats.hardBrakeCount}
急转弯次数: ${stats.hardTurnCount}
驾驶评分: ${stats.drivingScore}/100`;

        // Always use real WebSocket - check actual service state
        if (wsService.isConnected && wsService.isSessionActive) {
            const sent = sendTextMessage(sensorText);
            if (!sent) {
                addMessage('user', sensorText);
                addMessage('bot', '消息发送失败，请检查连接状态');
            }
        } else {
            // Try to reconnect if not connected
            addMessage('bot', '未连接到服务器，正在尝试重新连接...');
            connect();
        }
    };

    const handleRequestScoring = async () => {
        const result = await requestScoring(drivingData);
        if (result) {
            // Update score in sensor store
            sensorDispatch({ type: 'UPDATE_SCORE', score: result.score });
            addMessage('bot', `AI评分: ${result.score}分\n${result.feedback}\n\n建议:\n${result.suggestions.join('\n')}`);
        }
    };

    const getConnectionStatus = () => {
        if (wsService.isConnected && wsService.isSessionActive) {
            return { status: 'connected' as const, message: '已连接服务器，会话已启动' };
        } else if (status === 'connected') {
            return { status: 'connecting' as const, message: '已连接，等待会话启动...' };
        } else if (status === 'connecting') {
            return { status: 'connecting' as const, message: '正在连接服务器...' };
        }
        return { status: 'disconnected' as const, message: '未连接服务器' };
    };

    const connectionInfo = getConnectionStatus();

    return (
        <View style={styles.container}>
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>AI驾驶教练反馈</Text>
                    <Text style={styles.subtitle}>实时分析您的驾驶行为</Text>
                </View>

                {/* Driving Score */}
                <ScoreCircle score={stats.drivingScore} />

                {/* Event Statistics */}
                <View style={styles.statsGrid}>
                    <SensorCard
                        label="急加速事件"
                        value={stats.hardAccelCount}
                        unit="次"
                        status={stats.hardAccelCount > 0 ? 'alert' : 'normal'}
                    />
                    <SensorCard
                        label="急刹车事件"
                        value={stats.hardBrakeCount}
                        unit="次"
                        status={stats.hardBrakeCount > 0 ? 'alert' : 'normal'}
                    />
                    <SensorCard
                        label="急转弯事件"
                        value={stats.hardTurnCount}
                        unit="次"
                        status={stats.hardTurnCount > 0 ? 'alert' : 'normal'}
                    />
                    <SensorCard
                        label="超速事件"
                        value={stats.speedingCount}
                        unit="次"
                        status={stats.speedingCount > 0 ? 'alert' : 'normal'}
                    />
                </View>

                {/* Chat Area */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>AI教练对话</Text>
                    <View style={styles.chatArea}>
                        <ScrollView
                            ref={scrollViewRef}
                            style={styles.chatScroll}
                            showsVerticalScrollIndicator={false}
                        >
                            {messages.map((msg, index) => (
                                <ChatBubble key={index} role={msg.role} content={msg.content} />
                            ))}
                        </ScrollView>
                    </View>
                </View>

                {/* Connection Status */}
                <StatusIndicator
                    status={connectionInfo.status}
                    message={connectionInfo.message}
                />

                {/* Controls */}
                <View style={styles.controls}>
                    <TouchableOpacity
                        style={[styles.button, styles.primaryButton]}
                        onPress={sendSensorData}
                    >
                        <MaterialIcons name="send" size={20} color="#fff" />
                        <Text style={styles.buttonText}>发送传感器数据给AI</Text>
                    </TouchableOpacity>

                    {/* AI Scoring Button */}
                    <TouchableOpacity
                        style={[styles.button, styles.secondaryButton, isAnalyzing && styles.disabledButton]}
                        onPress={handleRequestScoring}
                        disabled={isAnalyzing}
                    >
                        <MaterialIcons name="assessment" size={20} color="#fff" />
                        <Text style={styles.buttonText}>
                            {isAnalyzing ? '正在评分...' : '请求AI评分'}
                        </Text>
                    </TouchableOpacity>

                    {/* Microphone Toggle Button */}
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
                            size={20}
                            color="#fff"
                        />
                        <Text style={styles.buttonText}>
                            {isRecording ? '关闭麦克风' : '开启麦克风'}
                        </Text>
                    </TouchableOpacity>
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
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginTop: 20,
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
    chatArea: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        padding: 16,
        height: 280,
    },
    chatScroll: {
        flex: 1,
    },
    controls: {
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
    },
    primaryButton: {
        backgroundColor: Colors.dark.primary,
    },
    secondaryButton: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    dangerButton: {
        backgroundColor: Colors.dark.danger,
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
