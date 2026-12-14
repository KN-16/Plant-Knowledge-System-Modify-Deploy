import { setTimeout } from "node:timers/promises";
import app from "./app.js";
import sequelize from "./config/database.js";

const port = Number(process.env.PORT || 3000);

async function connectDatabase() {
  for (;;) {
    try {
      await sequelize.authenticate();
      console.log("PostgreSQL connected.");
      return;
    } catch (error) {
      console.error(
        `PostgreSQL connection failed (${error.parent?.code || error.name}). Retrying in 5s.`,
      );
      await setTimeout(5000);
    }
  }
}

await connectDatabase();
app.listen(port, () => console.log(`Backend listening on port ${port}.`));
