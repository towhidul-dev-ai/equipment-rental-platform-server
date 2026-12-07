
// import { ObjectId } from "mongodb";

// const firstValue = (...values) =>
//   values.find((value) => value !== undefined && value !== null && value !== "");

// const getValue = (obj, paths) => {
//   for (const path of paths) {
//     const value = path.split(".").reduce((current, key) => current?.[key], obj);
//     if (value !== undefined && value !== null && value !== "") return value;
//   }
//   return null;
// };

// const toIdQuery = (id) => {
//   const values = [{ _id: id }, { id }];

//   if (ObjectId.isValid(id)) {
//     values.push({ _id: new ObjectId(id) });
//   }

//   return { $or: values };
// };

// const safeNumber = (value) => {
//   const number = Number(value);
//   return Number.isFinite(number) ? number : 0;
// };

// const normalizeStatus = (value, fallback = "pending") =>
//   String(value || fallback).toLowerCase();

// const escapeRegex = (value) =>
//   value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// function createAdminRentalController({
//   rentalsCollection,
//   userCollection,
//   equipmentCollection,
//   profileCollection,
// }) {
//   async function findRelated(collection, id) {
//     if (!id) return null;

//     try {
//       return await collection.findOne(toIdQuery(String(id)));
//     } catch {
//       return null;
//     }
//   }

//   async function buildRentalResponse(rental) {
//     const customerId = firstValue(
//       getValue(rental, [
//         "customerId",
//         "userId",
//         "renterId",
//         "customer._id",
//         "customer.id",
//       ]),
//       typeof rental.customer === "string" ? rental.customer : null
//     );

//     const ownerId = firstValue(
//       getValue(rental, [
//         "ownerId",
//         "equipmentOwnerId",
//         "owner._id",
//         "owner.id",
//       ]),
//       typeof rental.owner === "string" ? rental.owner : null
//     );

//     const equipmentId = firstValue(
//       getValue(rental, [
//         "equipmentId",
//         "itemId",
//         "equipment._id",
//         "equipment.id",
//       ]),
//       typeof rental.equipment === "string" ? rental.equipment : null
//     );

//     const [customer, owner, equipment] = await Promise.all([
//       findRelated(userCollection, customerId),
//       findRelated(userCollection, ownerId),
//       findRelated(equipmentCollection, equipmentId),
//     ]);

//     let ownerProfile = null;

//     if (owner) {
//       ownerProfile = await profileCollection.findOne({
//         $or: [
//           { userId: owner._id },
//           { userId: String(owner._id) },
//           { ownerId: owner._id },
//           { ownerId: String(owner._id) },
//         ],
//       });
//     }

//     const startDate = firstValue(
//       getValue(rental, [
//         "startDate",
//         "rentalStartDate",
//         "start_date",
//         "bookingStartDate",
//       ]),
//       null
//     );

//     const endDate = firstValue(
//       getValue(rental, [
//         "endDate",
//         "rentalEndDate",
//         "end_date",
//         "bookingEndDate",
//       ]),
//       null
//     );

//     const duration = firstValue(
//       getValue(rental, [
//         "duration",
//         "rentalDuration",
//         "numberOfDays",
//         "days",
//       ]),
//       null
//     );

//     const bookingAmount = safeNumber(
//       firstValue(
//         getValue(rental, [
//           "totalAmount",
//           "bookingAmount",
//           "totalPrice",
//           "amount",
//           "price",
//         ]),
//         0
//       )
//     );

//     return {
//       _id: String(rental._id),
//       bookingId: String(
//         firstValue(rental.bookingId, rental.orderId, rental._id)
//       ),

//       customer: {
//         id: customer ? String(customer._id) : customerId || "",
//         name: firstValue(
//           getValue(rental, [
//             "customerName",
//             "renterName",
//             "customer.name",
//           ]),
//           customer?.name,
//           "Unknown customer"
//         ),
//         email: firstValue(
//           getValue(rental, [
//             "customerEmail",
//             "renterEmail",
//             "customer.email",
//           ]),
//           customer?.email,
//           ""
//         ),
//         phone: firstValue(
//           getValue(rental, [
//             "customerPhone",
//             "renterPhone",
//             "customer.phone",
//           ]),
//           customer?.phone,
//           ""
//         ),
//       },

