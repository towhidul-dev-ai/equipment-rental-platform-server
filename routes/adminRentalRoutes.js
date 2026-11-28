
import express from "express";
import createAdminRentalController from "../controllers/adminRentalController.js";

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

  router.get("/", controller.getAllRentals);
  router.patch("/:id/status", controller.updateRentalStatus);
  router.delete("/:id", controller.deleteRental);

  return router;
}
