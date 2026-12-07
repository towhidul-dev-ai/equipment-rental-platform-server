

import express from "express";
import { ObjectId } from "mongodb";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

export default function createRentRoutes({
  stripe,
  equipmentCollection,
  rentalsCollection,
}) {
  const router = express.Router();

  // ==========================================
  // CREATE RENTAL + STRIPE CHECKOUT
  // CUSTOMER ONLY
  // ==========================================

  router.post(
    "/rent",
    checkAuthenticateUser,
    verifyRole(["customer"]),
    async (req, res) => {
      let rentalId = null;

      try {
        // ==========================================
        // 1. AUTHENTICATE USER
        // ==========================================

        // JWT middleware already verified the token.
        const customerId = req.user.id;

        // ==========================================
        // 2. VALIDATE REQUEST BODY
        // ==========================================

        const {
          equipmentId,
          startDate,
          endDate,
          quantity,
        } = req.body || {};

        if (!equipmentId || !ObjectId.isValid(equipmentId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid equipment ID.",
          });
        }

        if (
          !startDate ||
          !endDate ||
          !Number.isInteger(quantity) ||
          quantity < 1
        ) {
          return res.status(400).json({
            success: false,
            message: "Valid dates and quantity are required.",
          });
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        if (
          !datePattern.test(startDate) ||
          !datePattern.test(endDate)
        ) {
          return res.status(400).json({
            success: false,
            message: "Dates must use YYYY-MM-DD format.",
          });
        }

        const start = new Date(
          `${startDate}T00:00:00.000Z`
        );

        const end = new Date(
          `${endDate}T00:00:00.000Z`
        );

        if (
          Number.isNaN(start.getTime()) ||
          Number.isNaN(end.getTime()) ||
          start.toISOString().slice(0, 10) !== startDate ||
          end.toISOString().slice(0, 10) !== endDate ||
          start > end
        ) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid rental date range.",
          });
        }

        const now = new Date();

        const todayUTC = new Date(
          `${now.toISOString().slice(0, 10)}T00:00:00.000Z`
        );

        if (start < todayUTC) {
          return res.status(400).json({
            success: false,
            message: "Rental start date cannot be in the past.",
          });
        }

        // ==========================================
        // 3. FIND APPROVED EQUIPMENT
        // ==========================================

        const equipmentObjectId = new ObjectId(equipmentId);

        const equipment = await equipmentCollection.findOne({
          _id: equipmentObjectId,
          status: "approved",
        });

        if (!equipment) {
          return res.status(404).json({
            success: false,
            message: "Approved equipment not found.",
          });
        }

        const availableStock = Number(equipment.quantity);

        if (
          !Number.isInteger(availableStock) ||
          availableStock < 1 ||
          quantity > availableStock
        ) {
          return res.status(400).json({
            success: false,
            message: "Requested quantity is not available.",
          });
        }

        // ==========================================
        // 4. CHECK RENTAL AVAILABILITY
        // ==========================================

        const overlappingRentals = await rentalsCollection
          .find({
            equipmentId: equipmentObjectId,

            startDate: { $lte: end },
            endDate: { $gte: start },

            $or: [
              {
                paymentStatus: "paid",
              },
              {
                paymentStatus: "pending",
                expiresAt: { $gt: new Date() },
              },
            ],
          })
          .toArray();

        const alreadyReserved = overlappingRentals.reduce(
          (sum, rental) => {
            return sum + Number(rental.quantity || 0);
          },
          0
        );

        if (alreadyReserved + quantity > availableStock) {
          return res.status(409).json({
            success: false,
            message:
              "Not enough equipment is available for those dates.",
          });
        }

        // ==========================================
        // 5. CALCULATE RENTAL PRICE
        // ==========================================

        const millisecondsPerDay = 24 * 60 * 60 * 1000;

        const rentalDays =
          Math.floor(
            (end.getTime() - start.getTime()) /
              millisecondsPerDay
          ) + 1;

        let billingUnits;

        switch (equipment.rentalType) {
          case "daily":
            billingUnits = rentalDays;
            break;

          case "weekly":
            billingUnits = Math.ceil(rentalDays / 7);
            break;

          case "monthly":
            billingUnits = Math.ceil(rentalDays / 30);
            break;

          default:
            return res.status(400).json({
              success: false,
              message: "Unsupported rental type.",
            });
        }

        const unitPrice = Number(equipment.price);

        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
          return res.status(400).json({
            success: false,
            message: "Equipment has an invalid rental price.",
          });
        }

        const totalAmount = Number(
          (unitPrice * billingUnits * quantity).toFixed(2)
        );

        const currency = (
          process.env.STRIPE_CURRENCY || "usd"
        ).toLowerCase();

        // Assumes a two-decimal currency.
        const amountInMinorUnits = Math.round(
          totalAmount * 100
        );

        if (
          !Number.isSafeInteger(amountInMinorUnits) ||
          amountInMinorUnits < 50
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid or below-minimum payment amount.",
          });
        }

        if (!stripe) {
          throw new Error("Stripe is not configured.");
        }

        // ==========================================
        // 6. CREATE PENDING RENTAL
        // ==========================================

        const initialExpiresAt = new Date(
          Date.now() + 40 * 60 * 1000
        );

        const rental = {
          customerId: customerId,

          equipmentId: equipmentObjectId,
          equipmentName: equipment.name,
          equipmentImage: equipment.image || "",

          startDate: start,
          endDate: end,
          quantity,

          rentalDays,
          billingUnits,
          rentalType: equipment.rentalType,

          unitPrice,
          totalAmount,
          currency,

          bookingStatus: "pending",
          paymentStatus: "pending",

          stripeCheckoutSessionId: null,
          stripePaymentIntentId: null,
          checkoutUrl: null,

          createdAt: new Date(),
          updatedAt: new Date(),
          expiresAt: initialExpiresAt,
        };

        const insertResult =
          await rentalsCollection.insertOne(rental);

        rentalId = insertResult.insertedId;

        // ==========================================
        // 7. VALIDATE FRONTEND URL
        // ==========================================

        const frontendUrl = process.env.FRONTEND_URL;

        if (!frontendUrl) {
          throw new Error("FRONTEND_URL is missing.");
        }

        // ==========================================
        // 8. CREATE STRIPE CHECKOUT SESSION
        // ==========================================

        const checkoutExpiresAtSeconds =
          Math.floor(Date.now() / 1000) + 35 * 60;

        const checkoutExpiresAt = new Date(
          checkoutExpiresAtSeconds * 1000
        );

        // Synchronize MongoDB reservation expiration.
        await rentalsCollection.updateOne(
          { _id: rentalId },
          {
            $set: {
              expiresAt: checkoutExpiresAt,
              updatedAt: new Date(),
            },
          }
        );

        const checkoutSession =
          await stripe.checkout.sessions.create(
            {
              mode: "payment",

              line_items: [
                {
                  price_data: {
                    currency,

                    product_data: {
                      name: equipment.name,
                      description:
                        `${rentalDays} rental day(s), quantity ${quantity}`,
                    },

                    unit_amount: amountInMinorUnits,
                  },

                  quantity: 1,
                },
              ],

              client_reference_id: rentalId.toString(),

              metadata: {
                rentalId: rentalId.toString(),
                customerId: customerId,
              },

              success_url:
                `${frontendUrl}/payment/success` +
                "?session_id={CHECKOUT_SESSION_ID}",

              cancel_url:
                `${frontendUrl}/payment/cancel` +
                `?rental_id=${rentalId.toString()}`,

              expires_at: checkoutExpiresAtSeconds,
            },
            {
              idempotencyKey:
                `rental-checkout-${rentalId.toString()}`,
            }
          );

        // ==========================================
        // 9. SAVE STRIPE SESSION
        // ==========================================

        await rentalsCollection.updateOne(
          { _id: rentalId },
          {
            $set: {
              stripeCheckoutSessionId: checkoutSession.id,
              checkoutUrl: checkoutSession.url,
              expiresAt: checkoutExpiresAt,
              updatedAt: new Date(),
            },
          }
        );

        // ==========================================
        // 10. SEND RESPONSE
        // ==========================================

        return res.status(201).json({
          success: true,

          message: "Rental created. Continue to payment.",

          data: {
            rentalId: rentalId.toString(),
            checkoutUrl: checkoutSession.url,
            totalAmount,
            currency,
          },
        });

      } catch (error) {
        console.error("Create rental error:", error);

        // ==========================================
        // 11. CLEAN UP FAILED RENTAL
        // ==========================================

        if (rentalId) {
          try {
            await rentalsCollection.updateOne(
              {
                _id: rentalId,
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
          } catch (cleanupError) {
            console.error(
              "Rental cleanup error:",
              cleanupError
            );
          }
        }

        return res.status(500).json({
          success: false,
          message: "Unable to create rental checkout.",
        });
      }
    }
  );

  return router;
}




