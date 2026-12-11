import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);

export async function connectToDb() {
  await client.connect();

  const db = client.db("pomodoro");

  const users = db.collection("users");

  await users.createIndex(
    { username: 1 },
    {
      unique: true,
      name: "unique_username",
      collation: { locale: "en", strength: 2 },
    },
  );

  await users.createIndex(
    { email: 1 },
    {
      unique: true,
      name: "unique_email",
      collation: { locale: "en", strength: 2 },
    },
  );

  console.log("Database indexes verified");

  return db;
}
