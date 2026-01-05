"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMovements = exports.getItemStock = exports.deleteItem = exports.updateItem = exports.getItems = exports.createMovement = exports.createItem = void 0;
const inventory_service_1 = require("./inventory.service");
const createItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const item = yield inventory_service_1.InventoryService.createItem(req.user.id, req.body);
        res.status(201).json({ success: true, data: item });
    }
    catch (error) {
        next(error);
    }
});
exports.createItem = createItem;
const createMovement = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const movement = yield inventory_service_1.InventoryService.createMovement(req.user.id, req.body);
        res.status(201).json({ success: true, data: movement });
    }
    catch (error) {
        if (error.message.includes('Insufficient stock')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});
exports.createMovement = createMovement;
const getItems = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const items = yield inventory_service_1.InventoryService.getItems();
        res.status(200).json({ success: true, data: items });
    }
    catch (error) {
        next(error);
    }
});
exports.getItems = getItems;
const updateItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const item = yield inventory_service_1.InventoryService.updateItem(req.user.id, id, req.body);
        res.status(200).json({ success: true, data: item });
    }
    catch (error) {
        next(error);
    }
});
exports.updateItem = updateItem;
const deleteItem = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        yield inventory_service_1.InventoryService.deleteItem(req.user.id, id);
        res.status(200).json({ success: true, message: 'Item deleted' });
    }
    catch (error) {
        next(error);
    }
});
exports.deleteItem = deleteItem;
const getItemStock = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const stock = yield inventory_service_1.InventoryService.getItemStock(id);
        if (!stock)
            return res.status(404).json({ error: 'Item not found' });
        res.status(200).json({ success: true, data: stock });
    }
    catch (error) {
        next(error);
    }
});
exports.getItemStock = getItemStock;
const getMovements = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const movements = yield inventory_service_1.InventoryService.getMovements();
        res.status(200).json({ success: true, data: movements });
    }
    catch (error) {
        next(error);
    }
});
exports.getMovements = getMovements;