// import { checkAuthenticateUser, verifyRole } from "../middlewares/authMiddleware";
// import express from "express";
// import { ObjectId } from "mongodb";
// import { fromNodeHeaders } from "better-auth/node";


// export default function createRentRoutes({
//   auth,
//   stripe,
//   equipmentCollection,
//   rentalsCollection,
// }) {
//   const router = express.Router();

//   router.post("/rent", checkAuthenticateUser, verifyRole(["customer"]), async (req, res) => {
//     let rentalId = null;

//     try {
//       // ==========================================
//       // 1. AUTHENTICATE USER
//       // ==========================================

//       const session = await auth.api.getSession({
//         headers: fromNodeHeaders(req.headers),
//       });

//       if (!session?.user?.id) {
//         return res.status(401).json({
//           success: false,
//           message: "Please log in to request a rental.",
//         });
//       }

//       if (session.user.role !== "customer") {
//         return res.status(403).json({
//           success: false,
//           message: "Only customers can request rentals.",
//         });
//       }

//       // ==========================================
//       // 2. VALIDATE REQUEST BODY
//       // ==========================================

//       const {
//         equipmentId,
//         startDate,
//         endDate,
//         quantity,
//       } = req.body || {};

//       if (!equipmentId || !ObjectId.isValid(equipmentId)) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid equipment ID.",
//         });
//       }

