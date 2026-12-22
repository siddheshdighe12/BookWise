import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import readline from 'readline';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export interface ProvisionAdminInput {
  email: string;
  password: string;
  name?: string;
}

export interface ProvisionAdminResult {
  status: 'created' | 'already_exists';
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateAdminInput(input: ProvisionAdminInput): {
  email: string;
  password: string;
  name: string;
} {
  const email = (input.email || '').trim().toLowerCase();
  const password = input.password || '';
  const name = (input.name || 'BookWise Administrator').trim();

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new Error('A valid administrator email address is required.');
  }

  if (password.length < 8) {
    throw new Error('Administrator password must be at least 8 characters long.');
  }

  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error(
      'Administrator password must contain at least one uppercase letter, one lowercase letter, and one number.'
    );
  }

  return { email, password, name };
}

/**
 * Idempotently provisions an ADMIN user account.
 * - If an ADMIN with the email already exists, returns { status: 'already_exists' } without changes.
 * - If a non-ADMIN user (CUSTOMER/PROVIDER) exists with the email, throws a conflict error without promoting.
 * - Otherwise creates a new ADMIN account with a bcrypt-hashed password.
 */
export async function provisionAdmin(
  prisma: Pick<PrismaClient, 'user'>,
  rawInput: ProvisionAdminInput
): Promise<ProvisionAdminResult> {
  const { email, password, name } = validateAdminInput(rawInput);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
    },
  });

  if (existing) {
    if (existing.role === 'ADMIN') {
      return {
        status: 'already_exists',
        user: existing,
      };
    }

    throw new Error(
      `CONFLICT: Account "${email}" already exists with role "${existing.role}". Refusing to silently promote a non-admin account.`
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const created = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role: 'ADMIN',
      isVerified: true,
      emailVerifiedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
    },
  });

  return {
    status: 'created',
    user: created,
  };
}

function promptLine(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const stdin = process.stdin;
    const onData = (char: Buffer) => {
      const str = char.toString('utf8');
      if (str === '\r' || str === '\n' || str === '\u0004') {
        stdin.removeListener('data', onData);
      }
    };

    if (stdin.isTTY) {
      stdin.on('data', onData);
    }

    // Silence echoed characters by overriding _writeToOutput when TTY is available
    const origWrite = (rl as any)._writeToOutput;
    let muted = false;
    (rl as any)._writeToOutput = function (stringToWrite: string) {
      if (muted) {
        (rl as any).output.write('*');
      } else {
        origWrite.call(rl, stringToWrite);
      }
    };

    rl.question(question, (answer) => {
      muted = false;
      (rl as any).output.write('\n');
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

async function runCli() {
  const email = process.env.ADMIN_EMAIL || (await promptLine('Admin Email: '));
  const name = process.env.ADMIN_NAME || (await promptLine('Admin Name (default: BookWise Administrator): '));
  const password = process.env.ADMIN_PASSWORD || (await promptHidden('Admin Password: '));

  const prisma = new PrismaClient();
  try {
    const result = await provisionAdmin(prisma, { email, password, name: name || undefined });

    if (result.status === 'already_exists') {
      console.log(`ADMIN account already exists: ${result.user.email} (id: ${result.user.id}). No changes made.`);
    } else {
      console.log(`ADMIN account created successfully: ${result.user.email} (id: ${result.user.id}, role: ${result.user.role}).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('Admin provisioning failed:', err.message);
    process.exit(1);
  });
}
