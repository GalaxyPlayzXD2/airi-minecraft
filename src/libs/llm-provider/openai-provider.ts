import type { LLMCompletionResponse, LLMMessage, LLMProvider } from './types'
import { useLogger } from '../../utils/logger'

const logger = useLogger()

interface OpenAIMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

interface OpenAIChatResponse {
  choices: Array<{
    message: {
      content: string
    }
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  error?: {
    message: string
    code?: string
  }
}

export class OpenAIProvider implements LLMProvider {
  type = 'openai' as const
  name = 'OpenAI'
  private apiKey: string
  private baseUrl: string
  private model: string
  private temperature: number
  private maxTokens: number
  private topP: number

  constructor(config: {
    apiKey: string
    baseUrl?: string
    model: string
    temperature?: number
    maxTokens?: number
    topP?: number
  }) {
    this.apiKey = config.apiKey
    this.baseUrl = config.baseUrl || 'https://api.openai.com/v1'
    this.model = config.model
    this.temperature = config.temperature ?? 0.7
    this.maxTokens = config.maxTokens ?? 4096
    this.topP = config.topP ?? 1
  }

  async testConnection(): Promise<boolean> {
    try {
      logger.log('Testing OpenAI connection...')
      const response = await fetch(`${this.baseUrl}/models/${this.model}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      })

      if (response.ok) {
        logger.log('✅ OpenAI connection successful!')
        return true
      }
      else {
        logger.error(`❌ OpenAI connection failed: ${response.statusText}`)
        return false
      }
    }
    catch (error) {
      logger.withError(error).error('❌ OpenAI connection error')
      return false
    }
  }

  async sendMessage(messages: LLMMessage[], model?: string): Promise<LLMCompletionResponse> {
    try {
      const openaiMessages: OpenAIMessage[] = messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      }))

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: model || this.model,
          messages: openaiMessages,
          temperature: this.temperature,
          max_tokens: this.maxTokens,
          top_p: this.topP,
        }),
      })

      const data = await response.json() as OpenAIChatResponse

      if (!response.ok || data.error) {
        return {
          content: '',
          error: {
            message: data.error?.message || 'OpenAI API error',
            code: data.error?.code,
          },
        }
      }

      return {
        content: data.choices[0].message.content,
        usage: {
          promptTokens: data.usage?.prompt_tokens,
          completionTokens: data.usage?.completion_tokens,
          totalTokens: data.usage?.total_tokens,
        },
      }
    }
    catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      logger.withError(error).error('OpenAI API error')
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
