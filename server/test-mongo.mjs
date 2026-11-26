import { MongoMemoryReplSet } from 'mongodb-memory-server';

process.env.DEBUG = 'mongodb-memory-server:*';

async function test() {
  console.log('Testing MongoMemoryReplSet start...');
  try {
    const replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: [{ launchTimeout: 60000 }]
    });
    console.log('ReplSet started successfully, URI:', replSet.getUri());
    await replSet.stop({ force: true });
    console.log('ReplSet stopped successfully');
  } catch (err) {
    console.error('Error starting ReplSet:', err);
  }
}

test();
