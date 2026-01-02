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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const http_1 = __importDefault(require("http"));
const app_1 = __importDefault(require("./app"));
const db_1 = require("./db");
const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5001', 10),
    db: { validate: process.env.DB_VALIDATE === 'true' }
};
const server = http_1.default.createServer(app_1.default);
const startServer = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Verify DB connection before starting server
        if (config.db.validate) {
            console.log('Validating database connection...');
            yield (0, db_1.testConnection)();
            console.log('✓ Database connection successful (SELECT 1 passed)');
        }
        else {
            console.log('Skipping DB connection validation per configuration.');
        }
        server.listen(config.port, () => {
            console.log(`Server running in ${config.env} mode on port ${config.port}`);
        });
    }
    catch (error) {
        // ERROR-GATE: Stop and output exact error
        console.error('==== DATABASE CONNECTION ERROR ====');
        console.error('Error Name:', error.name || 'Unknown');
        console.error('Error Message:', error.message || 'No message');
        console.error('Error Code:', error.code || 'No code');
        console.error('===================================');
        console.error('BLOCKED — DATABASE CONNECTION NOT SAFE');
        process.exit(1);
    }
});
startServer();
