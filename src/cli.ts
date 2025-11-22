#!/usr/bin/env node

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { N8nTgTrigger } from './index';
import { TriggerConfig } from './types';

function parseArgs(): string | null {
  const args = process.argv.slice(2);
  
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--config' && args[i + 1]) {
      return args[i + 1];
    }
  }
  
  return null;
}

function loadConfig(configPath: string): TriggerConfig {
  try {
    const fullPath = resolve(process.cwd(), configPath);
    const configContent = readFileSync(fullPath, 'utf-8');
    return JSON.parse(configContent);
  } catch (error) {
    console.error(`Failed to load config from ${configPath}:`, error);
    process.exit(1);
  }
}

async function main() {
  const configPath = parseArgs();
  
  if (!configPath) {
    console.error('Usage: n8n-tg-trigger --config <path-to-config.json>');
    process.exit(1);
  }

  const config = loadConfig(configPath);
  const trigger = new N8nTgTrigger(config);

  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    await trigger.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    await trigger.stop();
    process.exit(0);
  });

  try {
    await trigger.start();
    console.log('N8N Telegram Trigger started successfully');
  } catch (error) {
    console.error('Failed to start trigger:', error);
    process.exit(1);
  }
}

main();

