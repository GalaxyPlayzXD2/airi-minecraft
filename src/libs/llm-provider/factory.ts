import type { LLMProvider, LLMProviderConfig, LLMProviderType } from './types'
import { GeminiProvider } from './gemini-provider'
import { OpenAIProvider } from './openai-provider'

export class LLMProviderFactory {
  static createProvider(config: LLMProviderConfig): LLMProvider {
    switch (config.type) {
      case 'openai':
        return new OpenAIProvider({
          apiKey: config.apiKey,
          baseUrl: config.baseUrl,
          model: config.model,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
          topP: config.topP,
        })
      case 'gemini':
        return new GeminiProvider({
          apiKey: config.apiKey,
          model: config.model,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
          topP: config.topP,
        })
      default:
        throw new Error(`Unknown LLM provider: ${config.type}`)
    }
  }

  static getSupportedProviders(): LLMProviderType[] {
    return ['openai', 'gemini']
  }

  static getProviderName(type: LLMProviderType): string {
    switch (type) {
      case 'openai':
        return 'OpenAI'
      case 'gemini':
        return 'Google Gemini'
      default:
        return 'Unknown'
    }
  }
}

export { OpenAIProvider, GeminiProvider }
