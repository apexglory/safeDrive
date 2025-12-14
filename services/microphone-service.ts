/**
 * Microphone Service - Singleton for real-time audio streaming
 * Uses react-native-live-audio-stream for PCM audio capture
 * Sends audio via TaskRequest event (200) to Volcano Engine
 */
import LiveAudioStream from 'react-native-live-audio-stream';
import { wsService } from './websocket-service';

type LogCallback = (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
type StateCallback = (isRecording: boolean) => void;

class MicrophoneService {
    private static instance: MicrophoneService;
    private _isRecording = false;
    private _hasPermission = true;
    private _isInitialized = false;
    private _initAttempts = 0;
    private onLog: LogCallback | null = null;
    private stateChangeListeners: Set<StateCallback> = new Set();

    private constructor() {
        // Don't initialize in constructor - wait for explicit call
    }

    static getInstance(): MicrophoneService {
        if (!MicrophoneService.instance) {
            MicrophoneService.instance = new MicrophoneService();
        }
        return MicrophoneService.instance;
    }

    get isRecording(): boolean {
        return this._isRecording;
    }

    get hasPermission(): boolean {
        return this._hasPermission;
    }

    setCallbacks(callbacks: {
        onLog?: LogCallback;
        onStateChange?: StateCallback;
    }) {
        if (callbacks.onLog) this.onLog = callbacks.onLog;
        if (callbacks.onStateChange) {
            this.stateChangeListeners.add(callbacks.onStateChange);
            callbacks.onStateChange(this._isRecording);
        }
    }

    removeCallback(callback: StateCallback) {
        this.stateChangeListeners.delete(callback);
    }

    private notifyStateChange() {
        this.stateChangeListeners.forEach(cb => cb(this._isRecording));
    }

    private log(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
        console.log(`[MIC ${type}]`, message);
        this.onLog?.(message, type);
    }

    private async initializeStream(): Promise<boolean> {
        if (this._isInitialized) return true;
        if (this._initAttempts >= 3) {
            this.log('音频初始化失败次数过多', 'error');
            return false;
        }

        this._initAttempts++;
        this.log(`正在初始化音频流 (尝试 ${this._initAttempts})...`, 'info');

        try {
            // Configure for Volcano Engine requirements: PCM, mono, 16kHz, 16-bit
            LiveAudioStream.init({
                sampleRate: 16000,
                channels: 1,
                bitsPerSample: 16,
                audioSource: 6,
                bufferSize: 4096,
                wavFile: '',
            });

            // Set up data handler
            LiveAudioStream.on('data', (base64Data: string) => {
                if (this._isRecording && wsService.isConnected && wsService.isSessionActive) {
                    try {
                        const binaryString = atob(base64Data);
                        const bytes = new Uint8Array(binaryString.length);
                        for (let i = 0; i < binaryString.length; i++) {
                            bytes[i] = binaryString.charCodeAt(i);
                        }
                        wsService.sendAudioData(bytes.buffer);
                    } catch (error) {
                        console.log('Error converting audio data:', error);
                    }
                }
            });

            // Wait for native module to be ready
            await new Promise(resolve => setTimeout(resolve, 500));

            this._isInitialized = true;
            this.log('音频流初始化完成', 'success');
            return true;
        } catch (error) {
            this.log(`音频流初始化失败: ${error}`, 'error');
            this._hasPermission = false;
            return false;
        }
    }

    async startRecording(): Promise<boolean> {
        if (!wsService.isConnected || !wsService.isSessionActive) {
            this.log('请先连接服务器并启动会话', 'error');
            return false;
        }

        if (this._isRecording) {
            this.log('已经在录音中', 'info');
            return true;
        }

        // Initialize if needed
        if (!this._isInitialized) {
            const initSuccess = await this.initializeStream();
            if (!initSuccess) {
                return false;
            }
        }

        try {
            this.log('正在启动录音...', 'info');
            LiveAudioStream.start();
            this._isRecording = true;
            this.notifyStateChange();
            this.log('麦克风已开启，开始录音', 'success');
            return true;
        } catch (error: any) {
            this.log(`录音启动失败: ${error?.message || error}`, 'error');

            // If init failed, reset and try again next time
            if (error?.message?.includes('uninitialized')) {
                this._isInitialized = false;
            }

            this._isRecording = false;
            this.notifyStateChange();
            return false;
        }
    }

    async stopRecording(): Promise<void> {
        if (!this._isRecording) return;

        try {
            LiveAudioStream.stop();
            this._isRecording = false;
            this.notifyStateChange();
            this.log('麦克风已关闭', 'info');
        } catch (error) {
            this.log(`停止录音失败: ${error}`, 'error');
            this._isRecording = false;
            this.notifyStateChange();
        }
    }

    async toggleRecording(): Promise<void> {
        if (this._isRecording) {
            await this.stopRecording();
        } else {
            await this.startRecording();
        }
    }
}

export const micService = MicrophoneService.getInstance();
