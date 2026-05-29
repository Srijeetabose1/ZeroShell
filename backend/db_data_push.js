/**
 * db_data_push.js
 * Seed script to push initial server data to MongoDB Atlas.
 * Run with: node db_data_push.js
 */

const { MongoClient } = require("mongodb");
require("dotenv").config();

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/zeroshell";

const sampleServers = [
  {
    user_id: "demo_user",
    label: "Available Server",
    ssh_host: "server",
    ssh_ip: "10.50.60.104",
    ssh_username: "server",
    ssh_password: "demo_password",
  },
];

async function pushData() {
  const client = new MongoClient(MONGODB_URI);
  try {
    await client.connect();
    console.log("Connected to MongoDB Atlas");

    const db = client.db("zeroshell");
    const servers = db.collection("servers");

    for (const server of sampleServers) {
      await servers.updateOne(
        { user_id: server.user_id, ssh_ip: server.ssh_ip },
        { $set: server },
        { upsert: true }
      );
      console.log(`Upserted server: ${server.label} (${server.ssh_ip})`);
    }

    console.log("Data push complete.");
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await client.close();
  }
}

pushData();
