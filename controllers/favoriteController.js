

import { ObjectId } from "mongodb";

export default function createFavoriteController({
  favoritesCollection,
  equipmentCollection,
}) {
  // POST /api/favorites
  // Add equipment to the logged-in customer's favourites.
  const addFavorite = async (req, res) => {
    try {
      const customerId = req.user.id;
      const { equipmentId } = req.body;

      if (!equipmentId || !ObjectId.isValid(equipmentId)) {
        return res.status(400).json({
          success: false,
          message: "A valid equipment ID is required.",
        });
      }

      const equipment = await equipmentCollection.findOne({
        _id: new ObjectId(equipmentId),
        status: "approved",
      });

      if (!equipment) {
        return res.status(404).json({
          success: false,
          message: "Approved equipment not found.",
        });
      }

      const favorite = {
        customerId,
        equipmentId: new ObjectId(equipmentId),
        createdAt: new Date(),
      };

      try {
        await favoritesCollection.insertOne(favorite);
      } catch (error) {
        // MongoDB duplicate-key error: already favourited.
        if (error.code === 11000) {
          return res.status(200).json({
            success: true,
            message: "This equipment is already in your favourites.",
          });
        }

        throw error;
      }

      return res.status(201).json({
        success: true,
        message: "Equipment added to favourites.",
      });
    } catch (error) {
      console.error("Add favourite error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to add favourite.",
      });
    }
  };

  // GET /api/favorites
  // Get the logged-in customer's favourites.
  const getFavorites = async (req, res) => {
    try {
      const customerId = req.user.id;

      const favorites = await favoritesCollection
        .aggregate([
          {
            $match: {
              customerId,
            },
          },
          {
            $lookup: {
              from: equipmentCollection.collectionName,
              localField: "equipmentId",
              foreignField: "_id",
              as: "equipment",
            },
          },
          {
            $unwind: "$equipment",
          },
          {
            $match: {
              "equipment.status": "approved",
            },
          },
          {
            $sort: {
              createdAt: -1,
            },
          },
          {
            $project: {
              _id: 1,
              customerId: 1,
              equipmentId: 1,
              createdAt: 1,
              equipment: {
                _id: "$equipment._id",
                ownerId: "$equipment.ownerId",
                name: "$equipment.name",
                description: "$equipment.description",
                category: "$equipment.category",
                location: "$equipment.location",
                price: "$equipment.price",
                rentalType: "$equipment.rentalType",
                quantity: "$equipment.quantity",
                condition: "$equipment.condition",
                brand: "$equipment.brand",
                model: "$equipment.model",
                image: "$equipment.image",
                additionalImages: "$equipment.additionalImages",
              },
            },
          },
        ])
        .toArray();

      const formattedFavorites = favorites.map((favorite) => ({
        ...favorite,
        _id: favorite._id.toString(),
        equipmentId: favorite.equipmentId.toString(),
        equipment: {
          ...favorite.equipment,
          _id: favorite.equipment._id.toString(),
          ownerId: favorite.equipment.ownerId?.toString() || "",
        },
      }));

      return res.status(200).json({
        success: true,
        count: formattedFavorites.length,
        data: formattedFavorites,
      });
    } catch (error) {
      console.error("Get favourites error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch favourites.",
      });
    }
  };

  // GET /api/favorites/:equipmentId
  // Check whether equipment is in the customer's favourites.
  const checkFavorite = async (req, res) => {
    try {
      const customerId = req.user.id;
      const { equipmentId } = req.params;

      if (!ObjectId.isValid(equipmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      const favorite = await favoritesCollection.findOne({
        customerId,
        equipmentId: new ObjectId(equipmentId),
      });

      return res.status(200).json({
        success: true,
        isFavorite: Boolean(favorite),
      });
    } catch (error) {
      console.error("Check favourite error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to check favourite status.",
      });
    }
  };

  // DELETE /api/favorites/:equipmentId
  // Remove equipment from the customer's favourites.
  const removeFavorite = async (req, res) => {
    try {
      const customerId = req.user.id;
      const { equipmentId } = req.params;

      if (!ObjectId.isValid(equipmentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      const result = await favoritesCollection.deleteOne({
        customerId,
        equipmentId: new ObjectId(equipmentId),
      });

      if (result.deletedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Favourite not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Equipment removed from favourites.",
      });
    } catch (error) {
      console.error("Remove favourite error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to remove favourite.",
      });
    }
  };

  return {
    addFavorite,
    getFavorites,
    checkFavorite,
    removeFavorite,
  };
}




// import { ObjectId } from "mongodb";
// import { fromNodeHeaders } from "better-auth/node";

// export default function createFavoriteController({
//   auth,
//   favoritesCollection,
//   equipmentCollection,
// }) {
//   // Verify the Better Auth session and customer role.
//   const requireCustomer = async (req, res, next) => {
//     try {
//       const session = await auth.api.getSession({
//         headers: fromNodeHeaders(req.headers),
//       });

//       if (!session?.user?.id) {
//         return res.status(401).json({
//           success: false,
//           message: "Please log in to continue.",
//         });
//       }

//       if (session.user.role !== "customer") {
//         return res.status(403).json({
//           success: false,
//           message: "Only customers can manage favourites.",
//         });
//       }

