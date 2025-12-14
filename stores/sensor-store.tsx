/**
 * Sensor data store using React Context
 */
import {
    DrivingData,
    DrivingStats,
    LogEntry,
    SensorData
} from '@/types/sensor';
import React, { createContext, ReactNode, useContext, useReducer } from 'react';

interface SensorState {
    isActive: boolean;
    sensorData: SensorData;
    drivingData: DrivingData;
    stats: DrivingStats;
    accelerationHistory: number[];
    logs: LogEntry[];
}

type SensorAction =
    | { type: 'START_SENSOR' }
    | { type: 'STOP_SENSOR' }
    | { type: 'UPDATE_SENSOR_DATA'; payload: Partial<SensorData> }
    | { type: 'UPDATE_DRIVING_DATA'; payload: Partial<DrivingData> }
    | { type: 'INCREMENT_STAT'; stat: keyof DrivingStats }
    | { type: 'UPDATE_SCORE'; score: number }
    | { type: 'ADD_ACCELERATION_HISTORY'; value: number }
    | { type: 'ADD_LOG'; log: LogEntry }
    | { type: 'RESET' };

const initialState: SensorState = {
    isActive: false,
    sensorData: {
        acceleration: { x: 0, y: 0, z: 0 },
        rotation: { alpha: 0, beta: 0, gamma: 0 },
        interval: 0,
    },
    drivingData: {
        speed: 0,
        acceleration: 0,
        lateralG: 0,
        distance: 0,
        maxSpeed: 0,
        maxAcceleration: 0,
        minAcceleration: 0,
    },
    stats: {
        hardAccelCount: 0,
        hardBrakeCount: 0,
        hardTurnCount: 0,
        speedingCount: 0,
        drivingScore: 100,
    },
    accelerationHistory: [],
    logs: [],
};

function sensorReducer(state: SensorState, action: SensorAction): SensorState {
    switch (action.type) {
        case 'START_SENSOR':
            return { ...state, isActive: true };
        case 'STOP_SENSOR':
            return { ...state, isActive: false };
        case 'UPDATE_SENSOR_DATA':
            return {
                ...state,
                sensorData: { ...state.sensorData, ...action.payload },
            };
        case 'UPDATE_DRIVING_DATA':
            return {
                ...state,
                drivingData: { ...state.drivingData, ...action.payload },
            };
        case 'INCREMENT_STAT':
            return {
                ...state,
                stats: {
                    ...state.stats,
                    [action.stat]: state.stats[action.stat] + 1,
                },
            };
        case 'UPDATE_SCORE':
            return {
                ...state,
                stats: { ...state.stats, drivingScore: action.score },
            };
        case 'ADD_ACCELERATION_HISTORY':
            const newHistory = [...state.accelerationHistory, action.value];
            if (newHistory.length > 50) newHistory.shift();
            return { ...state, accelerationHistory: newHistory };
        case 'ADD_LOG':
            return { ...state, logs: [...state.logs, action.log] };
        case 'RESET':
            return {
                ...initialState,
                logs: state.logs, // Preserve logs
            };
        default:
            return state;
    }
}

interface SensorContextType {
    state: SensorState;
    dispatch: React.Dispatch<SensorAction>;
    addLog: (message: string, type: LogEntry['type']) => void;
}

const SensorContext = createContext<SensorContextType | undefined>(undefined);

export function SensorProvider({ children }: { children: ReactNode }) {
    const [state, dispatch] = useReducer(sensorReducer, initialState);

    const addLog = (message: string, type: LogEntry['type']) => {
        const log: LogEntry = {
            id: Date.now().toString(),
            timestamp: new Date(),
            message,
            type,
        };
        dispatch({ type: 'ADD_LOG', log });
    };

    return (
        <SensorContext.Provider value={{ state, dispatch, addLog }}>
            {children}
        </SensorContext.Provider>
    );
}

export function useSensorStore() {
    const context = useContext(SensorContext);
    if (!context) {
        throw new Error('useSensorStore must be used within a SensorProvider');
    }
    return context;
}
