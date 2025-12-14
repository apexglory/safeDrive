/**
 * Hook for driving analysis - connects sensor data to analysis service
 */
import { scoringService } from '@/services/scoring-service';
import { useAPIStore } from '@/stores/api-store';
import { useSensorStore } from '@/stores/sensor-store';
import { DrivingData } from '@/types/sensor';
import { useCallback, useEffect, useState } from 'react';

export function useDrivingAnalysis() {
    const { addLog } = useAPIStore();
    const { state: sensorState, dispatch: sensorDispatch } = useSensorStore();
    const [lastFeedback, setLastFeedback] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    // Get stats from sensor store (the real source of truth)
    const stats = sensorState.stats;

    // Set up callbacks
    useEffect(() => {
        scoringService.setCallbacks({
            onLog: (message, type) => addLog(message, type),
            onScore: (result) => {
                setLastFeedback(result.feedback);
                // Update sensor store with new score so UI reflects
                sensorDispatch({ type: 'UPDATE_SCORE', score: result.score });
            },
        });

        return () => {
            scoringService.setCallbacks({});
        };
    }, [addLog, sensorDispatch]);

    /**
     * Request AI scoring manually
     * Uses stats from sensorStore
     */
    const requestScoring = useCallback(async (data: DrivingData) => {
        setIsAnalyzing(true);
        try {
            // Pass stats from sensorStore to scoring service
            const result = await scoringService.requestScoring(data, stats, true);
            return result;
        } finally {
            setIsAnalyzing(false);
        }
    }, [stats]);

    /**
     * Reset statistics
     */
    const resetStats = useCallback(() => {
        setLastFeedback(null);
    }, []);

    return {
        stats,
        lastFeedback,
        isAnalyzing,
        requestScoring,
        resetStats,
    };
}
