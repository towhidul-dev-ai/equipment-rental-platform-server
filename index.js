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


const VALID_RENTAL_TYPES = ["daily", "weekly", "monthly"];

const VALID_CONDITIONS = [
  "new",
  "like-new",
  "good",
  "fair",
];

const isValidObjectId = (id) => {
  return typeof id === "string" && ObjectId.isValid(id);
};

const isValidImageUrl = (value) => {
  try {
    const url = new URL(value);

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
};

const normalizeOptionalString = (value) => {
  if (typeof value !== "string") return "";

  return value.trim();
};

const sendError = (res, statusCode, message) => {
  return res.status(statusCode).json({
    success: false,
    message,
  });
};

////////////////


const isValidId = (id) => ObjectId.isValid(id);

const validRentalTypes = ["daily", "weekly", "monthly"];
const validConditions = ["new", "like-new", "good", "fair"];
const validStatuses = ["pending", "approved", "rejected"];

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

// GET ALL EQUIPMENT FOR ONE OWNER
// GET /owner/:ownerId/equipment

app.get(
  "/owner/:ownerId/equipment",
  /* verifyToken, */
  async (req, res) => {
    const { ownerId } = req.params;

    try {
      console.log("[MY EQUIPMENT] Request received:", ownerId);

      // Step 1: Validate owner ID
      if (!ObjectId.isValid(ownerId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid owner ID",
        });
      }

      const ownerObjectId = new ObjectId(ownerId);

      console.log("[MY EQUIPMENT] Searching owner...");

      // Step 2: Find owner
      let owner = await userCollection.findOne({
        _id: ownerObjectId,
      });

      // Support string-based IDs
      if (!owner) {
        owner = await userCollection.findOne({
          _id: ownerId,
        });
      }

      if (!owner) {
        console.log("[MY EQUIPMENT] Owner not found");

        return res.status(404).json({
          success: false,
          message: "Owner account not found",
        });
      }

      console.log("[MY EQUIPMENT] Owner found:", {
        id: String(owner._id),
        role: owner.role,
      });

      // Step 3: Check owner role
      if (owner.role !== "owner") {
        return res.status(403).json({
          success: false,
          message: "This account is not an equipment owner",
        });
      }

      console.log("[MY EQUIPMENT] Searching equipment...");

      // Step 4: Find equipment using either ID format
      const equipment = await equipmentCollection
        .find({
          ownerId: {
            $in: [owner._id, ownerObjectId, ownerId],
          },
        })
        .sort({ createdAt: -1 })
        .toArray();

      console.log(
        "[MY EQUIPMENT] Equipment found:",
        equipment.length
      );

      // Step 5: Send response
      return res.status(200).json({
        success: true,
        count: equipment.length,
        data: equipment,
      });
    } catch (error) {
      console.error("[MY EQUIPMENT] ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch owner equipment",
        error:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      });
    }
  }
);

// OWNER API 01: POST /owner/:ownerId/equipment
// ADD EQUIPMENT