//       if (
//         !startDate ||
//         !endDate ||
//         !Number.isInteger(quantity) ||
//         quantity < 1
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Valid dates and quantity are required.",
//         });
//       }

//       const datePattern = /^\d{4}-\d{2}-\d{2}$/;

//       if (
//         !datePattern.test(startDate) ||
//         !datePattern.test(endDate)
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Dates must use YYYY-MM-DD format.",
//         });
//       }

//       const start = new Date(`${startDate}T00:00:00.000Z`);
//       const end = new Date(`${endDate}T00:00:00.000Z`);

//       if (
//         Number.isNaN(start.getTime()) ||
//         Number.isNaN(end.getTime()) ||
//         start.toISOString().slice(0, 10) !== startDate ||
//         end.toISOString().slice(0, 10) !== endDate ||
//         start > end
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Please provide a valid rental date range.",
//         });
//       }

//       const now = new Date();

//       const todayUTC = new Date(
//         `${now.toISOString().slice(0, 10)}T00:00:00.000Z`
//       );

//       if (start < todayUTC) {
//         return res.status(400).json({
//           success: false,
//           message: "Rental start date cannot be in the past.",
//         });
//       }

//       // ==========================================
//       // 3. FIND APPROVED EQUIPMENT
//       // ==========================================

//       const equipmentObjectId = new ObjectId(equipmentId);

