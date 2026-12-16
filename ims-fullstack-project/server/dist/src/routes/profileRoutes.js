// server/src/routes/profileRoutes.js
const express = require("express");
const profileController = require("../controllers/profileController");
const { authenticate } = require("../middlewares/auth");
const { upload } = require("../middlewares/upload");

const router = express.Router();

// GET personal profile data
router.get("/", authenticate, profileController.getProfile);
router.get("/me", authenticate, profileController.getProfile);

// PUT update personal profile and upload a new avatar
router.put(
  "/me",
  authenticate,
  upload.single("avatar"),
  profileController.updateMyProfile
);
router.put(
  "/",
  authenticate,
  upload.single("avatar"),
  profileController.updateMyProfile
);

module.exports = router;