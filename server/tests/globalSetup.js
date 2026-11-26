import { MongoMemoryReplSet } from 'mongodb-memory-server';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uriFilePath = path.join(__dirname, '.test-mongo-uri');

let replSet;

export async function setup(options) {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [
      {
        launchTimeout: 180000
      }
    ]
  });
  const uri = replSet.getUri();
  process.env.TEST_MONGO_URI = uri;
  if (options && typeof options.provide === 'function') {
    options.provide('mongoUri', uri);
  }
  fs.writeFileSync(uriFilePath, uri, 'utf8');
}

export async function teardown() {
  try {
    if (fs.existsSync(uriFilePath)) {
      fs.unlinkSync(uriFilePath);
    }
  } catch {
    // Ignore cleanup errors
  }

  if (replSet) {
    try {
      await replSet.stop({ force: true });
    } catch {
      // Ignore transient cleanup locks on Windows
    }
  }
}