//       owner: {
//         id: owner ? String(owner._id) : ownerId || "",
//         name: firstValue(
//           getValue(rental, ["ownerName", "owner.name"]),
//           owner?.name,
//           "Unknown owner"
//         ),
//         email: firstValue(
//           getValue(rental, ["ownerEmail", "owner.email"]),
//           owner?.email,
//           ""
//         ),
//         phone: firstValue(
//           getValue(rental, ["ownerPhone", "owner.phone"]),
//           owner?.phone,
//           ""
//         ),
//         address: firstValue(
//           getValue(rental, ["deliveryAddress", "ownerAddress"]),
//           ownerProfile?.deliveryAddress,
//           ""
//         ),
//       },

//       equipment: {
//         id: equipment ? String(equipment._id) : equipmentId || "",
//         name: firstValue(
//           getValue(rental, [
//             "equipmentName",
//             "itemName",
//             "equipment.name",
//           ]),
//           equipment?.name,
//           "Unknown equipment"
//         ),
//         image: firstValue(
//           getValue(rental, [
//             "equipmentImage",
//             "image",
//             "equipment.image",
//           ]),
//           equipment?.image,
//           ""
//         ),
//         category: firstValue(
//           getValue(rental, ["category", "equipment.category"]),
//           equipment?.category,
//           ""
//         ),
//       },

//       startDate,
//       endDate,

//       duration: duration
//         ? String(duration)
//         : startDate && endDate
//           ? `${new Date(startDate).toLocaleDateString()} – ${new Date(endDate).toLocaleDateString()}`
//           : "Not specified",

//       bookingAmount,

//       paymentStatus: normalizeStatus(
//         getValue(rental, ["paymentStatus", "payment.status"]),
//         "unpaid"
//       ),

//       bookingStatus: normalizeStatus(
//         getValue(rental, ["bookingStatus", "status", "rentalStatus"]),
//         "pending"
//       ),

//       createdAt: rental.createdAt || rental.created_at || null,
//       updatedAt: rental.updatedAt || rental.updated_at || null,
//     };
//   }

//   async function getAllRentals(req, res) {
//     try {
//       const page = Math.max(
//         1,
//         Number.parseInt(req.query.page, 10) || 1
//       );

//       const limit = Math.min(
//         100,
//         Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
//       );

//       const search = String(req.query.search || "").trim();
//       const bookingStatus = String(
//         req.query.bookingStatus || ""
//       ).toLowerCase();

//       const paymentStatus = String(
//         req.query.paymentStatus || ""
//       ).toLowerCase();

//       const allRentals = await rentalsCollection
//         .find({})
//         .sort({ createdAt: -1, _id: -1 })
//         .toArray();

//       const normalized = await Promise.all(
//         allRentals.map(buildRentalResponse)
//       );

//       let filtered = normalized;

//       if (bookingStatus && bookingStatus !== "all") {
//         filtered = filtered.filter(
//           (rental) => rental.bookingStatus === bookingStatus
//         );
//       }

//       if (paymentStatus && paymentStatus !== "all") {
//         filtered = filtered.filter(
//           (rental) => rental.paymentStatus === paymentStatus
//         );
//       }

//       if (search) {
//         const regex = new RegExp(escapeRegex(search), "i");

//         filtered = filtered.filter((rental) =>
//           [
//             rental.bookingId,
//             rental.customer.name,
//             rental.customer.email,
//             rental.owner.name,
//             rental.owner.email,
//             rental.equipment.name,
//           ].some((value) => regex.test(String(value || "")))
//         );
//       }

//       const total = filtered.length;
//       const totalPages = Math.ceil(total / limit);

//       const data = filtered.slice(
//         (page - 1) * limit,
//         page * limit
//       );

//       const stats = {
//         total: normalized.length,

//         pending: normalized.filter(
//           (r) => r.bookingStatus === "pending"
//         ).length,

