
// export default function createEquipmentController({
//   equipmentCollection,
// }) {
//   // Prevent special regex characters from changing the search pattern.
//   const escapeRegex = (value) =>
//     value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

//   const getAllEquipment = async (req, res) => {
//     try {
//       const {
//         search = "",
//         category = "",
//         rentalType = "",
//         minPrice,
//         maxPrice,
//         availability = "",
//         sort = "recent",
//         page = "1",
//         limit = "9",
//       } = req.query;

//       // Validate pagination.
//       const currentPage = Math.max(1, parseInt(page, 10) || 1);
//       const pageSize = Math.min(
//         30,
//         Math.max(1, parseInt(limit, 10) || 9)
//       );

//       const skip = (currentPage - 1) * pageSize;

//       // Build MongoDB filter.
//       const filter = {
//         status: "approved",
//       };

//       // Search by equipment name or location.
//       if (typeof search === "string" && search.trim()) {
//         const searchRegex = new RegExp(
//           escapeRegex(search.trim()),
//           "i"
//         );

//         filter.$or = [
//           { name: searchRegex },
//           { location: searchRegex },
//         ];
//       }

//       // Category filter.
//       if (typeof category === "string" && category.trim()) {
//         filter.category = category.trim();
//       }

//       // Rental type filter.
//       const allowedRentalTypes = [
//         "daily",
//         "weekly",
//         "monthly",
//       ];

//       if (
//         typeof rentalType === "string" &&
//         allowedRentalTypes.includes(rentalType)
//       ) {
//         filter.rentalType = rentalType;
//       }

//       // Price range filter.
//       const priceFilter = {};

//       if (
//         minPrice !== undefined &&
//         minPrice !== "" &&
//         Number.isFinite(Number(minPrice)) &&
//         Number(minPrice) >= 0
//       ) {
//         priceFilter.$gte = Number(minPrice);
//       }

//       if (
//         maxPrice !== undefined &&
//         maxPrice !== "" &&
//         Number.isFinite(Number(maxPrice)) &&
//         Number(maxPrice) >= 0
//       ) {
//         priceFilter.$lte = Number(maxPrice);
//       }

//       if (
//         priceFilter.$gte !== undefined &&
//         priceFilter.$lte !== undefined &&
//         priceFilter.$gte > priceFilter.$lte
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Minimum price cannot exceed maximum price.",
//         });
//       }

//       if (Object.keys(priceFilter).length > 0) {
//         filter.price = priceFilter;
//       }

//       // Availability filter.
//       // This uses quantity as the availability indicator.
//       if (availability === "available") {
//         filter.quantity = { $gt: 0 };
//       } else if (availability === "unavailable") {
//         filter.quantity = { $lte: 0 };
//       }

//       // Sorting.
//       let sortOption = { createdAt: -1 };

//       if (sort === "price-asc") {
//         sortOption = { price: 1, createdAt: -1 };
//       } else if (sort === "price-desc") {
//         sortOption = { price: -1, createdAt: -1 };
//       } else if (sort === "recent") {
//         sortOption = { createdAt: -1 };
//       }

//       // Fetch total count for pagination.
//       const totalEquipment =
//         await equipmentCollection.countDocuments(filter);

//       // Fetch equipment.
//       const equipment = await equipmentCollection
//         .find(filter)
//         .sort(sortOption)
//         .skip(skip)
//         .limit(pageSize)
//         .toArray();

//       // Convert MongoDB ObjectId to string.
//       const formattedEquipment = equipment.map((item) => ({
//         ...item,
//         _id: item._id.toString(),
//         ownerId: item.ownerId?.toString(),
//       }));

//       return res.status(200).json({
//         success: true,
//         message: "Equipment fetched successfully.",
//         data: formattedEquipment,
//         pagination: {
//           currentPage,
//           limit: pageSize,
//           totalEquipment,
//           totalPages: Math.ceil(totalEquipment / pageSize),
//         },
//       });
//     } catch (error) {
//       console.error("Get all equipment error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch equipment.",
//       });
//     }
//   };

//   return {
//     getAllEquipment,
//   };
// }


import { ObjectId } from "mongodb";

