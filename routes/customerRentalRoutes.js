import express from "express";
import createCustomerRentalController from "../controllers/customerRentalController.js";

export default function createCustomerRentalRoutes({
  rentalsCollection,
  equipmentCollection,
}) {
  const router = express.Router();

  const controller = createCustomerRentalController({
    rentalsCollection,
    equipmentCollection,
  });

  router.get("/:customerId", controller.getCustomerRentals);

  return router;
}