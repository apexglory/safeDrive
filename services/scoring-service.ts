/**
 * Scoring Service - Uses LLM to evaluate driving behavior and provide feedback
 */
import { DrivingData, DrivingStats } from '@/types/sensor';
import { drivingAnalysisService } from './driving-analysis-service';

const ARK_API_URL = 'https://ark.cn-beijing.volces.com/api/v3/chat/completions';
const MODEL_ID = 'doubao-seed-1-6';
// Default API key (can be overridden via config)
let arkApiKey = 'c214f476-8bc2-4891-bb9c-ba5bc2b17e2b';

interface ScoringResult {
    score: number;
    feedback: string;
    suggestions: string[];
}

type LogCallback = (message: string, type: 'info' | 'success' | 'warning' | 'error') => void;
type ScoreCallback = (result: ScoringResult) => void;

class ScoringService {
    private static instance: ScoringService;
    private onLog: LogCallback | null = null;
    private onScore: ScoreCallback | null = null;
    private lastScoringTime = 0;
    private readonly SCORING_COOLDOWN_MS = 300000; // 300 seconds between LLM calls

    private constructor() { }

    static getInstance(): ScoringService {
        if (!ScoringService.instance) {
            ScoringService.instance = new ScoringService();
        }
        return ScoringService.instance;
    }

    setCallbacks(callbacks: {
        onLog?: LogCallback;
        onScore?: ScoreCallback;
    }) {
        if (callbacks.onLog) this.onLog = callbacks.onLog;
        if (callbacks.onScore) this.onScore = callbacks.onScore;
    }

    /**
     * Set API key for LLM scoring
     */
    setApiKey(key: string) {
        if (key) {
            arkApiKey = key;
        }
    }

    private log(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
        console.log(`[SCORING ${type}]`, message);
        this.onLog?.(message, type);
    }

    /**
     * Build prompt for LLM scoring
     */
    private buildPrompt(sensorData: DrivingData, stats: DrivingStats): string {
        return `你是一个专业的驾驶教练AI。请根据以下驾驶数据评估驾驶行为并给出评分。

当前传感器数据:
- 当前速度: ${sensorData.speed.toFixed(1)} km/h
- 当前加速度: ${sensorData.acceleration.toFixed(2)} m/s²
- 横向G值: ${sensorData.lateralG.toFixed(3)} G
- 行驶距离: ${sensorData.distance.toFixed(2)} km
- 最高速度: ${sensorData.maxSpeed.toFixed(1)} km/h
- 最大加速度: ${sensorData.maxAcceleration.toFixed(2)} m/s²
- 最大减速度: ${sensorData.minAcceleration.toFixed(2)} m/s²

驾驶行为统计:
- 急加速次数: ${stats.hardAccelCount}
- 急刹车次数: ${stats.hardBrakeCount}
- 急转弯次数: ${stats.hardTurnCount}
- 超速次数: ${stats.speedingCount}

请以JSON格式返回评估结果，格式如下:
{
  "score": <0-100的整数评分>,
  "feedback": "<一句话总体评价>",
  "suggestions": ["<建议1>", "<建议2>"]
}

只返回JSON，不要有其他文字。`;
    }

    /**
     * Request scoring from LLM
     * @param sensorData Current sensor/driving data
     * @param stats Driving statistics (from sensorStore)
     * @param forceRequest Ignore cooldown
     */
    async requestScoring(sensorData: DrivingData, stats: DrivingStats, forceRequest = false): Promise<ScoringResult | null> {
        const now = Date.now();

        // Check cooldown
        if (!forceRequest && now - this.lastScoringTime < this.SCORING_COOLDOWN_MS) {
            return null;
        }

        const prompt = this.buildPrompt(sensorData, stats);

        console.log("prompt", prompt)
        try {
            this.log('正在请求AI评分...', 'info');

            const response = await fetch(ARK_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${arkApiKey}`,
                },
                body: JSON.stringify({
                    model: MODEL_ID,
                    messages: [
                        {
                            role: 'user',
                            content: prompt,
                        },
                    ],
                    temperature: 0.3,
                    max_tokens: 500,
                    response_format: { type: 'json_object' },
                }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`API error: ${response.status} - ${errorText}`);
            }

            const data = await response.json();
            const content = data.choices?.[0]?.message?.content;

            if (!content) {
                throw new Error('Empty response from LLM');
            }

            // Parse JSON response
            const result = JSON.parse(content) as ScoringResult;
console.log("result",result)
            // Validate result
            if (isNaN(result.score)|| result.score < 0 || result.score > 100) {
                throw new Error('Invalid score in response');
            }

            this.lastScoringTime = now;

            // Update driving analysis service with LLM score
            drivingAnalysisService.updateScoreFromLLM(result.score);

            this.log(`AI评分完成: ${result.score}分`, 'success');
            this.onScore?.(result);

            return result;
        } catch (error) {
            this.log(`AI评分失败: ${error}`, 'error');
            return null;
        }
    }
}

export const scoringService = ScoringService.getInstance();
