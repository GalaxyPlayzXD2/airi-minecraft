import * as readline from 'readline'
import type { LLMProviderType } from '../libs/llm-provider'
import { LLMProviderFactory } from '../libs/llm-provider'
import { useLogger } from './logger'

const logger = useLogger()

interface CliConfig {
  llmProvider: LLMProviderType
  apiKey: string
  model: string
  baseUrl?: string
  botUsername: string
  botHostname: string
  botPort: number
  botPassword?: string
  botVersion: string
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer.trim())
    })
  })
}

function closeInterface(): Promise<void> {
  return new Promise((resolve) => {
    rl.close()
    resolve()
  })
}

export async function interactiveCLIConfig(): Promise<CliConfig> {
  logger.log('\n========================================')
  logger.log('🤖 Airi Minecraft Bot Configuration')
  logger.log('========================================\n')

  // LLM Provider Selection
  logger.log('📡 LLM Provider Configuration')
  logger.log('Available providers:')
  LLMProviderFactory.getSupportedProviders().forEach((provider, index) => {
    logger.log(`  ${index + 1}. ${LLMProviderFactory.getProviderName(provider)}`)
  })

  let providerChoice = ''
  while (!['1', '2'].includes(providerChoice)) {
    providerChoice = await question('Select provider (1 for OpenAI, 2 for Gemini): ')
  }

  const llmProvider: LLMProviderType = providerChoice === '1' ? 'openai' : 'gemini'
  logger.log(`✅ Selected: ${LLMProviderFactory.getProviderName(llmProvider)}\n`)

  // API Key
  const apiKey = await question(`🔑 Enter your ${LLMProviderFactory.getProviderName(llmProvider)} API Key: `)
  if (!apiKey) {
    throw new Error('API Key is required')
  }

  // Model Configuration
  let modelHint = ''
  if (llmProvider === 'openai') {
    modelHint = ' (e.g., gpt-4, gpt-3.5-turbo, deepseek-chat)'
  }
  else {
    modelHint = ' (e.g., gemini-2.0-flash, gemini-1.5-pro)'
  }
  const model = await question(`🧠 Enter the model name${modelHint}: `)
  if (!model) {
    throw new Error('Model name is required')
  }

  let baseUrl: string | undefined
  if (llmProvider === 'openai') {
    const customBase = await question(
      'Optional: Enter custom API base URL (press Enter to skip): ',
    )
    if (customBase) {
      baseUrl = customBase
    }
  }

  // Minecraft Bot Configuration
  logger.log('\n🎮 Minecraft Bot Configuration')
  const botUsername = await question('Bot username (default: airi-bot): ')
  const botHostname = await question('Server hostname/IP (default: localhost): ')
  const botPortStr = await question('Server port (default: 25565): ')
  const botPassword = await question('Server password (optional, press Enter to skip): ')
  const botVersion = await question('Minecraft version (default: 1.20): ')

  const config: CliConfig = {
    llmProvider,
    apiKey,
    model,
    baseUrl,
    botUsername: botUsername || 'airi-bot',
    botHostname: botHostname || 'localhost',
    botPort: botPortStr ? Number.parseInt(botPortStr) : 25565,
    botPassword: botPassword || undefined,
    botVersion: botVersion || '1.20',
  }

  return config
}

export async function testLLMConnection(config: CliConfig): Promise<boolean> {
  logger.log(`\n🧪 Testing ${LLMProviderFactory.getProviderName(config.llmProvider)} connection...`)

  try {
    const provider = LLMProviderFactory.createProvider({
      type: config.llmProvider,
      apiKey: config.apiKey,
      model: config.model,
      baseUrl: config.baseUrl,
    })

    const isConnected = await provider.testConnection()

    if (isConnected) {
      logger.log('✨ Configuration verified successfully!\n')

      // Send a test message
      logger.log('📨 Sending test message...')
      const response = await provider.sendMessage([
        {
          role: 'user',
          content: 'Say "Hello from Airi! I am ready to help you play Minecraft." in exactly these words.',
        },
      ])

      if (response.error) {
        logger.error(`❌ Test message failed: ${response.error.message}`)
        return false
      }

      logger.log(`\n🎉 ${LLMProviderFactory.getProviderName(config.llmProvider)} Response:\n`)
      logger.log(`📝 "${response.content}"\n`)
      logger.log(`📊 Tokens used - Total: ${response.usage?.totalTokens || 'N/A'}`)
      logger.log('✅ LLM provider is working correctly!\n')

      return true
    }
    else {
      logger.error('❌ Connection test failed. Please check your API key and settings.\n')
      return false
    }
  }
  catch (error) {
    logger.withError(error).error('❌ Connection test error')
    return false
  }
}

export async function displayConfig(config: CliConfig): Promise<void> {
  logger.log('\n========================================')
  logger.log('📋 Configuration Summary')
  logger.log('========================================')
  logger.log(`Provider: ${LLMProviderFactory.getProviderName(config.llmProvider)}`)
  logger.log(`Model: ${config.model}`)
  logger.log(`API Key: ${config.apiKey.substring(0, 4)}${'*'.repeat(Math.max(0, config.apiKey.length - 8))}${config.apiKey.slice(-4)}`)
  if (config.baseUrl) {
    logger.log(`Base URL: ${config.baseUrl}`)
  }
  logger.log(`\nBot Username: ${config.botUsername}`)
  logger.log(`Server: ${config.botHostname}:${config.botPort}`)
  logger.log(`Version: ${config.botVersion}`)
  logger.log('========================================\n')
}

export function closereadline(): Promise<void> {
  return closeInterface()
}
