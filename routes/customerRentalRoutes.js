
import express from "express";
import createCustomerRentalController from "../controllers/customerRentalController.js";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

export default function createCustomerRentalRoutes({
  rentalsCollection,
  equipmentCollection,
}) {
  const router = express.Router();

  const controller = createCustomerRentalController({
    rentalsCollection,
    equipmentCollection,
  });

  // Only authenticated customers can access their rental history
  router.get(
    "/",
    checkAuthenticateUser,
    verifyRole(["customer"]),
    controller.getCustomerRentals
  );

  return router;
}



// import express from "express";
// import createCustomerRentalController from "../controllers/customerRentalController.js";

// export default function createCustomerRentalRoutes({
//   rentalsCollection,
//   equipmentCollection,
// }) {
//   const router = express.Router();

//   const controller = createCustomerRentalController({
//     rentalsCollection,
//     equipmentCollection,
//   });

//   router.get("/:customerId", controller.getCustomerRentals);

//   return router;
// }