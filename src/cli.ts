import { connectRedis, redisClient } from "./config/redis.js";
import {
  confirmReservation,
  rollbackReservation,
} from "./inventory-service.js";
import {
  intro,
  outro,
  text,
  select,
  spinner,
  isCancel,
  cancel,
} from "@clack/prompts";
import { Command } from "commander";
import { simulateConcurrentBookings } from "./utils/simulate.js";

async function main() {
  await connectRedis();

  const program = new Command();

  program.name("inventory-cli").description("A cool TS CLI").version("1.0.0");

  program.action(async () => {
    intro("Welcome to the Inventory CLI!");

    const name = await text({
      message: "What is the name of the inventory item?",
      placeholder: "Anonymous",
      validate(value) {
        if (!value || value.length === 0) return `Name is required!`;
      },
    });

    if (isCancel(name)) {
      cancel("Operation cancelled.");
      process.exit(0);
    }

    const inventoryKey = `inventory:${name.toLowerCase().replace(/\s+/g, "-")}`;

    const initialInventory = await text({
      message: "How many items are in stock?",
      placeholder: "100",
      validate(value) {
        const num = Number(value);
        if (isNaN(num) || num < 0)
          return `Please enter a valid non-negative number!`;
      },
    });
    if (isCancel(initialInventory)) {
      cancel("Operation cancelled.");
      process.exit(0);
    }

    const s = spinner();
    s.start("Saving inventory...");
    await redisClient.set(inventoryKey, initialInventory);
    s.stop(
      `Inventory "${name}" initialized with ${initialInventory} items in stock.`,
    );

    const attempts = Number(
      await text({
        message: "How many concurrent booking attempts to simulate?",
        placeholder: "10",
        validate(value) {
          const num = Number(value);
          if (isNaN(num) || num <= 0)
            return `Please enter a valid positive number!`;
        },
      }),
    );
    if (isCancel(attempts)) {
      cancel("Operation cancelled.");
      process.exit(0);
    }

    const quantity = Number(
      await text({
        message: "How many items should each booking attempt to reserve?",
        placeholder: "1",
        validate(value) {
          const num = Number(value);
          if (isNaN(num) || num <= 0)
            return `Please enter a valid positive number!`;
        },
      }),
    );
    if (isCancel(quantity)) {
      cancel("Operation cancelled.");
      process.exit(0);
    }

    const results = await simulateConcurrentBookings(
      inventoryKey,
      attempts,
      quantity,
    );

    const successfulReservations = results
      .filter((r) => r.status === "fulfilled")
      .map((r: any) => r.value);

    console.log(`\n${successfulReservations.length} reservations succeeded.`);

    const shouldConfirm = await select({
      message: "Do you want to confirm the successful reservations?",
      options: [
        { value: "yes", label: "Yes, confirm them!" },
        { value: "no", label: "No, roll them back." },
      ],
    });
    if (isCancel(shouldConfirm)) {
      cancel("Operation cancelled.");
      process.exit(0);
    }

    for (const reservation of successfulReservations) {
      if (shouldConfirm.toLowerCase() === "yes") {
        await confirmReservation(reservation.reservationId);
      } else {
        await rollbackReservation(inventoryKey, reservation.reservationId);
      }
    }

    const finalInventory = await redisClient.get(inventoryKey);

    outro(`\nFinal Inventory Count for "${name}": ${finalInventory}\n`);
  });

  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    console.error(err);
  } finally {
    await redisClient.quit();
    console.log("Redis connection closed.");
  }
}

main();