//         confirmed: normalized.filter(
//           (r) => r.bookingStatus === "confirmed"
//         ).length,

//         active: normalized.filter(
//           (r) => r.bookingStatus === "active"
//         ).length,

//         completed: normalized.filter(
//           (r) => r.bookingStatus === "completed"
//         ).length,

//         cancelled: normalized.filter(
//           (r) => r.bookingStatus === "cancelled"
//         ).length,

//         totalRevenue: normalized
//           .filter((r) =>
//             ["paid", "succeeded"].includes(r.paymentStatus)
//           )
//           .reduce(
//             (sum, r) => sum + r.bookingAmount,
//             0
//           ),
//       };

//       return res.status(200).json({
//         success: true,
//         data,
//         stats,
//         pagination: {
//           page,
//           limit,
//           total,
//           totalPages,
//           hasNextPage: page < totalPages,
//           hasPreviousPage: page > 1,
//         },
//       });
//     } catch (error) {
//       console.error("Admin get rentals error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to retrieve rental bookings.",
//       });
//     }
//   }

//   async function updateRentalStatus(req, res) {
//     try {
//       const { id } = req.params;
//       const { bookingStatus, paymentStatus } = req.body;

//       const allowedBookingStatuses = [
//         "pending",
//         "confirmed",
//         "active",
//         "completed",
//         "cancelled",
//         "rejected",
//       ];

//       const allowedPaymentStatuses = [
//         "unpaid",
//         "pending",
//         "paid",
//         "failed",
//         "refunded",
//       ];

//       if (!ObjectId.isValid(id)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid rental ID.",
//         });
//       }

//       if (
//         bookingStatus !== undefined &&
//         !allowedBookingStatuses.includes(
//           String(bookingStatus).toLowerCase()
//         )
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid booking status.",
//         });
//       }

//       if (
//         paymentStatus !== undefined &&
//         !allowedPaymentStatuses.includes(
//           String(paymentStatus).toLowerCase()
//         )
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid payment status.",
//         });
//       }

//       if (
//         bookingStatus === undefined &&
//         paymentStatus === undefined
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Provide a booking status or payment status.",
//         });
//       }

//       const update = {
//         updatedAt: new Date(),
//       };

//       if (bookingStatus !== undefined) {
//         update.bookingStatus = String(bookingStatus).toLowerCase();
//       }

//       if (paymentStatus !== undefined) {
//         update.paymentStatus = String(paymentStatus).toLowerCase();
//       }

//       const result = await rentalsCollection.updateOne(
//         { _id: new ObjectId(id) },
//         { $set: update }
//       );

//       if (!result.matchedCount) {
//         return res.status(404).json({
//           success: false,
//           message: "Rental booking not found.",
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         message: "Rental booking updated successfully.",
//       });
//     } catch (error) {
//       console.error("Admin update rental error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to update rental booking.",
//       });
//     }
//   }

//   async function deleteRental(req, res) {
//     try {
//       const { id } = req.params;

//       if (!ObjectId.isValid(id)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid rental ID.",
//         });
//       }

//       const result = await rentalsCollection.deleteOne({
//         _id: new ObjectId(id),
//       });

//       if (!result.deletedCount) {
//         return res.status(404).json({
//           success: false,
//           message: "Rental booking not found.",
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         message: "Rental booking deleted successfully.",
//       });
//     } catch (error) {
//       console.error("Admin delete rental error:", error);

//       return res.status(500).json({
//         success: false,
//         message: "Failed to delete rental booking.",
//       });
//     }
//   }

//   return {
//     getAllRentals,
//     updateRentalStatus,
//     deleteRental,
//   };
// }

// export default createAdminRentalController;



import { ObjectId } from "mongodb";

const firstValue = (...values) =>
  values.find(
    (value) =>
      value !== undefined &&
      value !== null &&
      value !== ""
  );

const getValue = (obj, paths) => {
  for (const path of paths) {
    const value = path
      .split(".")
      .reduce((current, key) => current?.[key], obj);

    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      return value;
    }
  }

  return null;
};

