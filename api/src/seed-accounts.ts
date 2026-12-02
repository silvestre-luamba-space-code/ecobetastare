import 'dotenv/config';
import crypto from 'node:crypto';
import { supabase } from './database.js';

interface SeedAccount {
  id: string;
  name: string;
  phone: string;
  role: 'admin' | 'manager' | 'agent' | 'user';
  roleLabel: string;
  accessCodeEnv: string;
}

const accounts: SeedAccount[] = [
  {
    id: 'usr_seed-silvestre-luamba',
    name: 'Silvestre Luamba',
    phone: '+244925281345',
    role: 'admin',
    roleLabel: 'Administrador',
    accessCodeEnv: 'SEED_ADMIN_ACCESS_CODE',
  },
  {
    id: 'usr_seed-ana-patricia',
    name: 'Ana Patricia',
    phone: '+244937952572',
    role: 'manager',
    roleLabel: 'Gestor operacional',
    accessCodeEnv: 'SEED_MANAGER_ACCESS_CODE',
  },
  {
    id: 'usr_seed-sandra-miguel-domingos',
    name: 'Sandra Miguel Domingos',
    phone: '+244944615105',
    role: 'agent',
    roleLabel: 'Agente regional',
    accessCodeEnv: 'SEED_AGENT_ACCESS_CODE',
  },
  {
    id: 'usr_seed-antonia-mulemba',
    name: 'Antonia Mulemba',
    phone: '+244933600132',
    role: 'user',
    roleLabel: 'Participante',
    accessCodeEnv: 'SEED_PARTICIPANT_ACCESS_CODE',
  },
];

function hashAccessCode(code: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(code, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function getAccessCode(account: SeedAccount): string {
  const code = process.env[account.accessCodeEnv]?.trim();
  if (!code || !/^\d{6,12}$/.test(code)) {
    throw new Error(`${account.accessCodeEnv} must contain a 6-12 digit access code.`);
  }
  return code;
}

async function seedUser(account: SeedAccount, accessCodeHash: string): Promise<string> {
  const { data: existing, error: lookupError } = await supabase
    .from('users')
    .select('id,role')
    .eq('phone', account.phone)
    .maybeSingle();
  if (lookupError) throw new Error(`Could not find ${account.name}: ${lookupError.message}`);
  if (existing && existing.role !== account.role) {
    throw new Error(
      `${account.phone} already belongs to a "${existing.role}" account; expected "${account.role}".`,
    );
  }

  const userId = existing?.id ?? account.id;
  const fields = {
    name: account.name,
    role: account.role,
    role_label: account.roleLabel,
    phone: account.phone,
    status: 'active' as const,
    access_code_hash: accessCodeHash,
    updated_at: new Date().toISOString(),
  };
  const { error } = existing
    ? await supabase.from('users').update(fields).eq('id', userId)
    : await supabase.from('users').insert({ id: userId, ...fields });
  if (error) throw new Error(`Could not seed ${account.name}: ${error.message}`);
  return userId;
}

async function seedAgent(account: SeedAccount, userId: string, accessCodeHash: string): Promise<void> {
  const { data: existing, error: lookupError } = await supabase
    .from('agents')
    .select('id,user_id')
    .eq('phone', account.phone)
    .maybeSingle();
  if (lookupError) throw new Error(`Could not find agent ${account.name}: ${lookupError.message}`);
  if (existing?.user_id && existing.user_id !== userId) {
    throw new Error(`${account.phone} is already linked to a different user account.`);
  }

  const fields = {
    user_id: userId,
    name: account.name,
    phone: account.phone,
    badge_title: 'STARE SCHOOL AGENT',
    badge_role: account.roleLabel,
    zone: 'Stare Beach, Luanda',
    location: 'Stare Beach, Luanda',
    province: 'Luanda',
    status: 'active' as const,
    access_code_hash: accessCodeHash,
    updated_at: new Date().toISOString(),
  };
  const { error } = existing
    ? await supabase.from('agents').update(fields).eq('id', existing.id)
    : await supabase.from('agents').insert({
        id: 'agent-seed-stare-beach-sandra-miguel-domingos',
        ...fields,
      });
  if (error) throw new Error(`Could not seed agent ${account.name}: ${error.message}`);
}

async function seedAccounts(): Promise<void> {
  const preparedAccounts = accounts.map((account) => ({
    account,
    accessCode: getAccessCode(account),
  }));
  for (const { account, accessCode } of preparedAccounts) {
    const accessCodeHash = hashAccessCode(accessCode);
    const userId = await seedUser(account, accessCodeHash);
    if (account.role === 'agent') {
      await seedAgent(account, userId, accessCodeHash);
    }
    process.stdout.write(`Seeded ${account.role} account: ${account.name}\n`);
  }
}

seedAccounts().catch((error: unknown) => {
  console.error('Account seeding failed:', error);
  process.exitCode = 1;
});
