/**
 * 接口配置 Tab - API Configuration
 */
import { StatusIndicator } from '@/components/status-indicator';
import { Colors } from '@/constants/theme';
import { useAPIStore } from '@/stores/api-store';
import { RESOURCE_OPTIONS } from '@/types/api';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function ConfigScreen() {
    const { state, dispatch, addLog } = useAPIStore();
    const { config, status } = state;

    const [showToken, setShowToken] = useState(false);

    const updateConfig = (key: string, value: string) => {
        dispatch({ type: 'UPDATE_CONFIG', payload: { [key]: value } });
    };

    const handleConnect = () => {
        if (!config.appId || !config.accessToken) {
            addLog('请填写APP ID和Access Token', 'error');
            dispatch({ type: 'SET_ERROR', message: '请填写APP ID和Access Token' });
            return;
        }

        dispatch({ type: 'SET_STATUS', status: 'connecting' });
        addLog('正在连接WebSocket服务器...', 'info');

        // Simulate connection - in real app, this would establish WebSocket
        setTimeout(() => {
            dispatch({ type: 'SET_STATUS', status: 'connected' });
            addLog('WebSocket连接已建立', 'success');
        }, 1500);
    };

    const handleDisconnect = () => {
        dispatch({ type: 'SET_STATUS', status: 'disconnected' });
        dispatch({ type: 'SET_SESSION', sessionId: null, started: false });
        addLog('WebSocket连接已断开', 'info');
    };

    const generateNewConnectId = () => {
        const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
        updateConfig('connectId', uuid);
    };

    const getStatusText = () => {
        switch (status) {
            case 'connected':
                return 'WebSocket连接已建立';
            case 'connecting':
                return '正在连接WebSocket...';
            case 'error':
                return state.errorMessage || 'WebSocket连接错误';
            default:
                return 'API未连接';
        }
    };

    return (
        <View style={styles.container}>
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>接口配置</Text>
                    <Text style={styles.subtitle}>配置API连接参数</Text>
                </View>

                {/* Form */}
                <View style={styles.section}>
                    {/* APP ID */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>APP ID</Text>
                        <TextInput
                            style={styles.input}
                            value={config.appId}
                            onChangeText={(text) => updateConfig('appId', text)}
                            placeholder="请输入APP ID"
                            placeholderTextColor={Colors.dark.textSecondary}
                        />
                    </View>

                    {/* Access Token */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Access Token</Text>
                        <View style={styles.tokenContainer}>
                            <TextInput
                                style={[styles.input, styles.tokenInput]}
                                value={config.accessToken}
                                onChangeText={(text) => updateConfig('accessToken', text)}
                                placeholder="请输入Access Token"
                                placeholderTextColor={Colors.dark.textSecondary}
                                secureTextEntry={!showToken}
                            />
                            <TouchableOpacity
                                style={styles.tokenToggle}
                                onPress={() => setShowToken(!showToken)}
                            >
                                <MaterialIcons
                                    name={showToken ? 'visibility-off' : 'visibility'}
                                    size={22}
                                    color={Colors.dark.textSecondary}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Resource ID - Custom Picker */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>资源ID</Text>
                        <View style={styles.pickerContainer}>
                            {RESOURCE_OPTIONS.map((option) => (
                                <TouchableOpacity
                                    key={option.value}
                                    style={[
                                        styles.pickerOption,
                                        config.resourceId === option.value && styles.pickerOptionSelected,
                                    ]}
                                    onPress={() => updateConfig('resourceId', option.value)}
                                >
                                    <Text
                                        style={[
                                            styles.pickerOptionText,
                                            config.resourceId === option.value && styles.pickerOptionTextSelected,
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {option.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {/* Connect ID */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>连接ID</Text>
                        <View style={styles.connectIdContainer}>
                            <TextInput
                                style={[styles.input, styles.connectIdInput]}
                                value={config.connectId}
                                onChangeText={(text) => updateConfig('connectId', text)}
                                placeholder="自动生成UUID"
                                placeholderTextColor={Colors.dark.textSecondary}
                            />
                            <TouchableOpacity style={styles.refreshButton} onPress={generateNewConnectId}>
                                <MaterialIcons name="refresh" size={22} color={Colors.dark.primary} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* API Mode */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>API模式</Text>
                        <View style={styles.modeContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.modeButton,
                                    config.apiMode === 'conversation' && styles.modeButtonActive,
                                ]}
                                onPress={() => updateConfig('apiMode', 'conversation')}
                            >
                                <Text
                                    style={[
                                        styles.modeButtonText,
                                        config.apiMode === 'conversation' && styles.modeButtonTextActive,
                                    ]}
                                >
                                    实时对话
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.modeButton,
                                    config.apiMode === 'asr' && styles.modeButtonActive,
                                ]}
                                onPress={() => updateConfig('apiMode', 'asr')}
                            >
                                <Text
                                    style={[
                                        styles.modeButtonText,
                                        config.apiMode === 'asr' && styles.modeButtonTextActive,
                                    ]}
                                >
                                    语音识别
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* LLM API Key */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>文字大模型 API Key（评分用）</Text>
                        <View style={styles.tokenContainer}>
                            <TextInput
                                style={[styles.input, styles.tokenInput]}
                                value={config.llmApiKey || ''}
                                onChangeText={(text) => updateConfig('llmApiKey', text)}
                                placeholder="请输入豆包API Key"
                                placeholderTextColor={Colors.dark.textSecondary}
                                secureTextEntry={!showToken}
                            />
                            <TouchableOpacity
                                style={styles.tokenToggle}
                                onPress={() => setShowToken(!showToken)}
                            >
                                <MaterialIcons
                                    name={showToken ? 'visibility-off' : 'visibility'}
                                    size={22}
                                    color={Colors.dark.textSecondary}
                                />
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.hint}>用于AI评分功能，模型: doubao-seed-1-6-lite-251015</Text>
                    </View>
                </View>

                {/* Connection Buttons */}
                <View style={styles.controls}>
                    <TouchableOpacity
                        style={[
                            styles.button,
                            styles.primaryButton,
                            status === 'connected' && styles.disabledButton,
                        ]}
                        onPress={handleConnect}
                        disabled={status === 'connected' || status === 'connecting'}
                    >
                        <MaterialIcons name="power" size={22} color="#fff" />
                        <Text style={styles.buttonText}>连接服务器</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.button,
                            styles.dangerButton,
                            status !== 'connected' && styles.disabledButton,
                        ]}
                        onPress={handleDisconnect}
                        disabled={status !== 'connected'}
                    >
                        <MaterialIcons name="power-off" size={22} color="#fff" />
                        <Text style={styles.buttonText}>断开服务器</Text>
                    </TouchableOpacity>
                </View>

                {/* Status Indicator */}
                <StatusIndicator status={status} message={getStatusText()} />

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
        backgroundColor: Colors.dark.glassBackground,
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: Colors.dark.textSecondary,
        marginBottom: 8,
    },
    input: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 10,
        paddingVertical: 14,
        paddingHorizontal: 16,
        fontSize: 15,
        color: Colors.dark.text,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    tokenContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    tokenInput: {
        flex: 1,
        paddingRight: 50,
    },
    tokenToggle: {
        position: 'absolute',
        right: 14,
    },
    pickerContainer: {
        gap: 8,
    },
    pickerOption: {
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    pickerOptionSelected: {
        borderColor: Colors.dark.primary,
        backgroundColor: 'rgba(79, 172, 254, 0.1)',
    },
    pickerOptionText: {
        fontSize: 14,
        color: Colors.dark.textSecondary,
    },
    pickerOptionTextSelected: {
        color: Colors.dark.primary,
        fontWeight: '600',
    },
    connectIdContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    connectIdInput: {
        flex: 1,
        fontFamily: 'monospace',
        fontSize: 13,
    },
    refreshButton: {
        marginLeft: 12,
        padding: 12,
        backgroundColor: Colors.dark.cardBackground,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Colors.dark.border,
    },
    modeContainer: {
        flexDirection: 'row',
        gap: 12,
    },
    modeButton: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 10,
        backgroundColor: Colors.dark.cardBackground,
        borderWidth: 1,
        borderColor: Colors.dark.border,
        alignItems: 'center',
    },
    modeButtonActive: {
        borderColor: Colors.dark.primary,
        backgroundColor: 'rgba(79, 172, 254, 0.1)',
    },
    modeButtonText: {
        fontSize: 14,
        color: Colors.dark.textSecondary,
        fontWeight: '500',
    },
    modeButtonTextActive: {
        color: Colors.dark.primary,
        fontWeight: '600',
    },
    controls: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 24,
    },
    button: {
        flex: 1,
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
    dangerButton: {
        backgroundColor: Colors.dark.danger,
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
    hint: {
        fontSize: 12,
        color: Colors.dark.textSecondary,
        marginTop: 6,
        opacity: 0.8,
    },
});
