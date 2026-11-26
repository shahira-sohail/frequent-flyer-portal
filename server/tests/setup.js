import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { beforeAll, afterAll, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uriFilePath = path.join(__dirname, '.test-mongo-uri');

let localReplSet;

beforeAll(async () => {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri && fs.existsSync(uriFilePath)) {
    try {
      uri = fs.readFileSync(uriFilePath, 'utf8').trim();
    } catch {
      // Ignore read error
    }
  }

  if (!uri) {
    localReplSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: [{ launchTimeout: 60000 }]
    });
    uri = localReplSet.getUri();
  }

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
}, 120000);

beforeEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (localReplSet) {
    try {
      await localReplSet.stop({ force: true });
    } catch {
      // Ignore cleanup error
    }
  }
}, 60000);
