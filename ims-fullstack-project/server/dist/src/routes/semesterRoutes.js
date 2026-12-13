"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/semesterRoutes.ts
const express_1 = require("express");
const semesterController_1 = require("../controllers/semesterController");
const router = (0, express_1.Router)();
router.get('/', semesterController_1.getSemesters);
router.post('/', semesterController_1.createSemester);
router.delete('/:id', semesterController_1.deleteSemester);
exports.default = router;
