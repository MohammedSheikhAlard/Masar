import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set");
}
app.use(cookieParser(process.env.SESSION_SECRET));

// The session cookie is SameSite=None, so refuse cross-site writes (CSRF).
app.use((req, res, next): void => {
  if (req.method !== "GET" && req.headers["sec-fetch-site"] === "cross-site") {
    res.status(403).json({ error: "طلب مرفوض" });
    return;
  }
  next();
});

app.use("/api", router);

export default app;
