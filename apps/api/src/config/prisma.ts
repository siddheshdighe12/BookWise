import { PrismaClient } from '@prisma/client';
import { env } from './env';
import { attachPrismaRecovery } from './databaseRecovery';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  const client = new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

  attachPrismaRecovery(client);

  return client;
}

export const prisma = global.prismaGlobal || createPrismaClient();

if (env.NODE_ENV !== 'production') {
  global.prismaGlobal = prisma;
}
