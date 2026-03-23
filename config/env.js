import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

const portableExecutableDir = process.env.PORTABLE_EXECUTABLE_DIR || '';

const candidateEnvPaths = [
  portableExecutableDir ? path.join(portableExecutableDir, '.env') : '',
  path.join(process.cwd(), '.env'),
  path.join(path.dirname(process.execPath), '.env'),
].filter(Boolean);

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

if (!process.env.GEMINI_API_KEY) {
  throw new Error('A variável de ambiente GEMINI_API_KEY é obrigatória.');
}

export const config = {
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
  portableExecutableDir,
  whatsappSessionPath: process.env.WHATSAPP_SESSION_PATH
    || (portableExecutableDir
      ? path.join(portableExecutableDir, '.wwebjs_auth')
      : path.join(process.cwd(), '.wwebjs_auth'))
};
