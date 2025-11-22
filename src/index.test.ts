import { N8nTgTrigger } from './index';
import { TriggerConfig } from './types';

jest.mock('tg-lisa');

const mockConnect = jest.fn();
const mockDisconnect = jest.fn();
const mockAddChatListener = jest.fn();
const mockRemoveChatListener = jest.fn();

jest.mock('tg-lisa', () => ({
  TgLisa: jest.fn().mockImplementation(() => ({
    connect: mockConnect,
    disconnect: mockDisconnect,
    addChatListener: mockAddChatListener,
    removeChatListener: mockRemoveChatListener,
  })),
}));

global.fetch = jest.fn();

describe('N8nTgTrigger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    });
  });

  describe('constructor', () => {
    it('should create instance with valid config', () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111', '222'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      expect(trigger).toBeInstanceOf(N8nTgTrigger);
    });

    it('should use default session path when not provided', () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      expect(trigger).toBeInstanceOf(N8nTgTrigger);
    });

    it('should throw error when api_id is missing', () => {
      const config = {
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      } as any;

      expect(() => new N8nTgTrigger(config)).toThrow('api_id and api_hash are required');
    });

    it('should throw error when api_hash is missing', () => {
      const config = {
        api_id: 123456,
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      } as any;

      expect(() => new N8nTgTrigger(config)).toThrow('api_id and api_hash are required');
    });

    it('should throw error when webhookUrl is missing', () => {
      const config = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
      } as any;

      expect(() => new N8nTgTrigger(config)).toThrow('webhookUrl is required');
    });

    it('should throw error when chatIds is empty', () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: [],
        webhookUrl: 'https://example.com/webhook',
      };

      expect(() => new N8nTgTrigger(config)).toThrow('chatIds array is required and must not be empty');
    });

    it('should throw error when chatIds is missing', () => {
      const config = {
        api_id: 123456,
        api_hash: 'test_hash',
        webhookUrl: 'https://example.com/webhook',
      } as any;

      expect(() => new N8nTgTrigger(config)).toThrow('chatIds array is required and must not be empty');
    });
  });

  describe('start', () => {
    it('should initialize TelegramClient and connect', async () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        sessionFilePath: './custom-session.txt',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();

      expect(mockConnect).toHaveBeenCalled();
      expect(mockAddChatListener).toHaveBeenCalledWith('111', expect.any(Function));
    });

    it('should add listeners for all chatIds', async () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111', '222', '333'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();

      expect(mockAddChatListener).toHaveBeenCalledTimes(3);
      expect(mockAddChatListener).toHaveBeenCalledWith('111', expect.any(Function));
      expect(mockAddChatListener).toHaveBeenCalledWith('222', expect.any(Function));
      expect(mockAddChatListener).toHaveBeenCalledWith('333', expect.any(Function));
    });

    it('should send message to webhook when received', async () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();

      const handler = mockAddChatListener.mock.calls[0][1];
      const testMessage = {
        chatId: '111',
        text: 'Hello',
        id: 1,
        date: 1234567890,
      };

      await handler(testMessage);

      expect(global.fetch).toHaveBeenCalledWith(
        'https://example.com/webhook',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: expect.stringContaining('"chatId":"111"'),
        })
      );
    });

    it('should handle webhook errors gracefully', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      });

      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();

      const handler = mockAddChatListener.mock.calls[0][1];
      const testMessage = {
        chatId: '111',
        text: 'Hello',
      };

      await handler(testMessage);

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle fetch exceptions', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();

      const handler = mockAddChatListener.mock.calls[0][1];
      const testMessage = {
        chatId: '111',
        text: 'Hello',
      };

      await handler(testMessage);

      expect(consoleErrorSpy).toHaveBeenCalledWith('Error sending webhook:', expect.any(Error));
      consoleErrorSpy.mockRestore();
    });
  });

  describe('stop', () => {
    it('should remove all listeners and disconnect', async () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111', '222'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await trigger.start();
      await trigger.stop();

      expect(mockRemoveChatListener).toHaveBeenCalledTimes(2);
      expect(mockDisconnect).toHaveBeenCalled();
    });

    it('should handle stop without start', async () => {
      const config: TriggerConfig = {
        api_id: 123456,
        api_hash: 'test_hash',
        chatIds: ['111'],
        webhookUrl: 'https://example.com/webhook',
      };

      const trigger = new N8nTgTrigger(config);
      await expect(trigger.stop()).resolves.not.toThrow();
    });
  });
});