//       const equipment = await equipmentCollection.findOne({
//         _id: equipmentObjectId,
//         status: "approved",
//       });

//       if (!equipment) {
//         return res.status(404).json({
//           success: false,
//           message: "Approved equipment not found.",
//         });
//       }

//       const availableStock = Number(equipment.quantity);

//       if (
//         !Number.isInteger(availableStock) ||
//         availableStock < 1 ||
//         quantity > availableStock
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Requested quantity is not available.",
//         });
//       }

//       // ==========================================
//       // 4. CHECK RENTAL AVAILABILITY
//       // ==========================================

//       const overlappingRentals = await rentalsCollection
//         .find({
//           equipmentId: equipmentObjectId,

//           startDate: { $lte: end },
//           endDate: { $gte: start },

//           $or: [
//             {
//               paymentStatus: "paid",
//             },
//             {
//               paymentStatus: "pending",
//               expiresAt: { $gt: new Date() },
//             },
//           ],
//         })
//         .toArray();

//       const alreadyReserved = overlappingRentals.reduce(
//         (sum, rental) => {
//           return sum + Number(rental.quantity || 0);
//         },
//         0
//       );

//       if (alreadyReserved + quantity > availableStock) {
//         return res.status(409).json({
//           success: false,
//           message:
//             "Not enough equipment is available for those dates.",
//         });
//       }

//       // ==========================================
//       // 5. CALCULATE RENTAL PRICE
//       // ==========================================

//       const millisecondsPerDay = 24 * 60 * 60 * 1000;

//       const rentalDays =
//         Math.floor(
//           (end.getTime() - start.getTime()) /
//             millisecondsPerDay
//         ) + 1;

//       let billingUnits;

//       switch (equipment.rentalType) {
//         case "daily":
//           billingUnits = rentalDays;
//           break;

//         case "weekly":
//           billingUnits = Math.ceil(rentalDays / 7);
//           break;

//         case "monthly":
//           billingUnits = Math.ceil(rentalDays / 30);
//           break;

//         default:
//           return res.status(400).json({
//             success: false,
//             message: "Unsupported rental type.",
//           });
//       }

//       const unitPrice = Number(equipment.price);

//       if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
//         return res.status(400).json({
//           success: false,
//           message: "Equipment has an invalid rental price.",
//         });
//       }

//       const totalAmount = Number(
//         (unitPrice * billingUnits * quantity).toFixed(2)
//       );

//       const currency = (
//         process.env.STRIPE_CURRENCY || "usd"
//       ).toLowerCase();

//       // This calculation assumes a two-decimal currency.
//       const amountInMinorUnits = Math.round(
//         totalAmount * 100
//       );

//       if (
//         !Number.isSafeInteger(amountInMinorUnits) ||
//         amountInMinorUnits < 50
//       ) {
//         return res.status(400).json({
//           success: false,
//           message: "Invalid or below-minimum payment amount.",
//         });
//       }

//       if (!stripe) {
//         throw new Error("Stripe is not configured.");
//       }

//       // ==========================================
//       // 6. CREATE PENDING RENTAL
//       // ==========================================

//       // Temporary reservation expiry.
//       // This will be synchronized with Stripe below.
//       const initialExpiresAt = new Date(
//         Date.now() + 40 * 60 * 1000
//       );

//       const rental = {
//         customerId: session.user.id,

//         equipmentId: equipmentObjectId,
//         equipmentName: equipment.name,
//         equipmentImage: equipment.image || "",

//         startDate: start,
//         endDate: end,
//         quantity,

//         rentalDays,
//         billingUnits,
//         rentalType: equipment.rentalType,

//         unitPrice,
//         totalAmount,
//         currency,

//         bookingStatus: "pending",
//         paymentStatus: "pending",

//         stripeCheckoutSessionId: null,
//         stripePaymentIntentId: null,
//         checkoutUrl: null,

