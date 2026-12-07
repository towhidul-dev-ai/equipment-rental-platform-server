
// import express from "express";
// import createAdminRentalController from "../controllers/adminRentalController.js";

// export default function createAdminRentalRoutes({
//   rentalsCollection,
//   userCollection,
//   equipmentCollection,
//   profileCollection,
// }) {
//   const router = express.Router();

//   const controller = createAdminRentalController({
//     rentalsCollection,
//     userCollection,
//     equipmentCollection,
//     profileCollection,
//   });

//   router.get("/", controller.getAllRentals);
//   router.patch("/:id/status", controller.updateRentalStatus);
//   router.delete("/:id", controller.deleteRental);

//   return router;
// }



import express from "express";

import createAdminRentalController from "../controllers/adminRentalController.js";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

export default function createAdminRentalRoutes({
  rentalsCollection,
  userCollection,
  equipmentCollection,
  profileCollection,
}) {
  const router = express.Router();

  const controller = createAdminRentalController({
    rentalsCollection,
    userCollection,
    equipmentCollection,
    profileCollection,
  });

  // Protect all admin rental routes
  router.use(
    checkAuthenticateUser,
    verifyRole(["admin"])
  );

  // Get all rentals
  router.get("/", controller.getAllRentals);

  // Update rental status
  router.patch("/:id/status", controller.updateRentalStatus);

  // Delete rental
  router.delete("/:id", controller.deleteRental);

  return router;
}
