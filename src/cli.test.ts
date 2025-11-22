import { readFileSync } from 'fs';
import { resolve } from 'path';

jest.mock('fs');
jest.mock('./index');

const mockReadFileSync = readFileSync as jest.MockedFunction<typeof readFileSync>;

describe('CLI', () => {
  const originalArgv = process.argv;
  const originalExit = process.exit;
  const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

  beforeEach(() => {
    jest.clearAllMocks();
    process.exit = jest.fn() as any;
  });

  afterEach(() => {
    process.argv = originalArgv;
    consoleErrorSpy.mockRestore();
  });

  afterAll(() => {
    process.exit = originalExit;
  });

  it('should exit with error when no config path provided', () => {
    process.argv = ['node', 'cli.js'];
    
    jest.isolateModules(() => {
      require('./cli');
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Usage: n8n-tg-trigger --config <path-to-config.json>'
    );
    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('should exit with error when config file cannot be read', () => {
    process.argv = ['node', 'cli.js', '--config', 'invalid.json'];
    mockReadFileSync.mockImplementation(() => {
      throw new Error('File not found');
    });

    jest.isolateModules(() => {
      require('./cli');
    });

    expect(process.exit).toHaveBeenCalledWith(1);
  });

  it('should parse valid config file', () => {
    const validConfig = JSON.stringify({
      api_id: 123456,
      api_hash: 'test_hash',
      chatIds: [111],
      webhookUrl: 'https://example.com/webhook',
    });

    process.argv = ['node', 'cli.js', '--config', 'config.json'];
    mockReadFileSync.mockReturnValue(validConfig);

    jest.isolateModules(() => {
      require('./cli');
    });

    expect(mockReadFileSync).toHaveBeenCalledWith(
      resolve(process.cwd(), 'config.json'),
      'utf-8'
    );
  });
});

