"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/examRoutes.ts
const express_1 = require("express");
const examController_1 = require("../controllers/examController");
const router = (0, express_1.Router)();
router.get('/', examController_1.getExams);
router.post('/', examController_1.createExam);
router.delete('/:id', examController_1.deleteExam);
exports.default = router;
