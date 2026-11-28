
import express from "express";
import createAdminProfileController from "../controllers/adminProfileController.js";

export default function createAdminProfileRoutes({
  userCollection,
  profileCollection,
}) {
  const router = express.Router();

  const controller = createAdminProfileController({
    userCollection,
    profileCollection,
  });

  router.get("/:adminId", controller.getProfile);
  router.patch("/:adminId", controller.updateProfile);

  return router;
}
