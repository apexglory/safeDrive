/**
 * Driving Analysis Service - Detects driving behaviors from sensor data
 * Manages driving statistics and triggers scoring
 */
import { DEFAULT_THRESHOLDS, DrivingData, DrivingStats, DrivingThresholds } from '@/types/sensor';

type StatsUpdateCallback = (stats: DrivingStats) => void;
type LogCallback = (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;

class DrivingAnalysisService {
    private static instance: DrivingAnalysisService;
    private thresholds: DrivingThresholds = DEFAULT_THRESHOLDS;
    private stats: DrivingStats = {
        hardAccelCount: 0,
        hardBrakeCount: 0,
        hardTurnCount: 0,
        speedingCount: 0,
        drivingScore: 100,
    };

    // Debounce tracking to avoid counting rapid sequential events
    private lastHardAccelTime = 0;
    private lastHardBrakeTime = 0;
    private lastHardTurnTime = 0;
    private lastSpeedingTime = 0;
    private readonly DEBOUNCE_MS = 2000; // 2 seconds between same event type

    private onStatsUpdate: StatsUpdateCallback | null = null;
    private onLog: LogCallback | null = null;

    private constructor() { }

    static getInstance(): DrivingAnalysisService {
        if (!DrivingAnalysisService.instance) {
            DrivingAnalysisService.instance = new DrivingAnalysisService();
        }
        return DrivingAnalysisService.instance;
    }

    setCallbacks(callbacks: {
        onStatsUpdate?: StatsUpdateCallback;
        onLog?: LogCallback;
    }) {
        if (callbacks.onStatsUpdate) this.onStatsUpdate = callbacks.onStatsUpdate;
        if (callbacks.onLog) this.onLog = callbacks.onLog;
    }

    setThresholds(thresholds: Partial<DrivingThresholds>) {
        this.thresholds = { ...this.thresholds, ...thresholds };
    }

    getStats(): DrivingStats {
        return { ...this.stats };
    }

    getThresholds(): DrivingThresholds {
        return { ...this.thresholds };
    }

    private log(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'warning') {
        console.log(`[ANALYSIS ${type}]`, message);
        this.onLog?.(message, type);
    }

    private notifyStatsUpdate() {
        this.onStatsUpdate?.(this.getStats());
    }

    /**
     * Analyze driving data and detect behaviors
     * Called on each sensor update
     */
    analyzeDrivingData(data: DrivingData): {
        hardAccel: boolean;
        hardBrake: boolean;
        hardTurn: boolean;
        speeding: boolean;
    } {
        const now = Date.now();
        let statsChanged = false;

        const result = {
            hardAccel: false,
            hardBrake: false,
            hardTurn: false,
            speeding: false,
        };

        // Check hard acceleration (forward acceleration)
        if (data.acceleration > this.thresholds.hardAcceleration) {
            if (now - this.lastHardAccelTime > this.DEBOUNCE_MS) {
                this.stats.hardAccelCount++;
                this.lastHardAccelTime = now;
                result.hardAccel = true;
                statsChanged = true;
                this.log(`⚠️ 检测到急加速! (${data.acceleration.toFixed(2)} m/s²)`, 'warning');
            }
        }

        // Check hard braking (negative acceleration)
        if (data.acceleration < this.thresholds.hardBraking) {
            if (now - this.lastHardBrakeTime > this.DEBOUNCE_MS) {
                this.stats.hardBrakeCount++;
                this.lastHardBrakeTime = now;
                result.hardBrake = true;
                statsChanged = true;
                this.log(`⚠️ 检测到急刹车! (${data.acceleration.toFixed(2)} m/s²)`, 'warning');
            }
        }

        // Check hard turn (lateral G force)
        if (Math.abs(data.lateralG) > this.thresholds.hardTurn) {
            if (now - this.lastHardTurnTime > this.DEBOUNCE_MS) {
                this.stats.hardTurnCount++;
                this.lastHardTurnTime = now;
                result.hardTurn = true;
                statsChanged = true;
                this.log(`⚠️ 检测到急转弯! (${data.lateralG.toFixed(2)} G)`, 'warning');
            }
        }

        // Check speeding
        if (data.speed > this.thresholds.speeding) {
            if (now - this.lastSpeedingTime > this.DEBOUNCE_MS) {
                this.stats.speedingCount++;
                this.lastSpeedingTime = now;
                result.speeding = true;
                statsChanged = true;
                this.log(`⚠️ 检测到超速! (${data.speed.toFixed(0)} km/h)`, 'warning');
            }
        }

        if (statsChanged) {
            // Recalculate score locally (simple formula before LLM scoring)
            this.calculateLocalScore();
            this.notifyStatsUpdate();
        }

        return result;
    }

    /**
     * Simple local score calculation
     * Base score 100, subtract for each violation
     */
    private calculateLocalScore() {
        const baseScore = 100;
        const hardAccelPenalty = 3;
        const hardBrakePenalty = 3;
        const hardTurnPenalty = 2;
        const speedingPenalty = 5;

        const score = Math.max(0, baseScore
            - (this.stats.hardAccelCount * hardAccelPenalty)
            - (this.stats.hardBrakeCount * hardBrakePenalty)
            - (this.stats.hardTurnCount * hardTurnPenalty)
            - (this.stats.speedingCount * speedingPenalty)
        );

        this.stats.drivingScore = Math.round(score);
    }

    /**
     * Update score from LLM evaluation
     */
    updateScoreFromLLM(score: number) {
        this.stats.drivingScore = Math.max(0, Math.min(100, Math.round(score)));
        this.notifyStatsUpdate();
    }

    /**
     * Reset all statistics
     */
    reset() {
        this.stats = {
            hardAccelCount: 0,
            hardBrakeCount: 0,
            hardTurnCount: 0,
            speedingCount: 0,
            drivingScore: 100,
        };
        this.lastHardAccelTime = 0;
        this.lastHardBrakeTime = 0;
        this.lastHardTurnTime = 0;
        this.lastSpeedingTime = 0;
        this.notifyStatsUpdate();
        this.log('驾驶统计已重置', 'info');
    }
}

export const drivingAnalysisService = DrivingAnalysisService.getInstance();