//       req.customerId = session.user.id;
//       next();
//     } catch (error) {
//       console.error("Favourite authentication error:", error);

//       return res.status(401).json({
//         success: false,
//         message: "Authentication failed.",
//       });
//     }
//   };

//   // POST /api/favorites
//   // Add equipment to favourites.
//   const addFavorite = async (req, res) => {
//     try {
//       const { equipmentId } = req.body;

//       if (!equipmentId || !ObjectId.isValid(equipmentId)) {
//         return res.status(400).json({
//           success: false,
//           message: "A valid equipment ID is required.",
//         });
//       }

//       const equipment = await equipmentCollection.findOne({
//         _id: new ObjectId(equipmentId),
//         status: "approved",
//       });

//       if (!equipment) {
//         return res.status(404).json({
//           success: false,
//           message: "Approved equipment not found.",
//         });
//       }

//       const favorite = {
//         customerId: req.customerId,
//         equipmentId: new ObjectId(equipmentId),
//         createdAt: new Date(),
//       };

//       try {
//         await favoritesCollection.insertOne(favorite);
//       } catch (error) {
//         // MongoDB duplicate-key error: already favourited.
//         if (error.code === 11000) {
//           return res.status(200).json({
//             success: true,
//             message: "This equipment is already in your favourites.",
//           });
//         }

//         throw error;
//       }

//       return res.status(201).json({
//         success: true,
//         message: "Equipment added to favourites.",
//       });
//     } catch (error) {
//       console.error("Add favourite error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to add favourite.",
//       });
//     }
//   };

//   // GET /api/favorites
//   // Get the logged-in customer's favourites.
//   const getFavorites = async (req, res) => {
//     try {
//       const favorites = await favoritesCollection
//         .aggregate([
//           {
//             $match: {
//               customerId: req.customerId,
//             },
//           },
//           {
//             $lookup: {
//               from: equipmentCollection.collectionName,
//               localField: "equipmentId",
//               foreignField: "_id",
//               as: "equipment",
//             },
//           },
//           {
//             $unwind: "$equipment",
//           },
//           {
//             $match: {
//               "equipment.status": "approved",
//             },
//           },
//           {
//             $sort: {
//               createdAt: -1,
//             },
//           },
//           {
//             $project: {
//               _id: 1,
//               customerId: 1,
//               equipmentId: 1,
//               createdAt: 1,
//               equipment: {
//                 _id: "$equipment._id",
//                 ownerId: "$equipment.ownerId",
//                 name: "$equipment.name",
//                 description: "$equipment.description",
//                 category: "$equipment.category",
//                 location: "$equipment.location",
//                 price: "$equipment.price",
//                 rentalType: "$equipment.rentalType",
//                 quantity: "$equipment.quantity",
//                 condition: "$equipment.condition",
//                 brand: "$equipment.brand",
//                 model: "$equipment.model",
//                 image: "$equipment.image",
//                 additionalImages: "$equipment.additionalImages",
//               },
//             },
//           },
//         ])
//         .toArray();

//       const formattedFavorites = favorites.map((favorite) => ({
//         ...favorite,
//         _id: favorite._id.toString(),
//         equipmentId: favorite.equipmentId.toString(),
//         equipment: {
//           ...favorite.equipment,
//           _id: favorite.equipment._id.toString(),
//           ownerId: favorite.equipment.ownerId?.toString() || "",
//         },
//       }));

//       return res.status(200).json({
//         success: true,
//         count: formattedFavorites.length,
//         data: formattedFavorites,
//       });
//     } catch (error) {
//       console.error("Get favourites error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch favourites.",
//       });
//     }
//   };

//   // GET /api/favorites/:equipmentId
//   // Check whether equipment is in the customer's favourites.
//   const checkFavorite = async (req, res) => {
//     try {
//       const { equipmentId } = req.params;

//       if (!ObjectId.isValid(equipmentId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid equipment ID.",
//         });
//       }

//       const favorite = await favoritesCollection.findOne({
//         customerId: req.customerId,
//         equipmentId: new ObjectId(equipmentId),
//       });

//       return res.status(200).json({
//         success: true,
//         isFavorite: Boolean(favorite),
//       });
//     } catch (error) {
//       console.error("Check favourite error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to check favourite status.",
//       });
//     }
//   };

//   // DELETE /api/favorites/:equipmentId
//   // Remove equipment from the customer's favourites.
//   const removeFavorite = async (req, res) => {
//     try {
//       const { equipmentId } = req.params;

//       if (!ObjectId.isValid(equipmentId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid equipment ID.",
//         });
//       }

//       const result = await favoritesCollection.deleteOne({
//         customerId: req.customerId,
//         equipmentId: new ObjectId(equipmentId),
//       });

//       if (result.deletedCount === 0) {
//         return res.status(404).json({
//           success: false,
//           message: "Favourite not found.",
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         message: "Equipment removed from favourites.",
//       });
//     } catch (error) {
//       console.error("Remove favourite error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to remove favourite.",
//       });
//     }
//   };

//   return {
//     requireCustomer,
//     addFavorite,
//     getFavorites,
//     checkFavorite,
//     removeFavorite,
//   };
// }
