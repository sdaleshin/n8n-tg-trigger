import { TgLisa } from 'tg-lisa';
import { TriggerConfig, TelegramMessage } from './types';

export { TriggerConfig, TelegramMessage };

const DEFAULT_SESSION_PATH = './telegram-session.txt';

export class N8nTgTrigger {
  private client: TgLisa;
  private config: TriggerConfig;
  private listeners: Map<string, (message: any) => void> = new Map();

  constructor(config: TriggerConfig) {
    this.validateConfig(config);
    this.config = {
      ...config,
      sessionFilePath: config.sessionFilePath || DEFAULT_SESSION_PATH,
    };
    
    this.client = new TgLisa({
      apiId: this.config.api_id,
      apiHash: this.config.api_hash,
      sessionFilePath: this.config.sessionFilePath,
    });
  }

  private validateConfig(config: TriggerConfig): void {
    if (!config.api_id || !config.api_hash) {
      throw new Error('api_id and api_hash are required');
    }
    if (!config.webhookUrl) {
      throw new Error('webhookUrl is required');
    }
    if (!config.chatIds || config.chatIds.length === 0) {
      throw new Error('chatIds array is required and must not be empty');
    }
  }

  async start(): Promise<void> {
    await this.client.connect();

    for (const chatId of this.config.chatIds) {
      const handler = async (message: any) => {
        await this.sendToWebhook(this.formatMessage(message));
      };
      
      this.listeners.set(chatId, handler);
      this.client.addChatListener(chatId, handler);
    }
  }

  private formatMessage(message: any): TelegramMessage {
    // Extract only JSON-safe properties, avoiding circular references
    const safeMessage: TelegramMessage = {
      chatId: message.chatId,
      text: message.text,
    };

    // Copy only primitive values and simple objects
    for (const key in message) {
      if (message.hasOwnProperty(key)) {
        const value = message[key];
        const type = typeof value;
        
        // Skip functions, TelegramClient objects, and other complex objects
        if (type === 'function' || value === null) {
          continue;
        }
        
        if (type === 'object') {
          // Skip objects that look like clients or have circular references
          if (value.constructor && value.constructor.name === 'TelegramClient') {
            continue;
          }
          // Try to serialize simple objects and arrays
          try {
            JSON.stringify(value);
            safeMessage[key] = value;
          } catch (e) {
            // Skip objects with circular references
            continue;
          }
        } else {
          // Copy primitive values
          safeMessage[key] = value;
        }
      }
    }

    return safeMessage;
  }

  private async sendToWebhook(message: TelegramMessage): Promise<void> {
    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      });

      if (!response.ok) {
        console.error(`Webhook request failed: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error('Error sending webhook:', error);
    }
  }

  async stop(): Promise<void> {
    for (const [chatId, handler] of this.listeners.entries()) {
      this.client.removeChatListener(chatId, handler);
    }
    this.listeners.clear();
    
    await this.client.disconnect();
  }
}

export default N8nTgTrigger;
