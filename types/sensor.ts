/**
 * Sensor data types for driving behavior monitoring
 */

export interface AccelerationData {
    x: number;
    y: number;
    z: number;
}

export interface RotationData {
    alpha: number;
    beta: number;
    gamma: number;
}

export interface SensorData {
    acceleration: AccelerationData;
    rotation: RotationData;
    interval: number;
}

export interface DrivingData {
    speed: number;           // km/h
    acceleration: number;    // m/s²
    lateralG: number;        // G value
    distance: number;        // km
    maxSpeed: number;
    maxAcceleration: number;
    minAcceleration: number;
}

export interface DrivingStats {
    hardAccelCount: number;   // 急加速
    hardBrakeCount: number;   // 急刹车
    hardTurnCount: number;    // 急转弯
    speedingCount: number;    // 超速
    drivingScore: number;
}

export interface DrivingThresholds {
    hardAcceleration: number;  // m/s²
    hardBraking: number;       // m/s²
    hardTurn: number;          // G
    speeding: number;          // km/h
}

export const DEFAULT_THRESHOLDS: DrivingThresholds = {
    hardAcceleration: 3.5,
    hardBraking: -4.5,
    hardTurn: 0.35,
    speeding: 80,
};

export interface LogEntry {
    id: string;
    timestamp: Date;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
}
