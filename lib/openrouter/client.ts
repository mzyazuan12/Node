// ============================================
// OpenRouter API Client
// Single wrapper for all LLM calls
// ============================================

import {
    OpenRouterRequest,
    OpenRouterResponse,
    OpenRouterMessage,
} from './types';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

interface ClientOptions {
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
}

/**
 * OpenRouter API client wrapper
 */
export class OpenRouterClient {
    private apiKey: string;
    private model: string;

    constructor() {
        this.apiKey = process.env.OPENROUTER_API_KEY || '';
        this.model = process.env.OPENROUTER_MODEL || 'xiaomi/mimo-v2-flash:free';

        if (!this.apiKey) {
            console.warn('[OpenRouter] No API key configured');
        }
    }

    /**
     * Send a chat completion request to OpenRouter
     */
    async chat(
        messages: OpenRouterMessage[],
        options: ClientOptions = {}
    ): Promise<{ content: string; usage: { prompt: number; completion: number } }> {
        const {
            temperature = 0.3,
            maxTokens = 4096,
            jsonMode = false,
        } = options;

        const request: OpenRouterRequest = {
            model: this.model,
            messages,
            temperature,
            max_tokens: maxTokens,
        };

        if (jsonMode) {
            request.response_format = { type: 'json_object' };
        }

        try {
            const response = await fetch(OPENROUTER_API_URL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://node-app.dev',
                    'X-Title': 'Node App',
                },
                body: JSON.stringify(request),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
            }

            const data: OpenRouterResponse = await response.json();

            if (!data.choices || data.choices.length === 0) {
                throw new Error('No response from OpenRouter');
            }

            const content = data.choices[0].message.content;

            console.log(`[OpenRouter] Tokens used: ${data.usage.total_tokens} (prompt: ${data.usage.prompt_tokens}, completion: ${data.usage.completion_tokens})`);

            return {
                content,
                usage: {
                    prompt: data.usage.prompt_tokens,
                    completion: data.usage.completion_tokens,
                },
            };
        } catch (error) {
            console.error('[OpenRouter] Request failed:', error);
            throw error;
        }
    }

    /**
     * Send a request and parse JSON response
     */
    async chatJSON<T>(
        messages: OpenRouterMessage[],
        options: ClientOptions = {}
    ): Promise<{ data: T; usage: { prompt: number; completion: number } }> {
        const result = await this.chat(messages, { ...options, jsonMode: true });

        try {
            // Try to extract JSON from the response
            let jsonContent = result.content.trim();

            // Handle markdown code blocks
            if (jsonContent.startsWith('```json')) {
                jsonContent = jsonContent.slice(7);
            }
            if (jsonContent.startsWith('```')) {
                jsonContent = jsonContent.slice(3);
            }
            if (jsonContent.endsWith('```')) {
                jsonContent = jsonContent.slice(0, -3);
            }
            jsonContent = jsonContent.trim();

            const data = JSON.parse(jsonContent) as T;
            return { data, usage: result.usage };
        } catch (error) {
            // Check for truncation indicators
            const isTruncated = this.detectTruncation(result.content, options.maxTokens, result.usage.completion);
            
            if (isTruncated) {
                console.error('[OpenRouter] Response was truncated (hit max tokens limit)');
                console.error(`[OpenRouter] Used ${result.usage.completion} completion tokens, max was ${options.maxTokens || 4096}`);
                throw new Error('LLM response was truncated - try with fewer files or simpler changes');
            }

            console.error('[OpenRouter] Failed to parse JSON response:', result.content.slice(0, 500) + '...');
            throw new Error('Failed to parse LLM response as JSON');
        }
    }

    /**
     * Detect if a response was likely truncated
     */
    private detectTruncation(content: string, maxTokens?: number, completionTokens?: number): boolean {
        // Check if we hit the exact token limit
        if (maxTokens && completionTokens && completionTokens >= maxTokens - 10) {
            return true;
        }

        // Check for incomplete JSON patterns
        const trimmed = content.trim();
        
        // JSON should end with } or ] (after stripping markdown)
        let jsonEnd = trimmed;
        if (jsonEnd.endsWith('```')) {
            jsonEnd = jsonEnd.slice(0, -3).trim();
        }
        
        // If it doesn't end with a proper JSON terminator, likely truncated
        if (!jsonEnd.endsWith('}') && !jsonEnd.endsWith(']')) {
            return true;
        }

        // Count braces to check for balance
        const openBraces = (content.match(/{/g) || []).length;
        const closeBraces = (content.match(/}/g) || []).length;
        const openBrackets = (content.match(/\[/g) || []).length;
        const closeBrackets = (content.match(/\]/g) || []).length;

        if (openBraces > closeBraces || openBrackets > closeBrackets) {
            return true;
        }

        return false;
    }

    /**
     * Validate that the response matches an expected schema
     */
    validateSchema<T>(
        data: unknown,
        requiredFields: (keyof T)[]
    ): data is T {
        if (typeof data !== 'object' || data === null) {
            return false;
        }

        for (const field of requiredFields) {
            if (!(field in data)) {
                console.warn(`[OpenRouter] Missing required field: ${String(field)}`);
                return false;
            }
        }

        return true;
    }
}

// Singleton instance
let clientInstance: OpenRouterClient | null = null;

export function getOpenRouterClient(): OpenRouterClient {
    if (!clientInstance) {
        clientInstance = new OpenRouterClient();
    }
    return clientInstance;
}
