import 'dotenv/config';
import crypto from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { supabase } from './database.js';

function ask(prompt: string): Promise<string> {
  const terminal = process.stdin;
  if (!terminal.isTTY || typeof terminal.setRawMode !== 'function') {
    return Promise.reject(new Error('Run this command in an interactive terminal.'));
  }

  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      terminal.removeListener('data', onData);
      terminal.setRawMode(false);
      terminal.pause();
    };
    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString()) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Account provisioning cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
          continue;
        }
        if (/^[0-9]$/.test(character)) {
          value += character;
          process.stdout.write('*');
        }
      }
    };
    process.stdout.write(prompt);
    terminal.setRawMode(true);
    terminal.resume();
    terminal.on('data', onData);
  });
}

function normalizePhone(value: string): string {
  const phone = value.trim().replace(/[\s()-]/g, '');
  if (/^\d{9}$/.test(phone)) return `+244${phone}`;
  if (/^\+?\d{8,15}$/.test(phone)) return phone.startsWith('+') ? phone : `+${phone}`;
  throw new Error('Invalid phone number.');
}

async function provisionManager(): Promise<void> {
  const input = createInterface({ input: process.stdin, output: process.stdout });
  let name: string;
  let phone: string;
  let nif: string;
  let role: 'admin' | 'manager';
  try {
    name = (await input.question('Manager name: ')).trim();
    phone = normalizePhone(await input.question('Manager phone: '));
    nif = (await input.question('NIF (optional): ')).trim().toUpperCase();
    const roleInput = (await input.question('Role (admin/manager, default admin): ')).trim();
    if (roleInput && roleInput !== 'admin' && roleInput !== 'manager') {
      throw new Error('Role must be admin or manager.');
    }
    role = roleInput === 'manager' ? 'manager' : 'admin';
  } finally {
    input.close();
  }

  if (name.length < 3) throw new Error('Manager name must contain at least 3 characters.');
  const accessCode = await ask('Access code (6-12 digits): ');
  if (!/^\d{6,12}$/.test(accessCode)) throw new Error('Access code must contain 6 to 12 digits.');

  const salt = crypto.randomBytes(16);
  const accessCodeHash = `${salt.toString('hex')}:${crypto
    .scryptSync(accessCode, salt, 64)
    .toString('hex')}`;
  const { data: existing, error: lookupError } = await supabase
    .from('users')
    .select('id,role')
    .eq('phone', phone)
    .maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  if (existing && !['admin', 'manager'].includes(existing.role)) {
    throw new Error('That phone number belongs to a non-manager account.');
  }

  const fields = {
    name,
    role,
    role_label: role === 'admin' ? 'Administrador' : 'Gestor operacional',
    phone,
    nif,
    status: 'active' as const,
    access_code_hash: accessCodeHash,
    updated_at: new Date().toISOString(),
  };
  const query = existing
    ? supabase.from('users').update(fields).eq('id', existing.id)
    : supabase.from('users').insert({
        ...fields,
        id: `manager_${crypto.randomUUID()}`,
      });
  const { error } = await query;
  if (error) throw new Error(error.message);
  if (existing) {
    const { error: sessionError } = await supabase
      .from('manager_sessions')
      .delete()
      .eq('user_id', existing.id);
    if (sessionError) throw new Error(sessionError.message);
  }
  process.stdout.write(`Provisioned ${role} account for ${phone}.\n`);
}

provisionManager().catch((error: unknown) => {
  console.error('Manager provisioning failed:', error);
  process.exitCode = 1;
});
