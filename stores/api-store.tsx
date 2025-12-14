/**
 * API and WebSocket state store using React Context
 */
import {
    APIConfig,
    ChatMessage,
    ConnectionStatus,
    DEFAULT_API_CONFIG
} from '@/types/api';
import { LogEntry as SensorLogEntry } from '@/types/sensor';
import React, { createContext, ReactNode, useContext, useReducer } from 'react';

interface APIStoreState {
    config: APIConfig;
    status: ConnectionStatus;
    isSessionStarted: boolean;
    currentSessionId: string | null;
    errorMessage: string | null;
    messages: ChatMessage[];
    logs: SensorLogEntry[];
}

type APIAction =
    | { type: 'UPDATE_CONFIG'; payload: Partial<APIConfig> }
    | { type: 'SET_STATUS'; status: ConnectionStatus }
    | { type: 'SET_SESSION'; sessionId: string | null; started: boolean }
    | { type: 'SET_ERROR'; message: string | null }
    | { type: 'ADD_MESSAGE'; message: ChatMessage }
    | { type: 'ADD_LOG'; log: SensorLogEntry }
    | { type: 'CLEAR_MESSAGES' }
    | { type: 'RESET' };

const generateUUID = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

const initialState: APIStoreState = {
    config: {
        ...DEFAULT_API_CONFIG,
        connectId: generateUUID(),
    },
    status: 'disconnected',
    isSessionStarted: false,
    currentSessionId: null,
    errorMessage: null,
    messages: [
        {
            id: '1',
            role: 'bot',
            content: '您好！我是您的AI驾驶教练。启动传感器并连接API后，我可以分析您的驾驶行为并提供实时反馈。',
            timestamp: new Date(),
        },
    ],
    logs: [],
};

function apiReducer(state: APIStoreState, action: APIAction): APIStoreState {
    switch (action.type) {
        case 'UPDATE_CONFIG':
            return {
                ...state,
                config: { ...state.config, ...action.payload },
            };
        case 'SET_STATUS':
            return { ...state, status: action.status };
        case 'SET_SESSION':
            return {
                ...state,
                currentSessionId: action.sessionId,
                isSessionStarted: action.started,
            };
        case 'SET_ERROR':
            return {
                ...state,
                errorMessage: action.message,
                status: action.message ? 'error' : state.status,
            };
        case 'ADD_MESSAGE':
            return { ...state, messages: [...state.messages, action.message] };
        case 'ADD_LOG':
            return { ...state, logs: [...state.logs, action.log] };
        case 'CLEAR_MESSAGES':
            return { ...state, messages: initialState.messages };
        case 'RESET':
            return {
                ...initialState,
                config: { ...state.config, connectId: generateUUID() },
            };
        default:
            return state;
    }
}

interface APIContextType {
    state: APIStoreState;
    dispatch: React.Dispatch<APIAction>;
    addLog: (message: string, type: SensorLogEntry['type']) => void;
    addMessage: (role: 'user' | 'bot', content: string) => void;
}

const APIContext = createContext<APIContextType | undefined>(undefined);

export function APIProvider({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(apiReducer, initialState);

    const addLog = (message: string, type: SensorLogEntry['type']) => {
        const log: SensorLogEntry = {
            id: Date.now().toString(),
            timestamp: new Date(),
            message,
            type,
        };
        console.log("log", log)
        dispatch({ type: 'ADD_LOG', log });
    };

    const addMessage = (role: 'user' | 'bot', content: string) => {
        const message: ChatMessage = {
            id: Date.now().toString(),
            role,
            content,
            timestamp: new Date(),
        };
        dispatch({ type: 'ADD_MESSAGE', message });
    };

    return (
        <APIContext.Provider value={{ state, dispatch, addLog, addMessage }}>
            {children}
        </APIContext.Provider>
    );
}

export function useAPIStore() {
    const context = useContext(APIContext);
    if (!context) {
        throw new Error('useAPIStore must be used within an APIProvider');
    }
    return context;
}
