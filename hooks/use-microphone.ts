/**
 * Microphone hook using singleton service
 * Ensures microphone state is shared across all components
 */
import { micService } from '@/services/microphone-service';
import { useAPIStore } from '@/stores/api-store';
import { useCallback, useEffect, useState } from 'react';

export function useMicrophone() {
    const [isRecording, setIsRecording] = useState(micService.isRecording);
    const [hasPermission, setHasPermission] = useState(micService.hasPermission);
    const { addLog } = useAPIStore();

    // Register callbacks to sync state
    useEffect(() => {
        // State change callback
        const stateCallback = (recording: boolean) => {
            setIsRecording(recording);
        };

        micService.setCallbacks({
            onLog: (message, type) => addLog(message, type),
            onStateChange: stateCallback,
        });

        // Sync initial state
        setIsRecording(micService.isRecording);

        // Poll for permission status (since it's async on init)
        const checkPermission = setInterval(() => {
            setHasPermission(micService.hasPermission);
        }, 500);

        return () => {
            clearInterval(checkPermission);
            micService.removeCallback(stateCallback);
        };
    }, [addLog]);

    // Force re-sync on mount
    useEffect(() => {
        setIsRecording(micService.isRecording);
        setHasPermission(micService.hasPermission);
    }, []);

    const startRecording = useCallback(async () => {
        const result = await micService.startRecording();
        setIsRecording(micService.isRecording);
        return result;
    }, []);

    const stopRecording = useCallback(async () => {
        await micService.stopRecording();
        setIsRecording(micService.isRecording);
    }, []);

    const toggleRecording = useCallback(async () => {
        await micService.toggleRecording();
        setIsRecording(micService.isRecording);
    }, []);

    return {
        isRecording,
        hasPermission,
        startRecording,
        stopRecording,
        toggleRecording,
    };
}
