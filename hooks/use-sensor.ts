/**
 * Sensor hook using expo-sensors for driving data collection
 */
import { useSensorStore } from '@/stores/sensor-store';
import { DEFAULT_THRESHOLDS } from '@/types/sensor';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { useCallback, useEffect, useRef, useState } from 'react';

export function useSensor() {
    const { state, dispatch, addLog } = useSensorStore();
    const [subscription, setSubscription] = useState<{
        accelerometer: ReturnType<typeof Accelerometer.addListener> | null;
        gyroscope: ReturnType<typeof Gyroscope.addListener> | null;
    }>({ accelerometer: null, gyroscope: null });

    const lastUpdateRef = useRef<number>(Date.now());

    const startSensors = useCallback(async () => {
        try {
            // Set update interval (100ms)
            Accelerometer.setUpdateInterval(100);
            Gyroscope.setUpdateInterval(100);

            const accelerometerSub = Accelerometer.addListener((data) => {
                const now = Date.now();
                const interval = now - lastUpdateRef.current;
                lastUpdateRef.current = now;

                // Update sensor data
                dispatch({
                    type: 'UPDATE_SENSOR_DATA',
                    payload: {
                        acceleration: data,
                        interval,
                    },
                });

                // Process driving data
                processDrivingData(data, interval);
            });

            const gyroscopeSub = Gyroscope.addListener((data) => {
                dispatch({
                    type: 'UPDATE_SENSOR_DATA',
                    payload: {
                        rotation: {
                            alpha: data.x,
                            beta: data.y,
                            gamma: data.z,
                        },
                    },
                });
            });

            setSubscription({
                accelerometer: accelerometerSub,
                gyroscope: gyroscopeSub,
            });

            dispatch({ type: 'START_SENSOR' });
            addLog('传感器已启动，开始监测驾驶行为。', 'success');
        } catch (error) {
            addLog(`传感器启动失败: ${error}`, 'error');
        }
    }, [dispatch, addLog]);

    const stopSensors = useCallback(() => {
        subscription.accelerometer?.remove();
        subscription.gyroscope?.remove();
        setSubscription({ accelerometer: null, gyroscope: null });

        dispatch({ type: 'STOP_SENSOR' });
        addLog('传感器已停止。', 'info');
    }, [subscription, dispatch, addLog]);

    const resetData = useCallback(() => {
        dispatch({ type: 'RESET' });
        addLog('所有数据已重置。', 'info');
    }, [dispatch, addLog]);

    const processDrivingData = useCallback(
        (accel: { x: number; y: number; z: number }, interval: number) => {
            const dt = interval / 1000; // to seconds

            // Calculate longitudinal acceleration (forward direction)
            const longitudinalAcceleration = accel.x;

            // Calculate lateral G (turning acceleration)
            const lateralG = Math.abs(accel.y) / 9.81;

            // Update acceleration history
            dispatch({ type: 'ADD_ACCELERATION_HISTORY', value: longitudinalAcceleration });

            // Get current driving data
            const { drivingData, stats } = state;

            // Calculate speed change (integrating acceleration)
            const speedChange = longitudinalAcceleration * dt * 3.6; // to km/h
            let newSpeed = Math.max(0, drivingData.speed + speedChange);

            // Calculate distance
            const distanceChange = (newSpeed / 3.6) * dt / 1000; // to km

            // Update driving data
            dispatch({
                type: 'UPDATE_DRIVING_DATA',
                payload: {
                    acceleration: longitudinalAcceleration,
                    lateralG,
                    speed: newSpeed,
                    distance: drivingData.distance + distanceChange,
                    maxSpeed: Math.max(drivingData.maxSpeed, newSpeed),
                    maxAcceleration: Math.max(drivingData.maxAcceleration, longitudinalAcceleration),
                    minAcceleration: Math.min(drivingData.minAcceleration, longitudinalAcceleration),
                },
            });

            // Detect harsh events
            // Detect harsh events with score penalties
            if (longitudinalAcceleration > DEFAULT_THRESHOLDS.hardAcceleration) {
                dispatch({ type: 'INCREMENT_STAT', stat: 'hardAccelCount' });
                dispatch({ type: 'UPDATE_SCORE', score: Math.max(0, stats.drivingScore - 2) });
                addLog('检测到急加速！请平稳加速。', 'warning');
            }

            if (longitudinalAcceleration < DEFAULT_THRESHOLDS.hardBraking) {
                dispatch({ type: 'INCREMENT_STAT', stat: 'hardBrakeCount' });
                dispatch({ type: 'UPDATE_SCORE', score: Math.max(0, stats.drivingScore - 3) });
                addLog('检测到急刹车！请提前预判，平稳减速。', 'warning');
            }

            if (lateralG > DEFAULT_THRESHOLDS.hardTurn) {
                dispatch({ type: 'INCREMENT_STAT', stat: 'hardTurnCount' });
                dispatch({ type: 'UPDATE_SCORE', score: Math.max(0, stats.drivingScore - 2) });
                addLog('检测到急转弯！转弯时请减速。', 'warning');
            }

            if (newSpeed > DEFAULT_THRESHOLDS.speeding) {
                dispatch({ type: 'INCREMENT_STAT', stat: 'speedingCount' });
                dispatch({ type: 'UPDATE_SCORE', score: Math.max(0, stats.drivingScore - 5) });
                addLog(`检测到超速！当前速度 ${newSpeed.toFixed(1)} km/h，请减速。`, 'warning');
            }

            // NOTE: Continuous score calculation removed to allow AI score to persist
            /*
            const score = Math.max(
                0,
                100 -
                stats.hardAccelCount * 2 -
                stats.hardBrakeCount * 3 -
                stats.hardTurnCount * 2 -
                stats.speedingCount * 5
            );
            dispatch({ type: 'UPDATE_SCORE', score });
            */
        },
        [state, dispatch, addLog]
    );

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            subscription.accelerometer?.remove();
            subscription.gyroscope?.remove();
        };
    }, [subscription]);

    return {
        isActive: state.isActive,
        sensorData: state.sensorData,
        drivingData: state.drivingData,
        stats: state.stats,
        accelerationHistory: state.accelerationHistory,
        logs: state.logs,
        startSensors,
        stopSensors,
        resetData,
    };
}
