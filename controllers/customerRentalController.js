// import { ObjectId } from "mongodb";

// export default function createCustomerRentalController({
//   rentalsCollection,
//   equipmentCollection,
// }) {
//   const getCustomerRentals = async (req, res) => {
//     try {
//       const { customerId } = req.params;

//       if (!customerId) {
//         return res.status(400).json({
//           success: false,
//           message: "Customer ID is required.",
//         });
//       }

//       // Support both string IDs and MongoDB ObjectIds.
//       const customerIds = [customerId];

//       if (ObjectId.isValid(customerId)) {
//         customerIds.push(new ObjectId(customerId));
//       }

//       const rentals = await rentalsCollection
//         .find({
//           $or: [
//             { customerId: { $in: customerIds } },
//             { userId: { $in: customerIds } },
//             { renterId: { $in: customerIds } },
//           ],
//         })
//         .sort({ createdAt: -1 })
//         .toArray();

//       if (rentals.length === 0) {
//         return res.status(200).json({
//           success: true,
//           count: 0,
//           data: [],
//         });
//       }

//       // Collect equipment IDs from all bookings.
//       const equipmentIds = rentals
//         .map((rental) => rental.equipmentId || rental.itemId)
//         .filter(Boolean);

//       const equipmentQueries = [];

//       equipmentIds.forEach((id) => {
//         equipmentQueries.push({ _id: id });

//         if (typeof id === "string" && ObjectId.isValid(id)) {
//           equipmentQueries.push({ _id: new ObjectId(id) });
//         } else if (id instanceof ObjectId) {
//           equipmentQueries.push({ _id: id.toString() });
//         }
//       });

//       const equipmentList = equipmentQueries.length
//         ? await equipmentCollection
//             .find({ $or: equipmentQueries })
//             .toArray()
//         : [];

//       const equipmentMap = new Map();

//       equipmentList.forEach((equipment) => {
//         equipmentMap.set(String(equipment._id), equipment);
//       });

//       const formattedRentals = rentals.map((rental) => {
//         const equipmentId = rental.equipmentId || rental.itemId;

//         const equipment = equipmentId
//           ? equipmentMap.get(String(equipmentId))
//           : null;

//         return {
//           _id: String(rental._id),
//           equipmentName:
//             rental.equipmentName ||
//             rental.equipment?.name ||
//             rental.equipmentInfo?.name ||
//             equipment?.name ||
//             equipment?.equipmentName ||
//             "Equipment not available",

//           equipmentImage:
//             rental.equipmentImage ||
//             rental.equipment?.image ||
//             rental.equipmentInfo?.image ||
//             equipment?.image ||
//             equipment?.images?.[0] ||
//             "",

//           startDate: rental.startDate || rental.rentalStartDate || null,
//           endDate: rental.endDate || rental.rentalEndDate || null,

//           bookingDate:
//             rental.createdAt || rental.bookingDate || rental.updatedAt || null,

//           totalAmount:
//             rental.totalAmount ??
//             rental.bookingAmount ??
//             rental.totalPrice ??
//             rental.amount ??
//             0,

//           paymentStatus: rental.paymentStatus || "Pending",

//           bookingStatus:
//             rental.bookingStatus || rental.status || "Pending",
//         };
//       });

//       return res.status(200).json({
//         success: true,
//         count: formattedRentals.length,
//         data: formattedRentals,
//       });
//     } catch (error) {
//       console.error("Get customer rentals error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to load customer rentals.",
//       });
//     }
//   };

//   return { getCustomerRentals };
// }



import { ObjectId } from "mongodb";

export default function createCustomerRentalController({
  rentalsCollection,
  equipmentCollection,
}) {
  const getCustomerRentals = async (req, res) => {
    try {
      // Get customer ID from the verified JWT token
      const customerId = req.user.id;

      if (!customerId) {
        return res.status(401).json({
          success: false,
          message: "Customer authentication required.",
        });
      }

      // Support both string IDs and MongoDB ObjectIds.
      const customerIds = [customerId];

      if (ObjectId.isValid(customerId)) {
        customerIds.push(new ObjectId(customerId));
      }

      const rentals = await rentalsCollection
        .find({
          $or: [
            { customerId: { $in: customerIds } },
            { userId: { $in: customerIds } },
            { renterId: { $in: customerIds } },
          ],
        })
        .sort({ createdAt: -1 })
        .toArray();

      if (rentals.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          data: [],
        });
      }

      // Collect equipment IDs from all bookings.
      const equipmentIds = rentals
        .map((rental) => rental.equipmentId || rental.itemId)
        .filter(Boolean);

      const equipmentQueries = [];

      equipmentIds.forEach((id) => {
        equipmentQueries.push({ _id: id });

        if (typeof id === "string" && ObjectId.isValid(id)) {
          equipmentQueries.push({ _id: new ObjectId(id) });
        } else if (id instanceof ObjectId) {
          equipmentQueries.push({ _id: id.toString() });
        }
      });

      const equipmentList = equipmentQueries.length
        ? await equipmentCollection
            .find({ $or: equipmentQueries })
            .toArray()
        : [];

      const equipmentMap = new Map();

      equipmentList.forEach((equipment) => {
        equipmentMap.set(String(equipment._id), equipment);
      });

      const formattedRentals = rentals.map((rental) => {
        const equipmentId = rental.equipmentId || rental.itemId;

        const equipment = equipmentId
          ? equipmentMap.get(String(equipmentId))
          : null;

        return {
          _id: String(rental._id),

          equipmentName:
            rental.equipmentName ||
            rental.equipment?.name ||
            rental.equipmentInfo?.name ||
            equipment?.name ||
            equipment?.equipmentName ||
            "Equipment not available",

          equipmentImage:
            rental.equipmentImage ||
            rental.equipment?.image ||
            rental.equipmentInfo?.image ||
            equipment?.image ||
            equipment?.images?.[0] ||
            "",

          startDate: rental.startDate || rental.rentalStartDate || null,
          endDate: rental.endDate || rental.rentalEndDate || null,

          bookingDate:
            rental.createdAt ||
            rental.bookingDate ||
            rental.updatedAt ||
            null,

          totalAmount:
            rental.totalAmount ??
            rental.bookingAmount ??
            rental.totalPrice ??
            rental.amount ??
            0,

          paymentStatus: rental.paymentStatus || "Pending",

          bookingStatus:
            rental.bookingStatus || rental.status || "Pending",
        };
      });

      return res.status(200).json({
        success: true,
        count: formattedRentals.length,
        data: formattedRentals,
      });
    } catch (error) {
      console.error("Get customer rentals error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to load customer rentals.",
      });
    }
  };

  return { getCustomerRentals };
}
