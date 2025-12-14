/**
 * API configuration and WebSocket types
 */

export interface APIConfig {
    appId: string;
    accessToken: string;
    resourceId: string;
    connectId: string;
    apiMode: 'conversation' | 'asr';
    llmApiKey?: string;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface APIState {
    config: APIConfig;
    status: ConnectionStatus;
    isSessionStarted: boolean;
    currentSessionId: string | null;
    errorMessage: string | null;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'bot';
    content: string;
    timestamp: Date;
}

export const RESOURCE_OPTIONS = [
    { label: '小时版: volc.bigasr.sauc.duration', value: 'volc.bigasr.sauc.duration' },
    { label: '并发版: volc.bigasr.sauc.concurrent', value: 'volc.bigasr.sauc.concurrent' },
    { label: '同声传译: volc.service_type.10053', value: 'volc.service_type.10053' },
] as const;

export const DEFAULT_API_CONFIG: APIConfig = {
    appId: '2432556109',
    accessToken: 'hxDYEcfImEMeinDoVxeV_Wk67GRkwZyY',
    resourceId: 'volc.bigasr.sauc.duration',
    connectId: '',
    apiMode: 'conversation',
    llmApiKey: 'd087e611-59a7-40c5-811f-05cfa57904ac',
};

// WebSocket event IDs
export const WS_EVENTS = {
    // Client -> Server
    START_CONNECTION: 1,
    START_SESSION: 100,
    CHAT_TEXT_QUERY: 501,

    // Server -> Client
    CONNECTION_STARTED: 50,
    SESSION_STARTED: 150,
    SESSION_FINISHED: 152,
    SESSION_FAILED: 153,
    CHAT_RESPONSE: 550,
} as const;