app.post("/owner/:ownerId/equipment", /* verifyToken, */ async (req, res) => {
  try {
    const { ownerId } = req.params;

    console.log("[ADD EQUIPMENT] Request received:", ownerId);

    // 1. Validate owner ID
    if (!isValidObjectId(ownerId)) {
      return sendError(res, 400, "Invalid owner ID");
    }

    // 2. Extract request body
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
      additionalImages = [],
      terms,
    } = req.body || {};

    // 3. Validate required text fields
    const requiredFields = {
      name,
      description,
      category,
      location,
      image,
    };

    for (const [field, value] of Object.entries(requiredFields)) {
      if (typeof value !== "string" || !value.trim()) {
        return sendError(
          res,
          400,
          `${field.charAt(0).toUpperCase() + field.slice(1)} is required`
        );
      }
    }

    // 4. Validate price and quantity
    if (
      price === undefined ||
      price === null ||
      price === "" ||
      quantity === undefined ||
      quantity === null ||
      quantity === ""
    ) {
      return sendError(res, 400, "Price and quantity are required");
    }

    const numericPrice = Number(price);
    const numericQuantity = Number(quantity);

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return sendError(
        res,
        400,
        "Rental price must be greater than zero"
      );
    }

    if (
      !Number.isSafeInteger(numericQuantity) ||
      numericQuantity < 1
    ) {
      return sendError(
        res,
        400,
        "Quantity must be a positive whole number"
      );
    }

    // 5. Validate main image URL
    const mainImage = image.trim();

    if (!isValidImageUrl(mainImage)) {
      return sendError(
        res,
        400,
        "Please provide a valid main image URL"
      );
    }

    // 6. Validate additional image URLs
    if (!Array.isArray(additionalImages)) {
      return sendError(
        res,
        400,
        "Additional images must be an array"
      );
    }

    const validAdditionalImages = [];

    for (const url of additionalImages) {
      if (typeof url !== "string") {
        return sendError(
          res,
          400,
          "Additional image URLs must be strings"
        );
      }

      const trimmedUrl = url.trim();

      if (!trimmedUrl) continue;

      if (!isValidImageUrl(trimmedUrl)) {
        return sendError(
          res,
          400,
          "One or more additional image URLs are invalid"
        );
      }

      validAdditionalImages.push(trimmedUrl);
    }

    // 7. Validate rental type
    if (!VALID_RENTAL_TYPES.includes(rentalType)) {
      return sendError(res, 400, "Invalid rental type");
    }

    // 8. Validate equipment condition
    if (!VALID_CONDITIONS.includes(condition)) {
      return sendError(res, 400, "Invalid equipment condition");
    }

    // 9. Find owner
    const objectId = new ObjectId(ownerId);

    let owner = await userCollection.findOne({
      _id: objectId,
    });

    // Support string IDs if your user collection uses them
    if (!owner) {
      owner = await userCollection.findOne({
        _id: ownerId,
      });
    }

    if (!owner) {
      return sendError(res, 404, "Owner account not found");
    }

    // 10. Verify owner role
    if (owner.role !== "owner") {
      return sendError(
        res,
        403,
        "Only registered equipment owners can add equipment"
      );
    }

    /*
      IMPORTANT AUTHENTICATION CHECK:

      After configuring verifyToken middleware, use the
      authenticated user's ID here.

      Example:
      if (req.user.id !== ownerId) {
        return sendError(res, 403, "You cannot add equipment for another owner");
      }

      Do not trust ownerId from the URL alone.
    */

    // 11. Prepare equipment document
    const equipment = {
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      location: location.trim(),

      price: numericPrice,
      rentalType,
      quantity: numericQuantity,
      condition,

      brand: normalizeOptionalString(brand),
      model: normalizeOptionalString(model),

      // Normal image URL
      image: mainImage,
      additionalImages: validAdditionalImages,

      terms: normalizeOptionalString(terms),

      ownerId: owner._id,

      ownerInfo: {
        name: owner.name || "",
        email: owner.email || "",
        image: owner.image || "",
      },

      // Always set status on the backend
      status: "pending",

      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 12. Insert into MongoDB
    const result = await equipmentCollection.insertOne(equipment);

    if (!result.acknowledged) {
      throw new Error("Equipment could not be saved");
    }

    console.log(
      "[ADD EQUIPMENT] Successfully created:",
      result.insertedId.toString()
    );

    // 13. Success response
    return res.status(201).json({
      success: true,
      message: "Equipment added successfully",
      data: {
        ...equipment,
        _id: result.insertedId,
      },
    });

  } catch (error) {
    console.error("[ADD EQUIPMENT] Internal Server Error:", error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred while adding equipment",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
});

// GET: ALL EQUIPMENT FOR ONE OWNER
// GET /owner/:ownerId/equipment


app.get(
  "/owner/:ownerId/equipment",
  /* verifyToken, */
  async (req, res) => {
    try {
      const { ownerId } = req.params;

      if (!isValidObjectId(ownerId)) {
        return sendError(res, 400, "Invalid owner ID");
      }

      const owner = await findOwnerById(ownerId);

      if (!owner) {
        return sendError(res, 404, "Owner account not found");
      }

      const equipment = await equipmentCollection
        .find({ ownerId: owner._id })
        .sort({ createdAt: -1 })
        .toArray();

      return res.status(200).json({
        success: true,
        count: equipment.length,
        data: equipment,
      });
    } catch (error) {
      console.error("[GET OWNER EQUIPMENT]", error);

      return sendError(
        res,
        500,
        "Failed to fetch owner equipment"
      );
    }
  }
);


// PATCH: UPDATE OWNER EQUIPMENT
// PATCH /equipment/:id


app.patch(
  "/equipment/:id",
  /* verifyToken, */
  async (req, res) => {
    try {
      const { id } = req.params;
      const { ownerId } = req.body || {};

      if (!isValidObjectId(id)) {
        return sendError(res, 400, "Invalid equipment ID");
      }

      if (!isValidObjectId(ownerId)) {
        return sendError(res, 400, "Invalid owner ID");
      }

      const owner = await findOwnerById(ownerId);

      if (!owner) {
        return sendError(res, 404, "Owner account not found");
      }

      const existingEquipment = await findOwnerEquipment(
        owner,
        id
      );

      if (!existingEquipment) {
        return sendError(
          res,
          404,
          "Equipment not found or you do not own this equipment"
        );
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
        additionalImages,
        terms,
      } = req.body || {};

      const updates = {};

      // Only allow these fields to be updated.
      // ownerId and status cannot be changed here.

      if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
          return sendError(res, 400, "Equipment name is required");
        }
        updates.name = name.trim();
      }

      if (description !== undefined) {
        if (
          typeof description !== "string" ||
          !description.trim()
        ) {
          return sendError(res, 400, "Description is required");
        }
        updates.description = description.trim();
      }

      if (category !== undefined) {
        if (typeof category !== "string" || !category.trim()) {
          return sendError(res, 400, "Category is required");
        }
        updates.category = category.trim();
      }

      if (location !== undefined) {
        if (typeof location !== "string" || !location.trim()) {
          return sendError(res, 400, "Location is required");
        }
        updates.location = location.trim();
      }

      if (price !== undefined) {
        const numericPrice = Number(price);

        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
          return sendError(
            res,
            400,
            "Rental price must be greater than zero"
          );
        }

        updates.price = numericPrice;
      }

      if (quantity !== undefined) {
        const numericQuantity = Number(quantity);

        if (
          !Number.isSafeInteger(numericQuantity) ||
          numericQuantity < 1
        ) {
          return sendError(
            res,
            400,
            "Quantity must be a positive whole number"
          );
        }

        updates.quantity = numericQuantity;
      }

      if (rentalType !== undefined) {
        if (!VALID_RENTAL_TYPES.includes(rentalType)) {
          return sendError(res, 400, "Invalid rental type");
        }

        updates.rentalType = rentalType;
      }

      if (condition !== undefined) {
        if (!VALID_CONDITIONS.includes(condition)) {
          return sendError(
            res,
            400,
            "Invalid equipment condition"
          );
        }

        updates.condition = condition;
      }

      if (brand !== undefined) {
        updates.brand = normalizeOptionalString(brand);
      }

      if (model !== undefined) {
        updates.model = normalizeOptionalString(model);
      }

      if (terms !== undefined) {
        updates.terms = normalizeOptionalString(terms);
      }

      if (image !== undefined) {
        if (
          typeof image !== "string" ||
          !isValidImageUrl(image.trim())
        ) {
          return sendError(res, 400, "Invalid main image URL");
        }

        updates.image = image.trim();
      }

      if (additionalImages !== undefined) {
        if (!Array.isArray(additionalImages)) {
          return sendError(
            res,
            400,
            "Additional images must be an array"
          );
        }

        const validImages = [];

        for (const url of additionalImages) {
          if (typeof url !== "string") {
            return sendError(
              res,
              400,
              "Additional image URLs must be strings"
            );
          }

          const trimmedUrl = url.trim();

          if (!trimmedUrl) continue;

          if (!isValidImageUrl(trimmedUrl)) {
            return sendError(
              res,
              400,
              "One or more additional image URLs are invalid"
            );
          }

          validImages.push(trimmedUrl);
        }

        updates.additionalImages = validImages;
      }

      if (Object.keys(updates).length === 0) {
        return sendError(res, 400, "No valid fields provided");
      }

      updates.updatedAt = new Date();

      const result = await equipmentCollection.updateOne(
        {
          _id: new ObjectId(id),
          ownerId: owner._id,
        },
        {
          $set: updates,
        }
      );

      if (result.matchedCount === 0) {
        return sendError(res, 404, "Equipment not found");
      }

      const updatedEquipment = await equipmentCollection.findOne({
        _id: new ObjectId(id),
        ownerId: owner._id,
      });

      return res.status(200).json({
        success: true,
        message: "Equipment updated successfully",
        data: updatedEquipment,
      });
    } catch (error) {
      console.error("[UPDATE OWNER EQUIPMENT]", error);

      return sendError(
        res,
        500,
        "Failed to update equipment"
      );
    }
  }
);


