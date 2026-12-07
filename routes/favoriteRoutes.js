
import express from "express";
import createFavoriteController from "../controllers/favoriteController.js";

import {
  checkAuthenticateUser,
  verifyRole,
} from "../middlewares/authMiddleware.js";

export default function createFavoriteRoutes({
  auth,
  favoritesCollection,
  equipmentCollection,
}) {
  const router = express.Router();

  const controller = createFavoriteController({
    // auth,
    favoritesCollection,
    equipmentCollection,
  });

  
  // All favourite routes require an authenticated customer.
  // router.use(controller.requireCustomer);

    router.use(checkAuthenticateUser, verifyRole(["customer"]));

  router.post("/", controller.addFavorite);
  router.get("/", controller.getFavorites);
  router.get("/:equipmentId", controller.checkFavorite);
  router.delete("/:equipmentId", controller.removeFavorite);

  return router;
}
