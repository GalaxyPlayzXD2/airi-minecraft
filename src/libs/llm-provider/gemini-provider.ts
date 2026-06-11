import type { LLMCompletionResponse, LLMMessage, LLMProvider } from './types'
import { useLogger } from '../../utils/logger'

const logger = useLogger()

interface GeminiPart {
  text?: string
}

interface GeminiContent {
  role: string
  parts: GeminiPart[]
}

interface GeminiCandidate {
  content: {
    parts: GeminiPart[]
  }
  finishReason: string
}

interface GeminiUsageMetadata {
  promptTokenCount?: number
  candidatesTokenCount?: number
  totalTokenCount?: number
}

interface GeminiChatResponse {
  candidates?: GeminiCandidate[]
  usageMetadata?: GeminiUsageMetadata
  error?: {
    code: number
    message: string
  }
}

interface GeminiModelsResponse {
  models?: Array<{
    name: string
  }>
  error?: {
    code: number
    message: string
  }
}

export class GeminiProvider implements LLMProvider {
  type = 'gemini' as const
  name = 'Google Gemini'
  private apiKey: string
  private model: string
  private temperature: number
  private maxTokens: number
  private topP: number
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models'

  constructor(config: {
    apiKey: string
    model: string
    temperature?: number
    maxTokens?: number
    topP?: number
  }) {
    this.apiKey = config.apiKey
    this.model = config.model
    this.temperature = config.temperature ?? 0.7
    this.maxTokens = config.maxTokens ?? 4096
    this.topP = config.topP ?? 1
  }

  async testConnection(): Promise<boolean> {
    try {
      logger.log('Testing Gemini connection...')
      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'GET',
      })

      if (response.ok) {
        const data = await response.json() as GeminiModelsResponse
        if (data.models && data.models.length > 0) {
          logger.log('✅ Gemini connection successful!')
          logger.log(`📊 Available models: ${data.models.map(m => m.name.split('/').pop()).join(', ')}`)
          return true
        }
      }

      if (response.status === 401) {
        logger.error('❌ Gemini connection failed: Invalid API key')
        return false
      }

      logger.error(`❌ Gemini connection failed: ${response.statusText}`)
      return false
    }
    catch (error) {
      logger.withError(error).error('❌ Gemini connection error')
      return false
    }
  }

  async sendMessage(messages: LLMMessage[], model?: string): Promise<LLMCompletionResponse> {
    try {
      const geminiContents: GeminiContent[] = messages
        .filter(msg => msg.role !== 'system') // Gemini handles system prompts differently
        .map(msg => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        }))

      // Add system message as first user message if present
      const systemMsg = messages.find(msg => msg.role === 'system')
      if (systemMsg) {
        geminiContents.unshift({
          role: 'user',
          parts: [{ text: systemMsg.content }],
        })
        geminiContents.splice(1, 0, {
          role: 'model',
          parts: [{ text: 'Understood. I will follow these instructions.' }],
        })
      }

      const modelName = model || this.model
      const response = await fetch(
        `${this.baseUrl}/${modelName}:generateContent?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: geminiContents,
            generationConfig: {
              temperature: this.temperature,
              maxOutputTokens: this.maxTokens,
              topP: this.topP,
            },
          }),
        },
      )

      const data = await response.json() as GeminiChatResponse

      if (!response.ok || data.error) {
        return {
          content: '',
          error: {
            message: data.error?.message || 'Gemini API error',
            code: String(data.error?.code),
          },
        }
      }

      if (!data.candidates || data.candidates.length === 0) {
        return {
          content: '',
          error: {
            message: 'No candidates in Gemini response',
          },
        }
      }

      const content = data.candidates[0].content.parts[0].text || ''

      return {
        content,
        usage: {
          promptTokens: data.usageMetadata?.promptTokenCount,
          completionTokens: data.usageMetadata?.candidatesTokenCount,
          totalTokens: data.usageMetadata?.totalTokenCount,
        },
      }
    }
    catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      logger.withError(error).error('Gemini API error')
      return {
        content: '',
        error: {
          message: errorMessage,
        },
      }
    }
  }

  async sendCompletion(prompt: string, model?: string): Promise<LLMCompletionResponse> {
    return this.sendMessage([{ role: 'user', content: prompt }], model)
  }
}