//         createdAt: new Date(),
//         updatedAt: new Date(),
//         expiresAt: initialExpiresAt,
//       };

//       const insertResult =
//         await rentalsCollection.insertOne(rental);

//       rentalId = insertResult.insertedId;

//       // ==========================================
//       // 7. VALIDATE FRONTEND URL
//       // ==========================================

//       const frontendUrl = process.env.FRONTEND_URL;

//       if (!frontendUrl) {
//         throw new Error("FRONTEND_URL is missing.");
//       }

//       // ==========================================
//       // 8. CREATE STRIPE CHECKOUT SESSION
//       // ==========================================

//       // IMPORTANT:
//       // Calculate expiration immediately before the
//       // Stripe request to ensure it is at least
//       // 30 minutes in the future when Stripe receives it.

//       const checkoutExpiresAtSeconds =
//         Math.floor(Date.now() / 1000) + 35 * 60;

//       const checkoutExpiresAt = new Date(
//         checkoutExpiresAtSeconds * 1000
//       );

//       // Synchronize MongoDB reservation expiration.
//       await rentalsCollection.updateOne(
//         { _id: rentalId },
//         {
//           $set: {
//             expiresAt: checkoutExpiresAt,
//             updatedAt: new Date(),
//           },
//         }
//       );

//       const checkoutSession =
//         await stripe.checkout.sessions.create(
//           {
//             mode: "payment",

//             line_items: [
//               {
//                 price_data: {
//                   currency,

//                   product_data: {
//                     name: equipment.name,
//                     description:
//                       `${rentalDays} rental day(s), quantity ${quantity}`,
//                   },

//                   unit_amount: amountInMinorUnits,
//                 },

//                 quantity: 1,
//               },
//             ],

//             client_reference_id: rentalId.toString(),

//             metadata: {
//               rentalId: rentalId.toString(),
//               customerId: session.user.id,
//             },

//             success_url:
//               `${frontendUrl}/payment/success` +
//               "?session_id={CHECKOUT_SESSION_ID}",

//             cancel_url:
//               `${frontendUrl}/payment/cancel` +
//               `?rental_id=${rentalId.toString()}`,

//             expires_at: checkoutExpiresAtSeconds,
//           },
//           {
//             idempotencyKey:
//               `rental-checkout-${rentalId.toString()}`,
//           }
//         );

//       // ==========================================
//       // 9. SAVE STRIPE SESSION
//       // ==========================================

//       await rentalsCollection.updateOne(
//         { _id: rentalId },
//         {
//           $set: {
//             stripeCheckoutSessionId: checkoutSession.id,
//             checkoutUrl: checkoutSession.url,
//             expiresAt: checkoutExpiresAt,
//             updatedAt: new Date(),
//           },
//         }
//       );

//       // ==========================================
//       // 10. SEND RESPONSE
//       // ==========================================

//       return res.status(201).json({
//         success: true,

//         message: "Rental created. Continue to payment.",

//         data: {
//           rentalId: rentalId.toString(),
//           checkoutUrl: checkoutSession.url,
//           totalAmount,
//           currency,
//         },
//       });

//     } catch (error) {
//       console.error("Create rental error:", error);

//       // ==========================================
//       // 11. CLEAN UP FAILED RENTAL
//       // ==========================================

//       if (rentalId) {
//         try {
//           await rentalsCollection.updateOne(
//             {
//               _id: rentalId,
//               paymentStatus: "pending",
//             },
//             {
//               $set: {
//                 paymentStatus: "failed",
//                 bookingStatus: "cancelled",
//                 updatedAt: new Date(),
//               },
//             }
//           );
//         } catch (cleanupError) {
//           console.error(
//             "Rental cleanup error:",
//             cleanupError
//           );
//         }
//       }

//       return res.status(500).json({
//         success: false,
//         message: "Unable to create rental checkout.",
//       });
//     }
//   });

//   return router;
// }