export default function createEquipmentController({
  equipmentCollection,
}) {
  // Escape special regex characters.
  const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Format MongoDB equipment document.
  const formatEquipment = (item) => ({
    ...item,
    _id: item._id.toString(),
    ownerId: item.ownerId?.toString(),
  });

  // ==========================================
  // GET ALL APPROVED EQUIPMENT
  // GET /equipment
  // ==========================================
  const getAllEquipment = async (req, res) => {
    try {
      const {
        search = "",
        category = "",
        rentalType = "",
        minPrice,
        maxPrice,
        availability = "",
        sort = "recent",
        page = "1",
        limit = "9",
      } = req.query;

      const currentPage = Math.max(
        1,
        parseInt(page, 10) || 1
      );

      const pageSize = Math.min(
        30,
        Math.max(1, parseInt(limit, 10) || 9)
      );

      const skip = (currentPage - 1) * pageSize;

      // Only approved listings appear publicly.
      const filter = {
        status: "approved",
      };

      // Search by name or location.
      if (typeof search === "string" && search.trim()) {
        const searchRegex = new RegExp(
          escapeRegex(search.trim()),
          "i"
        );

        filter.$or = [
          { name: searchRegex },
          { location: searchRegex },
        ];
      }

      // Category.
      if (
        typeof category === "string" &&
        category.trim()
      ) {
        filter.category = category.trim();
      }

      // Rental type.
      const allowedRentalTypes = [
        "daily",
        "weekly",
        "monthly",
      ];

      if (
        typeof rentalType === "string" &&
        allowedRentalTypes.includes(rentalType)
      ) {
        filter.rentalType = rentalType;
      }

      // Price range.
      const priceFilter = {};

      if (
        minPrice !== undefined &&
        minPrice !== "" &&
        Number.isFinite(Number(minPrice)) &&
        Number(minPrice) >= 0
      ) {
        priceFilter.$gte = Number(minPrice);
      }

      if (
        maxPrice !== undefined &&
        maxPrice !== "" &&
        Number.isFinite(Number(maxPrice)) &&
        Number(maxPrice) >= 0
      ) {
        priceFilter.$lte = Number(maxPrice);
      }

      if (
        priceFilter.$gte !== undefined &&
        priceFilter.$lte !== undefined &&
        priceFilter.$gte > priceFilter.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "Minimum price cannot exceed maximum price.",
        });
      }

      if (Object.keys(priceFilter).length > 0) {
        filter.price = priceFilter;
      }

      // Availability.
      if (availability === "available") {
        filter.quantity = { $gt: 0 };
      } else if (availability === "unavailable") {
        filter.quantity = { $lte: 0 };
      }

      // Sorting.
      let sortOption = { createdAt: -1 };

      if (sort === "price-asc") {
        sortOption = {
          price: 1,
          createdAt: -1,
        };
      } else if (sort === "price-desc") {
        sortOption = {
          price: -1,
          createdAt: -1,
        };
      }

      const totalEquipment =
        await equipmentCollection.countDocuments(filter);

      const equipment = await equipmentCollection
        .find(filter)
        .sort(sortOption)
        .skip(skip)
        .limit(pageSize)
        .toArray();

      return res.status(200).json({
        success: true,
        message: "Equipment fetched successfully.",
        data: equipment.map(formatEquipment),
        pagination: {
          currentPage,
          limit: pageSize,
          totalEquipment,
          totalPages: Math.ceil(
            totalEquipment / pageSize
          ),
        },
      });
    } catch (error) {
      console.error("Get all equipment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch equipment.",
      });
    }
  };

  // ==========================================
  // GET SINGLE EQUIPMENT BY ID
  // GET /equipment/:id
  // ==========================================
  const getEquipmentById = async (req, res) => {
    try {
      const { id } = req.params;

      console.log("Requested equipment ID:", id);

      // Validate ObjectId.
      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid equipment ID.",
        });
      }

      // Find by ID without approval restriction.
      const equipment = await equipmentCollection.findOne({
        _id: new ObjectId(id),
      });

      console.log(
        "Equipment found:",
        equipment ? equipment.name : "Not found"
      );

      if (!equipment) {
        return res.status(404).json({
          success: false,
          message: "Equipment does not exist.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Equipment fetched successfully.",
        data: formatEquipment(equipment),
      });
    } catch (error) {
      console.error("Get equipment by ID error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch equipment details.",
      });
    }
  };

  return {
    getAllEquipment,
    getEquipmentById,
  };
}
