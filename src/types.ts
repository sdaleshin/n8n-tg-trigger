export interface TriggerConfig {
  api_id: number;
  api_hash: string;
  sessionFilePath?: string;
  chatIds: string[];
  webhookUrl: string;
}

export interface TelegramMessage {
  chatId: string;
  text?: string;
  [key: string]: any;
}

