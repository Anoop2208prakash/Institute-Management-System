"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// server/src/routes/subjectRoutes.ts
const express_1 = require("express");
const subjectController_1 = require("../controllers/subjectController");
const router = (0, express_1.Router)();
router.get('/', subjectController_1.getSubjects);
router.post('/', subjectController_1.createSubject);
router.delete('/:id', subjectController_1.deleteSubject);
exports.default = router;
