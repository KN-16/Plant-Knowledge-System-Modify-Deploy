import "dotenv/config";
import { Sequelize } from "sequelize";

const { DB_NAME, DB_USER, DB_PASS, DB_HOST, DB_PORT, DB_SSL } = process.env;

if (!DB_NAME || !DB_USER || !DB_HOST || DB_PASS === undefined) {
  throw new Error("Set DB_NAME, DB_USER, DB_HOST and DB_PASS before starting the backend.");
}

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASS, {
  host: DB_HOST,
  port: Number(DB_PORT || 5432),
  dialect: "postgres",
  dialectOptions: DB_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : undefined,
  logging: false,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

export default sequelize;
