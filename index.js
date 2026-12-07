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
import { auth } from "./lib/auth.js";

import { toNodeHandler } from "better-auth/node";

import { createAdminEquipmentRoutes } from "./routes/adminEquipmentRoutes.js";
import createAdminRentalRoutes from "./routes/adminRentalRoutes.js";
import createAdminProfileRoutes from "./routes/adminProfileRoutes.js";
import createCustomerRentalRoutes from "./routes/customerRentalRoutes.js";

import createFeaturedEquipmentRoutes from "./routes/featuredEquipmentRoutes.js";

import createEquipmentRoutes from "./routes/equipmentRoutes.js";



import createFavoriteRoutes from "./routes/favoriteRoutes.js";

import stripe from "./lib/stripe.js";
import createRentRoutes from "./routes/rentRoutes.js";

import {
  checkAuthenticateUser,
  verifyRole,
} from "./middlewares/authMiddleware.js";
import { jwtVerify } from "jose";
import { APIError } from "better-auth";

// import { auth } from "./auth.ts";
// import createAdminProfileRoutes from "./routes/adminProfileRoutes.js";

const app = express();



// app.use(cors());

// app.use(cors({ origin: "*" }));

// CORS CONFIGURATION
const allowedOrigins = [
  "http://localhost:3000",
];