const toIdQuery = (id) => {
  const values = [
    { _id: id },
    { id },
  ];

  if (ObjectId.isValid(id)) {
    values.push({
      _id: new ObjectId(id),
    });
  }

  return { $or: values };
};

const safeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const normalizeStatus = (value, fallback = "pending") =>
  String(value || fallback).toLowerCase();

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function createAdminRentalController({
  rentalsCollection,
  userCollection,
  equipmentCollection,
  profileCollection,
}) {
  // FIND RELATED DOCUMENT
  async function findRelated(collection, id) {
    if (!collection || !id) return null;

    try {
      return await collection.findOne(
        toIdQuery(String(id))
      );
    } catch (error) {
      console.error("Related document lookup error:", error);
      return null;
    }
  }

  // BUILD RENTAL RESPONSE
  async function buildRentalResponse(rental) {
    const customerId = firstValue(
      getValue(rental, [
        "customerId",
        "userId",
        "renterId",
        "customer._id",
        "customer.id",
      ]),
      typeof rental.customer === "string"
        ? rental.customer
        : null
    );

    const equipmentId = firstValue(
      getValue(rental, [
        "equipmentId",
        "itemId",
        "equipment._id",
        "equipment.id",
      ]),
      typeof rental.equipment === "string"
        ? rental.equipment
        : null
    );

    // Find customer and equipment first.
    const [customer, equipment] = await Promise.all([
      findRelated(userCollection, customerId),
      findRelated(equipmentCollection, equipmentId),
    ]);

    // Get owner ID from rental or equipment.
    const ownerId = firstValue(
      getValue(rental, [
        "ownerId",
        "equipmentOwnerId",
        "owner._id",
        "owner.id",
      ]),
      typeof rental.owner === "string"
        ? rental.owner
        : null,
      getValue(equipment, [
        "ownerId",
        "userId",
        "createdBy",
        "owner._id",
        "owner.id",
      ]),
      typeof equipment?.owner === "string"
        ? equipment.owner
        : null
    );

    // Find owner.
    const owner = await findRelated(
      userCollection,
      ownerId
    );

    // Find owner profile.
    let ownerProfile = null;

    if (ownerId && profileCollection) {
      const ownerIdString = String(ownerId);

      const profileConditions = [
        { userId: ownerIdString },
        { ownerId: ownerIdString },
      ];

      if (ObjectId.isValid(ownerIdString)) {
        const ownerObjectId = new ObjectId(ownerIdString);

        profileConditions.push(
          { userId: ownerObjectId },
          { ownerId: ownerObjectId }
        );
      }

      if (owner?._id) {
        profileConditions.push(
          { userId: owner._id },
          { userId: String(owner._id) },
          { ownerId: owner._id },
          { ownerId: String(owner._id) }
        );
      }

      ownerProfile = await profileCollection.findOne({
        $or: profileConditions,
      });
    }

    // Dates.
    const startDate = firstValue(
      getValue(rental, [
        "startDate",
        "rentalStartDate",
        "start_date",
        "bookingStartDate",
      ]),
      null
    );

    const endDate = firstValue(
      getValue(rental, [
        "endDate",
        "rentalEndDate",
        "end_date",
        "bookingEndDate",
      ]),
      null
    );

    const duration = firstValue(
      getValue(rental, [
        "duration",
        "rentalDuration",
        "numberOfDays",
        "days",
      ]),
      null
    );

    // Booking amount.
    const bookingAmount = safeNumber(
      firstValue(
        getValue(rental, [
          "totalAmount",
          "bookingAmount",
          "totalPrice",
          "amount",
          "price",
        ]),
        0
      )
    );

    return {
      _id: String(rental._id),

      bookingId: String(
        firstValue(
          rental.bookingId,
          rental.orderId,
          rental._id
        )
      ),

      // CUSTOMER
      customer: {
        id: customer
          ? String(customer._id)
          : customerId || "",

        name: firstValue(
          getValue(rental, [
            "customerName",
            "renterName",
            "customer.name",
          ]),
          customer?.name,
          "Unknown customer"
        ),

        email: firstValue(
          getValue(rental, [
            "customerEmail",
            "renterEmail",
            "customer.email",
          ]),
          customer?.email,
          ""
        ),

        phone: firstValue(
          getValue(rental, [
            "customerPhone",
            "renterPhone",
            "customer.phone",
          ]),
          customer?.phone,
          customer?.phoneNumber,
          ""
        ),
      },

      // OWNER
      owner: {
        id: owner
          ? String(owner._id)
          : ownerId || "",

        name: firstValue(
          getValue(rental, [
            "ownerName",
            "owner.name",
          ]),
          getValue(equipment, [
            "ownerName",
            "owner.name",
          ]),
          owner?.name,
          ownerProfile?.name,
          "Unknown owner"
        ),

        email: firstValue(
          getValue(rental, [
            "ownerEmail",
            "owner.email",
          ]),
          getValue(equipment, [
            "ownerEmail",
            "owner.email",
          ]),
          owner?.email,
          ownerProfile?.email,
          ""
        ),

        phone: firstValue(
          getValue(rental, [
            "ownerPhone",
            "owner.phone",
          ]),
          owner?.phone,
          owner?.phoneNumber,
          ownerProfile?.phone,
          ownerProfile?.phoneNumber,
          ""
        ),

        address: firstValue(
          getValue(rental, [
            "deliveryAddress",
            "ownerAddress",
          ]),
          getValue(equipment, [
            "ownerAddress",
            "location",
          ]),
          getValue(ownerProfile, [
            "address",
            "businessAddress",
            "deliveryAddress",
            "location",
          ]),
          ""
        ),
      },

      // EQUIPMENT
      equipment: {
        id: equipment
          ? String(equipment._id)
          : equipmentId || "",

        name: firstValue(
          getValue(rental, [
            "equipmentName",
            "itemName",
            "equipment.name",
          ]),
          equipment?.name,
          "Unknown equipment"
        ),

        image: firstValue(
          getValue(rental, [
            "equipmentImage",
            "image",
            "equipment.image",
          ]),
          equipment?.image,
          ""
        ),

        category: firstValue(
          getValue(rental, [
            "category",
            "equipment.category",
          ]),
          equipment?.category,
          ""
        ),
      },

      startDate,
      endDate,

      duration: duration
        ? String(duration)
        : startDate && endDate
          ? `${new Date(startDate).toLocaleDateString()} – ${new Date(endDate).toLocaleDateString()}`
          : "Not specified",

      bookingAmount,

      paymentStatus: normalizeStatus(
        getValue(rental, [
          "paymentStatus",
          "payment.status",
        ]),
        "unpaid"
      ),

      bookingStatus: normalizeStatus(
        getValue(rental, [
          "bookingStatus",
          "status",
          "rentalStatus",
        ]),
        "pending"
      ),

      createdAt:
        rental.createdAt ||
        rental.created_at ||
        null,

      updatedAt:
        rental.updatedAt ||
        rental.updated_at ||
        null,
    };
  }

  // GET ALL RENTALS
  async function getAllRentals(req, res) {
    try {
      const page = Math.max(
        1,
        Number.parseInt(req.query.page, 10) || 1
      );

      const limit = Math.min(
        100,
        Math.max(
          1,
          Number.parseInt(req.query.limit, 10) || 10
        )
      );

      const search = String(
        req.query.search || ""
      ).trim();

      const bookingStatus = String(
        req.query.bookingStatus || ""
      ).toLowerCase();

      const paymentStatus = String(
        req.query.paymentStatus || ""
      ).toLowerCase();

      const allRentals = await rentalsCollection
        .find({})
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .toArray();

      const normalized = await Promise.all(
        allRentals.map(buildRentalResponse)
      );

      let filtered = normalized;

      if (
        bookingStatus &&
        bookingStatus !== "all"
      ) {
        filtered = filtered.filter(
          (rental) =>
            rental.bookingStatus === bookingStatus
        );
      }

      if (
        paymentStatus &&
        paymentStatus !== "all"
      ) {
        filtered = filtered.filter(
          (rental) =>
            rental.paymentStatus === paymentStatus
        );
      }

      if (search) {
        const regex = new RegExp(
          escapeRegex(search),
          "i"
        );

        filtered = filtered.filter((rental) =>
          [
            rental.bookingId,
            rental.customer.name,
            rental.customer.email,
            rental.owner.name,
            rental.owner.email,
            rental.equipment.name,
          ].some((value) =>
            regex.test(String(value || ""))
          )
        );
      }

      const total = filtered.length;
      const totalPages = Math.ceil(total / limit);

      const data = filtered.slice(
        (page - 1) * limit,
        page * limit
      );

      // Statistics.
      const stats = {
        total: normalized.length,

        pending: normalized.filter(
          (r) => r.bookingStatus === "pending"
        ).length,

        confirmed: normalized.filter(
          (r) => r.bookingStatus === "confirmed"
        ).length,

        active: normalized.filter(
          (r) => r.bookingStatus === "active"
        ).length,

        completed: normalized.filter(
          (r) => r.bookingStatus === "completed"
        ).length,

        cancelled: normalized.filter(
          (r) => r.bookingStatus === "cancelled"
        ).length,

        totalRevenue: normalized
          .filter((r) =>
            ["paid", "succeeded"].includes(
              r.paymentStatus
            )
          )
          .reduce(
            (sum, r) => sum + r.bookingAmount,
            0
          ),
      };

      return res.status(200).json({
        success: true,
        data,
        stats,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      });
    } catch (error) {
      console.error(
        "Admin get rentals error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to retrieve rental bookings.",
      });
    }
  }

  // UPDATE RENTAL STATUS
  async function updateRentalStatus(req, res) {
    try {
      const { id } = req.params;

      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid request body.",
        });
      }

      const {
        bookingStatus,
        paymentStatus,
      } = req.body;

      const allowedBookingStatuses = [
        "pending",
        "confirmed",
        "active",
        "completed",
        "cancelled",
        "rejected",
      ];

      const allowedPaymentStatuses = [
        "unpaid",
        "pending",
        "paid",
        "failed",
        "refunded",
      ];

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid rental ID.",
        });
      }

      if (
        bookingStatus !== undefined &&
        !allowedBookingStatuses.includes(
          String(bookingStatus).toLowerCase()
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking status.",
        });
      }

      if (
        paymentStatus !== undefined &&
        !allowedPaymentStatuses.includes(
          String(paymentStatus).toLowerCase()
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status.",
        });
      }

      if (
        bookingStatus === undefined &&
        paymentStatus === undefined
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide a booking status or payment status.",
        });
      }

      const update = {
        updatedAt: new Date(),
      };

      if (bookingStatus !== undefined) {
        update.bookingStatus =
          String(bookingStatus).toLowerCase();
      }

      if (paymentStatus !== undefined) {
        update.paymentStatus =
          String(paymentStatus).toLowerCase();
      }

      const result = await rentalsCollection.updateOne(
        {
          _id: new ObjectId(id),
        },
        {
          $set: update,
        }
      );

      if (!result.matchedCount) {
        return res.status(404).json({
          success: false,
          message: "Rental booking not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Rental booking updated successfully.",
      });
    } catch (error) {
      console.error(
        "Admin update rental error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to update rental booking.",
      });
    }
  }

  // DELETE RENTAL
  async function deleteRental(req, res) {
    try {
      const { id } = req.params;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid rental ID.",
        });
      }

      const result = await rentalsCollection.deleteOne({
        _id: new ObjectId(id),
      });

      if (!result.deletedCount) {
        return res.status(404).json({
          success: false,
          message: "Rental booking not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Rental booking deleted successfully.",
      });
    } catch (error) {
      console.error(
        "Admin delete rental error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Failed to delete rental booking.",
      });
    }
  }

  return {
    getAllRentals,
    updateRentalStatus,
    deleteRental,
  };
}

// IMPORTANT: Default export for your routes import.
export default createAdminRentalController;
