import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { fileURLToPath } from "node:url";

import apiRoutes from "./routes/index.js";
import bookPreview from "./middleware/bookPreview.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

const app = express();
const uploadsDirectory = fileURLToPath(new URL("./uploads/", import.meta.url));

if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get("/uploads/book-previews/:filename", bookPreview(uploadsDirectory));
app.use("/uploads", express.static(uploadsDirectory));
app.use("/api", apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
