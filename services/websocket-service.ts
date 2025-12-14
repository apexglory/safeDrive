/**
 * WebSocket Service - Singleton for real-time dialogue with Volcano Engine
 * Manages WebSocket connection at the app level for shared state across components
 */
import { WS_EVENTS } from '@/types/api';
import { Audio } from 'expo-av';

const VOLCANO_DIALOGUE_ENDPOINT = 'wss://openspeech.bytedance.com/api/v3/realtime/dialogue';

type LogCallback = (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
type MessageCallback = (role: 'user' | 'bot', content: string) => void;
type StatusCallback = (status: 'disconnected' | 'connecting' | 'connected' | 'error') => void;
type SessionCallback = (sessionId: string | null, started: boolean) => void;

interface WebSocketConfig {
    appId: string;
    accessToken: string;
    connectId: string;
}

class WebSocketService {
    private static instance: WebSocketService;
    private ws: WebSocket | null = null;
    private sessionId: string | null = null;
    private isSessionStarted = false;
    private chatResponseBuffer = '';
    private audioChunks: Uint8Array[] = [];
    private isPlayingAudio = false;
    private sound: Audio.Sound | null = null;
    private audioFileCounter = 0;

    // Callbacks
    private onLog: LogCallback | null = null;
    private onMessage: MessageCallback | null = null;
    private onStatus: StatusCallback | null = null;
    private onSession: SessionCallback | null = null;

    private constructor() {
        this.initAudio();
    }

    static getInstance(): WebSocketService {
        if (!WebSocketService.instance) {
            WebSocketService.instance = new WebSocketService();
        }
        return WebSocketService.instance;
    }

    private async initAudio() {
        try {
            await Audio.setAudioModeAsync({
                allowsRecordingIOS: true,
                playsInSilentModeIOS: true,
                staysActiveInBackground: true,
                shouldDuckAndroid: true,
                playThroughEarpieceAndroid: false,
            });
        } catch (error) {
            console.error('Failed to initialize audio:', error);
        }
    }

    setCallbacks(callbacks: {
        onLog?: LogCallback;
        onMessage?: MessageCallback;
        onStatus?: StatusCallback;
        onSession?: SessionCallback;
    }) {
        if (callbacks.onLog) this.onLog = callbacks.onLog;
        if (callbacks.onMessage) this.onMessage = callbacks.onMessage;
        if (callbacks.onStatus) this.onStatus = callbacks.onStatus;
        if (callbacks.onSession) this.onSession = callbacks.onSession;
    }

    private log(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
        console.log(`[WS ${type}]`, message);
        this.onLog?.(message, type);
    }

    private generateUUID(): string {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    }

    get isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN;
    }

    get isSessionActive(): boolean {
        return this.isSessionStarted;
    }

    connect(config: WebSocketConfig) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.log('WebSocket已经连接', 'info');
            return;
        }

        const { appId, accessToken, connectId } = config;

        if (!appId || !accessToken) {
            this.log('请填写APP ID和Access Token', 'error');
            this.onStatus?.('error');
            return;
        }

        this.onStatus?.('connecting');
        this.log('正在连接火山引擎WebSocket...', 'info');

        try {
            // @ts-ignore - React Native WebSocket accepts headers as 3rd param
            const ws = new WebSocket(VOLCANO_DIALOGUE_ENDPOINT, undefined, {
                headers: {
                    'X-Api-App-Key': 'PlgvMymc7f3tQnJ6',
                    'X-Api-App-ID': appId,
                    'X-Api-Access-Key': accessToken,
                    'X-Api-Resource-Id': 'volc.speech.dialog',
                    'X-Api-Connect-Id': connectId || this.generateUUID(),
                },
            });

            ws.binaryType = 'arraybuffer';

            ws.onopen = () => {
                this.log('WebSocket连接已建立', 'success');
                this.onStatus?.('connected');
                this.sendStartConnection();
            };

            ws.onmessage = (event: MessageEvent) => {
                if (event.data instanceof ArrayBuffer) {
                    this.processBinaryResponse(event.data);
                } else {
                    this.log(`收到文本消息: ${event.data}`, 'info');
                }
            };

            ws.onerror = (error) => {
                this.log(`WebSocket错误: ${JSON.stringify(error)}`, 'error');
                this.onStatus?.('error');
            };

            ws.onclose = (event) => {
                this.log(`WebSocket已关闭: ${event.code} - ${event.reason}`, 'info');
                this.onStatus?.('disconnected');
                this.onSession?.(null, false);
                this.isSessionStarted = false;
                this.sessionId = null;
                this.ws = null;
            };

            this.ws = ws;
        } catch (error) {
            this.log(`连接失败: ${error}`, 'error');
            this.onStatus?.('error');
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close(1000, '用户手动断开');
            this.ws = null;
        }
    }

    private sendStartConnection() {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

        const payload = JSON.stringify({});
        const payloadBytes = new TextEncoder().encode(payload);

        const buffer = new ArrayBuffer(4 + 4 + 4 + payloadBytes.length);
        const view = new DataView(buffer);

        view.setUint8(0, 0x11);
        view.setUint8(1, 0x14);
        view.setUint8(2, 0x10);
        view.setUint8(3, 0x00);

        let offset = 4;
        view.setUint32(offset, WS_EVENTS.START_CONNECTION, false);
        offset += 4;
        view.setUint32(offset, payloadBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(payloadBytes);

        this.ws.send(buffer);
        this.log('发送 StartConnection', 'info');
    }

    private sendStartSession() {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            this.log('WebSocket未连接，无法开始会话', 'error');
            return;
        }

        const sessionId = this.generateUUID();
        this.sessionId = sessionId;

        // Request PCM 16-bit format for easier playback
        const config = {
            asr: {
                extra: {
                    enable_custom_vad: true,
                    end_smooth_window_ms: 1500,
                },
            },
            tts: {
                speaker: 'zh_male_yunzhou_jupiter_bigtts',
                audio_config: {
                    channel: 1,
                    format: 'pcm_s16le', // 16-bit PCM for easier handling
                    sample_rate: 24000,
                },
            },
            dialog: {
                bot_name: 'AI驾驶教练',
                system_role: '你是一位经验丰富的驾驶教练，专门根据传感器数据提供驾驶行为反馈。你的反馈要简洁、友好，直接对司机说话，使用中文口语。重点关注的指标：急加速、急刹车、急转弯、超速。',
                speaking_style: '整体语气冷静克制但非常懂驾驶，像在旁边小声提醒的教练。习惯用 1-2 句完成一个观点，每句不超过 20 个字，整体回答控制在 30 个字以内。',
                extra: {
                    input_mod: 'text',
                    model: 'O',
                },
            },
        };

        const payload = JSON.stringify(config);
        const payloadBytes = new TextEncoder().encode(payload);
        const sessionIdBytes = new TextEncoder().encode(sessionId);

        const buffer = new ArrayBuffer(4 + 4 + 4 + sessionIdBytes.length + 4 + payloadBytes.length);
        const view = new DataView(buffer);

        view.setUint8(0, 0x11);
        view.setUint8(1, 0x14);
        view.setUint8(2, 0x10);
        view.setUint8(3, 0x00);

        let offset = 4;
        view.setUint32(offset, WS_EVENTS.START_SESSION, false);
        offset += 4;
        view.setUint32(offset, sessionIdBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(sessionIdBytes);
        offset += sessionIdBytes.length;
        view.setUint32(offset, payloadBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(payloadBytes);

        this.ws.send(buffer);
        this.log(`发送 StartSession (SessionID: ${sessionId})`, 'info');
    }

    sendTextMessage(text: string) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            this.log('WebSocket未连接，无法发送消息', 'error');
            return false;
        }

        if (!this.isSessionStarted || !this.sessionId) {
            this.log('会话未启动，无法发送消息', 'error');
            return false;
        }

        const content = text.trim();
        if (!content) return false;

        this.onMessage?.('user', content);

        const payload = JSON.stringify({ content });
        const payloadBytes = new TextEncoder().encode(payload);
        const sessionIdBytes = new TextEncoder().encode(this.sessionId);

        const buffer = new ArrayBuffer(4 + 4 + 4 + sessionIdBytes.length + 4 + payloadBytes.length);
        const view = new DataView(buffer);

        view.setUint8(0, 0x11);
        view.setUint8(1, 0x14);
        view.setUint8(2, 0x10);
        view.setUint8(3, 0x00);

        let offset = 4;
        view.setUint32(offset, WS_EVENTS.CHAT_TEXT_QUERY, false);
        offset += 4;
        view.setUint32(offset, sessionIdBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(sessionIdBytes);
        offset += sessionIdBytes.length;
        view.setUint32(offset, payloadBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(payloadBytes);

        this.ws.send(buffer);
        this.log(`发送消息: ${content.substring(0, 30)}...`, 'info');
        return true;
    }

    sendAudioData(audioData: ArrayBuffer) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            return false;
        }

        if (!this.isSessionStarted || !this.sessionId) {
            return false;
        }

        const sessionIdBytes = new TextEncoder().encode(this.sessionId);

        const buffer = new ArrayBuffer(4 + 4 + 4 + sessionIdBytes.length + 4 + audioData.byteLength);
        const view = new DataView(buffer);

        view.setUint8(0, 0x11);
        view.setUint8(1, 0x24);
        view.setUint8(2, 0x00);
        view.setUint8(3, 0x00);

        let offset = 4;
        view.setUint32(offset, 200, false);
        offset += 4;
        view.setUint32(offset, sessionIdBytes.length, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(sessionIdBytes);
        offset += sessionIdBytes.length;
        view.setUint32(offset, audioData.byteLength, false);
        offset += 4;
        new Uint8Array(buffer, offset).set(new Uint8Array(audioData));

        this.ws.send(buffer);
        return true;
    }

    private processBinaryResponse(arrayBuffer: ArrayBuffer) {
        try {
            const dataView = new DataView(arrayBuffer);
            const header = {
                protocolVersion: dataView.getUint8(0) >> 4,
                headerSize: (dataView.getUint8(0) & 0x0f) * 4,
                messageType: dataView.getUint8(1) >> 4,
                messageFlags: dataView.getUint8(1) & 0x0f,
                serializationMethod: dataView.getUint8(2) >> 4,
                compression: dataView.getUint8(2) & 0x0f,
            };

            let offset = 4;
            let eventId: number | null = null;

            // Handle Error Message (Type 0xF)
            if (header.messageType === 0x0f) {
                const errorCode = dataView.getUint32(offset, false);
                offset += 4;
                const payloadSize = dataView.getUint32(offset, false);
                offset += 4;
                const payloadBytes = new Uint8Array(arrayBuffer, offset, payloadSize);
                const errorMsg = new TextDecoder().decode(payloadBytes);
                this.log(`服务端错误 (${errorCode}): ${errorMsg}`, 'error');
                return;
            }

            // Parse Sequence (if flag & 0x01)
            if (header.messageFlags & 0x01) {
                offset += 4;
            }

            // Parse Event ID (if flag & 0x04)
            if (header.messageFlags & 0x04) {
                eventId = dataView.getUint32(offset, false);
                offset += 4;
            }

            // Parse Session ID for session events
            if (eventId !== null) {
                const connectEvents = [1, 2, 50, 51, 52];
                if (!connectEvents.includes(eventId)) {
                    const sessionIdSize = dataView.getUint32(offset, false);
                    offset += 4;
                    if (sessionIdSize > 0) {
                        offset += sessionIdSize;
                    }
                }
            }

            // Check if this is an audio response (message type 0xB = 11)
            if (header.messageType === 0x0b && eventId === 352) {
                const payloadSize = dataView.getUint32(offset, false);
                offset += 4;
                if (payloadSize > 0) {
                    const audioData = new Uint8Array(arrayBuffer, offset, payloadSize);
                    this.audioChunks.push(new Uint8Array(audioData));
                    this.log(`收到音频数据: ${payloadSize} bytes`, 'info');
                }
                return;
            }

            // Parse Payload for JSON messages
            const payloadSize = dataView.getUint32(offset, false);
            offset += 4;

            let payload: any = null;
            if (payloadSize > 0 && header.serializationMethod === 0x01) {
                const payloadBytes = new Uint8Array(arrayBuffer, offset, payloadSize);
                const payloadText = new TextDecoder().decode(payloadBytes);
                try {
                    payload = JSON.parse(payloadText);
                } catch {
                    payload = payloadText;
                }
            }

            if (eventId !== null) {
                this.handleServerEvent(eventId, payload);
            }
        } catch (error) {
            this.log(`解析响应错误: ${error}`, 'error');
        }
    }

    private handleServerEvent(eventId: number, payload: any) {
        this.log(`收到事件 ID: ${eventId}`, 'info');

        switch (eventId) {
            case WS_EVENTS.CONNECTION_STARTED: // 50
                this.log('连接已建立 (ConnectionStarted)', 'success');
                this.sendStartSession();
                break;

            case WS_EVENTS.SESSION_STARTED: // 150
                this.log(`会话已启动, Dialog ID: ${payload?.dialog_id}`, 'success');
                this.isSessionStarted = true;
                this.onSession?.(this.sessionId, true);

                // Send greeting message
                setTimeout(() => {
                    this.sendTextMessage('你好，你是我的驾驶助理');
                    // Note: Microphone can be started manually via the button
                    // Auto-start disabled due to native initialization issues
                }, 500);
                break;

            case WS_EVENTS.SESSION_FINISHED: // 152
                this.log('会话已结束', 'info');
                this.isSessionStarted = false;
                this.onSession?.(null, false);
                break;

            case WS_EVENTS.SESSION_FAILED: // 153
                this.log(`会话失败: ${payload?.error || ''}`, 'error');
                this.isSessionStarted = false;
                this.onSession?.(null, false);
                break;

            case 351: // TTSSentenceEnd
                this.log('TTS语句结束', 'info');
                break;

            case 359: // TTSEnded - Play accumulated audio
                this.log('TTS音频合成结束', 'info');
                this.playAccumulatedAudio();
                break;

            case WS_EVENTS.CHAT_RESPONSE: // 550
                if (payload) {
                    const content = Array.isArray(payload.content)
                        ? payload.content.join('')
                        : payload.content || '';
                    if (content) {
                        this.chatResponseBuffer += content;
                    }
                }
                break;

            case 559: // ChatEnded
                if (this.chatResponseBuffer) {
                    this.onMessage?.('bot', this.chatResponseBuffer);
                    this.log(`AI回复: ${this.chatResponseBuffer.substring(0, 50)}...`, 'success');
                    this.chatResponseBuffer = '';
                }
                break;

            default:
                break;
        }
    }

    private async playAccumulatedAudio() {
        if (this.audioChunks.length === 0) {
            this.log('没有音频数据可播放', 'info');
            return;
        }

        try {
            // Combine all audio chunks
            const totalLength = this.audioChunks.reduce((sum, chunk) => sum + chunk.length, 0);
            const combinedAudio = new Uint8Array(totalLength);
            let offset = 0;
            for (const chunk of this.audioChunks) {
                combinedAudio.set(chunk, offset);
                offset += chunk.length;
            }
            this.audioChunks = [];

            this.log(`播放音频: ${totalLength} bytes`, 'success');

            // Create WAV file with proper headers
            const wavData = this.createWavFile(combinedAudio, 24000, 1, 16);

            // Convert to base64 data URI
            const base64Data = this.uint8ArrayToBase64(wavData);
            const dataUri = `data:audio/wav;base64,${base64Data}`;

            // Unload previous sound
            if (this.sound) {
                await this.sound.unloadAsync();
            }

            // Play the audio using data URI
            const { sound } = await Audio.Sound.createAsync(
                { uri: dataUri },
                { shouldPlay: true }
            );
            this.sound = sound;

            sound.setOnPlaybackStatusUpdate((status) => {
                if (status.isLoaded && status.didJustFinish) {
                    this.log('音频播放完成', 'success');
                }
            });

        } catch (error) {
            this.log(`音频播放错误: ${error}`, 'error');
        }
    }

    // Create WAV file from PCM data
    private createWavFile(pcmData: Uint8Array, sampleRate: number, channels: number, bitsPerSample: number): Uint8Array {
        const dataSize = pcmData.length;
        const headerSize = 44;
        const fileSize = headerSize + dataSize;
        const buffer = new ArrayBuffer(fileSize);
        const view = new DataView(buffer);

        // RIFF header
        this.writeString(view, 0, 'RIFF');
        view.setUint32(4, fileSize - 8, true);
        this.writeString(view, 8, 'WAVE');

        // fmt chunk
        this.writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true); // chunk size
        view.setUint16(20, 1, true); // audio format (PCM)
        view.setUint16(22, channels, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * channels * bitsPerSample / 8, true); // byte rate
        view.setUint16(32, channels * bitsPerSample / 8, true); // block align
        view.setUint16(34, bitsPerSample, true);

        // data chunk
        this.writeString(view, 36, 'data');
        view.setUint32(40, dataSize, true);

        // Copy PCM data
        const wavArray = new Uint8Array(buffer);
        wavArray.set(pcmData, headerSize);

        return wavArray;
    }

    private writeString(view: DataView, offset: number, string: string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    private uint8ArrayToBase64(array: Uint8Array): string {
        let binary = '';
        for (let i = 0; i < array.length; i++) {
            binary += String.fromCharCode(array[i]);
        }
        return btoa(binary);
    }
}

export const wsService = WebSocketService.getInstance();
