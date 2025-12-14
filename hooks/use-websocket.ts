/**
 * WebSocket hook using singleton service
 * This ensures WebSocket state is shared across all components
 */
import { wsService } from '@/services/websocket-service';
import { useAPIStore } from '@/stores/api-store';
import { useCallback, useEffect } from 'react';

export function useWebSocket() {
    const { state, dispatch, addLog, addMessage } = useAPIStore();

    // Register callbacks when hook is used
    useEffect(() => {
        wsService.setCallbacks({
            onLog: (message, type) => addLog(message, type),
            onMessage: (role, content) => addMessage(role, content),
            onStatus: (status) => dispatch({ type: 'SET_STATUS', status }),
            onSession: (sessionId, started) =>
                dispatch({ type: 'SET_SESSION', sessionId, started }),
        });
    }, [addLog, addMessage, dispatch]);

    const connect = useCallback(() => {
        const { config } = state;
        wsService.connect({
            appId: config.appId,
            accessToken: config.accessToken,
            connectId: config.connectId,
        });
    }, [state]);

    const disconnect = useCallback(() => {
        wsService.disconnect();
    }, []);

    const sendTextMessage = useCallback((text: string) => {
        return wsService.sendTextMessage(text);
    }, []);

    const sendAudioData = useCallback((audioData: ArrayBuffer) => {
        return wsService.sendAudioData(audioData);
    }, []);

    return {
        connect,
        disconnect,
        sendTextMessage,
        sendAudioData,
        isConnected: wsService.isConnected,
        isSessionStarted: wsService.isSessionActive,
        status: state.status,
    };
}
