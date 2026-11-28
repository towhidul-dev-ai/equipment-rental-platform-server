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

// PUBLIC API: GET EQUIPMENT DETAILS

app.get("/equipment/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).send({ message: "Invalid equipment ID" });
    }

    const result = await equipmentCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!result) {
      return res.status(404).send({ message: "Equipment not found" });
    }

    res.send(result);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Failed to fetch equipment details" });
  }
});

// OWNER API 01: POST /owner/:ownerId/equipment
// ADD EQUIPMENT

app.post("/owner/:ownerId/equipment", async (req, res) => {
  try {
    const { ownerId } = req.params;

    if (!isValidId(ownerId)) {
      return res.status(400).send({ message: "Invalid owner ID" });
    }

    const {
      name,
      description,
      category,
      location,
      price,
      rentalType,
      quantity,
      condition,
      brand,
      model,
      image,
      terms,
    } = req.body;

    if (
      !name?.trim() ||
      !description?.trim() ||
      !category ||
      !location?.trim() ||
      price === undefined ||
      !rentalType ||
      quantity === undefined ||
      !condition ||
      !image
    ) {
      return res.status(400).send({
        message: "Please complete all required fields",
      });
    }

    const numericPrice = Number(price);
    const numericQuantity = Number(quantity);

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).send({ message: "Invalid rental price" });
    }

    if (!Number.isInteger(numericQuantity) || numericQuantity < 1) {
      return res.status(400).send({ message: "Invalid quantity" });
    }

    if (!validRentalTypes.includes(rentalType)) {
      return res.status(400).send({ message: "Invalid rental type" });
    }

    if (!validConditions.includes(condition)) {
      return res.status(400).send({ message: "Invalid condition" });
    }

    const owner = await userCollection.findOne({
      _id: new ObjectId(ownerId),
    });

    if (!owner) {
      return res.status(404).send({ message: "Owner account not found" });
    }

    const equipment = {
      name: name.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      price: numericPrice,
      rentalType,
      quantity: numericQuantity,
      condition,
      brand: brand || "",
      model: model || "",
      image,
      terms: terms || "",
      ownerId: new ObjectId(ownerId),
      ownerInfo: {
        name: owner.name,
        email: owner.email,
        image: owner.image || "",
      },
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await equipmentCollection.insertOne(equipment);

    res.status(201).send({
      success: true,
      message: "Equipment added successfully",
      insertedId: result.insertedId,
    });
  } catch (error) {
    console.error("Add equipment error:", error);
    res.status(500).send({ message: "Failed to add equipment" });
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