// DELETE: DELETE OWNER EQUIPMENT
// DELETE /equipment/:id


app.delete(
  "/equipment/:id",
  /* verifyToken, */
  async (req, res) => {
    try {
      const { id } = req.params;
      const { ownerId } = req.body || {};

      if (!isValidObjectId(id)) {
        return sendError(res, 400, "Invalid equipment ID");
      }

      if (!isValidObjectId(ownerId)) {
        return sendError(res, 400, "Invalid owner ID");
      }

      const owner = await findOwnerById(ownerId);

      if (!owner) {
        return sendError(res, 404, "Owner account not found");
      }

      const result = await equipmentCollection.deleteOne({
        _id: new ObjectId(id),
        ownerId: owner._id,
      });

      if (result.deletedCount === 0) {
        return sendError(
          res,
          404,
          "Equipment not found or you do not own this equipment"
        );
      }

      return res.status(200).json({
        success: true,
        message: "Equipment deleted successfully",
      });
    } catch (error) {
      console.error("[DELETE OWNER EQUIPMENT]", error);

      return sendError(
        res,
        500,
        "Failed to delete equipment"
      );
    }
  }
);

// app.post("/owner/:ownerId/equipment", async (req, res) => {
//   try {
//     const { ownerId } = req.params;

//     if (!isValidId(ownerId)) {
//       return res.status(400).send({ message: "Invalid owner ID" });
//     }

