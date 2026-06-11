/**
 * Unified LLM Provider Types
 * Supports both OpenAI and Google Gemini APIs
 */

export type LLMProviderType = 'openai' | 'gemini'

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface LLMCompletionResponse {
  content: string
  usage?: {
    promptTokens?: number
    completionTokens?: number
    totalTokens?: number
  }
  error?: {
    message: string
    code?: string
  }
}

export interface LLMProviderConfig {
  type: LLMProviderType
  apiKey: string
  model: string
  baseUrl?: string // For OpenAI custom endpoints
  temperature?: number
  maxTokens?: number
  topP?: number
}

export interface LLMProvider {
  type: LLMProviderType
  name: string
  testConnection(): Promise<boolean>
  sendMessage(messages: LLMMessage[], model?: string): Promise<LLMCompletionResponse>
  sendCompletion(prompt: string, model?: string): Promise<LLMCompletionResponse>
}
