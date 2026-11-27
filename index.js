// import express from "express"
// import cors from "cors"
// import 'dotenv/config'
// import { MongoClient, ObjectId } from 'mongodb';


// const app = express();

// app.use(cors());
// app.use(express.json());

// const client = new MongoClient(process.env.DB_URL);
// export async function connectToMongoDB() {
//   try {
//     await client.connect();
//     console.log("You successfully connected to MongoDB!");
//     return client;
//   } catch (err) {
//     console.dir(err);
//   }
// }

// const connectedClient = await connectToMongoDB();

// const db = connectedClient.db("rental-platform")
// const userCollection = db.collection("users")
// const equipmentCollection = db.collection("equipment")
// const rentalsCollection = db.collection("rentals")
// const profileCollection = db.collection("profile")


// // equipment API

// app.get("/equipment", async(req, res)=>{
//     const result = await equipmentCollection.find({}).toArray();
//     res.send(result)
// })

// // // Update user role
// app.patch("/users/:id/role", async (req, res) => {
//   const { role } = req.body;

//   if (!["customer", "owner", "admin"].includes(role)) {
//     return res.status(400).send({ message: "Invalid role" });
//   }

//   const result = await userCollection.updateOne(
//     { _id: new ObjectId(req.params.id) },
//     { $set: { role } }
//   );

//   res.send(result);
// });

// app.listen(process.env.PORT || 5000, ()=> {
//     console.log("Server is running on port 5000")
// })


import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";

const app = express();

app.use(cors());
app.use(express.json());

const client = new MongoClient(process.env.DB_URL);

const db = client.db("rental-platform");
const userCollection = db.collection("user");
const equipmentCollection = db.collection("equipment");
const rentalsCollection = db.collection("rentals");
const profileCollection = db.collection("profile");

// MongoDB connection
async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("Successfully connected to MongoDB!");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
    process.exit(1);
  }
}

// Equipment API
app.get("/equipment", async (req, res) => {
  try {
    const result = await equipmentCollection.find({}).toArray();
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch equipment" });
  }
});

// Get all users
app.get("/user", async (req, res) => {
  try {
    const result = await userCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    res.send(result);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Failed to fetch users" });
  }
});

// Update user role
app.patch("/user/:id/role", async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    // Validate MongoDB ID
    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid user ID" });
    }

    // Validate role
    if (!["customer", "owner", "admin"].includes(role)) {
      return res.status(400).send({ message: "Invalid role" });
    }

    const result = await userCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { role } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({ message: "User not found" });
    }

    res.send({ message: "User role updated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Failed to update user role" });
  }
});

// Start server
async function startServer() {
  await connectToMongoDB();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

startServer();