//     const {
//       name,
//       description,
//       category,
//       location,
//       price,
//       rentalType,
//       quantity,
//       condition,
//       brand,
//       model,
//       image,
//       terms,
//     } = req.body;

//     if (
//       !name?.trim() ||
//       !description?.trim() ||
//       !category ||
//       !location?.trim() ||
//       price === undefined ||
//       !rentalType ||
//       quantity === undefined ||
//       !condition ||
//       !image
//     ) {
//       return res.status(400).send({
//         message: "Please complete all required fields",
//       });
//     }

//     const numericPrice = Number(price);
//     const numericQuantity = Number(quantity);

//     if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
//       return res.status(400).send({ message: "Invalid rental price" });
//     }

//     if (!Number.isInteger(numericQuantity) || numericQuantity < 1) {
//       return res.status(400).send({ message: "Invalid quantity" });
//     }

//     if (!validRentalTypes.includes(rentalType)) {
//       return res.status(400).send({ message: "Invalid rental type" });
//     }

//     if (!validConditions.includes(condition)) {
//       return res.status(400).send({ message: "Invalid condition" });
//     }

//     const owner = await userCollection.findOne({
//       _id: new ObjectId(ownerId),
//     });

//     if (!owner) {
//       return res.status(404).send({ message: "Owner account not found" });
//     }

//     const equipment = {
//       name: name.trim(),
//       description: description.trim(),
//       category,
//       location: location.trim(),
//       price: numericPrice,
//       rentalType,
//       quantity: numericQuantity,
//       condition,
//       brand: brand || "",
//       model: model || "",
//       image,
//       terms: terms || "",
//       ownerId: new ObjectId(ownerId),
//       ownerInfo: {
//         name: owner.name,
//         email: owner.email,
//         image: owner.image || "",
//       },
//       status: "pending",
//       createdAt: new Date(),
//       updatedAt: new Date(),
//     };

//     const result = await equipmentCollection.insertOne(equipment);

//     res.status(201).send({
//       success: true,
//       message: "Equipment added successfully",
//       insertedId: result.insertedId,
//     });
//   } catch (error) {
//     console.error("Add equipment error:", error);
//     res.status(500).send({ message: "Failed to add equipment" });
//   }
// });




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
