const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

let embeddedServer = null;
let activeMode = "disconnected"; // "external" | "embedded" | "disconnected"

async function connectDB(overrideUri = null) {
  const uri = overrideUri || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/exam_aptitude";
  const allowEmbedded = String(process.env.USE_EMBEDDED_MONGO || "true").toLowerCase() !== "false";

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: overrideUri ? 5000 : 2500,
    });
    activeMode = "external";
    console.log(`[MongoDB] Connected to external MongoDB: ${maskUri(uri)}`);
    return { mode: activeMode, uri };
  } catch (err) {
    if (overrideUri || !allowEmbedded) {
      throw new Error(`Failed to connect to MongoDB at ${maskUri(uri)}: ${err.message}`);
    }
    console.warn(`[MongoDB] Could not reach ${maskUri(uri)} (${err.message}).`);
    console.log("[MongoDB] Starting embedded persistent MongoDB server (WiredTiger)...");

    const { MongoMemoryServer } = require("mongodb-memory-server");
    const dbPath = path.join(__dirname, "..", "data", "mongodb");
    fs.mkdirSync(dbPath, { recursive: true });

    embeddedServer = await MongoMemoryServer.create({
      instance: {
        dbName: "exam_aptitude",
        dbPath,
        storageEngine: "wiredTiger",
      },
    });
    const memUri = embeddedServer.getUri("exam_aptitude");
    await mongoose.connect(memUri);
    activeMode = "embedded";
    console.log(`[MongoDB] Embedded persistent MongoDB ready (dbPath: ${dbPath})`);
    return { mode: activeMode, uri: memUri };
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (embeddedServer) {
    await embeddedServer.stop();
    embeddedServer = null;
  }
  activeMode = "disconnected";
}

function getDbMode() {
  return activeMode;
}

function maskUri(uri) {
  return String(uri).replace(/:\/\/([^:@/]+):([^@/]+)@/, "://$1:***@");
}

module.exports = { connectDB, disconnectDB, getDbMode };
