import { MongoClient, type Db } from 'mongodb'

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/amit_portfolio'
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || 'amit_portfolio'

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined
}

function getClientPromise(): Promise<MongoClient> {
  if (!global._mongoClientPromise) {
    const client = new MongoClient(MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    })
    global._mongoClientPromise = client.connect()
  }
  return global._mongoClientPromise
}

export async function getAnalyticsDb(): Promise<Db> {
  const client = await getClientPromise()
  return client.db(MONGODB_DB_NAME)
}