app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests without an Origin header (e.g. server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS blocked this origin: ${origin}`)
      );
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);


// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));



const client = new MongoClient(process.env.DB_URL);

const db = client.db("rental-platform");
const userCollection = db.collection("user");
const equipmentCollection = db.collection("equipment");
const rentalsCollection = db.collection("rentals");
const profileCollection = db.collection("profile");

const paymentsCollection = db.collection("payments");

const favoritesCollection = db.collection("favorites");


await favoritesCollection.createIndex(
  {
    customerId: 1,
    equipmentId: 1,
  },
  {
    unique: true,
  }
);


// ==========================================
// VALIDATE OWNER ID
// ==========================================

function isValidOwnerId(ownerId) {
  return (
    typeof ownerId === "string" &&
    ownerId.trim().length > 0 &&
    ObjectId.isValid(ownerId)
  );
}

// ==========================================
// CLEAN STRING
// ==========================================

function cleanString(value, maxLength = 500) {
  if (typeof value !== "string") return "";

  return value.trim().slice(0, maxLength);
}


// ==========================================
// VALIDATE HTTP URL
// ==========================================

function isValidHttpUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

// ==========================================
// VALIDATE OWNER
// ==========================================

async function validateOwner(ownerId) {
  const possibleIds = [
    { _id: ownerId },
    { id: ownerId },
  ];

  if (ObjectId.isValid(ownerId)) {
    possibleIds.push({
      _id: new ObjectId(ownerId),
    });
  }

  const owner = await userCollection.findOne({
    $or: possibleIds,
  });

  if (!owner) {
    console.log("Owner not found in Better Auth user collection.");
    return null;
  }

  if (owner.role !== "owner") {
    console.log("User does not have owner role:", owner.role);
    return null;
  }

  return owner;
}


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

// const createAdminRentalRoutes = require("./routes/adminRentalRoutes");

// // Use the SAME admin middleware already protecting your existing
// // admin users and admin equipment routes.
// const adminRentalRoutes = createAdminRentalRoutes({
//   rentalsCollection,
//   userCollection,
//   equipmentCollection,
//   profileCollection
//   // Replace with your actual existing middleware variable.
// });

const adminRentalRoutes = createAdminRentalRoutes({
  rentalsCollection,
  userCollection,
  equipmentCollection,
  profileCollection,
  // requireAdmin: yourExistingAdminMiddleware,
});

const adminProfileRoutes = createAdminProfileRoutes({
  // auth,
  userCollection,
  profileCollection,
});

const customerRentalRoutes = createCustomerRentalRoutes({
  rentalsCollection,
  equipmentCollection,
});


const featuredEquipmentRoutes = createFeaturedEquipmentRoutes({
  equipmentCollection,
});

const equipmentRoutes = createEquipmentRoutes({
  equipmentCollection,
});


const favoriteRoutes = createFavoriteRoutes({
  auth,
  favoritesCollection,
  equipmentCollection,
});


const rentRoutes = createRentRoutes({
  auth,
  stripe,
  equipmentCollection,
  rentalsCollection,
});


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


await paymentsCollection.createIndex(
  { stripeCheckoutSessionId: 1 },
  { unique: true }
);


app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (error) {
      console.error("Stripe webhook signature error:", error.message);
      return res.status(400).send("Invalid Stripe webhook signature.");
    }

    try {
      const successfulEvents = [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
      ];

      if (successfulEvents.includes(event.type)) {
        const checkoutSession = event.data.object;

        // A completed Checkout Session isn't necessarily paid
        // when delayed payment methods are used.
        if (checkoutSession.payment_status !== "paid") {
          return res.json({ received: true });
        }

        const rentalId = checkoutSession.metadata?.rentalId;

        if (!rentalId || !ObjectId.isValid(rentalId)) {
          console.error("Webhook has an invalid rental ID.");
          return res.status(400).json({ received: false });
        }

        const rentalObjectId = new ObjectId(rentalId);

        const rental = await rentalsCollection.findOne({
          _id: rentalObjectId,
          stripeCheckoutSessionId: checkoutSession.id,
        });

        if (!rental) {
          console.error("Matching rental not found:", rentalId);
          return res.status(404).json({ received: false });
        }

        // Update the rental. Repeated webhook deliveries are safe.
        await rentalsCollection.updateOne(
          { _id: rentalObjectId },
          {
            $set: {
              paymentStatus: "paid",
              bookingStatus: "confirmed",
              stripePaymentIntentId:
                typeof checkoutSession.payment_intent === "string"
                  ? checkoutSession.payment_intent
                  : null,
              paidAt: new Date(),
              updatedAt: new Date(),
            },
          }
        );

        // Create one payment record per Checkout Session.
        await paymentsCollection.updateOne(
          { stripeCheckoutSessionId: checkoutSession.id },
          {
            $setOnInsert: {
              rentalId: rentalObjectId,
              customerId: rental.customerId,
              amount: checkoutSession.amount_total / 100,
              currency: checkoutSession.currency,
              status: "paid",
              stripeCheckoutSessionId: checkoutSession.id,
              stripePaymentIntentId:
                typeof checkoutSession.payment_intent === "string"
                  ? checkoutSession.payment_intent
                  : null,
              createdAt: new Date(),
              paidAt: new Date(),
            },
          },
          { upsert: true }
        );
      }

      if (
        event.type === "checkout.session.expired" ||
        event.type === "checkout.session.async_payment_failed"
      ) {
        const checkoutSession = event.data.object;
        const rentalId = checkoutSession.metadata?.rentalId;

        if (rentalId && ObjectId.isValid(rentalId)) {
          await rentalsCollection.updateOne(
            {
              _id: new ObjectId(rentalId),
              paymentStatus: "pending",
            },
            {
              $set: {
                paymentStatus: "failed",
                bookingStatus: "cancelled",
                updatedAt: new Date(),
              },
            }
          );
        }
      }

      return res.json({ received: true });
    } catch (error) {
      console.error("Stripe webhook processing error:", error);
      return res.status(500).json({ received: false });
    }
  }
);


// const checkAutheticateUser = async (req, res, next) =>{

//   const token = req.headers.authorization;

//   if(!token){
//     throw new APIError(401, "Unauthorized: No token provided");
//   }

//   const parseToken = token.split(" ")[1];

//   try {
//     const JWKS = createRemoteJWKSet(
//       new URL(`${process.env.FRONTEND_URL}/api/auth/jwks`)
//     )
//     const { payload } = await jwtVerify(parseToken, JWKS, {
//       issuer: process.env.FRONTEND_URL, // Should match your JWT issuer, which is the BASE_URL
//       audience: process.env.FRONTEND_URL, // Should match your JWT audience, which is the BASE_URL by default
//     })

//     console.log("JWT payload:", payload);
     
//     }catch(e){
//       throw new APIError(401, "Unauthorized: Invalid token");
//     }

//     next();
// };

// export const verifyRole = (roles) =>{
//   return (req, res, next) => {

//     // authenticated user role from the token
//     const role = req.user?.role;

//     if(!roles.includes(role)) {
//       next()
//     }else{
//       throw new APIError(403, "Forbidden: Insufficient role");
//     }
  
//   }
// } 

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  "/api/admin/equipment",
  createAdminEquipmentRoutes(equipmentCollection)
);


app.use("/api/admin/rentals", adminRentalRoutes);

app.use("/api/admin/profile", adminProfileRoutes);

// app.use("/api/customer/rentals", customerRentalRoutes);

app.use(
  "/api/customer/rentals",
  createCustomerRentalRoutes({
    rentalsCollection,
    equipmentCollection,
  })
);

app.use("/api/featured-equipment", featuredEquipmentRoutes);

// app.use("/api/equipment", equipmentRoutes);

app.use(
  "/equipment",
  createEquipmentRoutes({
    equipmentCollection,
  })
);


// app.use("/api/favorites", favoriteRoutes);

app.use(
  "/api/favorites",
  createFavoriteRoutes({
    favoritesCollection,
    equipmentCollection,
  })
);


app.use("/api", rentRoutes);

app.get(
  "/api/customer/dashboard",
  checkAuthenticateUser,
  verifyRole(["customer"]),
  async (req, res) => {
    res.json({
      success: true,
      message: "Welcome to customer dashboard",
      user: req.user,
    });
  }
);

app.get(
  "/api/owner/dashboard",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    res.json({
      success: true,
      message: "Welcome to owner dashboard",
      user: req.user,
    });
  }
);

app.get(
  "/api/admin/dashboard",
  checkAuthenticateUser,
  verifyRole(["admin"]),
  async (req, res) => {
    res.json({
      success: true,
      message: "Welcome to admin dashboard",
      user: req.user,
    });
  }
);

app.get(
  "/api/shared/dashboard",
  checkAuthenticateUser,
  verifyRole(["admin", "owner"]),
  async (req, res) => {
    res.json({
      success: true,
      user: req.user,
    });
  }
);


// app.use("/api", createRentRoutes({
//   auth,
//   stripe,
//   equipmentCollection,
//   rentalsCollection,
// }));

// Better Auth handler (Express 5)
app.all("/api/auth/*splat", toNodeHandler(auth));

// app.use("/api/admin/rentals", adminRentalRoutes);


app.get("/api/auth-check", async (req, res) => {
  try {
    console.log("Auth check - Origin:", req.headers.origin);
    console.log("Auth check - Cookie exists:", !!req.headers.cookie);

    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    console.log("Auth check - Session:", session);

    return res.json({
      authenticated: Boolean(session?.user?.id),
      userId: session?.user?.id || null,
      role: session?.user?.role || null,
    });
  } catch (error) {
    console.error("Auth check failed:", error);

    return res.status(500).json({
      authenticated: false,
      message: error.message,
    });
  }
});

// Get approved equipment details (Public API)


app.get("/equipment/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const equipment = await equipmentCollection.findOne({
      _id: new ObjectId(id),
      status: "approved",
    });

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found or not available.",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        ...equipment,
        _id: equipment._id.toString(),
        ownerId: equipment.ownerId?.toString(),
      },
    });
  } catch (error) {
    console.error("Get customer equipment details error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch equipment details.",
    });
  }
});

// Equipment API

app.get("/api/equipment", async (req, res) => {
  try {
    const result = await equipmentCollection
      .find({ status: "approved" })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).send({
      success: true,
      data: result,
      totalEquipment: result.length,
    });
  } catch (error) {
    console.error("GET ALL EQUIPMENT ERROR:", error);

    res.status(500).send({
      success: false,
      message: "Failed to fetch equipment",
    });
  }
});


// app.get("/equipment", async (req, res) => {
//   try {
//     const result = await equipmentCollection.find({}).toArray();
//     res.send(result);
//   } catch (error) {
//     res.status(500).send({ message: "Failed to fetch equipment" });
//   }
// });

// PUBLIC API: GET EQUIPMENT DETAILS

app.get("/equipment/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid equipment ID",
      });
    }

    const equipment = await equipmentCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!equipment) {
      return res.status(404).send({
        success: false,
        message: "Equipment not found",
      });
    }

    return res.status(200).send({
      success: true,
      data: equipment,
    });
  } catch (error) {
    console.error("GET EQUIPMENT DETAILS ERROR:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to fetch equipment details",
    });
  }
});

// app.get("/equipment/:id", async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).send({ message: "Invalid equipment ID" });
//     }

//     const result = await equipmentCollection.findOne({
//       _id: new ObjectId(id),
//     });

//     if (!result) {
//       return res.status(404).send({ message: "Equipment not found" });
//     }

//     res.send(result);
//   } catch (error) {
//     console.error(error);
//     res.status(500).send({ message: "Failed to fetch equipment details" });
//   }
// });

// GET ALL EQUIPMENT FOR ONE OWNER
// GET /owner/:ownerId/equipment


app.get(
  "/owner/equipment",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      // Get owner ID from the verified JWT
      const ownerId = req.user.id;

      console.log("[MY EQUIPMENT] Request received:", ownerId);

      const ownerIds = [ownerId];

      // Support both string-based IDs and MongoDB ObjectIds
      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      const equipment = await equipmentCollection
        .find({
          ownerId: {
            $in: ownerIds,
          },
        })
        .sort({ createdAt: -1 })
        .toArray();

      console.log(
        "[MY EQUIPMENT] Equipment found:",
        equipment.length
      );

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
      });
    }
  }
);


// app.get(
//   "/owner/:ownerId/equipment", checkAuthenticateUser, verifyRole(["owner"]),
//   /* verifyToken, */
//   async (req, res) => {
//     const { ownerId } = req.params;

//     try {
//       console.log("[MY EQUIPMENT] Request received:", ownerId);

//       // Step 1: Validate owner ID
//       if (!ObjectId.isValid(ownerId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid owner ID",
//         });
//       }

//       const ownerObjectId = new ObjectId(ownerId);

//       console.log("[MY EQUIPMENT] Searching owner...");

//       // Step 2: Find owner
//       let owner = await userCollection.findOne({
//         _id: ownerObjectId,
//       });

//       // Support string-based IDs
//       if (!owner) {
//         owner = await userCollection.findOne({
//           _id: ownerId,
//         });
//       }

//       if (!owner) {
//         console.log("[MY EQUIPMENT] Owner not found");

//         return res.status(404).json({
//           success: false,
//           message: "Owner account not found",
//         });
//       }

//       console.log("[MY EQUIPMENT] Owner found:", {
//         id: String(owner._id),
//         role: owner.role,
//       });

//       // Step 3: Check owner role
//       if (owner.role !== "owner") {
//         return res.status(403).json({
//           success: false,
//           message: "This account is not an equipment owner",
//         });
//       }

//       console.log("[MY EQUIPMENT] Searching equipment...");

//       // Step 4: Find equipment using either ID format
//       const equipment = await equipmentCollection
//         .find({
//           ownerId: {
//             $in: [owner._id, ownerObjectId, ownerId],
//           },
//         })
//         .sort({ createdAt: -1 })
//         .toArray();

//       console.log(
//         "[MY EQUIPMENT] Equipment found:",
//         equipment.length
//       );

//       // Step 5: Send response
//       return res.status(200).json({
//         success: true,
//         count: equipment.length,
//         data: equipment,
//       });
//     } catch (error) {
//       console.error("[MY EQUIPMENT] ERROR:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch owner equipment",
//         error:
//           process.env.NODE_ENV === "development"
//             ? error.message
//             : undefined,
//       });
//     }
//   }
// );



// Other API routes can use JSON
// app.use(express.json());


// OWNER API 01: POST /owner/:ownerId/equipment
// ADD EQUIPMENT



app.post("/owner/equipment", checkAuthenticateUser, verifyRole(["owner"]), async (req, res) => {
  try {
    // const { ownerId } = req.params;
    const ownerId = req.user.id;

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
  "/owner/equipment",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      const ownerId = req.user.id;

      // Support both MongoDB ObjectId and string IDs
      const ownerIds = [ownerId];

      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      const equipment = await equipmentCollection
        .find({
          ownerId: { $in: ownerIds },
        })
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


// app.get(
//   "/owner/:ownerId/equipment",
//   /* verifyToken, */
//   async (req, res) => {
//     try {
//       const { ownerId } = req.params;

//       if (!isValidObjectId(ownerId)) {
//         return sendError(res, 400, "Invalid owner ID");
//       }

//       const owner = await findOwnerById(ownerId);

//       if (!owner) {
//         return sendError(res, 404, "Owner account not found");
//       }

//       const equipment = await equipmentCollection
//         .find({ ownerId: owner._id })
//         .sort({ createdAt: -1 })
//         .toArray();

//       return res.status(200).json({
//         success: true,
//         count: equipment.length,
//         data: equipment,
//       });
//     } catch (error) {
//       console.error("[GET OWNER EQUIPMENT]", error);

//       return sendError(
//         res,
//         500,
//         "Failed to fetch owner equipment"
//       );
//     }
//   }
// );


// PATCH: UPDATE OWNER EQUIPMENT
// PATCH /equipment/:id


app.patch(
  "/equipment/:id",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      const { id } = req.params;

      // Get owner ID from verified JWT
      const ownerId = req.user.id;

      // Ignore ownerId and other protected fields from request body
      const updates = req.body || {};

      console.log("[UPDATE] Equipment ID:", id);
      console.log("[UPDATE] Owner ID:", ownerId);

      if (!ObjectId.isValid(id)) {
        return res.status(400).send({
          success: false,
          message: "Invalid equipment ID",
        });
      }

      // Only allow editable equipment fields
      const allowedFields = [
        "name",
        "description",
        "category",
        "location",
        "price",
        "rentalType",
        "quantity",
        "condition",
        "brand",
        "model",
        "image",
        "additionalImages",
        "terms",
      ];

      const updateData = {};

      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          updateData[field] = updates[field];
        }
      }

      if (Object.keys(updateData).length === 0) {
        return res.status(400).send({
          success: false,
          message: "No valid fields provided for update",
        });
      }

      updateData.updatedAt = new Date();

      // Match equipment ID and authenticated owner ID
      const ownerIds = [ownerId];

      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      const equipmentQuery = {
        _id: new ObjectId(id),
        ownerId: { $in: ownerIds },
      };

      const result = await equipmentCollection.updateOne(
        equipmentQuery,
        {
          $set: updateData,
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).send({
          success: false,
          message: "Equipment not found or you do not own this equipment",
        });
      }

      const updatedEquipment = await equipmentCollection.findOne(
        equipmentQuery
      );

      return res.status(200).send({
        success: true,
        message: "Equipment updated successfully",
        data: updatedEquipment,
      });
    } catch (error) {
      console.error("[UPDATE EQUIPMENT ERROR]:", error);

      return res.status(500).send({
        success: false,
        message: "Failed to update equipment",
      });
    }
  }
);


// app.patch("/equipment/:id", async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { ownerId, ...updates } = req.body;

//     console.log("[UPDATE] Equipment ID:", id);
//     console.log("[UPDATE] Owner ID:", ownerId);

//     if (!ObjectId.isValid(id) || !ObjectId.isValid(ownerId)) {
//       return res.status(400).send({
//         success: false,
//         message: "Invalid equipment or owner ID",
//       });
//     }

//     // Verify that the user exists and is an owner
//     const owner = await userCollection.findOne({
//       _id: new ObjectId(ownerId),
//       role: "owner",
//     });

//     if (!owner) {
//       return res.status(403).send({
//         success: false,
//         message: "Owner not found or unauthorized",
//       });
//     }

//     // Only allow editable equipment fields
//     const allowedFields = [
//       "name",
//       "description",
//       "category",
//       "location",
//       "price",
//       "rentalType",
//       "quantity",
//       "condition",
//       "brand",
//       "model",
//       "image",
//       "additionalImages",
//       "terms",
//     ];

//     const updateData = {};

//     for (const field of allowedFields) {
//       if (updates[field] !== undefined) {
//         updateData[field] = updates[field];
//       }
//     }

//     if (Object.keys(updateData).length === 0) {
//       return res.status(400).send({
//         success: false,
//         message: "No valid fields provided for update",
//       });
//     }

//     updateData.updatedAt = new Date();

//     // Match both equipment ID and its actual owner
//     const result = await equipmentCollection.updateOne(
//       {
//         _id: new ObjectId(id),
//         ownerId: new ObjectId(ownerId),
//       },
//       {
//         $set: updateData,
//       }
//     );

//     if (result.matchedCount === 0) {
//       return res.status(404).send({
//         success: false,
//         message: "Equipment not found or you do not own this equipment",
//       });
//     }

//     const updatedEquipment = await equipmentCollection.findOne({
//       _id: new ObjectId(id),
//       ownerId: new ObjectId(ownerId),
//     });

//     return res.status(200).send({
//       success: true,
//       message: "Equipment updated successfully",
//       data: updatedEquipment,
//     });
//   } catch (error) {
//     console.error("[UPDATE EQUIPMENT ERROR]:", error);

//     return res.status(500).send({
//       success: false,
//       message: "Failed to update equipment",
//     });
//   }
// });


// DELETE: DELETE OWNER EQUIPMENT
// DELETE /equipment/:id



app.delete(
  "/equipment/:id",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      const { id } = req.params;

      // Get owner ID from verified JWT
      const ownerId = req.user.id;

      console.log("[DELETE] Equipment ID:", id);
      console.log("[DELETE] Owner ID:", ownerId);

      if (!ObjectId.isValid(id)) {
        return res.status(400).send({
          success: false,
          message: "Invalid equipment ID",
        });
      }

      // Support both string and ObjectId owner IDs
      const ownerIds = [ownerId];

      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      // Delete only equipment belonging to authenticated owner
      const result = await equipmentCollection.deleteOne({
        _id: new ObjectId(id),
        ownerId: { $in: ownerIds },
      });

      if (result.deletedCount === 0) {
        return res.status(404).send({
          success: false,
          message:
            "Equipment not found or you do not own this equipment",
        });
      }

      return res.status(200).send({
        success: true,
        message: "Equipment deleted successfully",
      });
    } catch (error) {
      console.error("[DELETE EQUIPMENT ERROR]:", error);

      return res.status(500).send({
        success: false,
        message: "Failed to delete equipment",
      });
    }
  }
);


// app.delete("/equipment/:id", async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { ownerId } = req.body;

//     console.log("[DELETE] Equipment ID:", id);
//     console.log("[DELETE] Owner ID:", ownerId);

//     if (!ObjectId.isValid(id) || !ObjectId.isValid(ownerId)) {
//       return res.status(400).send({
//         success: false,
//         message: "Invalid equipment or owner ID",
//       });
//     }

//     // Verify owner
//     const owner = await userCollection.findOne({
//       _id: new ObjectId(ownerId),
//       role: "owner",
//     });

//     if (!owner) {
//       return res.status(403).send({
//         success: false,
//         message: "Owner not found or unauthorized",
//       });
//     }

//     // Delete only equipment created by this owner
//     const result = await equipmentCollection.deleteOne({
//       _id: new ObjectId(id),
//       ownerId: new ObjectId(ownerId),
//     });

//     if (result.deletedCount === 0) {
//       return res.status(404).send({
//         success: false,
//         message: "Equipment not found or you do not own this equipment",
//       });
//     }

//     return res.status(200).send({
//       success: true,
//       message: "Equipment deleted successfully",
//     });
//   } catch (error) {
//     console.error("[DELETE EQUIPMENT ERROR]:", error);

//     return res.status(500).send({
//       success: false,
//       message: "Failed to delete equipment",
//     });
//   }
// });

// rentals request all   *****

app.get(
  "/owner/rentals",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      const ownerId = req.user.id;

      // Find equipment belonging to this owner.
      const ownerIds = [ownerId];

      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      const ownerEquipment = await equipmentCollection
        .find({ ownerId: { $in: ownerIds } })
        .project({ _id: 1 })
        .toArray();

      const equipmentIds = ownerEquipment.map(
        (equipment) => equipment._id
      );

      if (equipmentIds.length === 0) {
        return res.status(200).send({
          success: true,
          count: 0,
          data: [],
        });
      }

      // Find rentals associated with this owner's equipment.
      const rentals = await rentalsCollection
        .find({
          equipmentId: { $in: equipmentIds },
        })
        .sort({ createdAt: -1 })
        .toArray();

      return res.status(200).send({
        success: true,
        count: rentals.length,
        data: rentals,
      });
    } catch (error) {
      console.error("GET OWNER RENTALS ERROR:", error);

      return res.status(500).send({
        success: false,
        message: "Failed to retrieve owner rentals",
      });
    }
  }
);

// app.get("/owner/:ownerId/rentals", async (req, res) => {
//   try {
//     const { ownerId } = req.params;

//     if (!ObjectId.isValid(ownerId)) {
//       return res.status(400).send({
//         success: false,
//         message: "Invalid owner ID",
//       });
//     }

//     const ownerObjectId = new ObjectId(ownerId);

//     // Find equipment belonging to this owner.
//     const ownerEquipment = await equipmentCollection
//       .find({ ownerId: ownerObjectId })
//       .project({ _id: 1 })
//       .toArray();

//     const equipmentIds = ownerEquipment.map(
//       (equipment) => equipment._id
//     );

//     if (equipmentIds.length === 0) {
//       return res.status(200).send({
//         success: true,
//         count: 0,
//         data: [],
//       });
//     }

//     // Find rentals associated with the owner's equipment.
//     const rentals = await rentalsCollection
//       .find({
//         equipmentId: { $in: equipmentIds },
//       })
//       .sort({ createdAt: -1 })
//       .toArray();

//     return res.status(200).send({
//       success: true,
//       count: rentals.length,
//       data: rentals,
//     });
//   } catch (error) {
//     console.error("GET OWNER RENTALS ERROR:", error);

//     return res.status(500).send({
//       success: false,
//       message: "Failed to retrieve owner rentals",
//       error:
//         error instanceof Error
//           ? error.message
//           : "Unknown server error",
//     });
//   }
// });


// GET OWNER PROFILE


app.get(
  "/owner/profile",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      const ownerId = req.user.id;

      const ownerIds = [ownerId];

      if (ObjectId.isValid(ownerId)) {
        ownerIds.push(new ObjectId(ownerId));
      }

      // Find the authenticated owner.
      const owner = await userCollection.findOne({
        _id: { $in: ownerIds },
        role: "owner",
      });

      if (!owner) {
        return res.status(404).json({
          success: false,
          message: "Owner account not found.",
        });
      }

      // Find the owner's profile.
      const profile = await profileCollection.findOne({
        ownerId: { $in: ownerIds },
      });

      const defaultProfile = {
        ownerId,
        name: owner.name || "",
        email: owner.email || "",
        phone: "",
        avatarUrl: owner.image || "",
        businessName: "",
        businessDescription: "",
        businessPhone: "",
        businessLocation: "",
        deliveryAddress: {
          street: "",
          city: "",
          district: "",
          postalCode: "",
          instructions: "",
        },
      };

      return res.status(200).json({
        success: true,
        data: profile
          ? {
              ...defaultProfile,
              ...profile,
              deliveryAddress: {
                ...defaultProfile.deliveryAddress,
                ...(profile.deliveryAddress || {}),
              },
            }
          : defaultProfile,
      });
    } catch (error) {
      console.error("GET OWNER PROFILE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load owner profile.",
      });
    }
  }
);


// app.get("/owner/:ownerId/profile", async (req, res) => {
//   try {
//     const { ownerId } = req.params;

//     if (!isValidOwnerId(ownerId)) {
//       return res.status(400).send({
//         success: false,
//         message: "Invalid owner ID.",
//       });
//     }

//     const owner = await validateOwner(ownerId);

//     if (!owner) {
//       return res.status(404).send({
//         success: false,
//         message: "Owner account not found.",
//       });
//     }

//     const profile = await profileCollection.findOne({ ownerId });

//     return res.status(200).send({
//       success: true,
//       data: profile || {
//         ownerId,
//         name: owner.name || "",
//         email: owner.email || "",
//         phone: "",
//         avatarUrl: owner.image || "",
//         businessName: "",
//         businessDescription: "",
//         businessPhone: "",
//         businessLocation: "",
//         deliveryAddress: {
//           street: "",
//           city: "",
//           district: "",
//           postalCode: "",
//           instructions: "",
//         },
//       },
//     });
//   } catch (error) {
//     console.error("========== PROFILE ERROR ==========");
//     console.error("Error name:", error.name);
//     console.error("Error message:", error.message);
//     console.error("Full error:", error.stack);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to load owner profile.",
//       error: error.message,
//     });
//   }
// });


// UPDATE OWNER PROFILE


// ==========================================
// UPDATE OWNER PROFILE
// ==========================================



app.put(
  "/owner/profile",
  checkAuthenticateUser,
  verifyRole(["owner"]),
  async (req, res) => {
    try {
      console.log("========== UPDATE OWNER PROFILE ==========");

      const ownerId = req.user.id;

      // Verify authenticated owner account
      const owner = await userCollection.findOne({
        _id: ownerId,
        role: "owner",
      });

      if (!owner) {
        return res.status(404).json({
          success: false,
          message: "Owner account not found.",
        });
      }

      const {
        name,
        email,
        phone,
        avatarUrl,
        businessName,
        businessDescription,
        businessPhone,
        businessLocation,
        deliveryAddress,
      } = req.body || {};

      // Personal information validation
      const cleanedName = cleanString(name, 100);
      const cleanedEmail = cleanString(email, 150).toLowerCase();
      const cleanedPhone = cleanString(phone, 30);
      const cleanedAvatar = cleanString(avatarUrl, 1000);

      if (cleanedName.length < 3) {
        return res.status(400).json({
          success: false,
          message: "Name must contain at least 3 characters.",
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid contact email.",
        });
      }

      if (!cleanedPhone) {
        return res.status(400).json({
          success: false,
          message: "Phone number is required.",
        });
      }

      if (!isValidHttpUrl(cleanedAvatar)) {
        return res.status(400).json({
          success: false,
          message: "Avatar must be a valid HTTP or HTTPS URL.",
        });
      }

      // Delivery address
      const address = {
        street: cleanString(deliveryAddress?.street, 250),
        city: cleanString(deliveryAddress?.city, 100),
        district: cleanString(deliveryAddress?.district, 100),
        postalCode: cleanString(deliveryAddress?.postalCode, 30),
        instructions: cleanString(
          deliveryAddress?.instructions,
          500
        ),
      };

      // Profile data
      const profileData = {
        ownerId,
        name: cleanedName,
        email: cleanedEmail,
        phone: cleanedPhone,
        avatarUrl: cleanedAvatar,
        businessName: cleanString(businessName, 150),
        businessDescription: cleanString(
          businessDescription,
          1000
        ),
        businessPhone: cleanString(businessPhone, 30),
        businessLocation: cleanString(businessLocation, 250),
        deliveryAddress: address,
        updatedAt: new Date(),
      };

      // Check existing profile
      const existingProfile = await profileCollection.findOne({
        ownerId,
      });

      if (!existingProfile) {
        profileData.createdAt = new Date();
      }

      // Save profile
      await profileCollection.updateOne(
        { ownerId },
        { $set: profileData },
        { upsert: true }
      );

      // Get updated profile
      const savedProfile = await profileCollection.findOne({
        ownerId,
      });

      return res.status(200).json({
        success: true,
        message: "Profile updated successfully.",
        data: savedProfile,
      });
    } catch (error) {
      console.error("UPDATE OWNER PROFILE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update owner profile.",
        error:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      });
    }
  }
);

// app.put("/owner/:ownerId/profile", async (req, res) => {
//   try {
//     console.log("========== UPDATE OWNER PROFILE ==========");

//     const { ownerId } = req.params;

//     // Validate owner ID
//     if (!isValidOwnerId(ownerId)) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid owner ID.",
//       });
//     }

//     // Verify owner account
//     const owner = await validateOwner(ownerId);

//     if (!owner) {
//       return res.status(404).json({
//         success: false,
//         message: "Owner account not found.",
//       });
//     }

//     // Get request body
//     const {
//       name,
//       email,
//       phone,
//       avatarUrl,
//       businessName,
//       businessDescription,
//       businessPhone,
//       businessLocation,
//       deliveryAddress,
//     } = req.body || {};

//     // ==========================================
//     // PERSONAL INFORMATION VALIDATION
//     // ==========================================

//     const cleanedName = cleanString(name, 100);
//     const cleanedEmail = cleanString(email, 150).toLowerCase();
//     const cleanedPhone = cleanString(phone, 30);
//     const cleanedAvatar = cleanString(avatarUrl, 1000);

//     if (cleanedName.length < 3) {
//       return res.status(400).json({
//         success: false,
//         message: "Name must contain at least 3 characters.",
//       });
//     }

//     if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
//       return res.status(400).json({
//         success: false,
//         message: "Please provide a valid contact email.",
//       });
//     }

//     if (!cleanedPhone) {
//       return res.status(400).json({
//         success: false,
//         message: "Phone number is required.",
//       });
//     }

//     if (!isValidHttpUrl(cleanedAvatar)) {
//       return res.status(400).json({
//         success: false,
//         message: "Avatar must be a valid HTTP or HTTPS URL.",
//       });
//     }

//     // ==========================================
//     // DELIVERY ADDRESS
//     // ==========================================

//     const address = {
//       street: cleanString(deliveryAddress?.street, 250),
//       city: cleanString(deliveryAddress?.city, 100),
//       district: cleanString(deliveryAddress?.district, 100),
//       postalCode: cleanString(deliveryAddress?.postalCode, 30),
//       instructions: cleanString(
//         deliveryAddress?.instructions,
//         500
//       ),
//     };

//     // ==========================================
//     // PROFILE DATA
//     // ==========================================

//     const profileData = {
//       ownerId,
//       name: cleanedName,
//       email: cleanedEmail,
//       phone: cleanedPhone,
//       avatarUrl: cleanedAvatar,

//       businessName: cleanString(businessName, 150),
//       businessDescription: cleanString(
//         businessDescription,
//         1000
//       ),
//       businessPhone: cleanString(businessPhone, 30),
//       businessLocation: cleanString(businessLocation, 250),

//       deliveryAddress: address,

//       updatedAt: new Date(),
//     };

//     // ==========================================
//     // CHECK EXISTING PROFILE
//     // ==========================================

//     const existingProfile = await profileCollection.findOne({
//       ownerId,
//     });

//     if (!existingProfile) {
//       profileData.createdAt = new Date();
//     }

//     // ==========================================
//     // SAVE PROFILE
//     // ==========================================

//     await profileCollection.updateOne(
//       { ownerId },
//       {
//         $set: profileData,
//       },
//       {
//         upsert: true,
//       }
//     );

//     // ==========================================
//     // GET UPDATED PROFILE
//     // ==========================================

//     const savedProfile = await profileCollection.findOne({
//       ownerId,
//     });

//     console.log("Owner profile updated successfully:", ownerId);

//     return res.status(200).json({
//       success: true,
//       message: "Profile updated successfully.",
//       data: savedProfile,
//     });
//   } catch (error) {
//     console.error(
//       "========== UPDATE OWNER PROFILE ERROR =========="
//     );

//     console.error("Error name:", error.name);
//     console.error("Error message:", error.message);
//     console.error("Full error:", error.stack);

//     return res.status(500).json({
//       success: false,
//       message: "Unable to update owner profile.",
//       error:
//         process.env.NODE_ENV === "development"
//           ? error.message
//           : undefined,
//     });
//   }
// });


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

app.patch(
  "/user/:id/role",
  checkAuthenticateUser,
  verifyRole(["admin"]),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      // Validate MongoDB ID
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({
          success: false,
          message: "Invalid user ID",
        });
      }

      // Validate role
      if (!["customer", "owner", "admin"].includes(role)) {
        return res.status(400).send({
          success: false,
          message: "Invalid role",
        });
      }

      const result = await userCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { role } }
      );

      if (result.matchedCount === 0) {
        return res.status(404).send({
          success: false,
          message: "User not found",
        });
      }

      return res.status(200).send({
        success: true,
        message: "User role updated successfully",
      });
    } catch (error) {
      console.error("UPDATE USER ROLE ERROR:", error);

      return res.status(500).send({
        success: false,
        message: "Failed to update user role",
      });
    }
  }
);


// app.patch("/user/:id/role", async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { role } = req.body;

//     // Validate MongoDB ID
//     if (!ObjectId.isValid(id)) {
//       return res.status(400).send({ message: "Invalid user ID" });
//     }

//     // Validate role
//     if (!["customer", "owner", "admin"].includes(role)) {
//       return res.status(400).send({ message: "Invalid role" });
//     }

//     const result = await userCollection.updateOne(
//       { _id: new ObjectId(id) },
//       { $set: { role } }
//     );

//     if (result.matchedCount === 0) {
//       return res.status(404).send({ message: "User not found" });
//     }

//     res.send({ message: "User role updated successfully" });
//   } catch (error) {
//     console.error(error);
//     res.status(500).send({ message: "Failed to update user role" });
//   }
// });

// Start server
async function startServer() {
  await connectToMongoDB();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

startServer();
